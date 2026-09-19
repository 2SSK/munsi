/**
 * People Zustand Store
 * 
 * Centralized state management for people management features.
 * Implements optimistic updates for CRUD operations with rollback on failure.
 * 
 * @module features/people/stores
 * 
 * @example
 * ```typescript
 * // In a component
 * const { people, fetchPeople, createPerson } = usePeopleStore();
 * 
 * // Using selectors for derived data
 * const person = useSelectedPerson();
 * const stats = usePersonStats();
 * ```
 */

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';
import { useApi } from '@/config';
import type { Person, PersonTransaction } from '@/types';
import type {
  CreatePersonInput,
  UpdatePersonInput,
  CreatePersonTransactionInput,
  PersonFilters,
  PersonStats,
  PeopleByType,
  InterestSummary,
} from '../types';
import { peopleApi } from '../api/peopleApi';
import {
  groupPeopleByType,
  calculatePersonStats,
  filterPeople,
  filterPeopleByType,
  sortPeople,
} from '../utils';

// ==========================================
// Types
// ==========================================

/**
 * Per-feature lever for the people feature (Phase 3.2).
 *
 * A pure re-export of the global `useApi` flag (`EXPO_PUBLIC_USE_API`). It
 * drives the store-side refetch-after-mutate semantics and server-side filter
 * pass-through; the api layer derives its mock↔real data-source switch from
 * the same flag, so both layers flip together as ONE seam.
 *
 * Staged per-feature rollout ahead of the global cutover (Phase 3.4) is done
 * by temporarily hardcoding the api layer's `USE_MOCK_MODE` const in
 * `features/{feature}/api/*.ts` — do NOT flip this lever alone, or store
 * semantics would disagree with the data source.
 */
export const usePeopleApi = useApi;

/**
 * People store state interface
 */
export interface PeopleState {
  // Data
  people: Person[];
  selectedPersonId: string | null;
  personTransactions: Record<string, PersonTransaction[]>;

  // Loading states
  isLoading: boolean;
  isLoadingPeople: boolean;
  isLoadingTransactions: boolean;
  error: string | null;

  // Actions - Data Fetching
  fetchPeople: (filters?: PersonFilters) => Promise<void>;
  fetchPerson: (id: string) => Promise<Person | null>;
  fetchTransactions: (personId: string) => Promise<void>;

  // Actions - CRUD
  createPerson: (data: CreatePersonInput) => Promise<Person>;
  updatePerson: (id: string, data: UpdatePersonInput) => Promise<Person>;
  deletePerson: (id: string) => Promise<void>;

  // Actions - Interest & Settle-up (ByajKhata pattern)
  recomputeInterest: (personId: string) => Promise<PersonTransaction>;
  settleUp: (personId: string) => Promise<PersonTransaction>;

  // Actions - Person Transaction
  createPersonTransaction: (
    data: CreatePersonTransactionInput
  ) => Promise<PersonTransaction>;

  // Actions - Selection
  setSelectedPerson: (id: string | null) => void;

  // Actions - State Management
  reset: () => void;
  setError: (error: string | null) => void;
}

/**
 * Initial state for the store
 */
const initialState = {
  people: [],
  selectedPersonId: null,
  personTransactions: {},
  isLoading: false,
  isLoadingPeople: false,
  isLoadingTransactions: false,
  error: null,
};

/**
 * Convert error to user-friendly message
 */
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    // Convert technical errors to user-friendly messages
    if (error.message.includes('not found')) {
      return 'Item not found. It may have been deleted.';
    }
    if (error.message.includes('network') || error.message.includes('fetch')) {
      return 'Network error. Please check your connection.';
    }
    return error.message;
  }
  return 'An unexpected error occurred. Please try again.';
}

/**
 * Round money to 2 decimal places to avoid floating-point drift
 */
function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

// ==========================================
// Store Creation
// ==========================================

