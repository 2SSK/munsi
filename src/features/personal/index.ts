/**
 * Personal Finance Feature Module
 * 
 * Central export point for all personal finance functionality including
 * types, hooks, services, API, and utilities.
 * 
 * @module features/personal
 * 
 * @example
 * ```typescript
 * // Import hooks
 * import { useTransactions, useMonthlyTransactions } from '@/features/personal';
 * 
 * // Import API
 * import { personalApi } from '@/features/personal';
 * 
 * // Import utilities
 * import { formatDate, groupTransactionsByDate } from '@/features/personal';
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
// Services (Legacy - prefer using API directly)
// ==========================================
export { transactionService } from './services/transactionService';

// ==========================================
// Utilities
// ==========================================
export * from './utils';

// ==========================================
// Components (Phase 4)
// ==========================================
// export { MonthNavigator } from './components/MonthNavigator';
// export { StatsGrid } from './components/StatsGrid';
// export { TransactionList } from './components/TransactionList';

// ==========================================
// Screens (Phase 4)
// ==========================================
// export { PersonalScreen } from './screens/PersonalScreen';
