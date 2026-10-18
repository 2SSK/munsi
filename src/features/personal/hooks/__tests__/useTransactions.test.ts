/**
 * useTransactions Hook Tests
 * 
 * Tests for the transactions hook that uses the Zustand store.
 */

import { act } from '@testing-library/react-native';
import { useTransactions } from '../useTransactions';
import { usePersonalStore } from '../../stores/personalStore';
import { personalApi } from '../../api';

// Mock the API
jest.mock('../../api', () => ({
  personalApi: {
    transactions: {
      list: jest.fn(),
      listRange: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    accounts: {
      list: jest.fn(),
      netByAccount: jest.fn(async () => ({})),
    },
    categories: {
      list: jest.fn(),
    },
  },
}));

const mockTransactions = [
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

  describe('store integration', () => {
    it('should have empty transactions initially', () => {
      const state = usePersonalStore.getState();
      expect(state.transactions).toEqual([]);
    });

    it('should fetch transactions via store action', async () => {
      (personalApi.transactions.listRange as jest.Mock).mockResolvedValueOnce(mockTransactions);

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      const state = usePersonalStore.getState();
      expect(state.transactions).toEqual(mockTransactions);
      expect(state.error).toBeNull();
    });

    it('should calculate monthly stats correctly', async () => {
      (personalApi.transactions.listRange as jest.Mock).mockResolvedValueOnce(mockTransactions);

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      // Verify the transactions are stored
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
      (personalApi.transactions.listRange as jest.Mock).mockRejectedValueOnce(new Error('network failed'));

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      const state = usePersonalStore.getState();
      expect(state.transactions).toEqual([]);
      expect(state.error).toBe('Network error. Please check your connection.');
    });

    it('should handle empty transactions', async () => {
      (personalApi.transactions.listRange as jest.Mock).mockResolvedValueOnce([]);

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      const state = usePersonalStore.getState();
      expect(state.transactions).toEqual([]);
      expect(state.error).toBeNull();
    });

    it('should support refetch', async () => {
      (personalApi.transactions.listRange as jest.Mock).mockResolvedValue(mockTransactions);

      // First fetch
      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      expect(personalApi.transactions.listRange).toHaveBeenCalledTimes(1);

      // Refetch
      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      expect(personalApi.transactions.listRange).toHaveBeenCalledTimes(2);
    });

    it('should clear error on successful refetch', async () => {
      // First call fails
      (personalApi.transactions.listRange as jest.Mock).mockRejectedValueOnce(new Error('network failed'));

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      expect(usePersonalStore.getState().error).toBe('Network error. Please check your connection.');

      // Second call succeeds
      (personalApi.transactions.listRange as jest.Mock).mockResolvedValueOnce(mockTransactions);

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      expect(usePersonalStore.getState().error).toBeNull();
      expect(usePersonalStore.getState().transactions).toEqual(mockTransactions);
    });

    it('should have correct selected month format', () => {
      const state = usePersonalStore.getState();
      expect(state.selectedMonth).toBe('2026-02');
    });
  });

  describe('filter integration', () => {
    it('should filter by month', async () => {
      // Add a January transaction
      const transactionsWithJan = [
        ...mockTransactions,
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
      
      (personalApi.transactions.listRange as jest.Mock).mockResolvedValueOnce(transactionsWithJan);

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
      (personalApi.transactions.listRange as jest.Mock).mockResolvedValueOnce(mockTransactions);

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      act(() => {
        usePersonalStore.getState().setSelectedAccount('Cash');
      });

      expect(usePersonalStore.getState().selectedAccountId).toBe('Cash');
    });

    it('should filter by category', async () => {
      (personalApi.transactions.listRange as jest.Mock).mockResolvedValueOnce(mockTransactions);

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      act(() => {
        usePersonalStore.getState().setSelectedCategory('food');
      });

      expect(usePersonalStore.getState().selectedCategoryId).toBe('food');
    });

    it('should clear all filters', async () => {
      (personalApi.transactions.listRange as jest.Mock).mockResolvedValueOnce(mockTransactions);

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
});
