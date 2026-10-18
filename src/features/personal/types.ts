/**
 * Personal Finance Feature Types
 * 
 * Type definitions for personal finance features including transactions,
 * accounts, categories, and related state management.
 * 
 * @module features/personal/types
 */

import { Transaction, Account, Category } from '@/types';

// ==========================================
// State Types
// ==========================================

/**
 * Personal finance feature state
 */
export interface PersonalState {
  transactions: Transaction[];
  accounts: Account[];
  categories: Category[];
  selectedAccount: string | null;
  currentMonth: Date;
  isLoading: boolean;
  error: string | null;
}

// ==========================================
// Filter Types
// ==========================================

/**
 * Transaction filter parameters
 * 
 * @example
 * ```typescript
 * const filters: TransactionFilters = {
 *   type: 'expense',
 *   accountId: '1',
 *   startDate: '2024-01-01',
 *   endDate: '2024-01-31',
 * };
 * ```
 */
export interface TransactionFilters {
  /** Filter by account ID */
  accountId?: string;
  /** Filter by category ID */
  categoryId?: string;
  /** Filter by transaction type */
  type?: 'income' | 'expense';
  /** Filter by start date (ISO format) */
  startDate?: string;
  /** Filter by end date (ISO format) */
  endDate?: string;
}

// ==========================================
// Computed/Display Types
// ==========================================

/**
 * Monthly statistics summary
 */
export interface MonthlyStats {
  /** Total income for the period */
  income: number;
  /** Total expenses for the period */
  expenses: number;
  /** Net balance (income - expenses) */
  balance: number;
}

/**
 * Transaction group for list rendering
 * Used for grouping transactions by date in lists
 */
export interface TransactionGroup {
  /** Date key for the group (YYYY-MM-DD) */
  date: string;
  /** Display label for the group */
  label: string;
  /** Transactions in this group */
  transactions: Transaction[];
  /** Alias for transactions (for compatibility) */
  data: Transaction[];
}

// ==========================================
// DTO Types (Data Transfer Objects)
// ==========================================

/**
 * Input for creating a new transaction
 * 
 * @example
 * ```typescript
 * const input: CreateTransactionInput = {
 *   type: 'expense',
 *   amount: 50.00,
 *   category: 'groceries',
 *   description: 'Weekly shopping',
 *   date: '2024-01-15',
 *   accountId: 'acc-003',
 * };
 * ```
 */
export interface CreateTransactionInput {
  /** Transaction type ('transfer' = one leg of a move between own accounts) */
  type: 'income' | 'expense' | 'transfer';
  /** Transaction amount */
  amount: number;
  /** Category ID; empty for transfer legs */
  category: string;
  /** Transfer legs only */
  transferDirection?: 'in' | 'out';
  transferId?: string;
  /** Optional description */
  description?: string;
  /** Transaction date (ISO format) */
  date: string;
  /** Owning account id */
  accountId: string;
}

/**
 * Input for updating an existing transaction
 * All fields are optional except the ID would be passed separately
 */
export interface UpdateTransactionInput {
  /** Transaction type */
  type?: 'income' | 'expense';
  /** Transaction amount */
  amount?: number;
  /** Category ID or name */
  category?: string;
  /** Transaction description */
  description?: string;
  /** Transaction date (ISO format) */
  date?: string;
  /** Owning account id */
  accountId?: string;
}

/**
 * Input for creating a new account
 *
 * `balance` acts as the opening balance. The displayed balance is then
 * recomputed live as `balance + Σ(income) − Σ(expense)` for matching
 * transactions (see `computeAccountBalance`).
 */
export interface CreateAccountInput {
  /** Account name */
  name: string;
  /** Account type (cash/bank/credit/wallet/investment/other) */
  type: 'cash' | 'bank' | 'credit' | 'wallet' | 'investment' | 'other';
  /** Opening balance */
  balance?: number;
  /** Account color */
  color?: string;
  /** Currency ISO-4217 code. Matches schema `accounts.currency` (default 'USD'). */
  currency?: string;
  /** Credit limit (credit type only). Backed by `accounts.credit_limit` (Phase 3.5c). */
  creditLimit?: number;
}

/**
 * Input for updating an existing account
 */
export interface UpdateAccountInput {
  /** Account name */
  name?: string;
  /** Account type */
  type?: 'cash' | 'bank' | 'credit' | 'wallet' | 'investment' | 'other';
  /** Account color */
  color?: string;
  /** Opening balance */
  balance?: number;
  /** Currency ISO-4217 code. Matches schema `accounts.currency` (default 'USD'). */
  currency?: string;
  /** Credit limit (credit type only). Backed by `accounts.credit_limit` (Phase 3.5c). */
  creditLimit?: number;
  /** Active/inactive toggle */
  isActive?: boolean;
}

// ==========================================
// Category DTOs
// ==========================================

/**
 * Input for creating a new category
 */
export interface CreateCategoryInput {
  /** Category name */
  name: string;
  /** Category type (expense/income/transfer) */
  type: 'expense' | 'income' | 'transfer';
  /** Parent category ID (null for top-level) */
  parentId?: string | null;
  /** Icon name (lucide icon name string) */
  iconName?: string;
  /** Color hex string */
  color?: string;
}

/**
 * Input for updating an existing category
 */
export interface UpdateCategoryInput {
  /** Category name */
  name?: string;
  /** Category type */
  type?: 'expense' | 'income' | 'transfer';
  /** Parent category ID */
  parentId?: string | null;
  /** Icon name */
  iconName?: string;
  /** Color hex string */
  color?: string;
}

// ==========================================
// Re-exports for convenience
// ==========================================

export type { Transaction, Account, Category };

// ==========================================
// Transaction Form Types
// ==========================================

export type {
  TransactionFormType,
  TransactionFormState,
  TransactionFormErrors,
  TransactionFormAction,
  CreateTransferInput,
} from './types/transactionForm';

export { createInitialFormState } from './types/transactionForm';
