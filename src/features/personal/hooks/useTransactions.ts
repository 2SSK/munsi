/**
 * Transactions Hook
 * 
 * React hook for managing transaction state using the Zustand store.
 * Provides transactions data, loading states, and CRUD operations.
 * 
 * @module features/personal/hooks
 * 
 * @example
 * ```typescript
 * function TransactionList() {
 *   const { transactions, isLoading, error, stats, refetch } = useTransactions();
 * 
 *   if (isLoading) return <LoadingSpinner />;
 *   if (error) return <ErrorMessage message={error} />;
 * 
 *   return (
 *     <View>
 *       <StatsCard {...stats} />
 *       {transactions.map(t => <TransactionRow key={t.id} transaction={t} />)}
 *     </View>
 *   );
 * }
 * ```
 */

import { useEffect, useCallback } from 'react';
import { Transaction } from '@/types';
import { MonthlyStats } from '../types';
import { usePersonalStore, useMonthlyStats as useStoreMonthlyStats, useIsLoading } from '../stores';

export interface UseTransactionsReturn {
  transactions: Transaction[];
  isLoading: boolean;
  error: string | null;
  stats: MonthlyStats;
  refetch: () => Promise<void>;
}

/**
 * Hook for managing transaction state
 * 
 * Fetches transactions on mount and provides CRUD operations.
 * Returns monthly statistics for the selected month.
 * 
 * @returns Transaction state and operations
 */
export function useTransactions(): UseTransactionsReturn {
  const transactions = usePersonalStore((state) => state.transactions);
  const error = usePersonalStore((state) => state.error);
  const isLoadingTransactions = usePersonalStore((state) => state.isLoadingTransactions);
  const fetchTransactions = usePersonalStore((state) => state.fetchTransactions);
  
  // Get monthly stats from selector
  const stats = useStoreMonthlyStats();
  
  // Combined loading state
  const isLoading = useIsLoading() || isLoadingTransactions;

  const refetch = useCallback(async () => {
    await fetchTransactions();
  }, [fetchTransactions]);

  useEffect(() => {
    // Only fetch if we don't have transactions yet
    if (transactions.length === 0) {
      fetchTransactions();
    }
  }, [fetchTransactions, transactions.length]);

  return {
    transactions,
    isLoading,
    error,
    stats,
    refetch,
  };
}
