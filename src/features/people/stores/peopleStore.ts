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
  PersonFilters,
  PersonStats,
  PeopleByType,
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
          // Success - person already removed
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
