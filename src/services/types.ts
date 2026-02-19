/**
 * Service Layer Types
 * 
 * Core interfaces and types for the service layer architecture.
 * Supports both mock and API implementations through a common interface.
 * 
 * @module services/types
 */

import type { Transaction, Account } from '@/types';

// ==========================================
// Error Handling
// ==========================================

/**
 * Standard error codes for service operations
 */
export type ServiceErrorCode =
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'CONFLICT'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'NOT_IMPLEMENTED'
  | 'INTERNAL_ERROR';

/**
 * Custom error class for service operations
 */
export class ServiceError extends Error {
  constructor(
    message: string,
    public code: ServiceErrorCode,
    public statusCode: number = 500,
    public details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ServiceError';
  }

  /**
   * Create a NOT_FOUND error
   */
  static notFound(resource: string, id?: string): ServiceError {
    return new ServiceError(
      `${resource}${id ? ` with id "${id}"` : ''} not found`,
      'NOT_FOUND',
      404
    );
  }

  /**
   * Create a VALIDATION_ERROR
   */
  static validation(message: string, details?: Record<string, unknown>): ServiceError {
    return new ServiceError(message, 'VALIDATION_ERROR', 400, details);
  }

  /**
   * Create an UNAUTHORIZED error
   */
  static unauthorized(message: string = 'Unauthorized'): ServiceError {
    return new ServiceError(message, 'UNAUTHORIZED', 401);
  }

  /**
   * Create a NOT_IMPLEMENTED error
   */
  static notImplemented(operation: string): ServiceError {
    return new ServiceError(
      `${operation} is not implemented in API service`,
      'NOT_IMPLEMENTED',
      501
    );
  }
}

// ==========================================
// Service Configuration
// ==========================================

/**
 * Configuration options for services
 */
export interface ServiceConfig {
  /** Enable debug logging */
  debug?: boolean;
  /** Request timeout in milliseconds */
  timeout?: number;
  /** Base URL for API services */
  baseUrl?: string;
}

// ==========================================
// Transaction Service Types
// ==========================================

/**
 * Parameters for listing transactions
 */
export interface TransactionListParams {
  /** Filter by account ID */
  accountId?: string;
  /** Filter by category */
  category?: string;
  /** Filter by transaction type */
  type?: 'income' | 'expense';
  /** Filter by date range - start date (ISO string) */
  startDate?: string;
  /** Filter by date range - end date (ISO string) */
  endDate?: string;
  /** Maximum number of results */
  limit?: number;
  /** Number of results to skip */
  offset?: number;
  /** Sort by field */
  sortBy?: 'date' | 'amount' | 'created_at';
  /** Sort direction */
  sortOrder?: 'asc' | 'desc';
}

/**
 * Data for creating a new transaction
 */
export interface CreateTransactionData {
  description: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
  accountId: string;
  date: string;
  userId: string;
}

/**
 * Data for updating an existing transaction
 */
export interface UpdateTransactionData {
  description?: string;
  amount?: number;
  type?: 'income' | 'expense';
  category?: string;
  accountId?: string;
  date?: string;
}

/**
 * Transaction service interface
 */
export interface ITransactionService {
  /**
   * List transactions with optional filtering
   */
  list(params: TransactionListParams): Promise<Transaction[]>;

  /**
   * Get a single transaction by ID
   */
  getById(id: string): Promise<Transaction | null>;

  /**
   * Create a new transaction
   */
  create(data: CreateTransactionData): Promise<Transaction>;

  /**
   * Update an existing transaction
   */
  update(id: string, data: UpdateTransactionData): Promise<Transaction>;

  /**
   * Delete a transaction
   */
  delete(id: string): Promise<void>;

  /**
   * Reset mock data to initial state (mock only)
   */
  resetMockData?(): void;
}

// ==========================================
// Account Service Types
// ==========================================

/**
 * Data for creating a new account
 */
export interface CreateAccountData {
  name: string;
  type: 'cash' | 'bank' | 'credit' | 'wallet';
  balance: number;
  color?: string;
  userId: string;
}

/**
 * Data for updating an existing account
 */
export interface UpdateAccountData {
  name?: string;
  type?: 'cash' | 'bank' | 'credit' | 'wallet';
  balance?: number;
  pending?: number;
  color?: string;
}

/**
 * Account service interface
 */
export interface IAccountService {
  /**
   * List all accounts for a user
   */
  list(userId: string): Promise<Account[]>;

  /**
   * Get a single account by ID
   */
  getById(id: string): Promise<Account | null>;

  /**
   * Create a new account
   */
  create(data: CreateAccountData): Promise<Account>;

  /**
   * Update an existing account
   */
  update(id: string, data: UpdateAccountData): Promise<Account>;

  /**
   * Delete an account
   */
  delete(id: string): Promise<void>;

  /**
   * Reset mock data to initial state (mock only)
   */
  resetMockData?(): void;
}

// ==========================================
// User Service Types
// ==========================================

/**
 * User entity
 */
export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

/**
 * Authentication credentials
 */
export interface Credentials {
  email: string;
  password: string;
}

/**
 * Authentication result
 */
export interface AuthResult {
  user: User;
  token: string;
}

/**
 * User service interface
 */
export interface IUserService {
  /**
   * Sign in with credentials
   */
  signIn(credentials: Credentials): Promise<AuthResult>;

  /**
   * Sign out current user
   */
  signOut(): Promise<void>;

  /**
   * Get current authenticated user
   */
  getCurrentUser(): Promise<User | null>;

  /**
   * Get user by ID
   */
  getById(id: string): Promise<User | null>;

  /**
   * Check if user is authenticated
   */
  isAuthenticated(): Promise<boolean>;
}

// ==========================================
// Service Factory Types
// ==========================================

/**
 * Service factory interface for dependency injection
 */
export interface IServiceFactory {
  transactionService: ITransactionService;
  accountService: IAccountService;
  userService: IUserService;
}
