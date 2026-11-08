/**
 * Business Finance API Layer
 * 
 * Centralized data access for business income tracking features including
 * income sources and transactions, backed by the Supabase services in @/services/api.
 * 
 * @module features/business/api
 * 
 * @example
 * ```typescript
 * // Fetch all businesses
 * const businesses = await businessApi.list();
 * 
 * // Get a single business
 * const business = await businessApi.getById('biz_1');
 * 
 * // Create new business
 * const newBusiness = await businessApi.create({
 *   name: 'Consulting',
 *   type: 'business',
 *   monthlyIncome: 5000,
 * });
 * ```
 */

import type {
  Business,
  BusinessTransaction,
  CreateBusinessInput,
  UpdateBusinessInput,
  CreateBusinessTransactionInput,
  UpdateBusinessTransactionInput,
  BusinessFilters,
  BusinessTransactionFilters,
} from '../types';
import { apiBusinessService } from '@/services/api';
import type { BusinessEntity, BusinessTransactionEntity } from '@/services/types';

/**
 * Map a DB-backed BusinessEntity onto the app Business shape.
 */
function toBusinessFromEntity(business: BusinessEntity): Business {
  return {
    id: business.id,
    name: business.name,
    type: business.type,
    description: business.description,
    monthlyIncome: business.monthlyIncome,
    totalIncome: business.totalIncome,
    transactionCount: business.transactionCount,
    lastActivity: business.lastActivity ?? '',
    createdAt: business.createdAt,
    isActive: business.isActive,
  };
}

/**
 * Map a DB-backed BusinessTransactionEntity onto the app BusinessTransaction
 * shape (categoryId is a reference into the shared categories tree; notes are
 * preserved).
 */
function toBusinessTransactionFromEntity(
  transaction: BusinessTransactionEntity
): BusinessTransaction {
  return {
    id: transaction.id,
    businessId: transaction.businessId,
    description: transaction.description,
    amount: transaction.amount,
    type: transaction.type,
    date: transaction.date,
    categoryId: transaction.categoryId ?? undefined,
    notes: transaction.notes ?? undefined,
    createdAt: transaction.createdAt,
  };
}

// ==========================================
// API Implementation
// ==========================================

/**
 * Business API endpoints
 */
const businessApiEndpoints = {
  /**
   * Fetch all businesses with optional filters
   * 
   * @param filters - Optional filters for businesses
   * @returns Promise resolving to array of businesses
   * 
   * @example
   * ```typescript
   * // Get all active freelance businesses
   * const freelancers = await businessApi.list({ type: 'freelance', isActive: true });
   * ```
   */
  async list(filters?: BusinessFilters): Promise<Business[]> {
    // filter server-side (type / active / ilike search).
    const businesses = await apiBusinessService.listBusinesses(undefined, {
      type: filters?.type,
      isActive: filters?.isActive,
      search: filters?.search,
    });
    return businesses.map(toBusinessFromEntity);
  },

  /**
   * Get a single business by ID
   * 
   * @param id - Business ID
   * @returns Promise resolving to business
   */
  async getById(id: string): Promise<Business> {
    const business = await apiBusinessService.getBusinessById(undefined, id);
    if (!business) {
      throw new Error(`Business ${id} not found`);
    }
    return toBusinessFromEntity(business);
  },

  /**
   * Create a new business/income source
   * 
   * @param data - Business data without ID
   * @returns Promise resolving to created business
   * 
   * @example
   * ```typescript
   * const business = await businessApi.create({
   *   name: 'Consulting Business',
   *   type: 'business',
   *   monthlyIncome: 5000,
   * });
   * ```
   */
  async create(data: CreateBusinessInput): Promise<Business> {
    const created = await apiBusinessService.createBusiness({
      name: data.name,
      type: data.type,
      description: data.description ?? undefined,
      monthlyIncome: data.monthlyIncome,
    });
    return toBusinessFromEntity(created);
  },

  /**
   * Update an existing business
   * 
   * @param id - Business ID
   * @param data - Partial business data to update
   * @returns Promise resolving to updated business
   */
  async update(id: string, data: UpdateBusinessInput): Promise<Business> {
    const updated = await apiBusinessService.updateBusiness(undefined, id, {
      name: data.name,
      type: data.type,
      description: data.description,
      monthlyIncome: data.monthlyIncome,
      isActive: data.isActive,
    });
    return toBusinessFromEntity(updated);
  },

  /**
   * Delete a business
   * 
   * @param id - Business ID
   * @returns Promise resolving to void
   */
  async delete(id: string): Promise<void> {
    // business_transactions are CASCADE-deleted by the DB.
    await apiBusinessService.deleteBusiness(undefined, id);
  },
};

/**
 * Business Transaction API endpoints
 */
const transactionApiEndpoints = {
  /**
   * Fetch transactions with optional filters
   * 
   * @param filters - Optional filters for transactions
   * @returns Promise resolving to array of transactions
   */
  async list(filters?: BusinessTransactionFilters): Promise<BusinessTransaction[]> {
    // filter server-side (business / type / date range).
    const transactions = await apiBusinessService.listTransactions(undefined, {
      businessId: filters?.businessId,
      type: filters?.type,
      startDate: filters?.startDate,
      endDate: filters?.endDate,
    });
    return transactions.map(toBusinessTransactionFromEntity);
  },

  /**
   * Get a single transaction by ID
   * 
   * @param id - Transaction ID
   * @returns Promise resolving to transaction
   */
  async getById(id: string): Promise<BusinessTransaction> {
    const transaction = await apiBusinessService.getTransactionById(undefined, id);
    if (!transaction) {
      throw new Error(`Transaction ${id} not found`);
    }
    return toBusinessTransactionFromEntity(transaction);
  },

  /**
   * Create a new transaction
   * 
   * @param data - Transaction data without ID
   * @returns Promise resolving to created transaction
   */
  async create(data: CreateBusinessTransactionInput): Promise<BusinessTransaction> {
    // the DB trigger maintains totalIncome / transactionCount /
    // lastActivity from the inserted row; categoryId references the shared
    // categories tree.
    const created = await apiBusinessService.createTransaction({
      businessId: data.businessId,
      description: data.description,
      amount: data.amount,
      type: data.type,
      date: data.date,
      categoryId: data.categoryId ?? null,
      notes: data.notes ?? null,
    });
    return toBusinessTransactionFromEntity(created);
  },

  /**
   * Update an existing transaction
   * 
   * @param id - Transaction ID
   * @param data - Partial transaction data to update
   * @returns Promise resolving to updated transaction
   */
  async update(id: string, data: UpdateBusinessTransactionInput): Promise<BusinessTransaction> {
    const updated = await apiBusinessService.updateTransaction(undefined, id, {
      description: data.description,
      amount: data.amount,
      type: data.type,
      date: data.date,
      categoryId: data.categoryId,
      notes: data.notes,
    });
    return toBusinessTransactionFromEntity(updated);
  },

  /**
   * Delete a transaction
   * 
   * @param id - Transaction ID
   * @returns Promise resolving to void
   */
  async delete(id: string): Promise<void> {
    await apiBusinessService.deleteTransaction(undefined, id);
  },
};

/**
 * Business Finance API
 * 
 * Unified API interface for all business income tracking operations
 */
export const businessApi = {
  businesses: businessApiEndpoints,
  transactions: transactionApiEndpoints,
};

/**
 * Type exports for API methods
 */
export type BusinessApi = typeof businessApi;
export type BusinessEndpoints = typeof businessApiEndpoints;
export type TransactionEndpoints = typeof transactionApiEndpoints;
