/**
 * Business Feature Module
 * 
 * Central export point for all business income tracking functionality including
 * types, hooks, services, API, and utilities.
 * 
 * @module features/business
 * 
 * @example
 * ```typescript
 * // Import hooks
 * import { useBusinesses, useBusiness, useBusinessActions } from '@/features/business';
 * 
 * // Import API
 * import { businessApi } from '@/features/business';
 * 
 * // Import utilities
 * import { formatBusinessName, calculateBusinessStats } from '@/features/business';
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

// ==========================================
// Components (Phase 5)
// ==========================================
// export { BusinessCard } from './components/BusinessCard';
// export { BusinessStats } from './components/BusinessStats';
// export { TransactionList } from './components/TransactionList';

// ==========================================
// Screens (Phase 5)
// ==========================================
// export { BusinessScreen } from './screens/BusinessScreen';