export const usePeopleStore = create<PeopleState>()(
  devtools(
    (set, get) => ({
      ...initialState,

      // ==========================================
      // Data Fetching Actions
      // ==========================================

      fetchPeople: async (filters?: PersonFilters) => {
        set({ isLoadingPeople: true, error: null }, false, 'fetchPeople/start');

        try {
          // Filters pass through to the api layer in BOTH modes; when useApi
          // is true the real API applies them server-side (type/search as
          // params to list()) instead of filtering in-memory.
          const people = await peopleApi.list(filters);
          set({ people, isLoadingPeople: false }, false, 'fetchPeople/success');
        } catch (error) {
          console.error('[People] Fetch people failed:', error);
          const errorMessage = getErrorMessage(error);
          set(
            { error: errorMessage, isLoadingPeople: false },
            false,
            'fetchPeople/error'
          );
        }
      },

      fetchPerson: async (id: string) => {
        set({ error: null }, false, 'fetchPerson/start');

        try {
          const personWithStats = await peopleApi.getById(id);
          if (personWithStats) {
            const { stats, ...person } = personWithStats;

            // Update or add person to list
            set(
              (state) => ({
                people: state.people.some((p) => p.id === id)
                  ? state.people.map((p) => (p.id === id ? person : p))
                  : [...state.people, person],
              }),
              false,
              'fetchPerson/success'
            );

            return person;
          }
          return null;
        } catch (error) {
          console.error('[People] Fetch person failed:', error);
          const errorMessage = getErrorMessage(error);
          set({ error: errorMessage }, false, 'fetchPerson/error');
          return null;
        }
      },

      fetchTransactions: async (personId: string) => {
        set(
          { isLoadingTransactions: true, error: null },
          false,
          'fetchTransactions/start'
        );

        try {
          const transactions = await peopleApi.getTransactions(personId);
          set(
            (state) => ({
              personTransactions: {
                ...state.personTransactions,
                [personId]: transactions,
              },
              isLoadingTransactions: false,
            }),
            false,
            'fetchTransactions/success'
          );
        } catch (error) {
          console.error('[People] Fetch transactions failed:', error);
          const errorMessage = getErrorMessage(error);
          set(
            { error: errorMessage, isLoadingTransactions: false },
            false,
            'fetchTransactions/error'
          );
        }
      },

      // ==========================================
      // CRUD Actions with Optimistic Updates
      // ==========================================

      createPerson: async (data: CreatePersonInput) => {
        const { people } = get();

        // Optimistic update - create temporary person
        const tempId = `temp_${Date.now()}`;
        const optimisticPerson: Person = {
          id: tempId,
          name: data.name,
          note: data.note,
          balance: 0,
          transactionCount: 0,
        };

        // Add to array
        set(
          { people: [...people, optimisticPerson] },
          false,
          'createPerson/optimistic'
        );

        try {
          const newPerson = await peopleApi.create(data);

          // Replace temp with real person
          set(
            (state) => ({
              people: state.people.map((p) =>
                p.id === tempId ? newPerson : p
              ),
            }),
            false,
            'createPerson/success'
          );

          // API mode: server is the source of truth — re-fetch the people list.
          if (usePeopleApi) {
            await get().fetchPeople();
          }

          return newPerson;
        } catch (error) {
          console.error('[People] Create person failed:', error);

          // Rollback - remove optimistic person
          set(
            (state) => ({
              people: state.people.filter((p) => p.id !== tempId),
              error: getErrorMessage(error),
            }),
            false,
            'createPerson/rollback'
          );

          throw error;
        }
      },

      updatePerson: async (id: string, data: UpdatePersonInput) => {
        const { people } = get();

        // Store previous state for rollback
        const previousPerson = people.find((p) => p.id === id);
        if (!previousPerson) {
          throw new Error(`Person ${id} not found`);
        }

        // Optimistic update
        const updatedPerson: Person = {
          ...previousPerson,
          ...data,
        };

        set(
          (state) => ({
            people: state.people.map((p) => (p.id === id ? updatedPerson : p)),
          }),
          false,
          'updatePerson/optimistic'
        );

        try {
          const result = await peopleApi.update(id, data);

          // Update with server response
          set(
            (state) => ({
              people: state.people.map((p) => (p.id === id ? result : p)),
            }),
            false,
            'updatePerson/success'
          );

          // API mode: re-fetch the people list to converge with server truth.
          if (usePeopleApi) {
            await get().fetchPeople();
          }

          return result;
        } catch (error) {
          console.error('[People] Update person failed:', error);

          // Rollback to previous state
          set(
            (state) => ({
              people: state.people.map((p) =>
                p.id === id ? previousPerson : p
              ),
              error: getErrorMessage(error),
            }),
            false,
            'updatePerson/rollback'
          );

          throw error;
        }
      },

      deletePerson: async (id: string) => {
        const { people, personTransactions } = get();

        // Store previous state for rollback
        const previousPerson = people.find((p) => p.id === id);
        const previousTransactions = personTransactions[id];

        // Optimistic delete - remove immediately
        set(
          (state) => ({
            people: state.people.filter((p) => p.id !== id),
            selectedPersonId:
              state.selectedPersonId === id ? null : state.selectedPersonId,
            personTransactions: Object.fromEntries(
              Object.entries(state.personTransactions).filter(
                ([pid]) => pid !== id
              )
            ),
          }),
          false,
          'deletePerson/optimistic'
        );

        try {
          await peopleApi.delete(id);
          // Success - person already removed. In API mode re-fetch the people
          // list (server may have cascaded dependent rows / recomputed stats).
          if (usePeopleApi) {
            await get().fetchPeople();
          }
        } catch (error) {
          console.error('[People] Delete person failed:', error);

          // Rollback - restore person
          if (previousPerson) {
            set(
              (state) => ({
                people: [...state.people, previousPerson],
                personTransactions: previousTransactions
                  ? { ...state.personTransactions, [id]: previousTransactions }
                  : state.personTransactions,
                error: getErrorMessage(error),
              }),
              false,
              'deletePerson/rollback'
            );
          }

          throw error;
        }
      },

      // ==========================================
      // Interest & Settle-up Actions (ByajKhata)
      // ==========================================

      recomputeInterest: async (personId: string) => {
        const { people, personTransactions } = get();
        const person = people.find((p) => p.id === personId);
        if (!person) {
          throw new Error(`Person ${personId} not found`);
        }
        if (!person.interestRate || person.interestRate <= 0) {
          throw new Error('Set an interest rate on this person first');
        }
        if (person.balance === 0) {
          throw new Error('Nothing to accrue interest on (balance is 0)');
        }

        // Interest accrues toward whoever holds the debt:
        // balance > 0 → they owe you → credit entry (they owe more)
        // balance < 0 → you owe them → debit entry (you owe more)
        const type = person.balance > 0 ? 'credit' : 'debit';
        const amount = roundMoney(
          (Math.abs(person.balance) * person.interestRate) / 100
        );

        const now = new Date();
        const monthLabel = now.toLocaleString('en-US', {
          month: 'long',
          year: 'numeric',
        });

        const transaction = await peopleApi.createTransaction({
          personId,
          description: `Interest accrued - ${monthLabel}`,
          amount,
          type,
          date: now.toISOString(),
          category: 'interest',
        });

        // Sync local state (person balance + cached ledger)
        set(
          (state) => ({
            personTransactions: {
              ...state.personTransactions,
              [personId]: [
                transaction,
                ...(state.personTransactions[personId] || []),
              ],
            },
            people: state.people.map((p) =>
              p.id === personId
                ? {
                    ...p,
                    balance: p.balance + (type === 'credit' ? amount : -amount),
                    transactionCount: p.transactionCount + 1,
                  }
                : p
            ),
          }),
          false,
          'recomputeInterest/success'
        );

        // API mode: server recomputed balances/ledger — re-fetch to converge.
        if (usePeopleApi) {
          await get().fetchPeople();
          await get().fetchTransactions(personId);
        }

        return transaction;
      },

      settleUp: async (personId: string) => {
        const { people, personTransactions } = get();
        const person = people.find((p) => p.id === personId);
        if (!person) {
          throw new Error(`Person ${personId} not found`);
        }
        if (person.balance === 0) {
          throw new Error('This person is already settled');
        }

        // Settle by creating a balancing entry in the opposite direction:
        // balance > 0 → they pay you → debit entry brings them back to 0
        // balance < 0 → you pay them → credit entry brings you back to 0
        const type = person.balance > 0 ? 'debit' : 'credit';
        const amount = roundMoney(Math.abs(person.balance));

        const now = new Date();
        const transaction = await peopleApi.createTransaction({
          personId,
          description: 'Settle up',
          amount,
          type,
          date: now.toISOString(),
          category: 'principal',
        });

        set(
          (state) => ({
            personTransactions: {
              ...state.personTransactions,
              [personId]: [
                transaction,
                ...(state.personTransactions[personId] || []),
              ],
            },
            people: state.people.map((p) =>
              p.id === personId
                ? {
                    ...p,
                    balance: 0,
                    transactionCount: p.transactionCount + 1,
                  }
                : p
            ),
          }),
          false,
          'settleUp/success'
        );

        // API mode: server recomputed the ledger — re-fetch to converge.
        if (usePeopleApi) {
          await get().fetchPeople();
          await get().fetchTransactions(personId);
        }

        return transaction;
      },

      // ==========================================
      // Person Transaction Actions
      // ==========================================

      createPersonTransaction: async (
        data: CreatePersonTransactionInput
      ) => {
        const { people, personTransactions } = get();
        const person = people.find((p) => p.id === data.personId);

        // Optimistic entry (temp id until the API confirms)
        const tempId = `temp_ptxn_${Date.now()}`;
        const optimisticTxn: PersonTransaction = {
          id: tempId,
          personId: data.personId,
          description: data.description,
          amount: data.amount,
          type: data.type,
          date: data.date,
          category: data.category,
        };

        set(
          (state) => ({
            personTransactions: {
              ...state.personTransactions,
              [data.personId]: [
                optimisticTxn,
                ...(state.personTransactions[data.personId] || []),
              ],
            },
            people: state.people.map((p) =>
              p.id === data.personId
                ? {
                    ...p,
                    balance:
                      p.balance +
                      (data.type === 'credit' ? data.amount : -data.amount),
                    transactionCount: p.transactionCount + 1,
                  }
                : p
            ),
          }),
          false,
          'createPersonTransaction/optimistic'
        );

        try {
          const txn = await peopleApi.createTransaction(data);

          // Replace temp with real txn
          set(
            (state) => ({
              personTransactions: {
                ...state.personTransactions,
                [data.personId]: (
                  state.personTransactions[data.personId] || []
                ).map((t) => (t.id === tempId ? txn : t)),
              },
            }),
            false,
            'createPersonTransaction/success'
          );

          // API mode: server is the source of truth — re-fetch the person's
          // ledger and the people list (balance/transactionCount recomputed).
          if (usePeopleApi) {
            await get().fetchTransactions(data.personId);
            await get().fetchPeople();
          }

          return txn;
        } catch (error) {
          console.error('[People] Create transaction failed:', error);

          // Rollback to captured pre-action state
          set(
            {
              personTransactions,
              people,
              error: getErrorMessage(error),
            } as Partial<PeopleState>,
            false,
            'createPersonTransaction/rollback'
          );

          throw error;
        }
      },

      // ==========================================
      // Selection Actions
      // ==========================================

      setSelectedPerson: (id: string | null) => {
        set({ selectedPersonId: id }, false, 'setSelectedPerson');
      },

      // ==========================================
      // State Management Actions
      // ==========================================

      reset: () => {
        set(initialState, false, 'reset');
      },

      setError: (error: string | null) => {
        set({ error }, false, 'setError');
      },
    }),
    { name: 'PeopleStore' }
  )
);

