/**
 * Personal Finance Utilities
 * 
 * Utility functions for personal finance operations including date formatting,
 * transaction grouping, calculations, and data transformations.
 * 
 * @module features/personal/utils
 * 
 * @example
 * ```typescript
 * import { formatDate, groupTransactionsByDate, calculateStats } from '@/features/personal/utils';
 * 
 * // Format dates
 * const display = formatDate('2024-01-15'); // "Jan 15, 2024"
 * 
 * // Group transactions
 * const grouped = groupTransactionsByDate(transactions);
 * 
 * // Calculate stats
 * const stats = calculateStats(transactions);
 * ```
 */

import { formatCurrency, formatCurrencyCompact } from '@/shared/utils/formatters';
import type { Transaction, TransactionGroup, MonthlyStats } from '../types';
import type { Account } from '@/types';

// ==========================================
// Date Utilities
// ==========================================

/**
 * Format a date string to display format
 * 
 * @param dateString - ISO date string (YYYY-MM-DD)
 * @param format - Format style ('short' | 'medium' | 'long')
 * @returns Formatted date string
 * 
 * @example
 * ```typescript
 * formatDate('2024-01-15', 'short');  // "Jan 15"
 * formatDate('2024-01-15', 'medium'); // "Jan 15, 2024"
 * formatDate('2024-01-15', 'long');   // "January 15, 2024"
 * ```
 */
export function formatDate(
  dateString: string,
  format: 'short' | 'medium' | 'long' = 'medium'
): string {
  const date = new Date(dateString);
  
  const optionsMap: Record<'short' | 'medium' | 'long', Intl.DateTimeFormatOptions> = {
    short: { month: 'short', day: 'numeric' },
    medium: { month: 'short', day: 'numeric', year: 'numeric' },
    long: { month: 'long', day: 'numeric', year: 'numeric' },
  };
  
  return new Intl.DateTimeFormat('en-US', optionsMap[format]).format(date);
}

/**
 * Format a date to relative string (Today, Yesterday, etc.)
 * 
 * @param dateString - ISO date string (YYYY-MM-DD)
 * @returns Relative date string or formatted date
 * 
 * @example
 * ```typescript
 * formatRelativeDate('2024-01-17'); // "Today" (if today is 2024-01-17)
 * formatRelativeDate('2024-01-16'); // "Yesterday" (if today is 2024-01-17)
 * formatRelativeDate('2024-01-15'); // "Jan 15" (if more than 2 days ago)
 * ```
 */
export function formatRelativeDate(dateString: string): string {
  const date = new Date(dateString);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  
  // Reset time for comparison
  date.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  yesterday.setHours(0, 0, 0, 0);
  
  if (date.getTime() === today.getTime()) {
    return 'Today';
  }
  
  if (date.getTime() === yesterday.getTime()) {
    return 'Yesterday';
  }
  
  return formatDate(dateString, 'short');
}

/**
 * Format month and year
 * 
 * @param date - Date object
 * @param format - Format style ('short' | 'long')
 * @returns Formatted month string
 * 
 * @example
 * ```typescript
 * formatMonth(new Date('2024-01-15'), 'short'); // "Jan 2024"
 * formatMonth(new Date('2024-01-15'), 'long');  // "January 2024"
 * ```
 */
export function formatMonth(
  date: Date,
  format: 'short' | 'long' = 'long'
): string {
  const options: Intl.DateTimeFormatOptions = {
    month: format === 'short' ? 'short' : 'long',
    year: 'numeric',
  };
  
  return new Intl.DateTimeFormat('en-US', options).format(date);
}

/**
 * Check if a date is today
 * 
 * @param dateString - ISO date string
 * @returns True if date is today
 */
export function isToday(dateString: string): boolean {
  const date = new Date(dateString);
  const today = new Date();
  
  return (
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear()
  );
}

/**
 * Check if a date is in the current month
 * 
 * @param dateString - ISO date string
 * @returns True if date is in current month
 */
export function isCurrentMonth(dateString: string): boolean {
  const date = new Date(dateString);
  const today = new Date();
  
  return (
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear()
  );
}

/**
 * Get month boundaries for a given date
 * 
 * @param date - Date object
 * @returns Object with start and end dates of the month
 */
export function getMonthBoundaries(date: Date): { start: Date; end: Date } {
  const start = new Date(date.getFullYear(), date.getMonth(), 1);
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  
  return { start, end };
}

