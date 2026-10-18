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
import type { Person, PersonTransaction } from '@/types';
import type {
  CreatePersonInput,
  UpdatePersonInput,
  CreatePersonTransactionInput,
  UpdatePersonTransactionInput,
  PersonFilters,
  PersonStats,
  PeopleByType,
  InterestSummary,
  PersonSaveResult,
} from '../types';
import { peopleApi } from '../api/peopleApi';
import {
  groupPeopleByType,
  calculatePersonStats,
  filterPeople,
  filterPeopleByType,
  sortPeople,
  personTransactionDelta,
  computeNetBalance,
  computeNetByPerson,
} from '../utils';

// ==========================================
// Types
// ==========================================

/**
 * People store state interface
 */
export interface PeopleState {
  // Data
  people: Person[];
  selectedPersonId: string | null;
  personTransactions: Record<string, PersonTransaction[]>;
  /**
   * Net balance per person id (positive = they owe you), netted client-side
   * from every ledger row. The People list reads this instead of
   * person.balance, which the live DB trigger leaves stale until migration
   * 014. A missing entry means no ledger rows (settled).
   */
  netByPerson: Record<string, number>;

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
  createPerson: (data: CreatePersonInput) => Promise<PersonSaveResult>;
  updatePerson: (id: string, data: UpdatePersonInput) => Promise<PersonSaveResult>;
  deletePerson: (id: string) => Promise<void>;

  // Actions - Interest (ByajKhata pattern)
  recomputeInterest: (personId: string) => Promise<PersonTransaction>;

