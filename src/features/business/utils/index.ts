/**
 * Business Finance Utilities
 * 
 * Utility functions for business income tracking operations including
 * formatting, statistics calculation, filtering, and sorting.
 * 
 * @module features/business/utils
 * 
 * @example
 * ```typescript
 * import { 
 *   formatBusinessName, 
 *   calculateBusinessStats, 
 *   filterBusinesses, 
 *   sortBusinesses 
 * } from '@/features/business/utils';
 * 
 * // Format business name
 * const name = formatBusinessName(business);
 * 
 * // Calculate stats
 * const stats = calculateBusinessStats(businesses, transactions);
 * 
 * // Filter and sort
 * const filtered = filterBusinesses(businesses, 'design');
 * const sorted = sortBusinesses(filtered, 'monthlyIncome', 'desc');
 * ```
 */

import { dayStart } from '@/shared/utils/occurredAt';
import i18n from '@/i18n';
import {
  formatCurrency as formatCurrencyShared,
  formatCurrencyCompact as formatCurrencyCompactShared,
} from '@/shared/utils/formatters';
import type {
  Business,
  BusinessWithStats,
  BusinessTransaction,
  BusinessStats,
  SingleBusinessStats,
  BusinessFilters,
  BusinessSortBy,
  SortDirection,
  BusinessTypeGroup,
  IncomeSourceType,
  MonthlyPnL,
} from '../types';

// ==========================================
// Type Label Utilities
// ==========================================

/** Income source types, in display order. Labels live in `incomeTypes.*`. */
export const INCOME_SOURCE_TYPES: readonly IncomeSourceType[] = [
  'salary',
  'business',
  'freelance',
  'investment',
  'rental',
  'other',
];

/**
 * Map of income source types to colors
 */
export const INCOME_TYPE_COLORS: Record<IncomeSourceType, string> = {
  salary: 'blue',
  business: 'purple',
  freelance: 'green',
  investment: 'amber',
  rental: 'cyan',
  other: 'gray',
};

// ==========================================
// Category Utilities (shared categories tree)
// ==========================================

/**
 * Parent rows in the shared categories tree whose children the business form
 * offers (seeded as system rows by migration 012).
 */
export const BUSINESS_EXPENSE_PARENT_ID = '00000000-0000-4000-8000-00000000010a';
export const BUSINESS_INCOME_PARENT_ID = '00000000-0000-4000-8000-000000000301';

/** P&L bucket for expenses that carry no categoryId. */
export const UNCATEGORIZED_KEY = 'uncategorized';

/**
 * Get display label for income source type
 * 
 * @param type - Income source type
 * @returns Human-readable label
 */
export function getTypeLabel(type: IncomeSourceType): string {
  return INCOME_SOURCE_TYPES.includes(type) ? i18n.t(`incomeTypes.${type}`) : type;
}

/**
 * Get color for income source type
 * 
 * @param type - Income source type
 * @returns Tailwind color name
 */
export function getTypeColor(type: IncomeSourceType): string {
  return INCOME_TYPE_COLORS[type] || 'gray';
}

// ==========================================
// Formatting Utilities
// ==========================================

/**
 * Format business name for display
 * Truncates long names and adds ellipsis
 * 
 * @param business - Business object
 * @param maxLength - Maximum length (default: 30)
 * @returns Formatted name string
 * 
 * @example
 * ```typescript
 * formatBusinessName(business); // "Freelance Design"
 * formatBusinessName(business, 15); // "Freelance Desi..."
 * ```
 */
export function formatBusinessName(business: Business, maxLength: number = 30): string {
  if (business.name.length <= maxLength) {
    return business.name;
  }
  return `${business.name.substring(0, maxLength - 3)}...`;
}

/**
 * Format business description for display
 * 
 * @param business - Business object
 * @param maxLength - Maximum length (default: 50)
 * @returns Formatted description or empty string
 */
export function formatBusinessDescription(business: Business, maxLength: number = 50): string {
  if (!business.description) return '';
  if (business.description.length <= maxLength) {
    return business.description;
  }
  return `${business.description.substring(0, maxLength - 3)}...`;
}

/**
 * Format last activity date as relative time, counted in local calendar days.
 *
 * @param dateString - date key or ISO instant; empty for a source with no records
 * @returns Relative time string (e.g., "2 days ago", "3 months ago")
 */
export function formatLastActivity(dateString: string | null | undefined): string {
  if (!dateString) return i18n.t('hisaab.noRecordsYet');
  const diffMs = dayStart(new Date().toISOString()).getTime() - dayStart(dateString).getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return i18n.t('common.today');
  if (diffDays === 1) return i18n.t('common.yesterday');
  if (diffDays < 7) return i18n.t('relativeTime.daysAgo', { count: diffDays });
  if (diffDays < 30) {
    return i18n.t('relativeTime.weeksAgo', { count: Math.floor(diffDays / 7) });
  }
  if (diffDays < 365) {
    return i18n.t('relativeTime.monthsAgo', { count: Math.floor(diffDays / 30) });
  }
  return i18n.t('relativeTime.yearsAgo', { count: Math.floor(diffDays / 365) });
}

