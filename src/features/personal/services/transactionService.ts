/**
 * Transaction Service
 * 
 * High-level service for transaction-related operations.
 * This service wraps the Personal API and provides additional business logic.
 * 
 * @deprecated Consider using personalApi directly from '@/features/personal/api'
 * This service is maintained for backward compatibility with existing code.
 * 
 * @module features/personal/services
 * 
 * @example
 * ```typescript
 * // Fetch all transactions
 * const transactions = await transactionService.fetchTransactions();
 * 
 * // Calculate monthly stats
 * const stats = transactionService.calculateMonthlyStats(transactions, new Date());
 * ```
 */

import { Transaction, Account } from '@/types';
import { personalApi } from '../api';

/**
 * Category with icon component
 */
interface CategoryWithIcon {
  id: string;
  name: string;
  icon: any;
  color: string;
}

/**
 * Transaction Service Class
 * 
 * Provides high-level methods for transaction operations.
 * Wraps the personalApi with additional business logic.
 */
class TransactionService {
  /**
   * Fetch all transactions
   * 
   * @returns Promise resolving to array of transactions
   * 
   * @example
   * ```typescript
   * const transactions = await transactionService.fetchTransactions();
   * ```
   */
  async fetchTransactions(): Promise<Transaction[]> {
    return personalApi.transactions.list();
  }

  /**
   * Fetch all accounts
   * 
   * @returns Promise resolving to array of accounts
   * 
   * @example
   * ```typescript
   * const accounts = await transactionService.fetchAccounts();
   * ```
   */
  async fetchAccounts(): Promise<Account[]> {
    return personalApi.accounts.list();
  }

  /**
   * Fetch all categories
   * 
   * @returns Promise resolving to array of categories with icon components
   * 
   * @example
   * ```typescript
   * const categories = await transactionService.fetchCategories();
   * ```
   */
  async fetchCategories(): Promise<CategoryWithIcon[]> {
    return personalApi.categories.list();
  }

  /**
   * Create a new transaction
   * 
   * @param data - Transaction data without ID
   * @returns Promise resolving to created transaction
   * 
   * @example
   * ```typescript
   * const transaction = await transactionService.createTransaction({
   *   type: 'expense',
   *   amount: 50.00,
   *   category: 'groceries',
   *   description: 'Weekly shopping',
   *   date: '2024-01-15',
   * });
   * ```
   */
  async createTransaction(data: Omit<Transaction, 'id'>): Promise<Transaction> {
    return personalApi.transactions.create({
      type: data.type,
      amount: data.amount,
      category: data.category,
      description: data.description,
      date: data.date,
      accountId: data.accountId,
    });
  }

  /**
   * Calculate monthly statistics
   * 
   * Calculates total income, expenses, and balance for a given month.
   * 
   * @param transactions - Array of all transactions
   * @param month - Date object representing the target month
   * @returns Object containing income, expenses, and balance
   * 
   * @example
   * ```typescript
   * const stats = transactionService.calculateMonthlyStats(
   *   transactions,
   *   new Date('2024-01-15')
   * );
   * // { income: 5000, expenses: 3000, balance: 2000 }
   * ```
   */
  calculateMonthlyStats(
    transactions: Transaction[],
    month: Date
  ): { income: number; expenses: number; balance: number } {
    const monthStart = new Date(month.getFullYear(), month.getMonth(), 1);
    const monthEnd = new Date(month.getFullYear(), month.getMonth() + 1, 0);

    const monthTransactions = transactions.filter(t => {
      const date = new Date(t.date);
      return date >= monthStart && date <= monthEnd;
    });

    const income = monthTransactions
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);

    const expenses = monthTransactions
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);

    return { income, expenses, balance: income - expenses };
  }
}

/**
 * Transaction Service Instance
 * 
 * Singleton instance of the TransactionService.
 * Use this for all transaction-related operations.
 */
export const transactionService = new TransactionService();
