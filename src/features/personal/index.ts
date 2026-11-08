/**
 * Personal finance feature public API: types, hooks, store, API layer,
 * category constants and utilities.
 *
 * @module features/personal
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
  usePersonalStore,
  useMonthlyTransactions as useStoreMonthlyTransactions,
  useMonthlyStats as useStoreMonthlyStats,
  useMonthlyStatsFor as useStoreMonthlyStatsFor,
  useCategoryBreakdown as useStoreCategoryBreakdown,
  useTopPayees as useStoreTopPayees,
  useAccountsWithBalances as useStoreAccountsWithBalances,
  useFilteredTransactions as useStoreFilteredTransactions,
  useIsLoading,
  useComputedBalance,
  useAccountBalanceMap,
  type PersonalState,
  type CategoryWithIcon,
} from './stores';

// ==========================================
// API Layer
// ==========================================
export { personalApi } from './api';
export type { PersonalApi, TransactionApi, AccountApi, CategoryApi } from './api';

// ==========================================
// Category Constants (icon registry + color palette)
// ==========================================
export {
  CATEGORY_ICON_COMPONENTS,
  CATEGORY_ICON_OPTIONS,
  DEFAULT_CATEGORY_ICON,
  resolveCategoryIcon,
} from './constants/categoryIcons';

export {
  CATEGORY_COLORS,
  DEFAULT_CATEGORY_COLOR,
  normalizeCategoryColor,
} from './constants/categoryColors';


// ==========================================
// Utilities
// ==========================================
export * from './utils';