/**
 * Format currency amount
 * 
 * @param amount - Amount to format
 * @param currency - Currency code (defaults to the shared formatter's currency)
 * @returns Formatted currency string
 */
export function formatCurrency(amount: number, currency?: string): string {
  return formatCurrencyShared(amount, currency);
}

/**
 * Format currency as compact notation
 * 
 * @param amount - Amount to format
 * @param currency - Currency code (defaults to the shared formatter's currency)
 * @returns Compact formatted string (e.g., "₹1.2K", "₹3.5M")
 */
export function formatCurrencyCompact(amount: number, currency?: string): string {
  return formatCurrencyCompactShared(amount, currency);
}

// ==========================================
// Statistics Utilities
// ==========================================

/**
 * Calculate overall business statistics
 * 
 * @param businesses - Array of businesses
 * @param transactions - Array of all business transactions
 * @returns Aggregated business statistics
 * 
 * @example
 * ```typescript
 * const stats = calculateBusinessStats(businesses, transactions);
 * // { totalIncome: 15000, totalExpenses: 2000, netProfit: 13000, ... }
 * ```
 */
export function calculateBusinessStats(
  businesses: Business[],
  transactions: BusinessTransaction[]
): BusinessStats {
  const activeBusinesses = businesses.filter((b) => b.isActive);
  
  const totalIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  
  const totalExpenses = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  // Calculate income by type
  const incomeByType: Record<IncomeSourceType, number> = {
    salary: 0,
    business: 0,
    freelance: 0,
    investment: 0,
    rental: 0,
    other: 0,
  };

  // Map business IDs to types for quick lookup
  const businessTypeMap = new Map(businesses.map((b) => [b.id, b.type]));

  transactions
    .filter((t) => t.type === 'income')
    .forEach((t) => {
      const type = businessTypeMap.get(t.businessId) || 'other';
      incomeByType[type] += t.amount;
    });

  return {
    totalIncome,
    totalExpenses,
    netProfit: totalIncome - totalExpenses,
    transactionCount: transactions.length,
    activeSourcesCount: activeBusinesses.length,
    averagePerSource: activeBusinesses.length > 0 
      ? totalIncome / activeBusinesses.length 
      : 0,
    incomeByType,
  };
}

/**
 * Calculate statistics for a single business
 * 
 * @param business - Business object
 * @param transactions - Transactions for this business
 * @returns Single business statistics
 */
export function calculateSingleBusinessStats(
  business: Business,
  transactions: BusinessTransaction[]
): SingleBusinessStats {
  const businessTransactions = transactions.filter((t) => t.businessId === business.id);
  
  const totalIncome = businessTransactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  
  const totalExpenses = businessTransactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  // Calculate average monthly income
  const sortedTransactions = [...businessTransactions].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );
  
  let averageMonthly = 0;
  if (sortedTransactions.length >= 2) {
    const firstDate = dayStart(sortedTransactions[0].date);
    const lastDate = dayStart(sortedTransactions[sortedTransactions.length - 1].date);
    const monthsDiff = 
      (lastDate.getFullYear() - firstDate.getFullYear()) * 12 +
      (lastDate.getMonth() - firstDate.getMonth()) + 1;
    averageMonthly = monthsDiff > 0 ? totalIncome / monthsDiff : totalIncome;
  } else {
    averageMonthly = totalIncome;
  }

  // Calculate month-over-month change
  const now = new Date();
  const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);

  const thisMonthIncome = businessTransactions
    .filter((t) => t.type === 'income' && dayStart(t.date) >= thisMonthStart)
    .reduce((sum, t) => sum + t.amount, 0);

  const lastMonthIncome = businessTransactions
    .filter((t) => {
      const date = dayStart(t.date);
      return t.type === 'income' && date >= lastMonthStart && date <= lastMonthEnd;
    })
    .reduce((sum, t) => sum + t.amount, 0);

  let momChange = 0;
  let trend: 'up' | 'down' | 'stable' = 'stable';

  if (lastMonthIncome > 0) {
    momChange = ((thisMonthIncome - lastMonthIncome) / lastMonthIncome) * 100;
    trend = momChange > 5 ? 'up' : momChange < -5 ? 'down' : 'stable';
  } else if (thisMonthIncome > 0) {
    momChange = 100;
    trend = 'up';
  }

  return {
    totalIncome,
    totalExpenses,
    netProfit: totalIncome - totalExpenses,
    transactionCount: businessTransactions.length,
    averageMonthly,
    trend,
    momChange,
  };
}

