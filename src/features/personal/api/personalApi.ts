/**
 * Personal Finance API Layer
 * 
 * Centralized data access for personal finance features including transactions,
 * accounts, and categories, backed by the Supabase services in @/services/api.
 * 
 * @module features/personal/api
 * 
 * @example
 * ```typescript
 * // Fetch all transactions
 * const transactions = await personalApi.transactions.list();
 * 
 * // Get monthly transactions
 * const monthlyData = await personalApi.transactions.getByMonth(new Date());
 * 
 * // Create new transaction
 * const transaction = await personalApi.transactions.create({
 *   type: 'expense',
 *   amount: 50.00,
 *   category: 'groceries',
 *   date: new Date().toISOString(),
 * });
 * ```
 */

import type { LucideIcon } from 'lucide-react-native';
import type { Transaction, Account } from '@/types';
import type { 
  CreateTransactionInput,
  CreateTransferInput,
  UpdateTransactionInput, 
  TransactionFilters,
  CreateAccountInput,
  UpdateAccountInput,
  CreateCategoryInput,
  UpdateCategoryInput,
} from '../types';
import { resolveCategoryIcon, DEFAULT_CATEGORY_ICON } from '../constants/categoryIcons';
import { monthStartIso, accountNetFromRows, computeAccountNet } from '../utils/transactionWindow';
import { normalizeCategoryColor } from '../constants/categoryColors';
import {
  apiTransactionService,
  apiAccountService,
  apiCategoryService,
  apiAttachmentService,
} from '@/services/api';
import type {
  AccountDeleteResult,
  CategoryEntity,
  UpdateTransactionData,
  UpdateCategoryData,
} from '@/services/types';

/**
 * Store-facing category: icon resolved to a lucide component.
 * `type` field matches the DB schema: 'expense' | 'income' | 'transfer'.
 */
interface CategoryWithIcon {
  id: string;
  name: string;
  icon: LucideIcon;
  color: string;
  type: 'expense' | 'income' | 'transfer';
  parentId?: string | null;
  /** Icon key, kept so a cached category can re-resolve `icon` on hydrate. */
  iconName?: string;
}

/**
 * Map a DB-backed CategoryEntity onto the store-facing CategoryWithIcon shape.
 */
function toCategoryWithIconFromEntity(category: CategoryEntity): CategoryWithIcon {
  return {
    id: category.id,
    name: category.name,
    icon: resolveCategoryIcon(category.iconName ?? DEFAULT_CATEGORY_ICON),
    iconName: category.iconName ?? DEFAULT_CATEGORY_ICON,
    color: normalizeCategoryColor(category.color ?? ''),
    type: category.type,
    parentId: category.parentId ?? null,
  };
}

/**
 * Resolve the calendar-month bounds used for server-side range queries.
 *
 * `occurred_at` is a `timestamptz` holding an absolute instant, and the
 * service applies an inclusive `>= startDate` / `<= endDate` range, so the
 * upper bound must be the final millisecond of the month.
 *
 * `new Date(y, m + 1, 0)` resolves to the last day *at 00:00 local*, which
 * silently drops every transaction on the final day of the month. Deriving the
 * bound from the first instant of the following month keeps the window
 * month-complete and correct in any timezone.
 *
 * Exported for unit testing.
 */
export function getMonthRange(month: Date): { startDate: string; endDate: string } {
  const monthStart = new Date(month.getFullYear(), month.getMonth(), 1);
  const nextMonthStart = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  const monthEnd = new Date(nextMonthStart.getTime() - 1);

  return {
    startDate: monthStart.toISOString(),
    endDate: monthEnd.toISOString(),
  };
}

/**
 * Transaction API endpoints
 */
