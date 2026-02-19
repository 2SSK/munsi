/**
 * API Account Service
 * 
 * Real API implementation of IAccountService.
 * Currently throws NOT_IMPLEMENTED errors - will be connected to Supabase.
 * 
 * @module services/api/accountService
 */

import type { Account } from '@/types';
import type {
  IAccountService,
  CreateAccountData,
  UpdateAccountData,
} from '@/services/types';
import { ServiceError } from '@/services/types';

/**
 * API implementation of IAccountService
 * TODO: Connect to Supabase backend
 */
export class ApiAccountService implements IAccountService {
  /**
   * List all accounts for a user
   * @throws NOT_IMPLEMENTED
   */
  async list(userId: string): Promise<Account[]> {
    throw ServiceError.notImplemented('AccountService.list');
  }

  /**
   * Get a single account by ID
   * @throws NOT_IMPLEMENTED
   */
  async getById(id: string): Promise<Account | null> {
    throw ServiceError.notImplemented('AccountService.getById');
  }

  /**
   * Create a new account
   * @throws NOT_IMPLEMENTED
   */
  async create(data: CreateAccountData): Promise<Account> {
    throw ServiceError.notImplemented('AccountService.create');
  }

  /**
   * Update an existing account
   * @throws NOT_IMPLEMENTED
   */
  async update(id: string, data: UpdateAccountData): Promise<Account> {
    throw ServiceError.notImplemented('AccountService.update');
  }

  /**
   * Delete an account
   * @throws NOT_IMPLEMENTED
   */
  async delete(id: string): Promise<void> {
    throw ServiceError.notImplemented('AccountService.delete');
  }
}

/**
 * Singleton instance
 */
export const apiAccountService = new ApiAccountService();
