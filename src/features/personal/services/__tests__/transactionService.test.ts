import { transactionService } from '../transactionService';

describe('TransactionService', () => {
  // Data access is covered by the store/api tests; this suite keeps the
  // pure aggregation the service exposes.
  describe('calculateMonthlyStats', () => {
    const testTransactions = [
      {
        id: '1',
        description: 'Salary',
        amount: 5000,
        type: 'income' as const,
        category: 'salary',
        accountId: 'bank', account: 'Bank',
        date: '2026-02-15',
      },
      {
        id: '2',
        description: 'Groceries',
        amount: 150,
        type: 'expense' as const,
        category: 'food',
        accountId: 'cash', account: 'Cash',
        date: '2026-02-10',
      },
      {
        id: '3',
        description: 'Coffee',
        amount: 5.5,
        type: 'expense' as const,
        category: 'food',
        accountId: 'cash', account: 'Cash',
        date: '2026-02-12',
      },
      {
        id: '4',
        description: 'Previous Month',
        amount: 1000,
        type: 'income' as const,
        category: 'salary',
        accountId: 'bank', account: 'Bank',
        date: '2026-01-15',
      },
    ];

    it('should calculate stats for a specific month', () => {
      const februaryStats = transactionService.calculateMonthlyStats(
        testTransactions,
        new Date('2026-02-01')
      );

      expect(februaryStats.income).toBe(5000);
      expect(februaryStats.expenses).toBe(155.5);
      expect(februaryStats.balance).toBe(4844.5);
    });

    it('should not include transactions from other months', () => {
      const januaryStats = transactionService.calculateMonthlyStats(
        testTransactions,
        new Date('2026-01-01')
      );

      expect(januaryStats.income).toBe(1000);
      expect(januaryStats.expenses).toBe(0);
      expect(januaryStats.balance).toBe(1000);
    });

    it('should handle month with no transactions', () => {
      const marchStats = transactionService.calculateMonthlyStats(
        testTransactions,
        new Date('2026-03-01')
      );

      expect(marchStats.income).toBe(0);
      expect(marchStats.expenses).toBe(0);
      expect(marchStats.balance).toBe(0);
    });

    it('should handle month with only income', () => {
      const incomeOnlyTransactions = [
        {
          id: '1',
          description: 'Salary',
          amount: 5000,
          type: 'income' as const,
          category: 'salary',
          accountId: 'bank', account: 'Bank',
          date: '2026-02-15',
        },
      ];

      const stats = transactionService.calculateMonthlyStats(
        incomeOnlyTransactions,
        new Date('2026-02-01')
      );

      expect(stats.income).toBe(5000);
      expect(stats.expenses).toBe(0);
      expect(stats.balance).toBe(5000);
    });

    it('should handle month with only expenses', () => {
      const expenseOnlyTransactions = [
        {
          id: '1',
          description: 'Rent',
          amount: 2000,
          type: 'expense' as const,
          category: 'housing',
          accountId: 'bank', account: 'Bank',
          date: '2026-02-01',
        },
      ];

      const stats = transactionService.calculateMonthlyStats(
        expenseOnlyTransactions,
        new Date('2026-02-01')
      );

      expect(stats.income).toBe(0);
      expect(stats.expenses).toBe(2000);
      expect(stats.balance).toBe(-2000);
    });

    it('should calculate negative balance correctly', () => {
      const negativeBalanceTransactions = [
        {
          id: '1',
          description: 'Income',
          amount: 100,
          type: 'income' as const,
          category: 'salary',
          accountId: 'bank', account: 'Bank',
          date: '2026-02-15',
        },
        {
          id: '2',
          description: 'Expense',
          amount: 200,
          type: 'expense' as const,
          category: 'food',
          accountId: 'cash', account: 'Cash',
          date: '2026-02-10',
        },
      ];

      const stats = transactionService.calculateMonthlyStats(
        negativeBalanceTransactions,
        new Date('2026-02-01')
      );

      expect(stats.income).toBe(100);
      expect(stats.expenses).toBe(200);
      expect(stats.balance).toBe(-100);
    });
  });
});