  // Actions - Person Transaction
  createPersonTransaction: (
    data: CreatePersonTransactionInput
  ) => Promise<PersonTransaction>;
  updatePersonTransaction: (
    personId: string,
    transactionId: string,
    data: UpdatePersonTransactionInput
  ) => Promise<PersonTransaction>;
  deletePersonTransaction: (
    personId: string,
    transactionId: string
  ) => Promise<void>;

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
  netByPerson: {},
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

/**
 * Current balance (positive = they owe you) for a person. Prefers the loaded
 * ledger over `person.balance`: the ledger reflects optimistic writes at once,
 * and does not depend on the DB trigger having kept people.balance in sync.
 */
function currentBalance(
  person: Person,
  ledger: PersonTransaction[] | undefined
): number {
  return ledger ? computeNetBalance(ledger) : person.balance;
}

/** Drop the write-only phoneNotSaved flag before a person goes into state. */
function stripSaveSignal(result: PersonSaveResult): Person {
  const { phoneNotSaved: _phoneNotSaved, ...person } = result;
  return person;
}

/** netByPerson with `delta` added to one person's entry. */
function shiftNet(
  net: Record<string, number>,
  personId: string,
  delta: number
): Record<string, number> {
  return { ...net, [personId]: 0 + roundMoney((net[personId] ?? 0) + delta) };
}

/**
 * After any ledger write: reload the ledger, the person (so person.balance
 * converges with the sync_person_balance trigger) and the people list.
 * Failures are already recorded in `error` by each fetch.
 */
async function refetchAfterWrite(
  get: () => PeopleState,
  personId: string
): Promise<void> {
  await get().fetchTransactions(personId);
  await get().fetchPerson(personId);
  await get().fetchPeople();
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
          // Filters pass through to the api layer, applied server-side
          // (type/search as params to list()).
          // One extra query for every ledger row, netted per person. Its
          // failure must not hide the list, so it is caught on its own.
          const [people, ledgerRows] = await Promise.all([
            peopleApi.list(filters),
            peopleApi.listLedgerRows().catch((ledgerError: unknown) => {
              console.error('[People] Fetch ledger rows failed:', ledgerError);
              return null;
            }),
          ]);
          set(
            ledgerRows
              ? { people, netByPerson: computeNetByPerson(ledgerRows), isLoadingPeople: false }
              : { people, isLoadingPeople: false },
            false,
            'fetchPeople/success'
          );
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
              // A freshly loaded ledger is the most precise net for this person.
              netByPerson: {
                ...state.netByPerson,
                [personId]: computeNetBalance(transactions),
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
          phone: data.phone,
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
          const result = await peopleApi.create(data);
          const newPerson = stripSaveSignal(result);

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

          // server is the source of truth — re-fetch the people list.
          await get().fetchPeople();

          // Caller shows phoneNotSaved (PHONE_NOT_SAVED_MESSAGE) if set.
          return result;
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
        // (null in the input means "clear"; Person models that as absent)
        const updatedPerson: Person = {
          ...previousPerson,
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.note !== undefined ? { note: data.note ?? undefined } : {}),
          ...(data.interestRate !== undefined
            ? { interestRate: data.interestRate ?? undefined }
            : {}),
          ...(data.phone !== undefined ? { phone: data.phone ?? undefined } : {}),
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
          const saved = stripSaveSignal(result);

          // Update with server response
          set(
            (state) => ({
              people: state.people.map((p) => (p.id === id ? saved : p)),
            }),
            false,
            'updatePerson/success'
          );

          // Re-fetch the people list to converge with server truth.
          await get().fetchPeople();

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
        const { people, personTransactions, netByPerson } = get();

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
            netByPerson: Object.fromEntries(
              Object.entries(state.netByPerson).filter(([pid]) => pid !== id)
            ),
          }),
          false,
          'deletePerson/optimistic'
        );

        try {
          await peopleApi.delete(id);
          // Success - person already removed. Re-fetch the people
          // list (server may have cascaded dependent rows / recomputed stats).
          await get().fetchPeople();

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
                netByPerson:
                  id in netByPerson
                    ? { ...state.netByPerson, [id]: netByPerson[id] }
                    : state.netByPerson,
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
      // Interest Actions (ByajKhata)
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
        const balance = currentBalance(person, personTransactions[personId]);
        if (balance === 0) {
          throw new Error('Nothing to accrue interest on (balance is 0)');
        }

        // Interest grows whichever side holds the debt:
        // balance > 0 → they owe you → debit entry (they owe you more)
        // balance < 0 → you owe them → credit entry (you owe them more)
        const type = balance > 0 ? 'debit' : 'credit';
        const amount = roundMoney(
          (Math.abs(balance) * person.interestRate) / 100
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
                    balance: roundMoney(
                      balance + personTransactionDelta({ type, amount })
                    ),
                    transactionCount: p.transactionCount + 1,
                  }
                : p
            ),
            netByPerson: {
              ...state.netByPerson,
              [personId]: 0 + roundMoney(balance + personTransactionDelta({ type, amount })),
            },
          }),
          false,
          'recomputeInterest/success'
        );

        // server recomputed balances/ledger — re-fetch to converge.
        await refetchAfterWrite(get, personId);

        return transaction;
      },

      // ==========================================
      // Person Transaction Actions
      // ==========================================

      createPersonTransaction: async (
        data: CreatePersonTransactionInput
      ) => {
        const { people, personTransactions, netByPerson } = get();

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
                    balance: roundMoney(
                      p.balance + personTransactionDelta(data)
                    ),
                    transactionCount: p.transactionCount + 1,
                  }
                : p
            ),
            netByPerson: shiftNet(
              state.netByPerson,
              data.personId,
              personTransactionDelta(data)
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

          // server is the source of truth — re-fetch the person's
          // ledger, the person and the people list (balance recomputed).
          await refetchAfterWrite(get, data.personId);

          return txn;
        } catch (error) {
          console.error('[People] Create transaction failed:', error);

          // Rollback to captured pre-action state
          set(
            {
              personTransactions,
              people,
              netByPerson,
              error: getErrorMessage(error),
            } as Partial<PeopleState>,
            false,
            'createPersonTransaction/rollback'
          );

          throw error;
        }
      },

      updatePersonTransaction: async (
        personId: string,
        transactionId: string,
        data: UpdatePersonTransactionInput
      ) => {
        const { people, personTransactions, netByPerson } = get();
        const previous = (personTransactions[personId] || []).find(
          (t) => t.id === transactionId
        );
        if (!previous) {
          throw new Error(`Transaction ${transactionId} not found`);
        }

        // Only defined fields patch the entry (undefined = unchanged).
        const patched: PersonTransaction = {
          ...previous,
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.amount !== undefined ? { amount: data.amount } : {}),
          ...(data.type !== undefined ? { type: data.type } : {}),
          ...(data.date !== undefined ? { date: data.date } : {}),
          ...(data.category !== undefined ? { category: data.category } : {}),
        };
        const balanceShift =
          personTransactionDelta(patched) - personTransactionDelta(previous);

        set(
          (state) => ({
            personTransactions: {
              ...state.personTransactions,
              [personId]: (state.personTransactions[personId] || []).map((t) =>
                t.id === transactionId ? patched : t
              ),
            },
            people: state.people.map((p) =>
              p.id === personId
                ? { ...p, balance: roundMoney(p.balance + balanceShift) }
                : p
            ),
            netByPerson: shiftNet(state.netByPerson, personId, balanceShift),
          }),
          false,
          'updatePersonTransaction/optimistic'
        );

        try {
          const txn = await peopleApi.updateTransaction(transactionId, data);

          set(
            (state) => ({
              personTransactions: {
                ...state.personTransactions,
                [personId]: (state.personTransactions[personId] || []).map(
                  (t) => (t.id === transactionId ? txn : t)
                ),
              },
            }),
            false,
            'updatePersonTransaction/success'
          );

          // Balance is recomputed server-side — converge ledger/person/list.
          await refetchAfterWrite(get, personId);

          return txn;
        } catch (error) {
          console.error('[People] Update transaction failed:', error);

          set(
            {
              personTransactions,
              people,
              netByPerson,
              error: getErrorMessage(error),
            } as Partial<PeopleState>,
            false,
            'updatePersonTransaction/rollback'
          );

          throw error;
        }
      },

      deletePersonTransaction: async (
        personId: string,
        transactionId: string
      ) => {
        const { people, personTransactions, netByPerson } = get();
        const previous = (personTransactions[personId] || []).find(
          (t) => t.id === transactionId
        );

        set(
          (state) => ({
            personTransactions: {
              ...state.personTransactions,
              [personId]: (state.personTransactions[personId] || []).filter(
                (t) => t.id !== transactionId
              ),
            },
            people: previous
              ? state.people.map((p) =>
                  p.id === personId
                    ? {
                        ...p,
                        balance: roundMoney(
                          p.balance - personTransactionDelta(previous)
                        ),
                        transactionCount: Math.max(0, p.transactionCount - 1),
                      }
                    : p
                )
              : state.people,
            netByPerson: previous
              ? shiftNet(
                  state.netByPerson,
                  personId,
                  -personTransactionDelta(previous)
                )
              : state.netByPerson,
          }),
          false,
          'deletePersonTransaction/optimistic'
        );

        try {
          await peopleApi.deleteTransaction(transactionId);

          // Balance is recomputed server-side — converge ledger/person/list.
          await refetchAfterWrite(get, personId);
        } catch (error) {
          console.error('[People] Delete transaction failed:', error);

          set(
            {
              personTransactions,
              people,
              netByPerson,
              error: getErrorMessage(error),
            } as Partial<PeopleState>,
            false,
            'deletePersonTransaction/rollback'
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

      // Net directional value of interest entries (positive = in your
      // favour, i.e. interest they owe you)
      let net = 0;
      for (const t of transactions) {
        if (t.category === 'interest') {
          net += personTransactionDelta(t);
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