/**
 * Businesses with their derived stats recomputed from the transaction list.
 *
 * The `businesses` columns are denormalized (the `sync_business_stats` trigger
 * keeps total/count/last-activity current server-side), but the store's copy
 * goes stale after transaction writes, and "this month" income cannot be a
 * stored column at all — it must roll over without a write. Semantics mirror
 * the trigger.
 *
 * @param month - 'YYYY-MM' for monthlyIncome / monthlyExpense / monthlyNet
 */
export function withLiveStats(
  businesses: Business[],
  transactions: BusinessTransaction[],
  month: string
): BusinessWithStats[] {
  type Acc = { monthly: number; monthlyOut: number; total: number; count: number; last: string | null };
  const stats = new Map<string, Acc>();

  for (const txn of transactions) {
    const s = stats.get(txn.businessId) ?? { monthly: 0, monthlyOut: 0, total: 0, count: 0, last: null };
    const inMonth = txn.date.startsWith(month);
    s.count += 1;
    if (txn.type === 'income') {
      s.total += txn.amount;
      if (inMonth) s.monthly += txn.amount;
    } else if (inMonth) {
      s.monthlyOut += txn.amount;
    }
    if (!s.last || txn.date > s.last) s.last = txn.date;
    stats.set(txn.businessId, s);
  }

  const round = (n: number) => Math.round(n * 100) / 100;

  return businesses.map((b) => {
    const s = stats.get(b.id);
    const monthlyIncome = round(s?.monthly ?? 0);
    const monthlyExpense = round(s?.monthlyOut ?? 0);
    return {
      ...b,
      monthlyIncome,
      monthlyExpense,
      monthlyNet: round(monthlyIncome - monthlyExpense),
      totalIncome: round(s?.total ?? 0),
      transactionCount: s?.count ?? 0,
      lastActivity: s?.last?.slice(0, 10) ?? b.lastActivity,
    };
  });
}

// ==========================================
// Profit & Loss
// ==========================================

/**
 * Monthly profit & loss for a business.
 * Income − expenses grouped by expense category (uncategorized → 'other').
 *
 * @param businessId - Business to compute P&L for
 * @param transactions - All business transactions (will be filtered)
 * @param month - Target month key 'YYYY-MM' (defaults to current month)
 */
export function calculateMonthlyPnL(
  businessId: string,
  transactions: BusinessTransaction[],
  month?: string
): MonthlyPnL {
  const target = month || (() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  })();

  const [yearStr, monthStr] = target.split('-');
  const year = Number(yearStr);
  const monthIdx = Number(monthStr) - 1; // 0-indexed

  const monthStart = new Date(year, monthIdx, 1);
  const monthEnd = new Date(year, monthIdx + 1, 0, 23, 59, 59, 999);

  let income = 0;
  let expenses = 0;
  const byCategory: Record<string, number> = {};

  for (const txn of transactions) {
    if (txn.businessId !== businessId) continue;

    const d = dayStart(txn.date);
    if (d < monthStart || d > monthEnd) continue;

    if (txn.type === 'income') {
      income += txn.amount;
    } else {
      expenses += txn.amount;
      const cat = txn.categoryId ?? UNCATEGORIZED_KEY;
      byCategory[cat] = (byCategory[cat] || 0) + txn.amount;
    }
  }

  return {
    businessId,
    month: target,
    income: Math.round(income * 100) / 100,
    expenses: Math.round(expenses * 100) / 100,
    net: Math.round((income - expenses) * 100) / 100,
    byCategory,
  };
}

// ==========================================
// Filtering Utilities
// ==========================================

/**
 * Filter businesses by search query
 * 
 * @param businesses - Array of businesses
 * @param query - Search query
 * @returns Filtered businesses
 */
export function filterBusinesses(businesses: Business[], query: string): Business[] {
  if (!query.trim()) return businesses;
  
  const searchLower = query.toLowerCase().trim();
  
  return businesses.filter(
    (b) =>
      b.name.toLowerCase().includes(searchLower) ||
      b.description?.toLowerCase().includes(searchLower) ||
      getTypeLabel(b.type).toLowerCase().includes(searchLower)
  );
}

/**
 * Filter businesses by type
 * 
 * @param businesses - Array of businesses
 * @param type - Income source type
 * @returns Filtered businesses
 */
export function filterByType(businesses: Business[], type: IncomeSourceType): Business[] {
  return businesses.filter((b) => b.type === type);
}

/**
 * Filter businesses by active status
 * 
 * @param businesses - Array of businesses
 * @param isActive - Active status
 * @returns Filtered businesses
 */
export function filterByActiveStatus(businesses: Business[], isActive: boolean): Business[] {
  return businesses.filter((b) => b.isActive === isActive);
}

/**
 * Apply multiple filters to businesses
 * 
 * @param businesses - Array of businesses
 * @param filters - Filter options
 * @returns Filtered businesses
 */