// ==========================================
// Amount Utilities
// ==========================================

/**
 * Format amount with currency symbol
 * 
 * @param amount - Amount to format
 * @param currency - Currency code (defaults to the shared formatter's currency)
 * @param showSign - Whether to show +/- sign
 * @returns Formatted amount string
 * 
 * @example
 * ```typescript
 * formatAmount(1234.56);              // "₹1,234.56"
 * formatAmount(1234.56, 'EUR');       // "€1,234.56"
 * formatAmount(1234.56, 'INR', true); // "+₹1,234.56"
 * ```
 */
export function formatAmount(
  amount: number,
  currency?: string,
  showSign: boolean = false
): string {
  const formatted = formatCurrency(Math.abs(amount), currency);
  
  if (showSign && amount !== 0) {
    return amount > 0 ? `+${formatted}` : `-${formatted}`;
  }
  
  return formatted;
}

/**
 * Format amount as compact notation
 * 
 * @param amount - Amount to format
 * @param currency - Currency code (defaults to the shared formatter's currency)
 * @returns Compact formatted amount
 * 
 * @example
 * ```typescript
 * formatAmountCompact(1234);    // "₹1.2K"
 * formatAmountCompact(1234567); // "₹1.2M"
 * ```
 */
export function formatAmountCompact(amount: number, currency?: string): string {
  return formatCurrencyCompact(amount, currency);
}

// ==========================================
// Transaction Grouping
// ==========================================

/**
 * Group transactions by date
 * 
 * Groups transactions by their date and creates display labels.
 * Sorts by date in descending order (newest first).
 * 
 * @param transactions - Array of transactions
 * @returns Array of transaction groups
 * 
 * @example
 * ```typescript
 * const grouped = groupTransactionsByDate(transactions);
 * // [
 * //   { date: '2024-01-17', label: 'Today', transactions: [...], data: [...] },
 * //   { date: '2024-01-16', label: 'Yesterday', transactions: [...], data: [...] },
 * //   { date: '2024-01-15', label: 'Jan 15', transactions: [...], data: [...] }
 * // ]
 * ```
 */
export function groupTransactionsByDate(
  transactions: Transaction[]
): TransactionGroup[] {
  // Sort transactions by date (newest first)
  const sorted = [...transactions].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );
  
  // Group by date
  const groups = new Map<string, Transaction[]>();
  
  for (const transaction of sorted) {
    const date = transaction.date;
    const existing = groups.get(date) || [];
    groups.set(date, [...existing, transaction]);
  }
  
  // Convert to TransactionGroup array
  return Array.from(groups.entries()).map(([date, txns]) => ({
    date,
    label: formatRelativeDate(date),
    transactions: txns,
    data: txns, // Alias for compatibility
  }));
}

/**
 * Group transactions by month
 * 
 * @param transactions - Array of transactions
 * @returns Map of month keys to transactions
 * 
 * @example
 * ```typescript
 * const byMonth = groupTransactionsByMonth(transactions);
 * // Map {
 * //   '2024-01' => [...transactions from January 2024],
 * //   '2024-02' => [...transactions from February 2024]
 * // }
 * ```
 */
export function groupTransactionsByMonth(
  transactions: Transaction[]
): Map<string, Transaction[]> {
  const groups = new Map<string, Transaction[]>();
  
  for (const transaction of transactions) {
    const date = new Date(transaction.date);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const existing = groups.get(key) || [];
    groups.set(key, [...existing, transaction]);
  }
  
  return groups;
}

/**
 * Group transactions by category
 * 
 * @param transactions - Array of transactions
 * @returns Map of category IDs to transactions
 */
export function groupTransactionsByCategory(
  transactions: Transaction[]
): Map<string, Transaction[]> {
  const groups = new Map<string, Transaction[]>();
  
  for (const transaction of transactions) {
    const category = transaction.category;
    const existing = groups.get(category) || [];
    groups.set(category, [...existing, transaction]);
  }
  
  return groups;
}

// ==========================================
// Statistics & Calculations
// ==========================================

/**
 * Calculate statistics from transactions
 * 
 * @param transactions - Array of transactions
 * @returns Monthly statistics
 * 
 * @example
 * ```typescript
 * const stats = calculateStats(transactions);
 * // { income: 5000, expenses: 3000, balance: 2000 }
 * ```
 */
