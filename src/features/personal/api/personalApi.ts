/**
 * Personal Finance API Layer
 * 
 * Centralized data access for personal finance features including transactions,
 * accounts, and categories. Supports both mock mode (development) and real API mode.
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

import type { Transaction, Account } from '@/types';
import type { 
  CreateTransactionInput, 
  UpdateTransactionInput, 
  TransactionFilters,
  CreateAccountInput,
  UpdateAccountInput,
  CreateCategoryInput,
  UpdateCategoryInput,
} from '../types';
import { mockTransactions, mockAccounts, mockCategories } from '@/services/mock';
import type { Category as MockCategory } from '@/services/mock';
import { resolveCategoryIcon, DEFAULT_CATEGORY_ICON } from '../constants/categoryIcons';
import { normalizeCategoryColor } from '../constants/categoryColors';
import {
  apiTransactionService,
  apiAccountService,
  apiCategoryService,
} from '@/services/api';
import type {
  CategoryEntity,
  UpdateTransactionData,
  UpdateCategoryData,
} from '@/services/types';
import { useApi } from '@/config';

/**
 * Category with icon component (from mock data)
 * Mock categories use LucideIcon type instead of string.
 * `type` field matches the DB schema: 'expense' | 'income' | 'transfer'.
 */
interface CategoryWithIcon {
  id: string;
  name: string;
  icon: any; // LucideIcon from lucide-react-native
  color: string;
  type: 'expense' | 'income' | 'transfer';
  parentId?: string | null;
}

/**
 * Map a stored icon name (or mock component) to a lucide component.
 * Mock seed categories already carry a component; user-created categories
 * store string names.
 */
function iconForCategory(category: any): any {
  if (category.icon && typeof category.icon === 'function') return category.icon;
  return resolveCategoryIcon(category.iconName ?? category.icon ?? DEFAULT_CATEGORY_ICON);
}

/**
 * Convert a mock category row to the store-facing CategoryWithIcon shape.
 */
function toCategoryWithIcon(category: MockCategory): CategoryWithIcon {
  return {
    id: category.id,
    name: category.name,
    icon: iconForCategory(category),
    color: normalizeCategoryColor(category.color),
    type: category.type ?? 'expense',
    parentId: category.parentId ?? null,
  };
}

/**
 * Feature flag to enable mock mode.
 *
 * Derived from the global `EXPO_PUBLIC_USE_API` env flag (Phase 3.2): when
 * `useApi` is true the api layer serves real Supabase data; otherwise it
 * serves the in-memory mock dataset. The store layer reads the same flag for
 * its refetch-after-mutate / filter pass-through semantics, so both layers
 * switch together — a single env var controls the whole seam.
 *
 * For a staged per-feature rollout ahead of the global cutover (Phase 3.4),
 * temporarily hardcode `false` here for that one feature while the others
 * stay on mocks.
 */
const USE_MOCK_MODE = !useApi;

/**
 * Map a DB-backed CategoryEntity onto the store-facing CategoryWithIcon shape.
 */
function toCategoryWithIconFromEntity(category: CategoryEntity): CategoryWithIcon {
  return {
    id: category.id,
    name: category.name,
    icon: resolveCategoryIcon(category.iconName ?? DEFAULT_CATEGORY_ICON),
    color: normalizeCategoryColor(category.color ?? ''),
    type: category.type,
    parentId: category.parentId ?? null,
  };
}

/**
 * Simulates network delay for realistic testing
 */
