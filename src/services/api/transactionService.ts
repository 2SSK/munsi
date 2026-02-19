/**
 * API Transaction Service
 * 
 * Real API implementation of ITransactionService.
 * Currently throws NOT_IMPLEMENTED errors - will be connected to Supabase.
 * 
 * @module services/api/transactionService
 */

import type { Transaction } from '@/types';
import type {
  ITransactionService,
  TransactionListParams,
  CreateTransactionData,
  UpdateTransactionData,
} from '@/services/types';
import { ServiceError } from '@/services/types';

/**
 * API implementation of ITransactionService
 * TODO: Connect to Supabase backend
 */
export class ApiTransactionService implements ITransactionService {
  /**
   * List transactions with optional filtering
   * @throws NOT_IMPLEMENTED
   */
  async list(params: TransactionListParams): Promise<Transaction[]> {
    throw ServiceError.notImplemented('TransactionService.list');
  }

  /**
   * Get a single transaction by ID
   * @throws NOT_IMPLEMENTED
   */
  async getById(id: string): Promise<Transaction | null> {
    throw ServiceError.notImplemented('TransactionService.getById');
  }

  /**
   * Create a new transaction
   * @throws NOT_IMPLEMENTED
   */
  async create(data: CreateTransactionData): Promise<Transaction> {
    throw ServiceError.notImplemented('TransactionService.create');
  }

  /**
   * Update an existing transaction
   * @throws NOT_IMPLEMENTED
   */
  async update(id: string, data: UpdateTransactionData): Promise<Transaction> {
    throw ServiceError.notImplemented('TransactionService.update');
  }

  /**
   * Delete a transaction
   * @throws NOT_IMPLEMENTED
   */
  async delete(id: string): Promise<void> {
    throw ServiceError.notImplemented('TransactionService.delete');
  }
}

/**
 * Singleton instance
 */
export const apiTransactionService = new ApiTransactionService();