export function calculateStats(transactions: Transaction[]): MonthlyStats {
  const income = transactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  
  const expenses = transactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
  
  return {
    income,
    expenses,
    balance: income - expenses,
  };
}

/**
 * Calculate monthly statistics
 * 
 * @param transactions - Array of all transactions
 * @param month - Target month date
 * @returns Monthly statistics
 * 
 * @example
 * ```typescript
 * const stats = calculateMonthlyStats(transactions, new Date('2024-01-15'));
 * ```
 */
export function calculateMonthlyStats(
  transactions: Transaction[],
  month: Date
): MonthlyStats {
  const { start, end } = getMonthBoundaries(month);
  
  const monthTransactions = transactions.filter(t => {
    const date = new Date(t.date);
    return date >= start && date <= end;
  });
  
  return calculateStats(monthTransactions);
}

/**
 * Calculate category breakdown
 * 
 * @param transactions - Array of transactions
 * @returns Map of category to total amount
 * 
 * @example
 * ```typescript
 * const breakdown = calculateCategoryBreakdown(transactions);
 * // Map { 'food' => 150.50, 'transport' => 50.00, ... }
 * ```
 */
export function calculateCategoryBreakdown(
  transactions: Transaction[]
): Map<string, number> {
  const breakdown = new Map<string, number>();
  
  for (const transaction of transactions) {
    const category = transaction.category;
    const current = breakdown.get(category) || 0;
    breakdown.set(category, current + transaction.amount);
  }
  
  return breakdown;
}

/**
 * Get top categories by spending
 * 
 * @param transactions - Array of transactions
 * @param limit - Maximum number of categories to return
 * @returns Array of [category, amount] tuples sorted by amount
 * 
 * @example
 * ```typescript
 * const top = getTopCategories(transactions, 5);
 * // [['food', 500], ['transport', 200], ['entertainment', 150], ...]
 * ```
 */
