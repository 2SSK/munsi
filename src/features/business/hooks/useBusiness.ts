/**
 * Single Business Hook
 * 
 * React hook for managing a single business with its transactions and statistics.
 * Provides detailed business data, associated transactions, and computed stats.
 * 
 * @module features/business/hooks
 * 
 * @example
 * ```typescript
 * function BusinessDetail({ businessId }: { businessId: string }) {
 *   const { business, transactions, stats, isLoading, error } = useBusiness(businessId);
 * 
 *   if (isLoading) return <LoadingSpinner />;
 *   if (error) return <ErrorMessage message={error} />;
 *   if (!business) return <NotFound />;
 * 
 *   return (
 *     <View>
 *       <BusinessHeader business={business} stats={stats} />
 *       <TransactionList transactions={transactions} />
 *     </View>
 *   );
 * }
 * ```
 */

import { useEffect, useMemo, useCallback } from 'react';
import type { Business, BusinessTransaction, SingleBusinessStats } from '../types';
import {
  useBusinessStore,
  useSelectedBusinessStats,
  useBusinessTransactions,
} from '../stores';

/**
 * Return type for useBusiness hook
 */
export interface UseBusinessReturn {
  /** The business if found */
  business: Business | null;
  /** Transactions for this business */
  transactions: BusinessTransaction[];
  /** Statistics for this business */
  stats: SingleBusinessStats | null;
  /** Loading state */
  isLoading: boolean;
  /** Error message if any */
  error: string | null;
  /** Refetch business data */
  refetch: () => Promise<void>;
}

/**
 * Hook for managing a single business with transactions and stats
 * 
 * Fetches business data and provides computed statistics.
 * Uses the Zustand store for state management.
 * 
 * @param id - Business ID (optional, uses selected if not provided)
 * @returns Single business state and operations
 */
export function useBusiness(id?: string): UseBusinessReturn {
  const businesses = useBusinessStore((state) => state.businesses);
  const error = useBusinessStore((state) => state.error);
  const isLoading = useBusinessStore((state) => state.isLoading || state.isLoadingBusinesses);
  const selectedBusinessId = useBusinessStore((state) => state.selectedBusinessId);
  const setSelectedBusiness = useBusinessStore((state) => state.setSelectedBusiness);
  const fetchBusinesses = useBusinessStore((state) => state.fetchBusinesses);
  const fetchTransactions = useBusinessStore((state) => state.fetchTransactions);

  // Use provided ID or fall back to selected
  const targetId = id || selectedBusinessId;

  // Get the business
  const business = useMemo(() => {
    if (!targetId) return null;
    return businesses.find((b) => b.id === targetId) || null;
  }, [businesses, targetId]);

  // Get transactions for this business
  const transactions = useBusinessTransactions(targetId ?? undefined);

  // Get stats for this business
  const stats = useSelectedBusinessStats();

  // Set selected business when ID changes
  useEffect(() => {
    if (id && id !== selectedBusinessId) {
      setSelectedBusiness(id);
    }
  }, [id, selectedBusinessId, setSelectedBusiness]);

  // Fetch transactions when business is selected
  useEffect(() => {
    if (targetId && transactions.length === 0) {
      fetchTransactions(targetId);
    }
  }, [targetId, transactions.length, fetchTransactions]);

  // Fetch businesses if not loaded
  useEffect(() => {
    if (businesses.length === 0) {
      fetchBusinesses();
    }
  }, [fetchBusinesses, businesses.length]);

  const refetch = useCallback(async () => {
    if (targetId) {
      await Promise.all([
        fetchBusinesses(),
        fetchTransactions(targetId),
      ]);
    } else {
      await fetchBusinesses();
    }
  }, [fetchBusinesses, fetchTransactions, targetId]);

  return {
    business,
    transactions,
    stats,
    isLoading,
    error,
    refetch,
  };
}