export function applyBusinessFilters(
  businesses: Business[],
  filters: BusinessFilters
): Business[] {
  let result = [...businesses];

  if (filters.type) {
    result = filterByType(result, filters.type);
  }

  if (filters.isActive !== undefined) {
    result = filterByActiveStatus(result, filters.isActive);
  }

  if (filters.search) {
    result = filterBusinesses(result, filters.search);
  }

  return result;
}

// ==========================================
// Sorting Utilities
// ==========================================

/**
 * Sort businesses by specified field
 * 
 * @param businesses - Array of businesses
 * @param sortBy - Field to sort by
 * @param direction - Sort direction (default: 'desc')
 * @returns Sorted businesses
 * 
 * @example
 * ```typescript
 * const sorted = sortBusinesses(businesses, 'monthlyIncome', 'desc');
 * ```
 */
export function sortBusinesses(
  businesses: Business[],
  sortBy: BusinessSortBy,
  direction: SortDirection = 'desc'
): Business[] {
  const sorted = [...businesses];

  sorted.sort((a, b) => {
    let comparison = 0;

    switch (sortBy) {
      case 'name':
        comparison = a.name.localeCompare(b.name);
        break;
      case 'type':
        comparison = a.type.localeCompare(b.type);
        break;
      case 'monthlyIncome':
        comparison = a.monthlyIncome - b.monthlyIncome;
        break;
      case 'totalIncome':
        comparison = a.totalIncome - b.totalIncome;
        break;
      case 'lastActivity':
        comparison = new Date(a.lastActivity).getTime() - new Date(b.lastActivity).getTime();
        break;
      case 'createdAt':
        comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        break;
      default:
        comparison = 0;
    }

    return direction === 'desc' ? -comparison : comparison;
  });

  return sorted;
}

// ==========================================
// Grouping Utilities
// ==========================================

/**
 * Group businesses by income type
 * 
 * @param businesses - Array of businesses
 * @returns Array of business type groups
 */
export function groupBusinessesByType(businesses: Business[]): BusinessTypeGroup[] {
  const groups = new Map<IncomeSourceType, Business[]>();

  // Initialize all types
  const types: IncomeSourceType[] = ['salary', 'business', 'freelance', 'investment', 'rental', 'other'];
  types.forEach((type) => groups.set(type, []));

  // Group businesses
  businesses.forEach((b) => {
    const existing = groups.get(b.type) || [];
    groups.set(b.type, [...existing, b]);
  });

  // Convert to array with totals
  return types
    .filter((type) => (groups.get(type) || []).length > 0)
    .map((type) => {
      const typeBusinesses = groups.get(type) || [];
      return {
        type,
        label: getTypeLabel(type),
        businesses: typeBusinesses,
        totalIncome: typeBusinesses.reduce((sum, b) => sum + b.totalIncome, 0),
      };
    });
}

/**
 * Group transactions by date
 * 
 * @param transactions - Array of transactions
 * @returns Map of date strings to transactions
 */
export function groupTransactionsByDate(
  transactions: BusinessTransaction[]
): Map<string, BusinessTransaction[]> {
  const groups = new Map<string, BusinessTransaction[]>();

  const sorted = [...transactions].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  sorted.forEach((t) => {
    const existing = groups.get(t.date) || [];
    groups.set(t.date, [...existing, t]);
  });

  return groups;
}

// ==========================================
// Validation Utilities
// ==========================================

/**
 * Validate business input data
 * 
 * @param data - Business input data
 * @returns Object with isValid flag and errors array
 */
export function validateBusinessInput(data: { name: string; type: IncomeSourceType }): {
  isValid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!data.name || data.name.trim().length === 0) {
    errors.push('Business name is required');
  }

  if (data.name && data.name.length > 100) {
    errors.push('Business name must be less than 100 characters');
  }

  const validTypes: IncomeSourceType[] = ['salary', 'business', 'freelance', 'investment', 'rental', 'other'];
  if (!validTypes.includes(data.type)) {
    errors.push('Invalid business type');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate transaction input data
 * 
 * @param data - Transaction input data
 * @returns Object with isValid flag and errors array
 */
export function validateTransactionInput(data: {
  businessId: string;
  description: string;
  amount: number;
  type: 'income' | 'expense';
  date: string;
}): {
  isValid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!data.businessId) {
    errors.push('Business ID is required');
  }

  if (!data.description || data.description.trim().length === 0) {
    errors.push('Description is required');
  }

  if (data.amount <= 0) {
    errors.push('Amount must be greater than 0');
  }

  if (!['income', 'expense'].includes(data.type)) {
    errors.push('Invalid transaction type');
  }

  if (!data.date || isNaN(new Date(data.date).getTime())) {
    errors.push('Valid date is required');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}
