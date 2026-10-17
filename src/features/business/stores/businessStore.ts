/**
 * Business Finance Zustand Store
 * 
 * Centralized state management for business income tracking features.
 * Implements optimistic updates for CRUD operations with rollback on failure.
 * 
 * @module features/business/stores
 * 
 * @example
 * ```typescript
 * // In a component
 * const { businesses, fetchBusinesses, createBusiness } = useBusinessStore();
 * 
 * // Using selectors for derived data
 * const stats = useBusinessStats();
 * const selectedBusiness = useSelectedBusiness();
 * ```
 */

import { useMemo } from 'react';
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';
import { useApi } from '@/config';
import type {
  Business,
  BusinessTransaction,
  CreateBusinessInput,
  UpdateBusinessInput,
  CreateBusinessTransactionInput,
  UpdateBusinessTransactionInput,
  BusinessFilters,
  BusinessStats,
  SingleBusinessStats,
  MonthlyPnL,
} from '../types';
import { businessApi } from '../api';
import {
  calculateBusinessStats,
  calculateMonthlyPnL,
  calculateSingleBusinessStats,
  withLiveStats,
} from '../utils';

// ==========================================
// Types
// ==========================================

/**
 * Per-feature lever for the business feature (Phase 3.2).
 *
 * A pure re-export of the global `useApi` flag (`EXPO_PUBLIC_USE_API`). It
 * drives the store-side refetch-after-mutate semantics and server-side filter
 * pass-through; the api layer derives its mock↔real data-source switch from
 * the same flag, so both layers flip together as ONE seam.
 *
 * Staged per-feature rollout ahead of the global cutover (Phase 3.4) is done
 * by temporarily hardcoding the api layer's `USE_MOCK_MODE` const in
 * `features/{feature}/api/*.ts` — do NOT flip this lever alone, or store
 * semantics would disagree with the data source.
 */
export const useBusinessApi = useApi;

/**
 * Business store state interface
 */
export interface BusinessState {
  // Data
  businesses: Business[];
  transactions: BusinessTransaction[];
  selectedBusinessId: string | null;

  // Loading states
  isLoading: boolean;
  isLoadingBusinesses: boolean;
  isLoadingTransactions: boolean;
  error: string | null;

  // Actions - Data Fetching
  fetchBusinesses: (filters?: BusinessFilters) => Promise<void>;
  fetchTransactions: (businessId?: string) => Promise<void>;
  fetchAll: () => Promise<void>;

  // Actions - Business CRUD
  createBusiness: (data: CreateBusinessInput) => Promise<Business>;
  updateBusiness: (id: string, data: UpdateBusinessInput) => Promise<Business>;
  deleteBusiness: (id: string) => Promise<void>;

  // Actions - Transaction CRUD
  createTransaction: (data: CreateBusinessTransactionInput) => Promise<BusinessTransaction>;
  updateTransaction: (id: string, data: UpdateBusinessTransactionInput) => Promise<BusinessTransaction>;
  deleteTransaction: (id: string) => Promise<void>;

  // Actions - Selection
  setSelectedBusiness: (id: string | null) => void;

  // Actions - State Management
  reset: () => void;
  setError: (error: string | null) => void;
}

/**
 * Initial state for the store
 */
const initialState = {
  businesses: [],
  transactions: [],
  selectedBusinessId: null,
  isLoading: false,
  isLoadingBusinesses: false,
  isLoadingTransactions: false,
  error: null,
};

/**
 * Convert error to user-friendly message
 */
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    // Convert technical errors to user-friendly messages
    if (error.message.includes('not found')) {
      return 'Item not found. It may have been deleted.';
    }
    if (error.message.includes('network') || error.message.includes('fetch')) {
      return 'Network error. Please check your connection.';
    }
    return error.message;
  }
  return 'An unexpected error occurred. Please try again.';
}

// ==========================================
// Store Creation
// ==========================================

