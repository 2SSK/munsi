/**
 * Business Feature Types
 * 
 * Type definitions for business income tracking features including
 * income sources, business transactions, and related state management.
 * 
 * @module features/business/types
 */

// ==========================================
// Core Domain Types
// ==========================================

/**
 * Type of income source
 */
export type IncomeSourceType = 'salary' | 'business' | 'freelance' | 'investment' | 'rental' | 'other';

/**
 * Business/Income Source
 * 
 * Represents a source of income that can be tracked.
 * 
 * @example
 * ```typescript
 * const business: Business = {
 *   id: 'biz_1',
 *   name: 'Freelance Design',
 *   type: 'freelance',
 *   description: 'UI/UX design services',
 *   monthlyIncome: 3500,
 *   totalIncome: 42000,
 *   transactionCount: 24,
 *   lastActivity: '2024-01-15',
 *   createdAt: '2023-01-01',
 *   isActive: true,
 * };
 * ```
 */
export interface Business {
  /** Unique identifier */
  id: string;
  /** Business/income source name */
  name: string;
  /** Type of income source */
  type: IncomeSourceType;
  /** Optional description */
  description?: string;
  /** Average monthly income */
  monthlyIncome: number;
  /** Total income from this source */
  totalIncome: number;
  /** Number of transactions */
  transactionCount: number;
  /** Date of last transaction (ISO format) */
  lastActivity: string;
  /** Creation date (ISO format) */
  createdAt: string;
  /** Whether the source is active */
  isActive: boolean;
}

/**
 * Business with this month's live cash-flow figures (see `withLiveStats`).
 */
export interface BusinessWithStats extends Business {
  /** Expenses recorded this month */
  monthlyExpense: number;
  /** This month's income − expenses */
  monthlyNet: number;
}

/**
 * Business Transaction
 * 
 * A transaction associated with a business/income source.
 */
export interface BusinessTransaction {
  /** Unique identifier */
  id: string;
  /** Associated business/source ID */
  businessId: string;
  /** Transaction description */
  description: string;
  /** Transaction amount */
  amount: number;
  /** Transaction type (income or expense) */
  type: 'income' | 'expense';
  /** Local calendar day ('YYYY-MM-DD') of `occurredAt` */
  date: string;
  /** Full occurred_at instant */
  occurredAt?: string;
  /** Shared categories tree reference (id from the category feature) */
  categoryId?: string;
  /** Optional notes */
  notes?: string;
  /** Creation timestamp */
  createdAt: string;
}

// ==========================================
// Input/DTO Types
// ==========================================

/**
 * Input for creating a new business/income source
 * 
 * @example
 * ```typescript
 * const input: CreateBusinessInput = {
 *   name: 'Consulting Business',
 *   type: 'business',
 *   description: 'IT consulting services',
 *   monthlyIncome: 5000,
 * };
 * ```
 */
export interface CreateBusinessInput {
  /** Business/income source name */
  name: string;
  /** Type of income source */
  type: IncomeSourceType;
  /** Optional description */
  description?: string;
  /** Expected monthly income */
  monthlyIncome?: number;
}

/**
 * Input for updating an existing business/income source
 * All fields are optional except the ID would be passed separately
 */
export interface UpdateBusinessInput {
  /** Business/income source name */
  name?: string;
  /** Type of income source */
  type?: IncomeSourceType;
  /** Description */
  description?: string;
  /** Expected monthly income */
  monthlyIncome?: number;
  /** Whether the source is active */
  isActive?: boolean;
}

/**
 * Input for creating a business transaction
 */
export interface CreateBusinessTransactionInput {
  /** Associated business/source ID */
  businessId: string;
  /** Transaction description */
  description: string;
  /** Transaction amount */
  amount: number;
  /** Transaction type */
  type: 'income' | 'expense';
  /** Transaction date (ISO format) */
  date: string;
  /** Shared categories tree reference (id from the category feature) */
  categoryId?: string;
  /** Optional notes */
  notes?: string;
}

/**
 * Input for updating a business transaction
 */
export interface UpdateBusinessTransactionInput {
  /** Transaction description */
  description?: string;
  /** Transaction amount */
  amount?: number;
  /** Transaction type */
  type?: 'income' | 'expense';
  /** Transaction date (ISO format) */
  date?: string;
  /** Shared categories tree reference (id from the category feature) */
  categoryId?: string;
  /** Optional notes */
  notes?: string;
}

// ==========================================
// Filter Types
// ==========================================

/**
 * Business filter parameters
 * 
 * @example
 * ```typescript
 * const filters: BusinessFilters = {
 *   type: 'freelance',
 *   isActive: true,
 *   search: 'design',
 * };
 * ```
 */
