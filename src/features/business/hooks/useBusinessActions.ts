/**
 * Business Actions Hook
 * 
 * React hook providing CRUD actions for businesses and transactions.
 * Uses the Zustand store with optimistic updates and rollback.
 * 
 * @module features/business/hooks
 * 
 * @example
 * ```typescript
 * function BusinessActions() {
 *   const { 
 *     createBusiness, 
 *     updateBusiness, 
 *     deleteBusiness,
 *     createTransaction,
 *     deleteTransaction,
 *   } = useBusinessActions();
 * 
 *   const handleCreate = async () => {
 *     try {
 *       await createBusiness({
 *         name: 'New Business',
 *         type: 'freelance',
 *       });
 *     } catch (error) {
 *       // Handle error (already rolled back optimistically)
 *     }
 *   };
 * 
 *   return <Button onPress={handleCreate}>Create Business</Button>;
 * }
 * ```
 */

import { useCallback } from 'react';
import type {
  Business,
  BusinessTransaction,
  CreateBusinessInput,
  UpdateBusinessInput,
  CreateBusinessTransactionInput,
  UpdateBusinessTransactionInput,
} from '../types';
import { useBusinessStore } from '../stores';

/**
 * Return type for useBusinessActions hook
 */
export interface UseBusinessActionsReturn {
  // Business CRUD
  /** Create a new business */
  createBusiness: (data: CreateBusinessInput) => Promise<Business>;
  /** Update an existing business */
  updateBusiness: (id: string, data: UpdateBusinessInput) => Promise<Business>;
  /** Delete a business */
  deleteBusiness: (id: string) => Promise<void>;

  // Transaction CRUD
  /** Create a new transaction */
  createTransaction: (data: CreateBusinessTransactionInput) => Promise<BusinessTransaction>;
  /** Update an existing transaction */
  updateTransaction: (id: string, data: UpdateBusinessTransactionInput) => Promise<BusinessTransaction>;
  /** Delete a transaction */
  deleteTransaction: (id: string) => Promise<void>;

  // Selection
  /** Set the selected business */
  setSelectedBusiness: (id: string | null) => void;
  /** Clear the selected business */
  clearSelectedBusiness: () => void;

  // State
  /** Clear any error */
  clearError: () => void;
}

/**
 * Hook for business CRUD actions
 * 
 * Provides actions for creating, updating, and deleting businesses
 * and transactions. All operations use optimistic updates with
 * automatic rollback on failure.
 * 
 * @returns Business CRUD actions
 */
export function useBusinessActions(): UseBusinessActionsReturn {
  const store = useBusinessStore();

  const createBusiness = useCallback(
    async (data: CreateBusinessInput): Promise<Business> => {
      return store.createBusiness(data);
    },
    [store]
  );

  const updateBusiness = useCallback(
    async (id: string, data: UpdateBusinessInput): Promise<Business> => {
      return store.updateBusiness(id, data);
    },
    [store]
  );

  const deleteBusiness = useCallback(
    async (id: string): Promise<void> => {
      return store.deleteBusiness(id);
    },
    [store]
  );

  const createTransaction = useCallback(
    async (data: CreateBusinessTransactionInput): Promise<BusinessTransaction> => {
      return store.createTransaction(data);
    },
    [store]
  );

  const updateTransaction = useCallback(
    async (id: string, data: UpdateBusinessTransactionInput): Promise<BusinessTransaction> => {
      return store.updateTransaction(id, data);
    },
    [store]
  );

  const deleteTransaction = useCallback(
    async (id: string): Promise<void> => {
      return store.deleteTransaction(id);
    },
    [store]
  );

  const setSelectedBusiness = useCallback(
    (id: string | null): void => {
      store.setSelectedBusiness(id);
    },
    [store]
  );

  const clearSelectedBusiness = useCallback((): void => {
    store.setSelectedBusiness(null);
  }, [store]);

  const clearError = useCallback((): void => {
    store.setError(null);
  }, [store]);

  return {
    createBusiness,
    updateBusiness,
    deleteBusiness,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    setSelectedBusiness,
    clearSelectedBusiness,
    clearError,
  };
}
