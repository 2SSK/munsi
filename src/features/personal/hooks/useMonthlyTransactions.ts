import { useState, useMemo, useCallback } from 'react';
import { Transaction } from '@/types';
import { TransactionGroup } from '../types';
import { groupTransactionsByDate } from '@/data/mockData';

export interface UseMonthlyTransactionsReturn {
  currentMonth: Date;
  monthTransactions: Transaction[];
  groupedTransactions: TransactionGroup[];
  isCurrentMonth: boolean;
  changeMonth: (direction: 'prev' | 'next') => void;
  goToCurrentMonth: () => void;
}

export function useMonthlyTransactions(
  transactions: Transaction[]
): UseMonthlyTransactionsReturn {
  const [currentMonth, setCurrentMonth] = useState(new Date());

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

  const groupedTransactions = useMemo<TransactionGroup[]>(() => {
    const grouped = groupTransactionsByDate(monthTransactions);
    return grouped.map(g => ({
      ...g,
      data: g.transactions,
    }));
  }, [monthTransactions]);

  const isCurrentMonth = useMemo(() => {
    const now = new Date();
    return (
      currentMonth.getFullYear() === now.getFullYear() &&
      currentMonth.getMonth() === now.getMonth()
    );
  }, [currentMonth]);

  const changeMonth = useCallback(
    (direction: 'prev' | 'next') => {
      if (direction === 'next' && isCurrentMonth) return;

      setCurrentMonth(prev => {
        const newDate = new Date(prev);
        newDate.setMonth(prev.getMonth() + (direction === 'next' ? 1 : -1));
        return newDate;
      });
    },
    [isCurrentMonth]
  );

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
