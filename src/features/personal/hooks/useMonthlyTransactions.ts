/**
 * Monthly Transactions Hook
 * 
 * React hook for managing monthly transaction views with navigation.
 * Provides filtered transactions for a specific month and navigation controls.
 * 
 * @module features/personal/hooks
 * 
 * @example
 * ```typescript
 * function TransactionList() {
 *   const { transactions } = useTransactions();
 *   const {
 *     currentMonth,
 *     monthTransactions,
 *     groupedTransactions,
 *     isCurrentMonth,
 *     changeMonth,
 *     goToCurrentMonth,
 *   } = useMonthlyTransactions(transactions);
 * 
 *   return (
 *     <MonthNavigator
 *       month={currentMonth}
 *       isCurrentMonth={isCurrentMonth}
 *       onPrev={() => changeMonth('prev')}
 *       onNext={() => changeMonth('next')}
 *       onToday={goToCurrentMonth}
 *     />
 *   );
 * }
 * ```
 */

import { useState, useMemo, useCallback } from 'react';
import { Transaction } from '@/types';
import { TransactionGroup } from '../types';
import { groupTransactionsByDate } from '../utils';

/**
 * Return type for useMonthlyTransactions hook
 */
export interface UseMonthlyTransactionsReturn {
  /** Current month being viewed */
  currentMonth: Date;
  /** Transactions for the current month */
  monthTransactions: Transaction[];
  /** Transactions grouped by date with display labels */
  groupedTransactions: TransactionGroup[];
  /** Whether viewing current month */
  isCurrentMonth: boolean;
  /** Navigate to previous/next month */
  changeMonth: (direction: 'prev' | 'next') => void;
  /** Jump to current month */
  goToCurrentMonth: () => void;
}

/**
 * Hook for managing monthly transaction views
 * 
 * Filters transactions by month and provides navigation controls.
 * Groups transactions by date for rendering in lists.
 * 
 * @param transactions - All transactions
 * @returns Monthly transaction state and controls
 */
export function useMonthlyTransactions(
  transactions: Transaction[]
): UseMonthlyTransactionsReturn {
  const [currentMonth, setCurrentMonth] = useState(new Date());

  // Filter transactions for current month
  const monthTransactions = useMemo(() => {
    const monthStart = new Date(
      currentMonth.getFullYear(), 
      currentMonth.getMonth(), 
      1
    );
    const monthEnd = new Date(
      currentMonth.getFullYear(), 
      currentMonth.getMonth() + 1, 
      0
    );

    return transactions.filter(t => {
      const date = new Date(t.date);
      return date >= monthStart && date <= monthEnd;
    });
  }, [transactions, currentMonth]);

  // Group transactions by date using utility function
  const groupedTransactions = useMemo<TransactionGroup[]>(() => {
    return groupTransactionsByDate(monthTransactions);
  }, [monthTransactions]);

  // Check if viewing current month
  const isCurrentMonth = useMemo(() => {
    const now = new Date();
    return (
      currentMonth.getFullYear() === now.getFullYear() &&
      currentMonth.getMonth() === now.getMonth()
    );
  }, [currentMonth]);

  // Navigate between months
  const changeMonth = useCallback(
    (direction: 'prev' | 'next') => {
      // Prevent navigating to future months
      if (direction === 'next' && isCurrentMonth) return;

      setCurrentMonth(prev => {
        const newDate = new Date(prev);
        newDate.setMonth(prev.getMonth() + (direction === 'next' ? 1 : -1));
        return newDate;
      });
    },
    [isCurrentMonth]
  );

  // Jump to current month
  const goToCurrentMonth = useCallback(() => {
    setCurrentMonth(new Date());
  }, []);

  return {
    currentMonth,
    monthTransactions,
    groupedTransactions,
    isCurrentMonth,
    changeMonth,
    goToCurrentMonth,
  };
}
