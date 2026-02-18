/**
 * People Hook
 * 
 * React hook for managing people state using the Zustand store.
 * Provides people data, loading states, and refetch operations.
 * 
 * @module features/people/hooks
 * 
 * @example
 * ```typescript
 * function PeopleList() {
 *   const { people, isLoading, error, refetch } = usePeople();
 * 
 *   if (isLoading) return <LoadingSpinner />;
 *   if (error) return <ErrorMessage message={error} />;
 * 
 *   return (
 *     <View>
 *       {people.map(p => <PersonCard key={p.id} person={p} />)}
 *     </View>
 *   );
 * }
 * ```
 */

import { useEffect, useCallback } from 'react';
import type { Person } from '@/types';
import type { UsePeopleReturn } from '../types';
import { usePeopleStore, useIsLoading } from '../stores/peopleStore';

/**
 * Hook for managing people list state
 * 
 * Fetches people on mount and provides refetch capability.
 * 
 * @returns People state and operations
 */
export function usePeople(): UsePeopleReturn {
  const people = usePeopleStore((state) => state.people);
  const error = usePeopleStore((state) => state.error);
  const isLoadingPeople = usePeopleStore((state) => state.isLoadingPeople);
  const fetchPeople = usePeopleStore((state) => state.fetchPeople);

  // Combined loading state
  const isLoading = useIsLoading() || isLoadingPeople;

  const refetch = useCallback(async () => {
    await fetchPeople();
  }, [fetchPeople]);

  useEffect(() => {
    // Only fetch if we don't have people yet
    if (people.length === 0) {
      fetchPeople();
    }
  }, [fetchPeople, people.length]);

  return {
    people,
    isLoading,
    error,
    refetch,
  };
}
