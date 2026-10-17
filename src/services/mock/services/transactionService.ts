/**
 * Mock Transaction Service
 * 
 * In-memory implementation of ITransactionService for development and testing.
 * Supports filtering, sorting, and CRUD operations.
 * 
 * @module services/mock/services/transactionService
 */

import type { Transaction } from '@/types';
import type {
  ITransactionService,
  TransactionListParams,
  CreateTransactionData,
  UpdateTransactionData,
  ServiceError,
} from '@/services/types';
import { ServiceError as ServiceErrorClass } from '@/services/types';
import { seedAccounts, seedTransactions } from '../data';

/** Display name for an account id (the join the API does server-side). */
function accountName(accountId: string): string {
  return seedAccounts.find((a) => a.id === accountId)?.name ?? '';
}

/**
 * Generate a unique transaction ID
 */
function generateId(): string {
  return `txn-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * In-memory transaction storage
 */
let transactions: Transaction[] = [...seedTransactions];

/**
 * Mock implementation of ITransactionService
 */
export class MockTransactionService implements ITransactionService {
  private debug: boolean;

  constructor(debug: boolean = false) {
    this.debug = debug;
    if (this.debug) {
      console.log('[MockTransactionService] Initialized with', transactions.length, 'transactions');
    }
  }

  /**
   * List transactions with optional filtering and sorting
   */
  async list(params: TransactionListParams): Promise<Transaction[]> {
    if (this.debug) {
      console.log('[MockTransactionService] list called with params:', params);
    }

    let result = [...transactions];

    // Apply filters
    if (params.accountId) {
      result = result.filter((t) => t.accountId === params.accountId);
    }

    if (params.category) {
      result = result.filter((t) => t.category === params.category);
    }

    if (params.type) {
      result = result.filter((t) => t.type === params.type);
    }

    if (params.startDate) {
      result = result.filter((t) => t.date >= params.startDate!);
    }

    if (params.endDate) {
      result = result.filter((t) => t.date <= params.endDate!);
    }

    // Apply sorting
    const sortBy = params.sortBy || 'date';
    const sortOrder = params.sortOrder || 'desc';

    result.sort((a, b) => {
      let comparison = 0;
      if (sortBy === 'date') {
        comparison = a.date.localeCompare(b.date);
      } else if (sortBy === 'amount') {
        comparison = a.amount - b.amount;
      }
      return sortOrder === 'desc' ? -comparison : comparison;
    });

    // Apply pagination
    if (params.offset !== undefined) {
      result = result.slice(params.offset);
    }

    if (params.limit !== undefined) {
      result = result.slice(0, params.limit);
    }

    if (this.debug) {
      console.log('[MockTransactionService] Returning', result.length, 'transactions');
    }

    return result;
  }

  /**
   * Get a single transaction by ID
   */
  async getById(id: string): Promise<Transaction | null> {
    if (this.debug) {
      console.log('[MockTransactionService] getById called with id:', id);
    }

    const transaction = transactions.find((t) => t.id === id) || null;

    if (this.debug) {
      console.log('[MockTransactionService] Found:', transaction ? 'yes' : 'no');
    }

    return transaction;
  }

  /**
   * Create a new transaction
   */
  async create(data: CreateTransactionData): Promise<Transaction> {
    if (this.debug) {
      console.log('[MockTransactionService] create called with data:', data);
    }

    // Validate required fields
    if (!data.description || data.description.trim() === '') {
      throw ServiceErrorClass.validation('Description is required');
    }

    if (data.amount <= 0) {
      throw ServiceErrorClass.validation('Amount must be greater than 0');
    }

    if (!data.type || !['income', 'expense'].includes(data.type)) {
      throw ServiceErrorClass.validation('Type must be "income" or "expense"');
    }

    const transaction: Transaction = {
      id: generateId(),
      description: data.description.trim(),
      amount: data.amount,
      type: data.type,
      category: data.category,
      accountId: data.accountId,
      account: accountName(data.accountId),
      date: data.date,
    };

    transactions.unshift(transaction);

    if (this.debug) {
      console.log('[MockTransactionService] Created transaction:', transaction.id);
    }

    return transaction;
  }

  /**
   * Update an existing transaction
   */
  async update(id: string, data: UpdateTransactionData): Promise<Transaction> {
    if (this.debug) {
      console.log('[MockTransactionService] update called for id:', id, 'with data:', data);
    }

    const index = transactions.findIndex((t) => t.id === id);

    if (index === -1) {
      throw ServiceErrorClass.notFound('Transaction', id);
    }

    // Validate update data
    if (data.amount !== undefined && data.amount <= 0) {
      throw ServiceErrorClass.validation('Amount must be greater than 0');
    }

    if (data.type !== undefined && !['income', 'expense'].includes(data.type)) {
      throw ServiceErrorClass.validation('Type must be "income" or "expense"');
    }

    const updatedTransaction: Transaction = {
      ...transactions[index],
      ...data,
      ...(data.accountId !== undefined && { account: accountName(data.accountId) }),
    };

    transactions[index] = updatedTransaction;

    if (this.debug) {
      console.log('[MockTransactionService] Updated transaction:', id);
    }

    return updatedTransaction;
  }

  /**
   * Delete a transaction
   */
  async delete(id: string): Promise<void> {
    if (this.debug) {
      console.log('[MockTransactionService] delete called for id:', id);
    }

    const index = transactions.findIndex((t) => t.id === id);

    if (index === -1) {
      throw ServiceErrorClass.notFound('Transaction', id);
    }

    transactions.splice(index, 1);

    if (this.debug) {
      console.log('[MockTransactionService] Deleted transaction:', id);
    }
  }

  /**
   * Reset mock data to initial seed state
   */
  resetMockData(): void {
    transactions = [...seedTransactions];
    if (this.debug) {
      console.log('[MockTransactionService] Reset to seed data');
    }
  }
}

/**
 * Singleton instance for convenience
 */
export const mockTransactionService = new MockTransactionService(__DEV__);