const transactionApi = {
  /**
   * Fetch all transactions with optional filters
   * 
   * @param filters - Optional filters for transactions
   * @returns Promise resolving to array of transactions
   * 
   * @example
   * ```typescript
   * // Get all expense transactions
   * const expenses = await personalApi.transactions.list({ type: 'expense' });
   * 
   * // Get transactions for specific account
   * const accountTxns = await personalApi.transactions.list({ accountId: '1' });
   * ```
   */
  async list(filters?: TransactionFilters): Promise<Transaction[]> {

    // Filter server-side by account/category ID + date range.
    return apiTransactionService.list({
      accountId: filters?.accountId,
      category: filters?.categoryId,
      type: filters?.type,
      startDate: filters?.startDate,
      endDate: filters?.endDate,
    });
  },

  /**
   * Transactions in the month range `[fromMonth, toMonth)` (`YYYY-MM` keys;
   * `toMonth = null` → open-ended, so future-dated rows are included).
   * Boundaries are local midnights to match `Transaction.date` — see
   * utils/transactionWindow for why.
   */
  async listRange(fromMonth: string, toMonth: string | null): Promise<Transaction[]> {
    return apiTransactionService.list({
      startDate: monthStartIso(fromMonth),
      endDate: toMonth ? new Date(Date.parse(monthStartIso(toMonth)) - 1).toISOString() : undefined,
    });
  },

  /**
   * Get transactions for a specific month
   * 
   * @param month - Date object representing the target month
   * @returns Promise resolving to array of transactions
   * 
   * @example
   * ```typescript
   * const currentMonth = new Date();
   * const transactions = await personalApi.transactions.getByMonth(currentMonth);
   * ```
   */
  async getByMonth(month: Date): Promise<Transaction[]> {
    return this.list(getMonthRange(month));
  },

  /**
   * Get a single transaction by ID
   * 
   * @param id - Transaction ID
   * @returns Promise resolving to transaction
   */
  async getById(id: string): Promise<Transaction> {

    const transaction = await apiTransactionService.getById(id);
    if (!transaction) {
      throw new Error(`Transaction ${id} not found`);
    }
    return transaction;
  },

  /**
   * Create a new transaction
   * 
   * @param data - Transaction data without ID
   * @returns Promise resolving to created transaction
   * 
   * @example
   * ```typescript
   * const transaction = await personalApi.transactions.create({
   *   type: 'income',
   *   amount: 1000,
   *   category: 'salary',
   *   description: 'Monthly salary',
   *   date: new Date().toISOString(),
   * });
   * ```
   */
  async create(data: CreateTransactionInput): Promise<Transaction> {

    // data.category is a category ID; data.accountId is the
    // account FK (the service verifies ownership).
    return apiTransactionService.create({
      description: data.description ?? '',
      amount: data.amount,
      type: data.type,
      category: data.category || null,
      accountId: data.accountId,
      date: data.date,
      transferDirection: data.transferDirection,
      transferId: data.transferId,
    });
  },

  /**
   * Update an existing transaction
   * 
   * @param id - Transaction ID
   * @param data - Partial transaction data to update
   * @returns Promise resolving to updated transaction
   */
  async update(id: string, data: UpdateTransactionInput): Promise<Transaction> {

    // Map UpdateTransactionInput onto the service DTO.
    const patch: UpdateTransactionData = {};
    if (data.description !== undefined) patch.description = data.description;
    if (data.amount !== undefined) patch.amount = data.amount;
    if (data.type !== undefined) patch.type = data.type;
    if (data.category !== undefined) patch.category = data.category;
    if (data.accountId !== undefined) patch.accountId = data.accountId;
    if (data.date !== undefined) patch.date = data.date;
    return apiTransactionService.update(id, patch);
  },

  /**
   * Delete a transaction
   * 
   * @param id - Transaction ID
   * @returns Promise resolving to void
   */
  async delete(id: string): Promise<void> {

    return apiTransactionService.delete(id);
  },

  /** Both transfer legs in one atomic insert; returns [out, in]. */
  async createTransfer(data: CreateTransferInput): Promise<[Transaction, Transaction]> {
    return apiTransactionService.createTransfer({ ...data, description: data.description ?? '' });
  },

  /** Soft-delete both legs of a transfer atomically; returns their ids. */
  async deleteTransfer(transferId: string): Promise<string[]> {
    return apiTransactionService.deleteTransfer(transferId);
  },
};

/**
 * Account API endpoints
 */