export function getTopCategories(
  transactions: Transaction[],
  limit: number = 5
): Array<[string, number]> {
  const breakdown = calculateCategoryBreakdown(
    transactions.filter(t => t.type === 'expense')
  );
  
  return Array.from(breakdown.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
}

/**
 * A single top-payee entry for the Stats screen.
 */
export interface TopPayee {
  /** Merchant/payee label (transaction description in mock mode). */
  payee: string;
  /** Total spent at this payee (expenses only). */
  amount: number;
  /** Number of transactions at this payee. */
  count: number;
}

/**
 * Compute the top payees (merchants) by expense amount.
 *
 * The app-level `Transaction` type has no `payee` field yet (the Supabase
 * `transactions.payee` column will be threaded through in the DB phase), so
 * the mock data carries the merchant in `description` — e.g. "Whole Foods
 * Market". This treats expense `description` as the payee label.
 *
 * @param transactions - Array of transactions (any mix of income/expense)
 * @param limit - Maximum number of payees to return
 * @returns Top payees sorted by total spend, descending
 *
 * @example
 * ```typescript
 * const top = getTopPayees(transactions, 4);
 * // [{ payee: 'Whole Foods Market', amount: 246.31, count: 3 }, ...]
 * ```
 */
export function getTopPayees(
  transactions: Transaction[],
  limit: number = 5
): TopPayee[] {
  const byPayee = new Map<string, { amount: number; count: number }>();

  for (const t of transactions) {
    if (t.type !== 'expense') continue;
    const key = t.description?.trim() || 'Unknown';
    const current = byPayee.get(key) ?? { amount: 0, count: 0 };
    byPayee.set(key, {
      amount: current.amount + t.amount,
      count: current.count + 1,
    });
  }

  return Array.from(byPayee.entries())
    .map(([payee, { amount, count }]) => ({
      payee,
      amount: Math.round(amount * 100) / 100,
      count,
    }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, limit);
}

// ==========================================
// Filtering Utilities
// ==========================================

/**
 * Filter transactions by date range
 * 
 * @param transactions - Array of transactions
 * @param startDate - Start date (ISO string)
 * @param endDate - End date (ISO string)
 * @returns Filtered transactions
 */
export function filterByDateRange(
  transactions: Transaction[],
  startDate: string,
  endDate: string
): Transaction[] {
  const start = new Date(startDate);
  const end = new Date(endDate);
  
  return transactions.filter(t => {
    const date = new Date(t.date);
    return date >= start && date <= end;
  });
}

/**
 * Filter transactions by type
 * 
 * @param transactions - Array of transactions
 * @param type - Transaction type
 * @returns Filtered transactions
 */
export function filterByType(
  transactions: Transaction[],
  type: 'income' | 'expense'
): Transaction[] {
  return transactions.filter(t => t.type === type);
}

/**
 * Filter transactions by account
 * 
 * @param transactions - Array of transactions
 * @param accountId - Account ID or name
 * @returns Filtered transactions
 */
export function filterByAccount(
  transactions: Transaction[],
  accountId: string
): Transaction[] {
  return transactions.filter(t => t.account === accountId);
}

/**
 * Filter transactions by category
 * 
 * @param transactions - Array of transactions
 * @param categoryId - Category ID
 * @returns Filtered transactions
 */
export function filterByCategory(
  transactions: Transaction[],
  categoryId: string
): Transaction[] {
  return transactions.filter(t => t.category === categoryId);
}

/**
 * Search transactions by description
 * 
 * @param transactions - Array of transactions
 * @param query - Search query
 * @returns Matching transactions
 */
export function searchTransactions(
  transactions: Transaction[],
  query: string
): Transaction[] {
  const lowerQuery = query.toLowerCase();
  
  return transactions.filter(t =>
    t.description.toLowerCase().includes(lowerQuery)
  );
}

// ==========================================
// Account Balance Utilities
// ==========================================

/**
 * Matches a transaction to an account by name (case-insensitive).
 *
 * The mock transaction data stores the account **name** (e.g. 'HDFC Savings')
 * in `Transaction.account`, not the account id, so balance recomputation
 * matches on name.
 *
 * @param transaction - Transaction to test
 * @param account - Account to match against
 * @returns True when the transaction belongs to the account
 */
function transactionBelongsToAccount(transaction: Transaction, account: Account): boolean {
  const name = transaction.account?.trim().toLowerCase() ?? '';
  return name === account.name.trim().toLowerCase();
}

/**
 * Compute the live balance for an account.
 *
 * `account.balance` is the opening balance captured at creation. The displayed
 * balance is recomputed live from the transaction store:
 *
 * ```
 * balance = openingBalance + Σ(income) − Σ(expense)
 * ```
 *
 * This replaces storing a stale balance that goes out of date as transactions
 * are added/edited/deleted.
 *
 * @param account - Account with `balance` treated as opening balance
 * @param transactions - Full transaction list
 * @returns Recomputed balance (rounded to 2dp)
 *
 * @example
 * ```typescript
 * const balance = computeAccountBalance(account, transactions);
 * ```
 */
export function computeAccountBalance(account: Account, transactions: Transaction[]): number {
  let total = account.balance;

  for (const txn of transactions) {
    if (!transactionBelongsToAccount(txn, account)) continue;

    if (txn.type === 'income') {
      total += txn.amount;
    } else if (txn.type === 'expense') {
      total -= txn.amount;
    }
  }

  return Math.round(total * 100) / 100;
}

/**
 * Compute available credit for a credit-type account.
 *
 * Credit accounts store their balance as a **negative** outstanding amount
 * (e.g. −1245.32 = ₹1,245 owed). Available credit is therefore
 * `creditLimit − outstanding`, which with a negative balance equals
 * `creditLimit + balance`. Positive (credit) balances do not extend the
 * limit beyond the approved amount.
 *
 * @note `creditLimit` maps to `accounts.credit_limit` (Phase 3.5c). When absent,
 *       returns null.
 *
 * @param account - Account (credit type)
 * @param computedBalance - Recomputed balance (from computeAccountBalance)
 * @returns Available credit, or null when the account has no credit limit
 *
 * @example
 * ```typescript
 * const available = computeAvailableCredit(account, balance);
 * // creditLimit 5000, balance -1245.32 → 3754.68
 * ```
 */
export function computeAvailableCredit(account: Account, computedBalance: number): number | null {
  if (typeof account.creditLimit !== 'number') return null;
  // Balance is negative for outstanding; positive credit balances don't
  // extend available credit beyond the limit.
  const outstanding = Math.min(0, computedBalance);
  return Math.round((account.creditLimit + outstanding) * 100) / 100;
}

// ==========================================
// Category Tree Utilities
// ==========================================

/**
 * A category node with nested children, used for rendering tree selectors
 * and management screens.
 */
export interface CategoryTreeNode {
  id: string;
  name: string;
  type: 'expense' | 'income' | 'transfer';
  parentId?: string | null;
  color?: string | null;
  icon?: string | null;
  children: CategoryTreeNode[];
}

/**
 * Flat category input for tree building (either iconed store shape or DB row).
 */
export interface CategoryTreeInput {
  id: string;
  name: string;
  type: 'expense' | 'income' | 'transfer';
  parentId?: string | null;
  color?: string | null;
  icon?: string | null;
}

/**
 * Build a nested category tree from a flat list.
 *
 * Nodes whose `parentId` references an id present in the list become children
 * of that parent; everything else is a root. Children sort by name ascending.
 * Self-references and cycles are guarded (a node cannot be its own parent),
 * and orphaned children (parent missing from the list) are promoted to
 * top-level nodes.
 *
 * @param categories - Flat category list (any order)
 * @returns Array of root nodes with nested `children`
 *
 * @example
 * ```typescript
 * const tree = buildCategoryTree(categories);
 * // [{ id: 'food', name: 'Food & Dining', children: [{ id: 'groceries', ... }] }]
 * ```
 */
export function buildCategoryTree(categories: CategoryTreeInput[]): CategoryTreeNode[] {
  const nodeById = new Map<string, CategoryTreeNode>();
  const attached = new Set<string>();

  for (const c of categories) {
    nodeById.set(c.id, {
      id: c.id,
      name: c.name,
      type: c.type,
      parentId: c.parentId ?? null,
      color: c.color ?? null,
      icon: c.icon ?? null,
      children: [],
    });
  }

  for (const c of categories) {
    const node = nodeById.get(c.id);
    if (!node) continue;
    // Attach under an existing parent (guard self-reference).
    if (c.parentId && c.parentId !== c.id) {
      const parent = nodeById.get(c.parentId);
      if (parent) {
        parent.children.push(node);
        attached.add(c.id);
      }
    }
  }

  const sortChildren = (node: CategoryTreeNode) => {
    node.children.sort((a, b) => a.name.localeCompare(b.name));
    node.children.forEach(sortChildren);
  };

  // Roots = nodes not successfully attached to a parent (top-level, orphan, or
  // self-referencing/cyclic nodes, which have no resolvable parent).
  const roots = categories
    .filter((c) => nodeById.has(c.id))
    .filter((c) => !attached.has(c.id))
    .map((c) => nodeById.get(c.id)!);

  roots.forEach(sortChildren);
  return roots;
}

/**
 * What the Category / Subcategory fields should display for a stored id.
 */
export interface CategorySelectionView {
  /** Top-level parent to show in the Category field (null when nothing picked). */
  parentId: string | null;
  parentName: string | null;
  /** Child to show in the Subcategory field, if the id pointed at a subcategory. */
  childId: string | null;
  childName: string | null;
  /** Whether the Subcategory field should be offered at all. */
  hasSubcategories: boolean;
}

const EMPTY_SELECTION: CategorySelectionView = {
  parentId: null,
  parentName: null,
  childId: null,
  childName: null,
  hasSubcategories: false,
};

/**
 * Split a stored category id into the parent/child pair the form displays.
 *
 * The form keeps a single `categoryId`, so picking "Groceries" stores the
 * child's id. The Category field must still show "Food & Dining" and the
 * Subcategory field "Groceries". Picking a parent that has no children yields
 * the parent only, and `hasSubcategories` reports whether the Subcategory
 * field should be offered.
 *
 * @param tree - Tree from {@link buildCategoryTree}
 * @param selectedId - Stored category id, or null/empty when unset
 */
export function resolveCategorySelection(
  tree: CategoryTreeNode[],
  selectedId: string | null | undefined,
): CategorySelectionView {
  if (!selectedId) return EMPTY_SELECTION;

  const byId = new Map<string, CategoryTreeNode>();
  const walk = (nodes: CategoryTreeNode[]) => {
    for (const node of nodes) {
      byId.set(node.id, node);
      walk(node.children);
    }
  };
  walk(tree);

  const node = byId.get(selectedId);
  if (!node) return EMPTY_SELECTION;

  if (node.parentId) {
    const parent = byId.get(node.parentId);
    if (parent) {
      return {
        parentId: parent.id,
        parentName: parent.name,
        childId: node.id,
        childName: node.name,
        hasSubcategories: parent.children.length > 0,
      };
    }
  }

  return {
    parentId: node.id,
    parentName: node.name,
    childId: null,
    childName: null,
    hasSubcategories: node.children.length > 0,
  };
}