const simulateDelay = (ms: number = 300) => 
  new Promise(resolve => setTimeout(resolve, ms));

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
    if (USE_MOCK_MODE) {
      await simulateDelay();
      
      let filtered = [...mockTransactions];
      
      // Apply filters
      if (filters?.accountId) {
        filtered = filtered.filter(t => t.accountId === filters.accountId);
      }
      
      if (filters?.categoryId) {
        filtered = filtered.filter(t => t.category === filters.categoryId);
      }
      
      if (filters?.type) {
        filtered = filtered.filter(t => t.type === filters.type);
      }
      
      if (filters?.startDate) {
        const start = new Date(filters.startDate);
        filtered = filtered.filter(t => new Date(t.date) >= start);
      }
      
      if (filters?.endDate) {
        const end = new Date(filters.endDate);
        filtered = filtered.filter(t => new Date(t.date) <= end);
      }
      
      // Sort by date (newest first)
      filtered.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      
      return filtered;
    }
    
    // Real API: filter server-side by account/category ID + date range.
    return apiTransactionService.list({
      accountId: filters?.accountId,
      category: filters?.categoryId,
      type: filters?.type,
      startDate: filters?.startDate,
      endDate: filters?.endDate,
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
    if (USE_MOCK_MODE) {
      await simulateDelay(100);
      const transaction = mockTransactions.find(t => t.id === id);
      if (!transaction) {
        throw new Error(`Transaction ${id} not found`);
      }
      return transaction;
    }
    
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
    if (USE_MOCK_MODE) {
      await simulateDelay(200);
      
      const newTransaction: Transaction = {
        id: `txn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        type: data.type,
        amount: data.amount,
        category: data.category,
        description: data.description || '',
        date: data.date,
        accountId: data.accountId,
        account: mockAccounts.find(a => a.id === data.accountId)?.name ?? '',
      };
      
      // In real implementation, this would be persisted
      mockTransactions.unshift(newTransaction);
      
      return newTransaction;
    }
    
    // Real API: data.category is a category ID; data.accountId is the
    // account FK (the service verifies ownership).
    return apiTransactionService.create({
      description: data.description ?? '',
      amount: data.amount,
      type: data.type,
      category: data.category,
      accountId: data.accountId,
      date: data.date,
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
    if (USE_MOCK_MODE) {
      await simulateDelay(200);
      
      const index = mockTransactions.findIndex(t => t.id === id);
      if (index === -1) {
        throw new Error(`Transaction ${id} not found`);
      }
      
      const updated: Transaction = {
        ...mockTransactions[index],
        ...data,
        ...(data.accountId !== undefined && {
          account: mockAccounts.find(a => a.id === data.accountId)?.name ?? '',
        }),
      };
      
      mockTransactions[index] = updated;
      return updated;
    }
    
    // Real API: map UpdateTransactionInput onto the service DTO.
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
    if (USE_MOCK_MODE) {
      await simulateDelay(200);
      
      const index = mockTransactions.findIndex(t => t.id === id);
      if (index === -1) {
        throw new Error(`Transaction ${id} not found`);
      }
      
      mockTransactions.splice(index, 1);
      return;
    }
    
    return apiTransactionService.delete(id);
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
    if (USE_MOCK_MODE) {
      await simulateDelay();
      return [...mockAccounts];
    }
    return apiAccountService.list();
  },

  /**
   * Get a single account by ID
   */
  async getById(id: string): Promise<Account> {
    if (USE_MOCK_MODE) {
      await simulateDelay(100);
      const account = mockAccounts.find(a => a.id === id);
      if (!account) {
        throw new Error(`Account ${id} not found`);
      }
      return account;
    }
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
    if (USE_MOCK_MODE) {
      await simulateDelay(200);

      const newAccount: Account = {
        id: `acc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        name: data.name,
        type: data.type,
        balance: data.balance ?? 0,
        color: data.color,
        currency: data.currency,
        creditLimit: data.creditLimit,
        isActive: true,
      };

      mockAccounts.unshift(newAccount);
      return newAccount;
    }
    // Real API: creditLimit is persisted via accounts.credit_limit (Phase 3.5c).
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
    if (USE_MOCK_MODE) {
      await simulateDelay(150);

      const index = mockAccounts.findIndex(a => a.id === id);
      if (index === -1) {
        throw new Error(`Account ${id} not found`);
      }

      const updated: Account = {
        ...mockAccounts[index],
        ...data,
      };
      mockAccounts[index] = updated;
      return updated;
    }
    // Real API: pending is mock-only; creditLimit persisted via credit_limit (Phase 3.5c).
    return apiAccountService.update(id, {
      name: data.name,
      type: data.type,
      balance: data.balance,
      color: data.color,
      creditLimit: data.creditLimit,
    });
  },

  /**
   * Delete an account
   */
  async remove(id: string): Promise<void> {
    if (USE_MOCK_MODE) {
      await simulateDelay(150);

      const index = mockAccounts.findIndex(a => a.id === id);
      if (index === -1) {
        throw new Error(`Account ${id} not found`);
      }

      mockAccounts.splice(index, 1);
      return;
    }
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
    if (USE_MOCK_MODE) {
      await simulateDelay();
      return mockCategories.map((c) => toCategoryWithIcon(c));
    }
    
    // Real API: user categories + readable system defaults (deleted excluded).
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
    if (USE_MOCK_MODE) {
      await simulateDelay(100);
      const category = mockCategories.find(c => c.id === id);
      if (!category) {
        throw new Error(`Category ${id} not found`);
      }
      return toCategoryWithIcon(category);
    }
    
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
    if (USE_MOCK_MODE) {
      await simulateDelay(200);

      const newCategory: MockCategory = {
        id: `cat_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        name: data.name,
        icon: resolveCategoryIcon(data.iconName ?? DEFAULT_CATEGORY_ICON),
        color: normalizeCategoryColor(data.color),
        type: data.type,
        parentId: data.parentId ?? null,
      };

      mockCategories.unshift(newCategory);
      return toCategoryWithIcon(newCategory);
    }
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
    if (USE_MOCK_MODE) {
      await simulateDelay(150);

      const index = mockCategories.findIndex(c => c.id === id);
      if (index === -1) {
        throw new Error(`Category ${id} not found`);
      }

      const current = mockCategories[index];
      const updated: MockCategory = {
        ...current,
        name: data.name ?? current.name,
        type: data.type ?? current.type,
        color: data.color ? normalizeCategoryColor(data.color) : current.color,
        parentId: data.parentId !== undefined ? data.parentId : current.parentId,
      };
      if (data.iconName) {
        updated.icon = resolveCategoryIcon(data.iconName);
      }

      mockCategories[index] = updated;
      return toCategoryWithIcon(updated);
    }
    // Real API: map UpdateCategoryInput onto the service DTO.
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
    if (USE_MOCK_MODE) {
      await simulateDelay(150);

      const index = mockCategories.findIndex(c => c.id === id);
      if (index === -1) {
        throw new Error(`Category ${id} not found`);
      }

      mockCategories.splice(index, 1);
      // Reparent orphans
      mockCategories.forEach((c) => {
        if (c.parentId === id) c.parentId = null;
      });
      return;
    }
    // Real API: reparents children to null, then soft-deletes the category.
    return apiCategoryService.delete(id);
  },
};

/**
 * Personal Finance API
 * 
 * Unified API interface for all personal finance operations
 */
export const personalApi = {
  transactions: transactionApi,
  accounts: accountApi,
  categories: categoryApi,
};

/**
 * Type exports for API methods
 */
export type PersonalApi = typeof personalApi;
export type TransactionApi = typeof transactionApi;
export type AccountApi = typeof accountApi;
export type CategoryApi = typeof categoryApi;
