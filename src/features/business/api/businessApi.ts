/**
 * Business Finance API Layer
 * 
 * Centralized data access for business income tracking features including
 * income sources and transactions. Supports both mock mode (development) and real API mode.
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
import { useApi } from '@/config';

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
// Mock Data
// ==========================================

/**
 * Mock businesses for development
 */
const mockBusinesses: Business[] = [
  {
    id: 'biz_1',
    name: 'Freelance Design',
    type: 'freelance',
    description: 'UI/UX design services for startups',
    monthlyIncome: 3500,
    totalIncome: 42000,
    transactionCount: 24,
    lastActivity: '2024-01-15',
    createdAt: '2023-01-01',
    isActive: true,
  },
  {
    id: 'biz_2',
    name: 'Rental Property',
    type: 'rental',
    description: 'Downtown apartment rental',
    monthlyIncome: 1800,
    totalIncome: 21600,
    transactionCount: 12,
    lastActivity: '2024-01-01',
    createdAt: '2023-01-01',
    isActive: true,
  },
  {
    id: 'biz_3',
    name: 'Stock Portfolio',
    type: 'investment',
    description: 'Dividend stocks and index funds',
    monthlyIncome: 450,
    totalIncome: 5400,
    transactionCount: 12,
    lastActivity: '2024-01-10',
    createdAt: '2023-01-01',
    isActive: true,
  },
  {
    id: 'biz_4',
    name: "Shah's Brick Kiln",
    type: 'business',
    description: 'Brick manufacturing — coal, clay, labour, transport, utilities',
    monthlyIncome: 18500,
    totalIncome: 222000,
    transactionCount: 60,
    lastActivity: '2024-01-12',
    createdAt: '2022-01-01',
    isActive: true,
  },
  {
    id: 'biz_5',
    name: 'Consulting (Inactive)',
    type: 'business',
    description: 'IT consulting - paused',
    monthlyIncome: 0,
    totalIncome: 15000,
    transactionCount: 10,
    lastActivity: '2023-06-15',
    createdAt: '2022-01-01',
    isActive: false,
  },
];

/**
 * Mock transactions for development
 */
const mockBusinessTransactions: BusinessTransaction[] = [
  // Freelance Design transactions
  {
    id: 'bt_1',
    businessId: 'biz_1',
    description: 'Website redesign project',
    amount: 2500,
    type: 'income',
    date: '2024-01-15',
    categoryId: '00000000-0000-4000-8000-000000000312',
    createdAt: '2024-01-15T10:00:00Z',
  },
  {
    id: 'bt_2',
    businessId: 'biz_1',
    description: 'Software subscription',
    amount: 50,
    type: 'expense',
    date: '2024-01-10',
    categoryId: '00000000-0000-4000-8000-0000000002a7',
    createdAt: '2024-01-10T10:00:00Z',
  },
  {
    id: 'bt_3',
    businessId: 'biz_1',
    description: 'Mobile app design',
    amount: 1200,
    type: 'income',
    date: '2024-01-05',
    categoryId: '00000000-0000-4000-8000-000000000312',
    createdAt: '2024-01-05T10:00:00Z',
  },
  // Rental Property transactions
  {
    id: 'bt_4',
    businessId: 'biz_2',
    description: 'January rent',
    amount: 1800,
    type: 'income',
    date: '2024-01-01',
    categoryId: '00000000-0000-4000-8000-000000000316',
    createdAt: '2024-01-01T10:00:00Z',
  },
  {
    id: 'bt_5',
    businessId: 'biz_2',
    description: 'Property maintenance',
    amount: 150,
    type: 'expense',
    date: '2024-01-05',
    categoryId: '00000000-0000-4000-8000-0000000002a6',
    createdAt: '2024-01-05T10:00:00Z',
  },
  // Stock Portfolio transactions
  {
    id: 'bt_6',
    businessId: 'biz_3',
    description: 'Q4 dividend - Apple',
    amount: 120,
    type: 'income',
    date: '2024-01-10',
    categoryId: '00000000-0000-4000-8000-000000000313',
    createdAt: '2024-01-10T10:00:00Z',
  },
  {
    id: 'bt_7',
    businessId: 'biz_3',
    description: 'Q4 dividend - Microsoft',
    amount: 85,
    type: 'income',
    date: '2024-01-10',
    categoryId: '00000000-0000-4000-8000-000000000313',
    createdAt: '2024-01-10T10:00:00Z',
  },
  // Side Business transactions
  {
    id: 'bt_8',
    businessId: 'biz_4',
    description: 'Brick sales — January batch',
    amount: 45000,
    type: 'income',
    date: '2024-01-20',
    categoryId: '00000000-0000-4000-8000-000000000315',
    createdAt: '2024-01-20T10:00:00Z',
  },
  {
    id: 'bt_9',
    businessId: 'biz_4',
    description: 'Coal purchase',
    amount: 8500,
    type: 'expense',
    date: '2024-01-05',
    categoryId: '00000000-0000-4000-8000-0000000002a1',
    createdAt: '2024-01-05T10:00:00Z',
  },
  {
    id: 'bt_10',
    businessId: 'biz_4',
    description: 'Clay sourcing',
    amount: 3200,
    type: 'expense',
    date: '2024-01-06',
    categoryId: '00000000-0000-4000-8000-0000000002a2',
    createdAt: '2024-01-06T10:00:00Z',
  },
  {
    id: 'bt_11',
    businessId: 'biz_4',
    description: 'Labour wages — January',
    amount: 12000,
    type: 'expense',
    date: '2024-01-28',
    categoryId: '00000000-0000-4000-8000-0000000002a3',
    createdAt: '2024-01-28T10:00:00Z',
  },
  {
    id: 'bt_12',
    businessId: 'biz_4',
    description: 'Trucking — finished bricks to depot',
    amount: 2800,
    type: 'expense',
    date: '2024-01-21',
    categoryId: '00000000-0000-4000-8000-0000000002a4',
    createdAt: '2024-01-21T10:00:00Z',
  },
];

