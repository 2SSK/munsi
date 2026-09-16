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
 * Feature flag to enable mock mode
 * Set to false when backend API is ready
 */
const USE_MOCK_MODE = true;

/**
 * Simulates network delay for realistic testing
 */
const simulateDelay = (ms: number = 300) => 
  new Promise(resolve => setTimeout(resolve, ms));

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
        filtered = filtered.filter(t => t.account === filters.accountId);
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
    
    // TODO: Implement real API call
    // return apiClient.get<Transaction[]>('/api/personal/transactions', { params: filters });
    throw new Error('Real API not implemented yet');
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
    const monthStart = new Date(month.getFullYear(), month.getMonth(), 1);
    const monthEnd = new Date(month.getFullYear(), month.getMonth() + 1, 0);
    
    return this.list({
      startDate: monthStart.toISOString(),
      endDate: monthEnd.toISOString(),
    });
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
    
    // TODO: Implement real API call
    throw new Error('Real API not implemented yet');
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
        account: data.account || 'Cash', // Default account
      };
      
      // In real implementation, this would be persisted
      mockTransactions.unshift(newTransaction);
      
      return newTransaction;
    }
    
    // TODO: Implement real API call
    throw new Error('Real API not implemented yet');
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
      };
      
      mockTransactions[index] = updated;
      return updated;
    }
    
    // TODO: Implement real API call
    throw new Error('Real API not implemented yet');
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
    
    // TODO: Implement real API call
    throw new Error('Real API not implemented yet');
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
    throw new Error('Real API not implemented yet');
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
    throw new Error('Real API not implemented yet');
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
    throw new Error('Real API not implemented yet');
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
    throw new Error('Real API not implemented yet');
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
    throw new Error('Real API not implemented yet');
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
    
    // TODO: Implement real API call
    throw new Error('Real API not implemented yet');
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
    
    // TODO: Implement real API call
    throw new Error('Real API not implemented yet');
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
    throw new Error('Real API not implemented yet');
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
    throw new Error('Real API not implemented yet');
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
    throw new Error('Real API not implemented yet');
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
