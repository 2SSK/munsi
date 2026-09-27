/**
 * API Services Barrel Export
 * 
 * Central export point for all API services.
 * 
 * @module services/api
 */

// Transaction Service
export { ApiTransactionService, apiTransactionService, toTransaction } from './transactionService';

// Account Service
export { ApiAccountService, apiAccountService, toAccount } from './accountService';

// User Service
export { ApiUserService, apiUserService, toUser } from './userService';
export type { ProfileUpdateData } from './userService';

// People Service
export { ApiPeopleService, apiPeopleService, toPerson, toPersonTransaction } from './peopleService';

// Business Service
export {
  ApiBusinessService,
  apiBusinessService,
  toBusiness,
  toBusinessTransaction,
} from './businessService';

// Category Service
export { ApiCategoryService, apiCategoryService, toCategory } from './categoryService';

// Supabase error/auth helpers
export { toServiceError, requireUserId, escapeLike } from './supabaseUtils';

// Re-export API client
export { apiClient, ApiClient, ApiError } from './client';
export type { ApiResponse } from './client';
