/**
 * Services Layer
 *
 * Central export point for all services. Every service is the Supabase-backed
 * implementation from ./api (the mock layer was removed at the Phase 3.4
 * cutover).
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
import { apiTransactionService, apiAccountService, apiUserService } from './api';

/** Transaction service instance */
export const transactionService: ITransactionService = apiTransactionService;

/** Account service instance */
export const accountService: IAccountService = apiAccountService;

/** User service instance (Supabase Auth + the profiles table) */
export const userService: IUserService = apiUserService;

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

// Storage Service
export { storage, StorageService, StorageError } from './storage/asyncStorage';
