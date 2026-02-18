/**
 * Person Hook
 * 
 * React hook for managing a single person's state including their
 * statistics and transactions.
 * 
 * @module features/people/hooks
 * 
 * @example
 * ```typescript
 * function PersonDetail({ personId }: { personId: string }) {
 *   const { person, stats, transactions, isLoading, error } = usePerson(personId);
 * 
 *   if (isLoading) return <LoadingSpinner />;
 *   if (!person) return <EmptyState message="Person not found" />;
 * 
 *   return (
 *     <View>
 *       <PersonHeader person={person} stats={stats} />
 *       <TransactionList transactions={transactions} />
 *     </View>
 *   );
 * }
 * ```
 */

import { useEffect, useCallback, useState } from 'react';
import type { Person, PersonTransaction } from '@/types';
import type { UsePersonReturn, PersonStats } from '../types';
import {
  usePeopleStore,
  useSelectedPersonTransactions,
  useIsLoading,
} from '../stores/peopleStore';
import { peopleApi } from '../api/peopleApi';
import { calculatePersonStats } from '../utils';

/**
 * Hook for managing a single person's state
 * 
 * Fetches person details and transactions on mount.
 * Provides statistics computed from transactions.
 * 
 * @param id - Person ID
 * @returns Person state, stats, transactions, and operations
 */
export function usePerson(id: string): UsePersonReturn {
  const people = usePeopleStore((state) => state.people);
  const personTransactions = usePeopleStore((state) => state.personTransactions);
  const fetchPerson = usePeopleStore((state) => state.fetchPerson);
  const fetchTransactions = usePeopleStore((state) => state.fetchTransactions);
  const error = usePeopleStore((state) => state.error);
  const isLoadingTransactions = usePeopleStore(
    (state) => state.isLoadingTransactions
  );

  // Local loading state for initial fetch
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Find person from store
  const person = people.find((p) => p.id === id) || null;

  // Get transactions from store
  const transactions = personTransactions[id] || [];

  // Calculate stats from transactions
  const stats: PersonStats = calculatePersonStats(transactions);

  // Combined loading state
  const isLoading = useIsLoading() || isLoadingTransactions || isInitialLoading;

  const refetch = useCallback(async () => {
    setIsInitialLoading(true);
    try {
      await Promise.all([fetchPerson(id), fetchTransactions(id)]);
    } finally {
      setIsInitialLoading(false);
    }
  }, [fetchPerson, fetchTransactions, id]);

  useEffect(() => {
    const loadPerson = async () => {
      setIsInitialLoading(true);
      try {
        // Fetch person if not in store
        if (!person) {
          await fetchPerson(id);
        }
        // Always fetch transactions
        await fetchTransactions(id);
      } finally {
        setIsInitialLoading(false);
      }
    };

    loadPerson();
  }, [id, person, fetchPerson, fetchTransactions]);

  return {
    person,
    stats,
    transactions,
    isLoading,
    error,
    refetch,
  };
}
