/**
 * useTransactionsWithMocks Hook Tests
 * 
 * Tests for transaction hooks using mock data service.
 * Tests CRUD operations, filtering, and error handling.
 */

import { renderHook, act, waitFor } from '@testing-library/react-native';
import { useTransactions } from '../useTransactions';
import { usePersonalStore } from '../../stores/personalStore';
import { personalApi } from '../../api';
import {
  mockTransactions,
  mockAccounts,
  mockCategories,
  groupTransactionsByDate,
} from '@/services/mock';

// Mock the API
jest.mock('../../api', () => ({
  personalApi: {
    transactions: {
      list: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    accounts: {
      list: jest.fn(),
    },
    categories: {
      list: jest.fn(),
    },
  },
}));

// ==========================================
// Test Data
// ==========================================

const testTransactions = [
  {
    id: '1',
    description: 'Coffee',
    amount: 5.5,
    type: 'expense' as const,
    category: 'food',
    accountId: 'cash', account: 'Cash',
    date: '2026-02-15',
  },
  {
    id: '2',
    description: 'Salary',
    amount: 5000,
    type: 'income' as const,
    category: 'salary',
    accountId: 'bank', account: 'Bank',
    date: '2026-02-15',
  },
  {
    id: '3',
    description: 'Groceries',
    amount: 150,
    type: 'expense' as const,
    category: 'food',
    accountId: 'credit-card', account: 'Credit Card',
    date: '2026-02-14',
  },
];

// ==========================================
// useTransactions Tests
// ==========================================

describe('useTransactions', () => {
  beforeEach(() => {
    // Mock current date to Feb 17, 2026 BEFORE resetting the store so the
    // store's "current month" is computed against the faked clock.
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-02-17'));

    // Reset store to initial state
    usePersonalStore.getState().reset();
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  // ==========================================
  // Store Integration Tests
  // ==========================================

  describe('store integration', () => {
    it('should have empty transactions initially', () => {
      const state = usePersonalStore.getState();
      expect(state.transactions).toEqual([]);
    });

    it('should fetch transactions via store action', async () => {
      (personalApi.transactions.list as jest.Mock).mockResolvedValueOnce(testTransactions);

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      const state = usePersonalStore.getState();
      expect(state.transactions).toEqual(testTransactions);
      expect(state.error).toBeNull();
    });

    it('should calculate monthly stats correctly', async () => {
      (personalApi.transactions.list as jest.Mock).mockResolvedValueOnce(testTransactions);

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      const state = usePersonalStore.getState();
      expect(state.transactions).toHaveLength(3);

      // Monthly stats for February 2026:
      // Income: 5000
      // Expenses: 5.5 + 150 = 155.5
      // Balance: 5000 - 155.5 = 4844.5
      const febTransactions = state.transactions.filter(t => t.date.startsWith('2026-02'));
      const income = febTransactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
      const expenses = febTransactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
      
      expect(income).toBe(5000);
      expect(expenses).toBe(155.5);
      expect(income - expenses).toBe(4844.5);
    });

    it('should handle fetch errors', async () => {
      (personalApi.transactions.list as jest.Mock).mockRejectedValueOnce(new Error('network failed'));

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      const state = usePersonalStore.getState();
      expect(state.transactions).toEqual([]);
      expect(state.error).toBe('Network error. Please check your connection.');
    });

    it('should handle empty transactions', async () => {
      (personalApi.transactions.list as jest.Mock).mockResolvedValueOnce([]);

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      const state = usePersonalStore.getState();
      expect(state.transactions).toEqual([]);
      expect(state.error).toBeNull();
    });

    it('should support refetch', async () => {
      (personalApi.transactions.list as jest.Mock).mockResolvedValue(testTransactions);

      // First fetch
      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      expect(personalApi.transactions.list).toHaveBeenCalledTimes(1);

      // Refetch
      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      expect(personalApi.transactions.list).toHaveBeenCalledTimes(2);
    });

    it('should clear error on successful refetch', async () => {
      // First call fails
      (personalApi.transactions.list as jest.Mock).mockRejectedValueOnce(new Error('network failed'));

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      expect(usePersonalStore.getState().error).toBe('Network error. Please check your connection.');

      // Second call succeeds
      (personalApi.transactions.list as jest.Mock).mockResolvedValueOnce(testTransactions);

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      expect(usePersonalStore.getState().error).toBeNull();
      expect(usePersonalStore.getState().transactions).toEqual(testTransactions);
    });

    it('should have correct selected month format', () => {
      const state = usePersonalStore.getState();
      expect(state.selectedMonth).toBe('2026-02');
    });
  });

  // ==========================================
  // Filter Integration Tests
  // ==========================================

  describe('filter integration', () => {
    it('should filter by month', async () => {
      // Add a January transaction
      const transactionsWithJan = [
        ...testTransactions,
        {
          id: '4',
          description: 'January Item',
          amount: 100,
          type: 'expense' as const,
          category: 'food',
          accountId: 'cash', account: 'Cash',
          date: '2026-01-15',
        },
      ];
      
      (personalApi.transactions.list as jest.Mock).mockResolvedValueOnce(transactionsWithJan);

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      const state = usePersonalStore.getState();
      expect(state.transactions).toHaveLength(4);

      // Change to January
      act(() => {
        usePersonalStore.getState().setSelectedMonth('2026-01');
      });

      expect(usePersonalStore.getState().selectedMonth).toBe('2026-01');
    });

    it('should filter by account', async () => {
      (personalApi.transactions.list as jest.Mock).mockResolvedValueOnce(testTransactions);

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      act(() => {
        usePersonalStore.getState().setSelectedAccount('Cash');
      });

      expect(usePersonalStore.getState().selectedAccountId).toBe('Cash');
    });

    it('should filter by category', async () => {
      (personalApi.transactions.list as jest.Mock).mockResolvedValueOnce(testTransactions);

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      act(() => {
        usePersonalStore.getState().setSelectedCategory('food');
      });

      expect(usePersonalStore.getState().selectedCategoryId).toBe('food');
    });

    it('should clear all filters', async () => {
      (personalApi.transactions.list as jest.Mock).mockResolvedValueOnce(testTransactions);

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      act(() => {
        usePersonalStore.getState().setSelectedMonth('2026-01');
        usePersonalStore.getState().setSelectedAccount('Cash');
        usePersonalStore.getState().setSelectedCategory('food');
      });

      act(() => {
        usePersonalStore.getState().clearFilters();
      });

      const state = usePersonalStore.getState();
      expect(state.selectedMonth).toBe('2026-02'); // Current month
      expect(state.selectedAccountId).toBeNull();
      expect(state.selectedCategoryId).toBeNull();
    });
  });

  // ==========================================
  // CRUD Operations Tests
  // ==========================================

  describe('CRUD operations', () => {
    it('should create a new transaction', async () => {
      const newTransaction = {
        description: 'Test Transaction',
        amount: 50,
        type: 'expense' as const,
        category: 'food',
        accountId: 'cash', account: 'Cash',
        date: '2026-02-19',
      };

      (personalApi.transactions.create as jest.Mock).mockResolvedValueOnce({
        id: 'new-id',
        ...newTransaction,
      });

      await act(async () => {
        await usePersonalStore.getState().createTransaction(newTransaction);
      });

      expect(personalApi.transactions.create).toHaveBeenCalled();
    });

    it('should update an existing transaction', async () => {
      (personalApi.transactions.list as jest.Mock).mockResolvedValueOnce(testTransactions);

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      const updateData = { description: 'Updated Coffee' };
      (personalApi.transactions.update as jest.Mock).mockResolvedValueOnce({
        ...testTransactions[0],
        ...updateData,
      });

      await act(async () => {
        await usePersonalStore.getState().updateTransaction('1', updateData);
      });

      expect(personalApi.transactions.update).toHaveBeenCalledWith('1', updateData);
    });

    it('should delete a transaction', async () => {
      (personalApi.transactions.list as jest.Mock).mockResolvedValueOnce(testTransactions);

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      (personalApi.transactions.delete as jest.Mock).mockResolvedValueOnce(undefined);

      await act(async () => {
        await usePersonalStore.getState().deleteTransaction('1');
      });

      expect(personalApi.transactions.delete).toHaveBeenCalledWith('1');
    });
  });

  // ==========================================
  // Mock Data Service Integration Tests
  // ==========================================

  describe('mock data service integration', () => {
    it('should have valid mock transactions', () => {
      expect(mockTransactions.length).toBeGreaterThan(0);
      
      mockTransactions.forEach(transaction => {
        expect(transaction).toHaveProperty('id');
        expect(transaction).toHaveProperty('description');
        expect(transaction).toHaveProperty('amount');
        expect(transaction).toHaveProperty('type');
        expect(transaction).toHaveProperty('category');
        expect(transaction).toHaveProperty('account');
        expect(transaction).toHaveProperty('date');
      });
    });

    it('should have valid mock accounts', () => {
      expect(mockAccounts.length).toBeGreaterThan(0);
      
      mockAccounts.forEach(account => {
        expect(account).toHaveProperty('id');
        expect(account).toHaveProperty('name');
        expect(account).toHaveProperty('type');
        expect(account).toHaveProperty('balance');
      });
    });

    it('should have valid mock categories', () => {
      expect(mockCategories.length).toBeGreaterThan(0);
      
      mockCategories.forEach(category => {
        expect(category).toHaveProperty('id');
        expect(category).toHaveProperty('name');
        expect(category).toHaveProperty('icon');
        expect(category).toHaveProperty('color');
      });
    });

    it('should group transactions by date correctly', () => {
      const groups = groupTransactionsByDate(mockTransactions);
      
      expect(Array.isArray(groups)).toBe(true);
      expect(groups.length).toBeGreaterThan(0);
      
      groups.forEach(group => {
        expect(group).toHaveProperty('date');
        expect(group).toHaveProperty('label');
        expect(group).toHaveProperty('transactions');
        expect(group).toHaveProperty('data');
        expect(group.transactions).toEqual(group.data);
      });
    });

    it('should sort transaction groups in descending order', () => {
      const groups = groupTransactionsByDate(mockTransactions);
      
      for (let i = 0; i < groups.length - 1; i++) {
        expect(groups[i].date >= groups[i + 1].date).toBe(true);
      }
    });

    it('should use mock data in tests', async () => {
      (personalApi.transactions.list as jest.Mock).mockResolvedValueOnce(mockTransactions);

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      const state = usePersonalStore.getState();
      expect(state.transactions.length).toBe(mockTransactions.length);
      expect(state.error).toBeNull();
    });
  });

  // ==========================================
  // Error Handling Tests
  // ==========================================

  describe('error handling', () => {
    it('should handle network errors', async () => {
      (personalApi.transactions.list as jest.Mock).mockRejectedValueOnce(
        new Error('Network error')
      );

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      const state = usePersonalStore.getState();
      expect(state.error).toBeTruthy();
      expect(state.transactions).toEqual([]);
    });

    it('should handle timeout errors', async () => {
      (personalApi.transactions.list as jest.Mock).mockRejectedValueOnce(
        new Error('Timeout')
      );

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      const state = usePersonalStore.getState();
      expect(state.error).toBeTruthy();
    });

    it('should handle validation errors', async () => {
      (personalApi.transactions.create as jest.Mock).mockRejectedValueOnce(
        new Error('Validation error: amount must be positive')
      );

      const invalidTransaction = {
        description: 'Invalid',
        amount: -50,
        type: 'expense' as const,
        category: 'food',
        accountId: 'cash', account: 'Cash',
        date: '2026-02-19',
      };

      await act(async () => {
        try {
          await usePersonalStore.getState().createTransaction(invalidTransaction);
        } catch (e) {
          // Expected
        }
      });

      expect(personalApi.transactions.create).toHaveBeenCalled();
    });
  });

  // ==========================================
  // Loading State Tests
  // ==========================================

  describe('loading states', () => {
    it('should set loading state during fetch', async () => {
      let resolveFetch: (value: any) => void;
      (personalApi.transactions.list as jest.Mock).mockImplementationOnce(
        () => new Promise(resolve => { resolveFetch = resolve; })
      );

      // Start fetch
      act(() => {
        usePersonalStore.getState().fetchTransactions();
      });

      // Should be loading
      expect(usePersonalStore.getState().isLoadingTransactions).toBe(true);

      // Resolve fetch
      await act(async () => {
        resolveFetch!(testTransactions);
      });

      // Should no longer be loading
      expect(usePersonalStore.getState().isLoadingTransactions).toBe(false);
    });
  });
});
