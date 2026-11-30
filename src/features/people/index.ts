/**
 * People feature public API: types, store, API layer and utilities.
 *
 * @module features/people
 */

// ==========================================
// Types
// ==========================================
export * from './types';


// ==========================================
// State Management (Zustand Store)
// ==========================================
export {
  usePeopleStore,
  useSelectedPerson,
  usePersonStats,
  useSelectedPersonTransactions,
  usePeopleByType,
  useFilteredPeople,
  useTotalBalance,
  useInterestSummary,
  useIsLoading,
  InterestNotice,
  type PeopleState,
} from './stores';

// ==========================================
// API Layer
// ==========================================
export { peopleApi } from './api/peopleApi';
export type { PeopleApi } from './api/peopleApi';

// ==========================================
// Utilities
// ==========================================
export * from './utils';

