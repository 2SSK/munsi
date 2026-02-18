/**
 * Businesses Hook
 * 
 * React hook for managing business list state using the Zustand store.
 * Provides businesses data, loading states, and aggregated statistics.
 * 
 * @module features/business/hooks
 * 
 * @example
 * ```typescript
 * function BusinessList() {
 *   const { businesses, isLoading, error, stats, refetch } = useBusinesses();
 * 
 *   if (isLoading) return <LoadingSpinner />;
 *   if (error) return <ErrorMessage message={error} />;
 * 
 *   return (
 *     <View>
 *       <StatsCard {...stats} />
 *       {businesses.map(b => <BusinessCard key={b.id} business={b} />)}
 *     </View>
 *   );
 * }
 * ```
 */

import { useEffect, useCallback } from 'react';
import type { Business, BusinessStats } from '../types';
import { useBusinessStore, useBusinessStats, useIsLoading } from '../stores';

/**
 * Return type for useBusinesses hook
 */
export interface UseBusinessesReturn {
  /** Array of all businesses */
  businesses: Business[];
  /** Combined loading state */
  isLoading: boolean;
  /** Error message if any */
  error: string | null;
  /** Aggregated statistics */
  stats: BusinessStats;
  /** Refetch businesses */
  refetch: () => Promise<void>;
}

/**
 * Hook for managing business list state
 * 
 * Fetches businesses on mount and provides aggregated statistics.
 * Uses the Zustand store for state management.
 * 
 * @returns Business list state and operations
 */
export function useBusinesses(): UseBusinessesReturn {
  const businesses = useBusinessStore((state) => state.businesses);
  const error = useBusinessStore((state) => state.error);
  const isLoadingBusinesses = useBusinessStore((state) => state.isLoadingBusinesses);
  const fetchBusinesses = useBusinessStore((state) => state.fetchBusinesses);

  // Get aggregated stats from selector
  const stats = useBusinessStats();

  // Combined loading state
  const isLoading = useIsLoading() || isLoadingBusinesses;

  const refetch = useCallback(async () => {
    await fetchBusinesses();
  }, [fetchBusinesses]);

  useEffect(() => {
    // Only fetch if we don't have businesses yet
    if (businesses.length === 0) {
      fetchBusinesses();
    }
  }, [fetchBusinesses, businesses.length]);

  return {
    businesses,
    isLoading,
    error,
    stats,
    refetch,
  };
}
