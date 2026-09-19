/**
 * Services Layer
 * 
 * Central export point for all services.
 * Implements the adapter pattern to switch between mock and API implementations.
 * 
 * Configuration:
 * - Set EXPO_USE_MOCKS=true to use mock services
 * - In development (__DEV__=true), mocks are used by default
 * - In production, API services are used
 * 
 * Usage:
 * import { transactionService, accountService, userService } from '@/services';
 * const transactions = await transactionService.list({ userId: '123' });
 */

import type {
  ITransactionService,
  IAccountService,
  IUserService,
} from './types';

// Import implementations
import { mockTransactionService, mockAccountService, mockUserService } from './mock/services';
import { apiTransactionService, apiAccountService, apiUserService } from './api';

// ==========================================
// Service Selection Logic
// ==========================================

/**
 * Determine if mocks should be used
 * Priority: EXPO_USE_MOCKS env var > __DEV__ global
 */
const USE_MOCKS = 
  process.env.EXPO_PUBLIC_USE_MOCKS === 'true' || 
  (typeof __DEV__ !== 'undefined' && __DEV__);

/**
 * Create user service instance (mock for development, apiUserService in
 * real mode — backed by Supabase Auth + the profiles table).
 */
const createUserService = (): IUserService => {
  if (USE_MOCKS) {
    return mockUserService;
  }
  return apiUserService;
};

// ==========================================
// Service Exports
// ==========================================

/**
 * Transaction service instance
 * Use this for all transaction operations
 */
export const transactionService: ITransactionService = USE_MOCKS 
  ? mockTransactionService 
  : apiTransactionService;

/**
 * Account service instance
 * Use this for all account operations
 */
export const accountService: IAccountService = USE_MOCKS 
  ? mockAccountService 
  : apiAccountService;

/**
 * User service instance
 * Use this for authentication and user operations
 */
export const userService: IUserService = createUserService();

// ==========================================
// Mock Data Management
// ==========================================

/**
 * Reset all mock data to initial seed state
 * Only available when using mock services
 */
export function resetAllMockData(): void {
  if (USE_MOCKS) {
    mockTransactionService.resetMockData?.();
    mockAccountService.resetMockData?.();
    console.log('[Services] All mock data reset to seed state');
  } else {
    console.warn('[Services] resetAllMockData is only available in mock mode');
  }
}

/**
 * Check if mock services are being used
 */
export function isUsingMocks(): boolean {
  return USE_MOCKS;
}

// ==========================================
// Re-exports
// ==========================================

// Service Types
export type {
  ITransactionService,
  IAccountService,
  IUserService,
  TransactionListParams,
  CreateTransactionData,
  UpdateTransactionData,
  CreateAccountData,
  UpdateAccountData,
  User,
  Credentials,
  AuthResult,
  ServiceConfig,
  ServiceErrorCode,
  // Category service
  ICategoryService,
  CategoryEntity,
  CreateCategoryData,
  UpdateCategoryData,
  // People service
  IPeopleService,
  PersonEntity,
  PersonTransactionEntity,
  PersonListParams,
  CreatePersonData,
  UpdatePersonData,
  CreatePersonTransactionData,
  UpdatePersonTransactionData,
  // Business service
  IBusinessService,
  BusinessEntity,
  BusinessTransactionEntity,
  BusinessListParams,
  BusinessTransactionListParams,
  CreateBusinessData,
  UpdateBusinessData,
  CreateBusinessTransactionData,
  UpdateBusinessTransactionData,
} from './types';

export { ServiceError } from './types';

// API Client
export { apiClient, ApiClient, ApiError } from './api/client';
export type { ApiResponse } from './api/client';

// Storage Service
export { storage, StorageService, StorageError } from './storage/asyncStorage';
