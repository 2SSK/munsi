/**
 * People Hooks
 * 
 * React hooks for managing people state and operations.
 * 
 * @module features/people/hooks
 */

// People list hook
export { usePeople } from './usePeople';

// Single person hook
export { usePerson } from './usePerson';

// Person transactions hook
export {
  usePersonTransactions,
  type UsePersonTransactionsReturn,
} from './usePersonTransactions';

// People CRUD actions hook
export { usePeopleActions } from './usePeopleActions';
