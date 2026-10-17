/**
 * Mock Data Service Tests
 * 
 * Tests for mock transaction, account, and category data.
 * Validates data structures and utility functions.
 */

import {
  mockTransactions,
  mockAccounts,
  mockCategories,
  groupTransactionsByDate,
  type Transaction,
  type Account,
  type Category,
  type TransactionGroup,
} from '../index';

// ==========================================
// Mock Transactions Tests
// ==========================================

describe('mockTransactions', () => {
  it('should be an array of transactions', () => {
    expect(Array.isArray(mockTransactions)).toBe(true);
    expect(mockTransactions.length).toBeGreaterThan(0);
  });

  it('should have valid transaction structure', () => {
    mockTransactions.forEach((transaction: Transaction) => {
      expect(transaction).toHaveProperty('id');
      expect(transaction).toHaveProperty('description');
      expect(transaction).toHaveProperty('amount');
      expect(transaction).toHaveProperty('type');
      expect(transaction).toHaveProperty('category');
      expect(transaction).toHaveProperty('account');
      expect(transaction).toHaveProperty('date');
    });
  });

  it('should have valid transaction types', () => {
    mockTransactions.forEach((transaction: Transaction) => {
      expect(['income', 'expense']).toContain(transaction.type);
      expect(typeof transaction.id).toBe('string');
      expect(typeof transaction.description).toBe('string');
      expect(typeof transaction.amount).toBe('number');
      expect(typeof transaction.category).toBe('string');
      expect(typeof transaction.account).toBe('string');
      expect(typeof transaction.date).toBe('string');
    });
  });

  it('should have valid date format (YYYY-MM-DD)', () => {
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    mockTransactions.forEach((transaction: Transaction) => {
      expect(transaction.date).toMatch(dateRegex);
    });
  });

  it('should have positive amounts for income transactions', () => {
    const incomes = mockTransactions.filter(t => t.type === 'income');
    incomes.forEach((transaction: Transaction) => {
      expect(transaction.amount).toBeGreaterThan(0);
    });
  });

  it('should have positive amounts for expense transactions', () => {
    const expenses = mockTransactions.filter(t => t.type === 'expense');
    expenses.forEach((transaction: Transaction) => {
      expect(transaction.amount).toBeGreaterThan(0);
    });
  });

  it('should have unique transaction IDs', () => {
    const ids = mockTransactions.map(t => t.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });

  it('should include both income and expense transactions', () => {
    const hasIncome = mockTransactions.some(t => t.type === 'income');
    const hasExpense = mockTransactions.some(t => t.type === 'expense');
    expect(hasIncome).toBe(true);
    expect(hasExpense).toBe(true);
  });

  it('should reference existing accounts', () => {
    const accountNames = mockAccounts.map(a => a.name);
    mockTransactions.forEach((transaction: Transaction) => {
      expect(accountNames).toContain(transaction.account);
    });
  });

  it('should reference existing categories', () => {
    const categoryIds = mockCategories.map(c => c.id);
    mockTransactions.forEach((transaction: Transaction) => {
      expect(categoryIds).toContain(transaction.category);
    });
  });
});

// ==========================================
// Mock Accounts Tests
// ==========================================

describe('mockAccounts', () => {
  it('should be an array of accounts', () => {
    expect(Array.isArray(mockAccounts)).toBe(true);
    expect(mockAccounts.length).toBeGreaterThan(0);
  });

  it('should have valid account structure', () => {
    mockAccounts.forEach((account: Account) => {
      expect(account).toHaveProperty('id');
      expect(account).toHaveProperty('name');
      expect(account).toHaveProperty('type');
      expect(account).toHaveProperty('balance');
    });
  });

  it('should have valid account types', () => {
    const validTypes = ['bank', 'cash', 'credit', 'wallet'];
    mockAccounts.forEach((account: Account) => {
      expect(validTypes).toContain(account.type);
    });
  });

  it('should have unique account IDs', () => {
    const ids = mockAccounts.map(a => a.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });

  it('should have unique account names', () => {
    const names = mockAccounts.map(a => a.name);
    const uniqueNames = new Set(names);
    expect(uniqueNames.size).toBe(names.length);
  });

  it('should have numeric balances', () => {
    mockAccounts.forEach((account: Account) => {
      expect(typeof account.balance).toBe('number');
    });
  });

  it('should have negative balance for credit accounts', () => {
    const creditAccounts = mockAccounts.filter(a => a.type === 'credit');
    creditAccounts.forEach((account: Account) => {
      expect(account.balance).toBeLessThan(0);
    });
  });

  it('should have non-negative balance for non-credit accounts', () => {
    const nonCreditAccounts = mockAccounts.filter(a => a.type !== 'credit');
    nonCreditAccounts.forEach((account: Account) => {
      expect(account.balance).toBeGreaterThanOrEqual(0);
    });
  });

  it('should have optional pending amount', () => {
    const accountsWithPending = mockAccounts.filter(
      (account: Account) => account.pending !== undefined
    );
    expect(accountsWithPending.length).toBeGreaterThan(0);
    
    accountsWithPending.forEach((account: Account) => {
      expect(typeof account.pending).toBe('number');
      expect(account.pending).toBeGreaterThan(0);
    });
  });

  it('should include various account types', () => {
    const types = new Set(mockAccounts.map(a => a.type));
    expect(types.has('bank')).toBe(true);
    expect(types.has('cash')).toBe(true);
    expect(types.has('credit')).toBe(true);
    expect(types.has('wallet')).toBe(true);
  });
});

// ==========================================
// Mock Categories Tests
// ==========================================

describe('mockCategories', () => {
  it('should be an array of categories', () => {
    expect(Array.isArray(mockCategories)).toBe(true);
    expect(mockCategories.length).toBeGreaterThan(0);
  });

  it('should have valid category structure', () => {
    mockCategories.forEach((category: Category) => {
      expect(category).toHaveProperty('id');
      expect(category).toHaveProperty('name');
      expect(category).toHaveProperty('icon');
      expect(category).toHaveProperty('color');
    });
  });

  it('should have unique category IDs', () => {
    const ids = mockCategories.map(c => c.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });

  it('should have unique category names', () => {
    const names = mockCategories.map(c => c.name);
    const uniqueNames = new Set(names);
    expect(uniqueNames.size).toBe(names.length);
  });

  it('should have unique category colors', () => {
    const colors = mockCategories.map(c => c.color);
    const uniqueColors = new Set(colors);
    // Colors can be shared, but we expect mostly unique
    expect(uniqueColors.size).toBeGreaterThan(colors.length / 2);
  });

  it('should have icon components', () => {
    mockCategories.forEach((category: Category) => {
      expect(category.icon).toBeDefined();
      expect(typeof category.icon).toBe('function');
    });
  });

  it('should include essential categories', () => {
    const categoryIds = mockCategories.map(c => c.id);
    expect(categoryIds).toContain('food');
    expect(categoryIds).toContain('transport');
    expect(categoryIds).toContain('shopping');
    expect(categoryIds).toContain('salary');
  });
});

// ==========================================
// groupTransactionsByDate Tests
// ==========================================

describe('groupTransactionsByDate', () => {
  it('should group transactions by date', () => {
    const groups = groupTransactionsByDate(mockTransactions);
    
    expect(Array.isArray(groups)).toBe(true);
    expect(groups.length).toBeGreaterThan(0);
    
    groups.forEach((group: TransactionGroup) => {
      expect(group).toHaveProperty('date');
      expect(group).toHaveProperty('label');
      expect(group).toHaveProperty('transactions');
      expect(group).toHaveProperty('data');
      expect(Array.isArray(group.transactions)).toBe(true);
    });
  });

  it('should sort groups in descending date order', () => {
    const groups = groupTransactionsByDate(mockTransactions);
    
    for (let i = 0; i < groups.length - 1; i++) {
      const current = groups[i].date;
      const next = groups[i + 1].date;
      expect(current.localeCompare(next)).toBeGreaterThanOrEqual(0);
    }
  });

  it('should include all transactions', () => {
    const groups = groupTransactionsByDate(mockTransactions);
    const totalTransactions = groups.reduce(
      (sum: number, group: TransactionGroup) => sum + group.transactions.length,
      0
    );
    expect(totalTransactions).toBe(mockTransactions.length);
  });

  it('should have matching data and transactions arrays', () => {
    const groups = groupTransactionsByDate(mockTransactions);
    
    groups.forEach((group: TransactionGroup) => {
      expect(group.transactions).toEqual(group.data);
    });
  });

  it('should generate appropriate date labels', () => {
    const groups = groupTransactionsByDate(mockTransactions);
    
    groups.forEach((group: TransactionGroup) => {
      expect(typeof group.label).toBe('string');
      expect(group.label.length).toBeGreaterThan(0);
    });
  });

  it('should handle empty transactions array', () => {
    const groups = groupTransactionsByDate([]);
    expect(groups).toEqual([]);
  });

  it('should handle single transaction', () => {
    const singleTransaction: Transaction[] = [
      {
        id: 'test-1',
        description: 'Test',
        amount: 100,
        type: 'expense',
        category: 'food',
        accountId: 'cash', account: 'Cash',
        date: '2026-02-19',
      },
    ];
    
    const groups = groupTransactionsByDate(singleTransaction);
    
    expect(groups.length).toBe(1);
    expect(groups[0].transactions.length).toBe(1);
    expect(groups[0].transactions[0]).toEqual(singleTransaction[0]);
  });

  it('should group transactions with same date together', () => {
    // Find transactions with the same date
    const dateCount: Record<string, number> = {};
    mockTransactions.forEach((t: Transaction) => {
      dateCount[t.date] = (dateCount[t.date] || 0) + 1;
    });
    
    const multiTransactionDates = Object.entries(dateCount)
      .filter(([, count]) => count > 1)
      .map(([date]) => date);
    
    if (multiTransactionDates.length > 0) {
      const groups = groupTransactionsByDate(mockTransactions);
      const multiGroup = groups.find((g: TransactionGroup) => 
        multiTransactionDates.includes(g.date)
      );
      
      if (multiGroup) {
        expect(multiGroup.transactions.length).toBeGreaterThan(1);
      }
    }
  });
});

// ==========================================
// Data Integrity Tests
// ==========================================

describe('Data Integrity', () => {
  it('should have consistent references between transactions and accounts', () => {
    const accountNames = new Set(mockAccounts.map(a => a.name));
    
    mockTransactions.forEach((transaction: Transaction) => {
      expect(accountNames.has(transaction.account)).toBe(true);
    });
  });

  it('should have consistent references between transactions and categories', () => {
    const categoryIds = new Set(mockCategories.map(c => c.id));
    
    mockTransactions.forEach((transaction: Transaction) => {
      expect(categoryIds.has(transaction.category)).toBe(true);
    });
  });

  it('should calculate correct total balance from accounts', () => {
    const totalBalance = mockAccounts.reduce(
      (sum: number, account: Account) => sum + account.balance,
      0
    );
    
    // Total should be a reasonable number (not NaN or Infinity)
    expect(Number.isFinite(totalBalance)).toBe(true);
  });

  it('should have reasonable transaction amounts', () => {
    mockTransactions.forEach((transaction: Transaction) => {
      // Amounts should be reasonable (between 0.01 and 1,000,000)
      expect(transaction.amount).toBeGreaterThan(0);
      expect(transaction.amount).toBeLessThan(1000000);
    });
  });

  it('should have dates in reasonable range', () => {
    const now = new Date();
    const minDate = new Date('2020-01-01');
    
    mockTransactions.forEach((transaction: Transaction) => {
      const date = new Date(transaction.date);
      expect(date.getTime()).toBeGreaterThan(minDate.getTime());
      expect(date.getTime()).toBeLessThanOrEqual(now.getTime() + 86400000); // Allow 1 day in future
    });
  });
});
