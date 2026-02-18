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
 *   const {
 *     currentMonth,
 *     monthTransactions,
 *     groupedTransactions,
 *     isCurrentMonth,
 *     changeMonth,
 *     goToCurrentMonth,
 *   } = useMonthlyTransactions();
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

import { useMemo, useCallback } from 'react';
import { Transaction } from '@/types';
import { TransactionGroup } from '../types';
import { groupTransactionsByDate, getMonthBoundaries } from '../utils';
import { usePersonalStore, useMonthlyTransactions as useStoreMonthlyTransactions } from '../stores';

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
 * @returns Monthly transaction state and controls
 */
export function useMonthlyTransactions(): UseMonthlyTransactionsReturn {
  // Get state and actions from store
  const selectedMonth = usePersonalStore((state) => state.selectedMonth);
  const setSelectedMonth = usePersonalStore((state) => state.setSelectedMonth);
  
  // Get monthly transactions from selector
  const monthTransactions = useStoreMonthlyTransactions();

  // Parse selected month to Date
  const currentMonth = useMemo(() => {
    const [year, month] = selectedMonth.split('-').map(Number);
    return new Date(year, month - 1, 1);
  }, [selectedMonth]);

  // Group transactions by date using utility function
  const groupedTransactions = useMemo<TransactionGroup[]>(() => {
    return groupTransactionsByDate(monthTransactions);
  }, [monthTransactions]);

  // Check if viewing current month
  const isCurrentMonth = useMemo(() => {
    const now = new Date();
    const [year, month] = selectedMonth.split('-').map(Number);
    return (
      year === now.getFullYear() &&
      month === now.getMonth() + 1
    );
  }, [selectedMonth]);

  // Navigate between months
  const changeMonth = useCallback(
    (direction: 'prev' | 'next') => {
      // Prevent navigating to future months
      if (direction === 'next' && isCurrentMonth) return;

      const [year, month] = selectedMonth.split('-').map(Number);
      const currentDate = new Date(year, month - 1, 1);
      
      if (direction === 'next') {
        currentDate.setMonth(currentDate.getMonth() + 1);
      } else {
        currentDate.setMonth(currentDate.getMonth() - 1);
      }
      
      const newMonth = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`;
      setSelectedMonth(newMonth);
    },
    [selectedMonth, isCurrentMonth, setSelectedMonth]
  );

  // Jump to current month
  const goToCurrentMonth = useCallback(() => {
    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    setSelectedMonth(currentMonthStr);
  }, [setSelectedMonth]);

  return {
    currentMonth,
    monthTransactions,
    groupedTransactions,
    isCurrentMonth,
    changeMonth,
    goToCurrentMonth,
  };
}