const accountApi = {
  /**
   * Fetch all accounts
   */
  async list(): Promise<Account[]> {
    return apiAccountService.list();
  },

  /**
   * All-time net per account id (balance = opening balance + net), from the
   * `account_balance_deltas()` RPC or, until migration 018 is applied, netted
   * client-side from light rows.
   */
  async netByAccount(): Promise<Record<string, number>> {
    const result = await apiTransactionService.accountNet();
    return result.kind === 'rpc' ? accountNetFromRows(result.rows) : computeAccountNet(result.rows);
  },

  /**
   * Get a single account by ID
   */
  async getById(id: string): Promise<Account> {
    const account = await apiAccountService.getById(id);
    if (!account) {
      throw new Error(`Account ${id} not found`);
    }
    return account;
  },

  /**
   * Create a new account
   *
   * @note `balance` acts as the opening balance; displayed balance is
   *       recomputed live from transactions (see computeAccountBalance).
   */
  async create(data: CreateAccountInput): Promise<Account> {
    return apiAccountService.create({
      name: data.name,
      type: data.type,
      balance: data.balance ?? 0,
      color: data.color,
      currency: data.currency,
      creditLimit: data.creditLimit,
    });
  },

  /**
   * Update an existing account
   */
  async update(id: string, data: UpdateAccountInput): Promise<Account> {
    // Forward EVERY editable field. isActive/currency used to be dropped here,
    // so the Active toggle sent an empty PATCH that matched zero rows and
    // surfaced as "Account not found".
    return apiAccountService.update(id, {
      name: data.name,
      type: data.type,
      balance: data.balance,
      color: data.color,
      currency: data.currency,
      isActive: data.isActive,
      creditLimit: data.creditLimit,
    });
  },

  /**
   * Delete an account, its transactions and the other leg of its transfers
   * (delete_account RPC). Returns the removed transaction ids and the receipt
   * keys to clean up in storage (both empty on the pre-020 fallback).
   */
  async remove(id: string): Promise<AccountDeleteResult> {
    return apiAccountService.delete(id);
  },
};

/**
 * Category API endpoints
 */
const categoryApi = {
  /**
   * Fetch all categories
   * 
   * @returns Promise resolving to array of categories with icon components
   */
  async list(): Promise<CategoryWithIcon[]> {

    // User categories + readable system defaults (deleted excluded).
    const categories = await apiCategoryService.list();
    return categories.map((c) => toCategoryWithIconFromEntity(c));
  },

  /**
   * Get a single category by ID
   * 
   * @param id - Category ID
   * @returns Promise resolving to category with icon component
   */
  async getById(id: string): Promise<CategoryWithIcon> {

    const category = await apiCategoryService.getById(id);
    if (!category) {
      throw new Error(`Category ${id} not found`);
    }
    return toCategoryWithIconFromEntity(category);
  },

  /**
   * Create a new category
   * 
   * @param data - Category data without ID
   * @returns Promise resolving to created category
   */
  async create(data: CreateCategoryInput): Promise<CategoryWithIcon> {
    const created = await apiCategoryService.create({
      name: data.name,
      type: data.type,
      parentId: data.parentId ?? null,
      iconName: data.iconName,
      color: data.color,
    });
    return toCategoryWithIconFromEntity(created);
  },

  /**
   * Update an existing category
   */
  async update(id: string, data: UpdateCategoryInput): Promise<CategoryWithIcon> {
    // Map UpdateCategoryInput onto the service DTO.
    const patch: UpdateCategoryData = {};
    if (data.name !== undefined) patch.name = data.name;
    if (data.type !== undefined) patch.type = data.type;
    if (data.color !== undefined) patch.color = data.color;
    if (data.parentId !== undefined) patch.parentId = data.parentId;
    if (data.iconName !== undefined) patch.iconName = data.iconName;
    const updatedCategory = await apiCategoryService.update(id, patch);
    return toCategoryWithIconFromEntity(updatedCategory);
  },

  /**
   * Delete a category (children are reparented to null)
   */
  async remove(id: string): Promise<void> {
    // Reparents children to null, then soft-deletes the category.
    return apiCategoryService.delete(id);
  },
};

/**
 * Personal Finance API
 * 
 * Unified API interface for all personal finance operations
 */
/**
 * Receipt photos (private `attachments` bucket + `attachments` table).
 */
const attachmentApi = {
  upload: (localUri: string, params: { userId: string; transactionId: string }) =>
    apiAttachmentService.upload(localUri, params),
  listForTransaction: (transactionId: string) => apiAttachmentService.listForTransaction(transactionId),
  remove: (attachmentId: string) => apiAttachmentService.remove(attachmentId),
  removeForTransaction: (transactionId: string) => apiAttachmentService.removeForTransaction(transactionId),
  /** Storage-only cleanup for objects whose rows the server already deleted. */
  removeObjects: (objectKeys: string[]) => apiAttachmentService.removeObjects(objectKeys),
};

export const personalApi = {
  transactions: transactionApi,
  accounts: accountApi,
  categories: categoryApi,
  attachments: attachmentApi,
};

/**
 * Type exports for API methods
 */
export type PersonalApi = typeof personalApi;
export type TransactionApi = typeof transactionApi;
export type AttachmentApi = typeof attachmentApi;
export type AccountApi = typeof accountApi;
export type CategoryApi = typeof categoryApi;