// ==========================================
// Selector Hooks
// ==========================================

/**
 * Get the currently selected person
 *
 * @returns Selected person or null
 */
export function useSelectedPerson(): Person | null {
  return usePeopleStore(
    useShallow((state) => {
      const { people, selectedPersonId } = state;
      if (!selectedPersonId) return null;
      return people.find((p) => p.id === selectedPersonId) || null;
    })
  );
}

/**
 * Get statistics for the selected person
 *
 * @returns Person stats
 */
export function usePersonStats(): PersonStats {
  return usePeopleStore(
    useShallow((state) => {
      const { selectedPersonId, personTransactions } = state;

      if (!selectedPersonId) {
        return {
          balance: 0,
          totalCredited: 0,
          totalDebited: 0,
          transactionCount: 0,
          lastActivity: null,
        };
      }

      const transactions = personTransactions[selectedPersonId] || [];
      return calculatePersonStats(transactions);
    })
  );
}

/**
 * Get transactions for the selected person
 *
 * @returns Person transactions
 */
export function useSelectedPersonTransactions(): PersonTransaction[] {
  return usePeopleStore(
    useShallow((state) => {
      const { selectedPersonId, personTransactions } = state;
      if (!selectedPersonId) return [];
      return personTransactions[selectedPersonId] || [];
    })
  );
}

