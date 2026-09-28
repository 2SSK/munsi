/**
 * Mock Account Service
 * 
 * In-memory implementation of IAccountService for development and testing.
 * Supports CRUD operations and account management.
 * 
 * @module services/mock/services/accountService
 */

import type { Account } from '@/types';
import type {
  IAccountService,
  CreateAccountData,
  UpdateAccountData,
} from '@/services/types';
import { ServiceError } from '@/services/types';
import { seedAccounts } from '../data';

/**
 * Generate a unique account ID
 */
function generateId(): string {
  return `acc-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * In-memory account storage
 */
let accounts: Account[] = [...seedAccounts];

/**
 * Mock implementation of IAccountService
 */
export class MockAccountService implements IAccountService {
  private debug: boolean;

  constructor(debug: boolean = false) {
    this.debug = debug;
    if (this.debug) {
      console.log('[MockAccountService] Initialized with', accounts.length, 'accounts');
    }
  }

  /**
   * List all accounts for a user
   * Note: In mock mode, we return all accounts regardless of userId
   */
  async list(userId: string): Promise<Account[]> {
    if (this.debug) {
      console.log('[MockAccountService] list called for user:', userId);
    }

    // In mock mode, we don't filter by userId
    return [...accounts];
  }

  /**
   * Get a single account by ID
   */
  async getById(id: string): Promise<Account | null> {
    if (this.debug) {
      console.log('[MockAccountService] getById called with id:', id);
    }

    const account = accounts.find((a) => a.id === id) || null;

    if (this.debug) {
      console.log('[MockAccountService] Found:', account ? 'yes' : 'no');
    }

    return account;
  }

  /**
   * Create a new account
   */
  async create(data: CreateAccountData): Promise<Account> {
    if (this.debug) {
      console.log('[MockAccountService] create called with data:', data);
    }

    // Validate required fields
    if (!data.name || data.name.trim() === '') {
      throw ServiceError.validation('Account name is required');
    }

    if (!data.type || !['cash', 'bank', 'credit', 'wallet'].includes(data.type)) {
      throw ServiceError.validation('Invalid account type');
    }

    const account: Account = {
      id: generateId(),
      name: data.name.trim(),
      type: data.type,
      balance: data.balance,
      color: data.color,
      currency: data.currency,
      creditLimit: data.creditLimit,
    };

    accounts.push(account);

    if (this.debug) {
      console.log('[MockAccountService] Created account:', account.id);
    }

    return account;
  }

  /**
   * Update an existing account
   */
  async update(id: string, data: UpdateAccountData): Promise<Account> {
    if (this.debug) {
      console.log('[MockAccountService] update called for id:', id, 'with data:', data);
    }

    const index = accounts.findIndex((a) => a.id === id);

    if (index === -1) {
      throw ServiceError.notFound('Account', id);
    }

    // Validate update data
    if (data.type !== undefined && !['cash', 'bank', 'credit', 'wallet'].includes(data.type)) {
      throw ServiceError.validation('Invalid account type');
    }

    const updatedAccount: Account = {
      ...accounts[index],
      ...data,
    };

    accounts[index] = updatedAccount;

    if (this.debug) {
      console.log('[MockAccountService] Updated account:', id);
    }

    return updatedAccount;
  }

  /**
   * Delete an account
   */
  async delete(id: string): Promise<void> {
    if (this.debug) {
      console.log('[MockAccountService] delete called for id:', id);
    }

    const index = accounts.findIndex((a) => a.id === id);

    if (index === -1) {
      throw ServiceError.notFound('Account', id);
    }

    accounts.splice(index, 1);

    if (this.debug) {
      console.log('[MockAccountService] Deleted account:', id);
    }
  }

  /**
   * Reset mock data to initial seed state
   */
  resetMockData(): void {
    accounts = [...seedAccounts];
    if (this.debug) {
      console.log('[MockAccountService] Reset to seed data');
    }
  }
}

/**
 * Singleton instance for convenience
 */
export const mockAccountService = new MockAccountService(__DEV__);