export const useBusinessStore = create<BusinessState>()(
  devtools(
    (set, get) => ({
      ...initialState,

      // ==========================================
      // Data Fetching Actions
      // ==========================================

      fetchBusinesses: async (filters?: BusinessFilters) => {
        set({ isLoadingBusinesses: true, error: null }, false, 'fetchBusinesses/start');

        try {
          // Filters pass through to the api layer in BOTH modes; when useApi
          // is true the real API applies them server-side (type/isActive/
          // search as params to list()) instead of filtering in-memory.
          const businesses = await businessApi.businesses.list(filters);
          set({ businesses, isLoadingBusinesses: false }, false, 'fetchBusinesses/success');
        } catch (error) {
          console.error('[Business] Fetch businesses failed:', error);
          const errorMessage = getErrorMessage(error);
          set({ error: errorMessage, isLoadingBusinesses: false }, false, 'fetchBusinesses/error');
        }
      },

      fetchTransactions: async (businessId?: string) => {
        set({ isLoadingTransactions: true, error: null }, false, 'fetchTransactions/start');

        try {
          const transactions = await businessApi.transactions.list(
            businessId ? { businessId } : undefined
          );
          set({ transactions, isLoadingTransactions: false }, false, 'fetchTransactions/success');
        } catch (error) {
          console.error('[Business] Fetch transactions failed:', error);
          const errorMessage = getErrorMessage(error);
          set({ error: errorMessage, isLoadingTransactions: false }, false, 'fetchTransactions/error');
        }
      },

      fetchAll: async () => {
        set({ isLoading: true, error: null }, false, 'fetchAll/start');

        try {
          const [businesses, transactions] = await Promise.all([
            businessApi.businesses.list(),
            businessApi.transactions.list(),
          ]);

          set(
            { businesses, transactions, isLoading: false },
            false,
            'fetchAll/success'
          );
        } catch (error) {
          console.error('[Business] Fetch all failed:', error);
          const errorMessage = getErrorMessage(error);
          set({ error: errorMessage, isLoading: false }, false, 'fetchAll/error');
        }
      },

      // ==========================================
      // Business CRUD Actions with Optimistic Updates
      // ==========================================

      createBusiness: async (data: CreateBusinessInput) => {
        const { businesses } = get();

        // Optimistic update - create temporary business
        const tempId = `temp_${Date.now()}`;
        const optimisticBusiness: Business = {
          id: tempId,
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

        // Add to beginning of array
        set(
          { businesses: [optimisticBusiness, ...businesses] },
          false,
          'createBusiness/optimistic'
        );

        try {
          const newBusiness = await businessApi.businesses.create(data);

          // Replace temp with real business
          set(
            (state) => ({
              businesses: state.businesses.map((b) =>
                b.id === tempId ? newBusiness : b
              ),
            }),
            false,
            'createBusiness/success'
          );

          // API mode: server is the source of truth — re-fetch the businesses.
          if (useBusinessApi) {
            await get().fetchBusinesses();
          }

          return newBusiness;
        } catch (error) {
          console.error('[Business] Create business failed:', error);

          // Rollback - remove optimistic business
          set(
            (state) => ({
              businesses: state.businesses.filter((b) => b.id !== tempId),
              error: getErrorMessage(error),
            }),
            false,
            'createBusiness/rollback'
          );

          throw error;
        }
      },

      updateBusiness: async (id: string, data: UpdateBusinessInput) => {
        const { businesses } = get();

        // Store previous state for rollback
        const previousBusiness = businesses.find((b) => b.id === id);
        if (!previousBusiness) {
          throw new Error(`Business ${id} not found`);
        }

        // Optimistic update
        const updatedBusiness: Business = {
          ...previousBusiness,
          ...data,
        };

        set(
          (state) => ({
            businesses: state.businesses.map((b) =>
              b.id === id ? updatedBusiness : b
            ),
          }),
          false,
          'updateBusiness/optimistic'
        );

        try {
          const result = await businessApi.businesses.update(id, data);

          // Update with server response
          set(
            (state) => ({
              businesses: state.businesses.map((b) =>
                b.id === id ? result : b
              ),
            }),
            false,
            'updateBusiness/success'
          );

          // API mode: re-fetch the businesses list to converge with server truth.
          if (useBusinessApi) {
            await get().fetchBusinesses();
          }

          return result;
        } catch (error) {
          console.error('[Business] Update business failed:', error);

          // Rollback to previous state
          set(
            (state) => ({
              businesses: state.businesses.map((b) =>
                b.id === id ? previousBusiness : b
              ),
              error: getErrorMessage(error),
            }),
            false,
            'updateBusiness/rollback'
          );

          throw error;
        }
      },

      deleteBusiness: async (id: string) => {
        const { businesses, transactions } = get();

        // Store previous state for rollback
        const previousBusiness = businesses.find((b) => b.id === id);
        const previousTransactions = transactions.filter((t) => t.businessId === id);

        // Optimistic delete - remove business and associated transactions
        set(
          (state) => ({
            businesses: state.businesses.filter((b) => b.id !== id),
            transactions: state.transactions.filter((t) => t.businessId !== id),
          }),
          false,
          'deleteBusiness/optimistic'
        );

        try {
          await businessApi.businesses.delete(id);
          // Success - business and transactions already removed. In API mode
          // re-fetch both lists (server may have cascaded dependent rows).
          if (useBusinessApi) {
            await get().fetchBusinesses();
            await get().fetchTransactions();
          }
        } catch (error) {
          console.error('[Business] Delete business failed:', error);

          // Rollback - restore business and transactions
          if (previousBusiness) {
            set(
              (state) => ({
                businesses: [...state.businesses, previousBusiness],
                transactions: [...state.transactions, ...previousTransactions],
                error: getErrorMessage(error),
              }),
              false,
              'deleteBusiness/rollback'
            );
          }

          throw error;
        }
      },

      // ==========================================
      // Transaction CRUD Actions with Optimistic Updates
      // ==========================================

      createTransaction: async (data: CreateBusinessTransactionInput) => {
        const { transactions } = get();

        // Optimistic update - create temporary transaction
        const tempId = `temp_${Date.now()}`;
        const optimisticTransaction: BusinessTransaction = {
          id: tempId,
          businessId: data.businessId,
          description: data.description,
          amount: data.amount,
          type: data.type,
          date: data.date,
          categoryId: data.categoryId,
          notes: data.notes,
          createdAt: new Date().toISOString(),
        };

        // Add to beginning of array
        set(
          { transactions: [optimisticTransaction, ...transactions] },
          false,
          'createTransaction/optimistic'
        );

        try {
          const newTransaction = await businessApi.transactions.create(data);

          // Replace temp with real transaction
          set(
            (state) => ({
              transactions: state.transactions.map((t) =>
                t.id === tempId ? newTransaction : t
              ),
            }),
            false,
            'createTransaction/success'
          );

          // API mode: re-fetch the full transaction list (selectors filter by
          // businessId, so the full list keeps every view consistent).
          if (useBusinessApi) {
            await get().fetchTransactions();
          }

          return newTransaction;
        } catch (error) {
          console.error('[Business] Create transaction failed:', error);

          // Rollback - remove optimistic transaction
          set(
            (state) => ({
              transactions: state.transactions.filter((t) => t.id !== tempId),
              error: getErrorMessage(error),
            }),
            false,
            'createTransaction/rollback'
          );

          throw error;
        }
      },

      updateTransaction: async (id: string, data: UpdateBusinessTransactionInput) => {
        const { transactions } = get();

        // Store previous state for rollback
        const previousTransaction = transactions.find((t) => t.id === id);
        if (!previousTransaction) {
          throw new Error(`Transaction ${id} not found`);
        }

        // Optimistic update
        const updatedTransaction: BusinessTransaction = {
          ...previousTransaction,
          ...data,
        };

        set(
          (state) => ({
            transactions: state.transactions.map((t) =>
              t.id === id ? updatedTransaction : t
            ),
          }),
          false,
          'updateTransaction/optimistic'
        );

        try {
          const result = await businessApi.transactions.update(id, data);

          // Update with server response
          set(
            (state) => ({
              transactions: state.transactions.map((t) =>
                t.id === id ? result : t
              ),
            }),
            false,
            'updateTransaction/success'
          );

          // API mode: re-fetch the full transaction list to converge with
          // server truth.
          if (useBusinessApi) {
            await get().fetchTransactions();
          }

          return result;
        } catch (error) {
          console.error('[Business] Update transaction failed:', error);

          // Rollback to previous state
          set(
            (state) => ({
              transactions: state.transactions.map((t) =>
                t.id === id ? previousTransaction : t
              ),
              error: getErrorMessage(error),
            }),
            false,
            'updateTransaction/rollback'
          );

          throw error;
        }
      },

      deleteTransaction: async (id: string) => {
        const { transactions } = get();

        // Store previous state for rollback
        const previousTransaction = transactions.find((t) => t.id === id);

        // Optimistic delete
        set(
          (state) => ({
            transactions: state.transactions.filter((t) => t.id !== id),
          }),
          false,
          'deleteTransaction/optimistic'
        );

        try {
          await businessApi.transactions.delete(id);
          // Success - transaction already removed. In API mode re-fetch the
          // full transaction list from the server.
          if (useBusinessApi) {
            await get().fetchTransactions();
          }
        } catch (error) {
          console.error('[Business] Delete transaction failed:', error);

          // Rollback - restore transaction
          if (previousTransaction) {
            set(
              (state) => ({
                transactions: [...state.transactions, previousTransaction].sort(
                  (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
                ),
                error: getErrorMessage(error),
              }),
              false,
              'deleteTransaction/rollback'
            );
          }

          throw error;
        }
      },

      // ==========================================
      // Selection Actions
      // ==========================================

      setSelectedBusiness: (id: string | null) => {
        set({ selectedBusinessId: id }, false, 'setSelectedBusiness');
      },

      // ==========================================
      // State Management Actions
      // ==========================================

      reset: () => {
        set(initialState, false, 'reset');
      },

      setError: (error: string | null) => {
        set({ error }, false, 'setError');
      },
    }),
    { name: 'BusinessStore' }
  )
);

// ==========================================
// Selector Hooks
// ==========================================

/**
 * Memo cache for useBusinessMonthlyPnL.
 *
 * The P&L result contains a nested `byCategory` record, so returning a fresh
 * object every call would fail useShallow's equality check and cause an
 * infinite re-render loop. We cache by the transactions array reference +
 * businessId + month so the SAME object reference is returned while inputs
 * are unchanged.
 */
const pnlCache = new WeakMap<object, { businessId: string; month: string | undefined; result: MonthlyPnL }>();

const EMPTY_PNL: MonthlyPnL = Object.freeze({
  businessId: '',
  month: '',
  income: 0,
  expenses: 0,
  net: 0,
  byCategory: Object.freeze({}),
});

/**
 * Get the currently selected business
 * 
 * @returns Selected business or null
 */
export function useSelectedBusiness(): Business | null {
  return useBusinessStore(
    useShallow((state) => {
      const { businesses, selectedBusinessId } = state;
      if (!selectedBusinessId) return null;
      return businesses.find((b) => b.id === selectedBusinessId) || null;
    })
  );
}

/**
 * Get statistics for the selected business
 * 
 * @returns Single business statistics or null
 */
export function useSelectedBusinessStats(): SingleBusinessStats | null {
  return useBusinessStore(
    useShallow((state) => {
      const { businesses, transactions, selectedBusinessId } = state;
      if (!selectedBusinessId) return null;

      const business = businesses.find((b) => b.id === selectedBusinessId);
      if (!business) return null;

      return calculateSingleBusinessStats(business, transactions);
    })
  );
}

/**
 * Get overall business statistics
 * 
 * @returns Aggregated business statistics
 */
export function useBusinessStats(): BusinessStats {
  return useBusinessStore(
    useShallow((state) => {
      const { businesses, transactions } = state;
      return calculateBusinessStats(businesses, transactions);
    })
  );
}

/**
 * Get transactions for a specific business
 * 
 * @param businessId - Business ID (optional, uses selected if not provided)
 * @returns Transactions for the business
 */
export function useBusinessTransactions(businessId?: string): BusinessTransaction[] {
  return useBusinessStore(
    useShallow((state) => {
      const targetId = businessId || state.selectedBusinessId;
      if (!targetId) return [];
      return state.transactions.filter((t) => t.businessId === targetId);
    })
  );
}

/**
 * Businesses with stats derived from the loaded transactions (see
 * `withLiveStats`). Use this for anything displayed — the stored columns go
 * stale after transaction writes and "this month" must roll over.
 */
export function useBusinessesWithStats(): Business[] {
  const businesses = useBusinessStore((state) => state.businesses);
  const transactions = useBusinessStore((state) => state.transactions);
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  return useMemo(
    () => withLiveStats(businesses, transactions, month),
    [businesses, transactions, month]
  );
}

/**
 * Get active businesses only
 * 
 * @returns Active businesses
 */
export function useActiveBusinesses(): Business[] {
  return useBusinessStore(
    useShallow((state) => state.businesses.filter((b) => b.isActive))
  );
}

/**
 * Get combined loading state
 */
export function useIsLoading(): boolean {
  return useBusinessStore(
    (state) =>
      state.isLoading ||
      state.isLoadingBusinesses ||
      state.isLoadingTransactions
  );
}

/**
 * Monthly profit & loss for a business.
 * Defaults to the currently selected business and current month.
 *
 * @param businessId - Business ID (optional, uses selected)
 * @param month       - 'YYYY-MM' key (optional, uses current month)
 */
export function useBusinessMonthlyPnL(
  businessId?: string,
  month?: string
): MonthlyPnL {
  return useBusinessStore(
    useShallow((state) => {
      const targetId = businessId || state.selectedBusinessId;
      if (!targetId) {
        return EMPTY_PNL;
      }
      const transactions = state.transactions;
      const cached = pnlCache.get(transactions);
      if (
        cached &&
        cached.businessId === targetId &&
        (cached.month === month || (month === undefined && cached.month === undefined))
      ) {
        return cached.result;
      }
      const result = calculateMonthlyPnL(targetId, transactions, month);
      pnlCache.set(transactions, { businessId: targetId, month, result });
      return result;
    })
  );
}
