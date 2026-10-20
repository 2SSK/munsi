/**
 * Business feature public API: types, store, API layer and utilities.
 *
 * @module features/business
 */

// ==========================================
// Types
// ==========================================
export * from './types';


// ==========================================
// State Management (Zustand Store)
// ==========================================
export {
  useBusinessStore,
  useSelectedBusiness,
  useSelectedBusinessStats,
  useBusinessStats,
  useBusinessTransactions,
  useBusinessMonthlyPnL,
  useBusinessesWithStats,
  useActiveBusinesses,
  useIsLoading,
  type BusinessState,
} from './stores';

// ==========================================
// API Layer
// ==========================================
export { businessApi } from './api';
export type { BusinessApi, BusinessEndpoints, TransactionEndpoints } from './api';

// ==========================================
// Utilities
// ==========================================
export * from './utils';

