/**
 * People Feature Module
 * 
 * Central export point for all people management functionality including
 * types, hooks, API, and utilities.
 * 
 * @module features/people
 * 
 * @example
 * ```typescript
 * // Import hooks
 * import { usePeople, usePerson, usePeopleActions } from '@/features/people';
 * 
 * // Import API
 * import { peopleApi } from '@/features/people';
 * 
 * // Import utilities
 * import { formatPersonName, calculatePersonStats, filterPeople } from '@/features/people';
 * ```
 */

// ==========================================
// Types
// ==========================================
export * from './types';

// ==========================================
// Hooks
// ==========================================
export * from './hooks';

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
  useBalanceAsOfDate,
  useIsLoading,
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

// ==========================================
// Components (Future)
// ==========================================
// export { PersonCard } from './components/PersonCard';
// export { PersonList } from './components/PersonList';

// ==========================================
// Screens (Future)
// ==========================================
// export { PeopleScreen } from './screens/PeopleScreen';