/**
 * Get people grouped by type (creditor, debtor, settled)
 *
 * @returns Grouped people
 */
export function usePeopleByType(): PeopleByType {
  return usePeopleStore(
    useShallow((state) => {
      return groupPeopleByType(state.people);
    })
  );
}

/**
 * Get filtered and sorted people
 *
 * @param filters - Filter options
 * @param sortBy - Sort criteria
 * @returns Filtered and sorted people
 */
export function useFilteredPeople(
  filters?: { type?: 'creditor' | 'debtor' | 'settled'; query?: string },
  sortBy: 'name' | 'balance' | 'transactionCount' = 'name'
): Person[] {
  return usePeopleStore(
    useShallow((state) => {
      let result = state.people;

      // Apply type filter
      if (filters?.type) {
        result = filterPeopleByType(result, filters.type);
      }

      // Apply search filter
      if (filters?.query) {
        result = filterPeople(result, filters.query);
      }

      // Apply sorting
      result = sortPeople(result, sortBy);

      return result;
    })
  );
}

/**
 * Get total balance across all people
 *
 * @returns Total balance
 */
export function useTotalBalance(): number {
  return usePeopleStore(
    useShallow((state) => {
      return state.people.reduce((sum, p) => sum + p.balance, 0);
    })
  );
}

