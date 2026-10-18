/**
 * @deprecated Import types from feature modules or @shared/types instead
 * This barrel is maintained for backward compatibility during architecture migration.
 * 
 * Migration guide:
 * ```
 * // Old:
 * import { Transaction, Account } from '@/types';
 * 
 * // New (recommended):
 * import { Transaction } from '@/features/personal/types';
 * import { ApiResponse } from '@/shared/types';
 * ```
 */

// ==================== Shared Types ====================
// Import shared types when they are migrated
// export * from '@/shared/types';

// ==================== Transaction Types ====================

export interface Transaction {
  id: string;
  description: string;
  amount: number;
  /** 'transfer' rows are one leg of a move between the user's own accounts. */
  type: 'income' | 'expense' | 'transfer';
  /** Transfer legs only: money leaving ('out') or arriving ('in') here. */
  transferDirection?: 'in' | 'out';
  /** Transfer legs only: shared by both legs of one transfer. */
  transferId?: string;
  category: string;
  /** Owning account (FK `transactions.account_id`). Identity for balances/filters. */
  accountId: string;
  /** Account display name (denormalized from the join; never used for matching). */
  account: string;
  date: string; // ISO date string (YYYY-MM-DD)
}

// ==================== Account Types ====================

/**
 * Account types matching the DB CHECK constraint:
 * ('cash','bank','credit','wallet','investment','other')
 *
 * @note `investment` and `other` are added for DB parity.
 */
export type AccountType = 'cash' | 'bank' | 'credit' | 'wallet' | 'investment' | 'other';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  /** Opening balance (set at creation; used as base for live recompute). */
  balance: number;
  pending?: number;
  color?: string;
  /** Currency ISO-4217 code. Matches schema `accounts.currency` (default 'USD'). */
  currency?: string;
  /** Credit limit for credit-type cards. Backed by `accounts.credit_limit` (Phase 3.5c). */
  creditLimit?: number;
  /** Account active/inactive toggle. Matches schema `accounts.is_active` (default true). */
  isActive?: boolean;
}

// ==================== Category Types ====================

export interface Category {
  id: string;
  name: string;
  icon: string; // Icon name from lucide-react-native
  color: string; // Tailwind color class
}

// ==================== Transfer Types ====================

export interface Transfer {
  id: string;
  from: string;
  to: string;
  amount: number;
  date: string;
  person: string | null;
}

// ==================== People Types ====================

export interface Person {
  id: string;
  name: string;
  note?: string;
  balance: number; // positive = they owe you, negative = you owe them
  transactionCount: number;
  interestRate?: number; // monthly % rate (ByajKhata pattern)
  phone?: string; // people.phone (migration 013)
}

export interface PersonTransaction {
  id: string;
  personId: string;
  description: string;
  amount: number;
  type: 'credit' | 'debit'; // credit = they gave you, debit = you gave them
  date: string;
  category?: 'principal' | 'interest'; // mock-only; Supabase column TBD
}

// ==================== Income Source Types ====================

export type IncomeSourceType = 'salary' | 'business' | 'freelance' | 'investment' | 'other';

export interface IncomeSource {
  id: string;
  name: string;
  type: IncomeSourceType;
  monthlyIncome: number;
  lastActivity: string;
}

export interface SourceTransaction {
  id: string;
  sourceId: string;
  description: string;
  amount: number;
  type: 'income' | 'expense';
  date: string;
}

// ==================== Grouped Transactions ====================

export interface GroupedTransactions {
  date: string;
  label: string;
  transactions: Transaction[];
}

// ==================== Business Stats ====================

export interface BusinessStats {
  income: number;
  expenses: number;
  netProfit: number;
}

// ==================== Category Spending ====================

export interface CategorySpending {
  category: string;
  amount: number;
  percent: number;
}

// ==================== Settings Types ====================

export type SettingsView = 'main' | 'configuration' | 'accounts' | 'passcode' | 'backup' | 'feedback' | 'help';

// ==================== Tab Types ====================

export type TabId = 'personal' | 'people' | 'business' | 'settings';
