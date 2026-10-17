import { transactionService } from '../transactionService';

describe('TransactionService', () => {
  // Use fake timers to handle API delays in tests
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  describe('fetchTransactions', () => {
    it('should fetch transactions from mock data', async () => {
      const promise = transactionService.fetchTransactions();
      jest.runAllTimers();
      const transactions = await promise;

      expect(Array.isArray(transactions)).toBe(true);
      expect(transactions.length).toBeGreaterThan(0);
      
      // Verify structure of first transaction
      const firstTransaction = transactions[0];
      expect(firstTransaction).toHaveProperty('id');
      expect(firstTransaction).toHaveProperty('description');
      expect(firstTransaction).toHaveProperty('amount');
      expect(firstTransaction).toHaveProperty('type');
      expect(firstTransaction).toHaveProperty('category');
      expect(firstTransaction).toHaveProperty('account');
      expect(firstTransaction).toHaveProperty('date');
    });

    it('should return transactions with correct types', async () => {
      const promise = transactionService.fetchTransactions();
      jest.runAllTimers();
      const transactions = await promise;

      transactions.forEach(transaction => {
        expect(typeof transaction.id).toBe('string');
        expect(typeof transaction.description).toBe('string');
        expect(typeof transaction.amount).toBe('number');
        expect(['income', 'expense']).toContain(transaction.type);
        expect(typeof transaction.category).toBe('string');
        expect(typeof transaction.account).toBe('string');
        expect(typeof transaction.date).toBe('string');
      });
    });
  });

  describe('fetchAccounts', () => {
    it('should fetch accounts from mock data', async () => {
      const promise = transactionService.fetchAccounts();
      jest.runAllTimers();
      const accounts = await promise;

      expect(Array.isArray(accounts)).toBe(true);
      expect(accounts.length).toBeGreaterThan(0);
      
      const firstAccount = accounts[0];
      expect(firstAccount).toHaveProperty('id');
      expect(firstAccount).toHaveProperty('name');
      expect(firstAccount).toHaveProperty('type');
      expect(firstAccount).toHaveProperty('balance');
    });

    it('should return accounts with correct types', async () => {
      const promise = transactionService.fetchAccounts();
      jest.runAllTimers();
      const accounts = await promise;

      accounts.forEach(account => {
        expect(typeof account.id).toBe('string');
        expect(typeof account.name).toBe('string');
        expect(['bank', 'cash', 'credit', 'wallet']).toContain(account.type);
        expect(typeof account.balance).toBe('number');
      });
    });
  });

  describe('fetchCategories', () => {
    it('should fetch categories from mock data', async () => {
      const promise = transactionService.fetchCategories();
      jest.runAllTimers();
      const categories = await promise;

      expect(Array.isArray(categories)).toBe(true);
      expect(categories.length).toBeGreaterThan(0);
      
      const firstCategory = categories[0];
      expect(firstCategory).toHaveProperty('id');
      expect(firstCategory).toHaveProperty('name');
      expect(firstCategory).toHaveProperty('icon');
      expect(firstCategory).toHaveProperty('color');
    });
  });

  describe('createTransaction', () => {
    it('should create transaction with generated ID', async () => {
      const newTransaction = {
        description: 'Test Transaction',
        amount: 100,
        type: 'expense' as const,
        category: 'food',
        accountId: 'cash', account: 'Cash',
        date: '2026-02-17',
      };

      const promise = transactionService.createTransaction(newTransaction);
      jest.runAllTimers();
      const created = await promise;

      expect(created).toHaveProperty('id');
      expect(typeof created.id).toBe('string');
      expect(created.id.length).toBeGreaterThan(0);
      expect(created.description).toBe(newTransaction.description);
      expect(created.amount).toBe(newTransaction.amount);
      expect(created.type).toBe(newTransaction.type);
    });

    it('should generate unique IDs', async () => {
      const promise1 = transactionService.createTransaction({
        description: 'Transaction 1',
        amount: 100,
        type: 'expense',
        category: 'food',
        accountId: 'cash', account: 'Cash',
        date: '2026-02-17',
      });
      jest.runAllTimers();
      const transaction1 = await promise1;

      const promise2 = transactionService.createTransaction({
        description: 'Transaction 2',
        amount: 200,
        type: 'income',
        category: 'salary',
        accountId: 'bank', account: 'Bank',
        date: '2026-02-17',
      });
      jest.runAllTimers();
      const transaction2 = await promise2;

      expect(transaction1.id).not.toBe(transaction2.id);
    });
  });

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