/**
 * Interest breakdown for a person (ByajKhata pattern)
 *
 * @param personId - Person ID
 * @returns Interest rate plus net interest accrued from interest-category entries
 */
export function useInterestSummary(personId: string): InterestSummary {
  return usePeopleStore(
    useShallow((state) => {
      const person = state.people.find((p) => p.id === personId);
      const transactions = state.personTransactions[personId] || [];

      const rate = person?.interestRate ?? null;

      // Net directional value of interest entries (credit adds, debit subtracts)
      let net = 0;
      for (const t of transactions) {
        if (t.category === 'interest') {
          net += t.type === 'credit' ? t.amount : -t.amount;
        }
      }

      return {
        rate,
        accrued: roundMoney(net),
        net: roundMoney(net),
      };
    })
  );
}

/**
 * Net balance for a person as of a given date (inclusive)
 *
 * @param personId - Person ID
 * @param asOfDate - Balance cutoff date (ISO string); defaults to now
 * @returns Net balance at that date (positive = they owe you)
 */
export function useBalanceAsOfDate(
  personId: string,
  asOfDate?: string
): number {
  return usePeopleStore(
    useShallow((state) => {
      const transactions = state.personTransactions[personId] || [];
      const cutoff = asOfDate ? new Date(asOfDate) : new Date();

      let balance = 0;
      for (const t of transactions) {
        if (new Date(t.date) <= cutoff) {
          balance += t.type === 'credit' ? t.amount : -t.amount;
        }
      }

      return roundMoney(balance);
    })
  );
}

/**
 * Get loading state combined
 */
export function useIsLoading(): boolean {
  return usePeopleStore(
    (state) =>
      state.isLoading ||
      state.isLoadingPeople ||
      state.isLoadingTransactions
  );
}