// ==========================================
// Configuration
// ==========================================

/**
 * Feature flag to enable mock mode.
 *
 * Derived from the global `EXPO_PUBLIC_USE_API` env flag (Phase 3.2): when
 * `useApi` is true the api layer serves real Supabase data; otherwise it
 * serves the in-memory mock dataset. The store layer reads the same flag for
 * its refetch-after-mutate / filter pass-through semantics, so both layers
 * switch together — a single env var controls the whole seam.
 *
 * For a staged per-feature rollout ahead of the global cutover (Phase 3.4),
 * temporarily hardcode `false` here for that one feature while the others
 * stay on mocks.
 */
const USE_MOCK_MODE = !useApi;

/**
 * Simulates network delay for realistic testing
 */
const simulateDelay = (ms: number = 300): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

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
    if (USE_MOCK_MODE) {
      await simulateDelay();

      let filtered = [...mockBusinesses];

      // Apply type filter
      if (filters?.type) {
        filtered = filtered.filter((b) => b.type === filters.type);
      }

      // Apply active status filter
      if (filters?.isActive !== undefined) {
        filtered = filtered.filter((b) => b.isActive === filters.isActive);
      }

      // Apply search filter
      if (filters?.search) {
        const searchLower = filters.search.toLowerCase();
        filtered = filtered.filter(
          (b) =>
            b.name.toLowerCase().includes(searchLower) ||
            b.description?.toLowerCase().includes(searchLower)
        );
      }

      // Sort by last activity (most recent first)
      filtered.sort(
        (a, b) => new Date(b.lastActivity).getTime() - new Date(a.lastActivity).getTime()
      );

      return filtered;
    }

    // Real API: filter server-side (type / active / ilike search).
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
    if (USE_MOCK_MODE) {
      await simulateDelay(100);
      const business = mockBusinesses.find((b) => b.id === id);
      if (!business) {
        throw new Error(`Business ${id} not found`);
      }
      return business;
    }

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
    if (USE_MOCK_MODE) {
      await simulateDelay(200);

      const newBusiness: Business = {
        id: `biz_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        name: data.name,
        type: data.type,
        description: data.description || '',
        monthlyIncome: data.monthlyIncome || 0,
        totalIncome: 0,
        transactionCount: 0,
        lastActivity: new Date().toISOString().split('T')[0],
        createdAt: new Date().toISOString().split('T')[0],
        isActive: true,
      };

      // In real implementation, this would be persisted
      mockBusinesses.unshift(newBusiness);

      return newBusiness;
    }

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
    if (USE_MOCK_MODE) {
      await simulateDelay(200);

      const index = mockBusinesses.findIndex((b) => b.id === id);
      if (index === -1) {
        throw new Error(`Business ${id} not found`);
      }

      const updated: Business = {
        ...mockBusinesses[index],
        ...data,
      };

      mockBusinesses[index] = updated;
      return updated;
    }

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
    if (USE_MOCK_MODE) {
      await simulateDelay(200);

      const index = mockBusinesses.findIndex((b) => b.id === id);
      if (index === -1) {
        throw new Error(`Business ${id} not found`);
      }

      // Also delete associated transactions
      const txIndicesToRemove = mockBusinessTransactions
        .map((t, idx) => (t.businessId === id ? idx : -1))
        .filter((idx) => idx !== -1)
        .reverse(); // Remove from end to preserve indices

      txIndicesToRemove.forEach((idx) => {
        mockBusinessTransactions.splice(idx, 1);
      });

      mockBusinesses.splice(index, 1);
      return;
    }

    // Real API: business_transactions are CASCADE-deleted by the DB.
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
    if (USE_MOCK_MODE) {
      await simulateDelay();

      let filtered = [...mockBusinessTransactions];

      // Apply business filter
      if (filters?.businessId) {
        filtered = filtered.filter((t) => t.businessId === filters.businessId);
      }

      // Apply type filter
      if (filters?.type) {
        filtered = filtered.filter((t) => t.type === filters.type);
      }

      // Apply date range filters
      if (filters?.startDate) {
        const start = new Date(filters.startDate);
        filtered = filtered.filter((t) => new Date(t.date) >= start);
      }

      if (filters?.endDate) {
        const end = new Date(filters.endDate);
        filtered = filtered.filter((t) => new Date(t.date) <= end);
      }

      // Sort by date (newest first)
      filtered.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      return filtered;
    }

    // Real API: filter server-side (business / type / date range).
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
    if (USE_MOCK_MODE) {
      await simulateDelay(100);
      const transaction = mockBusinessTransactions.find((t) => t.id === id);
      if (!transaction) {
        throw new Error(`Transaction ${id} not found`);
      }
      return transaction;
    }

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
    if (USE_MOCK_MODE) {
      await simulateDelay(200);

      const newTransaction: BusinessTransaction = {
        id: `bt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        businessId: data.businessId,
        description: data.description,
        amount: data.amount,
        type: data.type,
        date: data.date,
        categoryId: data.categoryId,
        notes: data.notes,
        createdAt: new Date().toISOString(),
      };

      // Update business stats
      const businessIndex = mockBusinesses.findIndex((b) => b.id === data.businessId);
      if (businessIndex !== -1) {
        const business = mockBusinesses[businessIndex];
        mockBusinesses[businessIndex] = {
          ...business,
          totalIncome: data.type === 'income' 
            ? business.totalIncome + data.amount 
            : business.totalIncome,
          transactionCount: business.transactionCount + 1,
          lastActivity: data.date,
        };
      }

      mockBusinessTransactions.unshift(newTransaction);
      return newTransaction;
    }

    // Real API: the DB trigger maintains totalIncome / transactionCount /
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
    if (USE_MOCK_MODE) {
      await simulateDelay(200);

      const index = mockBusinessTransactions.findIndex((t) => t.id === id);
      if (index === -1) {
        throw new Error(`Transaction ${id} not found`);
      }

      const updated: BusinessTransaction = {
        ...mockBusinessTransactions[index],
        ...data,
      };

      mockBusinessTransactions[index] = updated;
      return updated;
    }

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
    if (USE_MOCK_MODE) {
      await simulateDelay(200);

      const index = mockBusinessTransactions.findIndex((t) => t.id === id);
      if (index === -1) {
        throw new Error(`Transaction ${id} not found`);
      }

      mockBusinessTransactions.splice(index, 1);
      return;
    }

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