export interface BusinessFilters {
  /** Filter by income source type */
  type?: IncomeSourceType;
  /** Filter by active status */
  isActive?: boolean;
  /** Search query for name/description */
  search?: string;
}

/**
 * Business transaction filter parameters
 */
export interface BusinessTransactionFilters {
  /** Filter by business/source ID */
  businessId?: string;
  /** Filter by transaction type */
  type?: 'income' | 'expense';
  /** Filter by start date (ISO format) */
  startDate?: string;
  /** Filter by end date (ISO format) */
  endDate?: string;
}

// ==========================================
// Statistics Types
// ==========================================

/**
 * Business statistics summary
 * 
 * @example
 * ```typescript
 * const stats: BusinessStats = {
 *   totalIncome: 15000,
 *   totalExpenses: 2000,
 *   netProfit: 13000,
 *   transactionCount: 45,
 *   activeSourcesCount: 3,
 *   averagePerSource: 5000,
 *   incomeByType: { freelance: 10000, investment: 5000 },
 * };
 * ```
 */
export interface BusinessStats {
  /** Total income across all sources */
  totalIncome: number;
  /** Total expenses across all sources */
  totalExpenses: number;
  /** Net profit (income - expenses) */
  netProfit: number;
  /** Total transaction count */
  transactionCount: number;
  /** Number of active income sources */
  activeSourcesCount: number;
  /** Average income per source */
  averagePerSource: number;
  /** Income breakdown by source type */
  incomeByType: Record<IncomeSourceType, number>;
}

/**
 * Statistics for a single business/income source
 */
export interface SingleBusinessStats {
  /** Total income for this source */
  totalIncome: number;
  /** Total expenses for this source */
  totalExpenses: number;
  /** Net profit for this source */
  netProfit: number;
  /** Transaction count */
  transactionCount: number;
  /** Average monthly income */
  averageMonthly: number;
  /** Income trend (comparing last 2 months) */
  trend: 'up' | 'down' | 'stable';
  /** Month over month change percentage */
  momChange: number;
}

// ==========================================
// Sort Types
// ==========================================

/**
 * Sort options for businesses
 */
export type BusinessSortBy = 'name' | 'type' | 'monthlyIncome' | 'totalIncome' | 'lastActivity' | 'createdAt';

/**
 * Sort direction
 */
export type SortDirection = 'asc' | 'desc';

/**
 * Sort configuration
 */
export interface BusinessSortConfig {
  sortBy: BusinessSortBy;
  direction: SortDirection;
}

// ==========================================
// State Types
// ==========================================

/**
 * Business feature state for Zustand store
 */
export interface BusinessState {
  // Data
  businesses: Business[];
  transactions: BusinessTransaction[];
  selectedBusinessId: string | null;

  // Loading states
  isLoading: boolean;
  isLoadingBusinesses: boolean;
  isLoadingTransactions: boolean;
  error: string | null;

  // Actions
  fetchBusinesses: (filters?: BusinessFilters) => Promise<void>;
  fetchTransactions: (businessId?: string) => Promise<void>;
  fetchAll: () => Promise<void>;
  
  createBusiness: (data: CreateBusinessInput) => Promise<Business>;
  updateBusiness: (id: string, data: UpdateBusinessInput) => Promise<Business>;
  deleteBusiness: (id: string) => Promise<void>;
  
  createTransaction: (data: CreateBusinessTransactionInput) => Promise<BusinessTransaction>;
  updateTransaction: (id: string, data: UpdateBusinessTransactionInput) => Promise<BusinessTransaction>;
  deleteTransaction: (id: string) => Promise<void>;
  
  setSelectedBusiness: (id: string | null) => void;
  reset: () => void;
  setError: (error: string | null) => void;
}

// ==========================================
// Grouped Display Types
// ==========================================

/**
 * Business group for list rendering by type
 */
export interface BusinessTypeGroup {
  /** Type key */
  type: IncomeSourceType;
  /** Display label for the group */
  label: string;
  /** Businesses in this group */
  businesses: Business[];
  /** Total income for this type */
  totalIncome: number;
}

// ==========================================
// Profit & Loss Types
// ==========================================

/**
 * Monthly profit & loss for a single business.
 * The money metric: income − expenses grouped by expense category.
 */
export interface MonthlyPnL {
  /** Business ID the P&L covers */
  businessId: string;
  /** Month key (YYYY-MM) */
  month: string;
  /** Total income for the month */
  income: number;
  /** Total expenses for the month */
  expenses: number;
  /** Net = income − expenses */
  net: number;
  /** Expense breakdown by category (uncategorized -> 'other') */
  byCategory: Record<string, number>;
}
