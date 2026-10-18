/**
 * Person Transactions Hook
 * 
 * React hook for managing a person's transactions.
 * Provides transactions data and CRUD operations.
 * 
 * @module features/people/hooks
 * 
 * @example
 * ```typescript
 * function PersonTransactionList({ personId }: { personId: string }) {
 *   const { transactions, isLoading, addTransaction } = usePersonTransactions(personId);
 * 
 *   const handleAdd = async () => {
 *     await addTransaction({
 *       description: 'Payment',
 *       amount: 100,
 *       type: 'credit',
 *       date: new Date().toISOString(),
 *     });
 *   };
 * 
 *   return <TransactionList transactions={transactions} />;
 * }
 * ```
 */

import { useEffect, useCallback, useState } from 'react';
import type { PersonTransaction } from '@/types';
import i18n from '@/i18n';
import type { CreatePersonTransactionInput } from '../types';
import { usePeopleStore, useIsLoading } from '../stores/peopleStore';
import { peopleApi } from '../api/peopleApi';

export interface UsePersonTransactionsReturn {
  transactions: PersonTransaction[];
  isLoading: boolean;
  error: string | null;
  addTransaction: (data: Omit<CreatePersonTransactionInput, 'personId'>) => Promise<PersonTransaction>;
  refetch: () => Promise<void>;
}

/**
 * Hook for managing a person's transactions
 * 
 * Fetches transactions on mount and provides add transaction operation.
 * 
 * @param personId - Person ID
 * @returns Transactions state and operations
 */
export function usePersonTransactions(
  personId: string
): UsePersonTransactionsReturn {
  const personTransactions = usePeopleStore((state) => state.personTransactions);
  const fetchTransactions = usePeopleStore((state) => state.fetchTransactions);
  const storeError = usePeopleStore((state) => state.error);
  const isLoadingTransactions = usePeopleStore(
    (state) => state.isLoadingTransactions
  );

  // Local state for add operation
  const [addError, setAddError] = useState<string | null>(null);

  // Get transactions from store
  const transactions = personTransactions[personId] || [];

  // Combined loading state
  const isLoading = useIsLoading() || isLoadingTransactions;

  // Combined error (store error or local error)
  const error = storeError || addError;

  const refetch = useCallback(async () => {
    await fetchTransactions(personId);
  }, [fetchTransactions, personId]);

  const addTransaction = useCallback(
    async (
      data: Omit<CreatePersonTransactionInput, 'personId'>
    ): Promise<PersonTransaction> => {
      setAddError(null);

      try {
        const transaction = await peopleApi.createTransaction({
          ...data,
          personId,
        });

        // Refresh transactions and people list to update balance
        await refetch();

        return transaction;
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : i18n.t('transactionForm.saveFailed');
        setAddError(errorMessage);
        throw err;
      }
    },
    [personId, refetch]
  );

  useEffect(() => {
    // Fetch transactions if not loaded
    if (!personTransactions[personId]) {
      fetchTransactions(personId);
    }
  }, [fetchTransactions, personId, personTransactions]);

  return {
    transactions,
    isLoading,
    error,
    addTransaction,
    refetch,
  };
}
