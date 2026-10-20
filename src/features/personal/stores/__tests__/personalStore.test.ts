/**
 * Personal Store Tests
 * 
 * Tests for the Zustand store actions and state management.
 * Selector hooks are tested separately as integration tests.
 */

import { act, renderHook } from '@testing-library/react-native';
import { usePersonalStore, useFilteredTransactions, useComputedBalance, useMonthlyStats, useMonthlyStatsFor, useTopPayees, useAccountsWithBalances } from '../personalStore';
import { personalApi } from '../../api';
import type { Transaction } from '@/types';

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
      create: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    },
    categories: {
      list: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    },
    attachments: {
      removeForTransaction: jest.fn(async () => undefined),
    },
  },
}));

/** Store order: newest first (as mergeRange keeps it). */
const newestFirst = (rows: Transaction[]) =>
  [...rows].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

const mockTransactions: Transaction[] = [
  {
    id: '1',
    description: 'January Transaction',
    amount: 100,
    type: 'expense',
    category: 'food',
    accountId: 'cash', account: 'Cash',
    date: '2026-01-15',
  },
  {
    id: '2',
    description: 'February Transaction 1',
    amount: 200,
    type: 'expense',
    category: 'food',
    accountId: 'cash', account: 'Cash',
    date: '2026-02-10',
  },
  {
    id: '3',
    description: 'February Income',
    amount: 1000,
    type: 'income',
    category: 'salary',
    accountId: 'bank', account: 'Bank',
    date: '2026-02-15',
  },
];

describe('personalStore', () => {
  beforeEach(() => {
    // Mock current date to Feb 17, 2026 BEFORE resetting the store so the
    // store's "current month" is computed against the faked clock.
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-02-17'));

    // Reset store to initial state
    usePersonalStore.getState().reset();
    jest.clearAllMocks();
    // Every write re-fetches (the server is the source of truth). Model a
    // server that echoes what was written, so these tests keep exercising the
    // optimistic logic; refetch semantics live in personalStore.apiRouting.
    (personalApi.transactions.listRange as jest.Mock).mockImplementation(async () => usePersonalStore.getState().transactions);
    (personalApi.accounts.netByAccount as jest.Mock).mockImplementation(async () => usePersonalStore.getState().accountNet);
    (personalApi.accounts.list as jest.Mock).mockImplementation(async () => usePersonalStore.getState().accounts);
    (personalApi.categories.list as jest.Mock).mockImplementation(async () => usePersonalStore.getState().categories);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  // ==========================================
  // Initial State Tests
  // ==========================================

  describe('initial state', () => {
    it('should have correct initial state', () => {
      const state = usePersonalStore.getState();
      
      expect(state.transactions).toEqual([]);
      expect(state.accounts).toEqual([]);
      expect(state.categories).toEqual([]);
      expect(state.isLoading).toBe(false);
      expect(state.error).toBeNull();
      expect(state.selectedMonth).toBe('2026-02');
      expect(state.selectedAccountId).toBeNull();
      expect(state.selectedCategoryId).toBeNull();
      expect(state.searchQuery).toBe('');
    });
  });

  // ==========================================
  // Fetch Actions Tests
  // ==========================================

  describe('fetchTransactions', () => {
    it('should fetch transactions successfully', async () => {
      (personalApi.transactions.listRange as jest.Mock).mockResolvedValueOnce(mockTransactions);

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      const state = usePersonalStore.getState();
      expect(state.transactions).toEqual(newestFirst(mockTransactions));
      expect(state.isLoadingTransactions).toBe(false);
      expect(state.error).toBeNull();
      expect(state.loadedFrom).toBe('2025-12');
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

    it('requests only the head window (current month + previous 2, open-ended)', async () => {
      (personalApi.transactions.listRange as jest.Mock).mockResolvedValueOnce([]);

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      expect(personalApi.transactions.listRange).toHaveBeenCalledWith('2025-12', null);
      expect(personalApi.transactions.list).not.toHaveBeenCalled();
    });

    it('does not show a spinner while revalidating cached rows', async () => {
      usePersonalStore.setState({ transactions: mockTransactions, loadedFrom: '2025-12' });
      let release!: (rows: Transaction[]) => void;
      (personalApi.transactions.listRange as jest.Mock).mockReturnValueOnce(
        new Promise<Transaction[]>((r) => (release = r))
      );

      const pending = usePersonalStore.getState().fetchTransactions();
      expect(usePersonalStore.getState().isLoadingTransactions).toBe(false);
      expect(usePersonalStore.getState().transactions).toHaveLength(3);

      release(mockTransactions);
      await act(async () => {
        await pending;
      });
    });

    it('should handle "not found" errors', async () => {
      (personalApi.transactions.listRange as jest.Mock).mockRejectedValueOnce(new Error('Transaction not found'));

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      const state = usePersonalStore.getState();
      expect(state.error).toBe('Item not found. It may have been deleted.');
    });

    it('should handle generic errors', async () => {
      (personalApi.transactions.listRange as jest.Mock).mockRejectedValueOnce('Something went wrong');

      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });

      const state = usePersonalStore.getState();
      expect(state.error).toBe('An unexpected error occurred. Please try again.');
    });
  });

  describe('fetchAccounts', () => {
    it('should fetch accounts successfully', async () => {
      const mockAccounts = [
        { id: '1', name: 'Cash', type: 'cash', balance: 500 },
      ];
      (personalApi.accounts.list as jest.Mock).mockResolvedValueOnce(mockAccounts);

      await act(async () => {
        await usePersonalStore.getState().fetchAccounts();
      });

      const state = usePersonalStore.getState();
      expect(state.accounts).toEqual(mockAccounts);
      expect(state.isLoadingAccounts).toBe(false);
    });
  });

  describe('fetchCategories', () => {
    it('should fetch categories successfully', async () => {
      const mockCategories = [
        { id: 'food', name: 'Food', icon: null, color: 'red' },
      ];
      (personalApi.categories.list as jest.Mock).mockResolvedValueOnce(mockCategories);

      await act(async () => {
        await usePersonalStore.getState().fetchCategories();
      });

      const state = usePersonalStore.getState();
      expect(state.categories).toEqual(mockCategories);
      expect(state.isLoadingCategories).toBe(false);
    });
  });

  describe('fetchAll', () => {
    it('should fetch all data in parallel', async () => {
      (personalApi.transactions.listRange as jest.Mock).mockResolvedValueOnce(mockTransactions);
      (personalApi.accounts.list as jest.Mock).mockResolvedValueOnce([{ id: '1', name: 'Cash' }]);
      (personalApi.categories.list as jest.Mock).mockResolvedValueOnce([{ id: 'food', name: 'Food' }]);

      await act(async () => {
        await usePersonalStore.getState().fetchAll();
      });

      const state = usePersonalStore.getState();
      expect(state.transactions).toEqual(newestFirst(mockTransactions));
      expect(state.accounts).toHaveLength(1);
      expect(state.categories).toHaveLength(1);
      expect(state.isLoading).toBe(false);
    });

    it('should handle fetchAll errors', async () => {
      (personalApi.transactions.listRange as jest.Mock).mockRejectedValueOnce(new Error('API Error'));

      await act(async () => {
        await usePersonalStore.getState().fetchAll();
      });

      const state = usePersonalStore.getState();
      expect(state.isLoading).toBe(false);
      expect(state.error).toBe('API Error');
    });
  });

  // ==========================================
  // CRUD Actions Tests
  // ==========================================

  describe('createTransaction', () => {
    it('skips the per-write refetch when asked (bulk import refetches once)', async () => {
      const created: Transaction = {
        id: 'bulk-1', type: 'expense', amount: 5, category: 'food', description: 'x',
        date: '2026-02-17', accountId: 'cash', account: 'Cash',
      };
      (personalApi.transactions.create as jest.Mock).mockResolvedValueOnce(created);
      (personalApi.transactions.listRange as jest.Mock).mockClear();

      await act(async () => {
        await usePersonalStore.getState().createTransaction(
          { type: 'expense', amount: 5, category: 'food', date: '2026-02-17', accountId: 'cash' },
          { refetch: false },
        );
      });

      expect(personalApi.transactions.list).not.toHaveBeenCalled();
      expect(usePersonalStore.getState().transactions.some((t) => t.id === 'bulk-1')).toBe(true);
    });

    it('should create transaction with optimistic update', async () => {
      const newTransaction: Transaction = {
        id: 'new-1',
        type: 'expense',
        amount: 50,
        category: 'food',
        description: 'Lunch',
        date: '2026-02-17',
        accountId: 'cash', account: 'Cash',
      };
      
      (personalApi.transactions.create as jest.Mock).mockResolvedValueOnce(newTransaction);

      const result = await act(async () => {
        return usePersonalStore.getState().createTransaction({
          type: 'expense',
          amount: 50,
          category: 'food',
          description: 'Lunch',
          date: '2026-02-17',
        });
      });

      const state = usePersonalStore.getState();
      expect(state.transactions).toContainEqual(newTransaction);
      expect(result).toEqual(newTransaction);
    });

    it('should add optimistic transaction immediately', () => {
      const createPromise = new Promise<Transaction>(() => {}); // Never resolves
      (personalApi.transactions.create as jest.Mock).mockReturnValueOnce(createPromise);

      // Start creation (don't await)
      usePersonalStore.getState().createTransaction({
        type: 'expense',
        amount: 50,
        category: 'food',
        date: '2026-02-17',
      });

      const state = usePersonalStore.getState();
      // Should have a temp transaction
      expect(state.transactions).toHaveLength(1);
      expect(state.transactions[0].id).toMatch(/^temp_/);
    });

    it('should rollback on create error', async () => {
      (personalApi.transactions.create as jest.Mock).mockRejectedValueOnce(new Error('Create failed'));

      await act(async () => {
        try {
          await usePersonalStore.getState().createTransaction({
            type: 'expense',
            amount: 50,
            category: 'food',
            date: '2026-02-17',
          });
          fail('Should have thrown');
        } catch (e) {
          // Expected
        }
      });

      const state = usePersonalStore.getState();
      expect(state.transactions).toEqual([]);
      expect(state.error).toBe('Create failed');
    });
  });

  describe('updateTransaction', () => {
    beforeEach(async () => {
      (personalApi.transactions.listRange as jest.Mock).mockResolvedValueOnce(mockTransactions);
      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });
    });

    it('should update transaction with optimistic update', async () => {
      const updatedTransaction = { ...mockTransactions[0], amount: 150 };
      (personalApi.transactions.update as jest.Mock).mockResolvedValueOnce(updatedTransaction);

      await act(async () => {
        await usePersonalStore.getState().updateTransaction('1', { amount: 150 });
      });

      const state = usePersonalStore.getState();
      const updated = state.transactions.find(t => t.id === '1');
      expect(updated?.amount).toBe(150);
    });

    it('should throw if transaction not found', async () => {
      await act(async () => {
        try {
          await usePersonalStore.getState().updateTransaction('non-existent', { amount: 999 });
          fail('Should have thrown');
        } catch (e) {
          expect((e as Error).message).toContain('not found');
        }
      });
    });

    it('should rollback on update error', async () => {
      (personalApi.transactions.update as jest.Mock).mockRejectedValueOnce(new Error('Update failed'));

      await act(async () => {
        try {
          await usePersonalStore.getState().updateTransaction('1', { amount: 999 });
          fail('Should have thrown');
        } catch (e) {
          // Expected
        }
      });

      const state = usePersonalStore.getState();
      const unchanged = state.transactions.find(t => t.id === '1');
      expect(unchanged?.amount).toBe(100); // Original value
      expect(state.error).toBe('Update failed');
    });
  });

  describe('deleteTransaction', () => {
    beforeEach(async () => {
      (personalApi.transactions.listRange as jest.Mock).mockResolvedValueOnce(mockTransactions);
      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });
    });

    it('should delete transaction with optimistic update', async () => {
      (personalApi.transactions.delete as jest.Mock).mockResolvedValueOnce(undefined);

      await act(async () => {
        await usePersonalStore.getState().deleteTransaction('1');
      });

      const state = usePersonalStore.getState();
      expect(state.transactions.find(t => t.id === '1')).toBeUndefined();
    });

    it('should rollback on delete error', async () => {
      (personalApi.transactions.delete as jest.Mock).mockRejectedValueOnce(new Error('Delete failed'));

      await act(async () => {
        try {
          await usePersonalStore.getState().deleteTransaction('1');
          fail('Should have thrown');
        } catch (e) {
          // Expected
        }
      });

      const state = usePersonalStore.getState();
      expect(state.transactions.find(t => t.id === '1')).toBeDefined();
      expect(state.error).toBe('Delete failed');
      // Receipts are only cleaned up once the transaction is really gone.
      expect(personalApi.attachments.removeForTransaction).not.toHaveBeenCalled();
    });

    it('removes the transaction\'s receipt files after the delete succeeds', async () => {
      (personalApi.transactions.delete as jest.Mock).mockResolvedValueOnce(undefined);

      await act(async () => {
        await usePersonalStore.getState().deleteTransaction('1');
      });

      expect(personalApi.attachments.removeForTransaction).toHaveBeenCalledWith('1');
    });

    it('keeps the delete when receipt cleanup fails', async () => {
      (personalApi.transactions.delete as jest.Mock).mockResolvedValueOnce(undefined);
      (personalApi.attachments.removeForTransaction as jest.Mock).mockRejectedValueOnce(new Error('storage down'));
      const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);

      await act(async () => {
        await usePersonalStore.getState().deleteTransaction('1');
      });

      const state = usePersonalStore.getState();
      expect(state.transactions.find(t => t.id === '1')).toBeUndefined();
      expect(state.error).toBeNull();
      errorSpy.mockRestore();
    });
  });

  // ==========================================
  // Filter Actions Tests
  // ==========================================

  describe('filter actions', () => {
    it('should set selected month', () => {
      act(() => {
        usePersonalStore.getState().setSelectedMonth('2026-01');
      });

      expect(usePersonalStore.getState().selectedMonth).toBe('2026-01');
    });

    it('should set selected account', () => {
      act(() => {
        usePersonalStore.getState().setSelectedAccount('acc-1');
      });

      expect(usePersonalStore.getState().selectedAccountId).toBe('acc-1');
    });

    it('should set selected category', () => {
      act(() => {
        usePersonalStore.getState().setSelectedCategory('cat-1');
      });

      expect(usePersonalStore.getState().selectedCategoryId).toBe('cat-1');
    });

    it('should set search query', () => {
      act(() => {
        usePersonalStore.getState().setSearchQuery('groceries');
      });

      expect(usePersonalStore.getState().searchQuery).toBe('groceries');
    });

    it('should clear account filter with null', () => {
      act(() => {
        usePersonalStore.getState().setSelectedAccount('acc-1');
      });
      expect(usePersonalStore.getState().selectedAccountId).toBe('acc-1');

      act(() => {
        usePersonalStore.getState().setSelectedAccount(null);
      });
      expect(usePersonalStore.getState().selectedAccountId).toBeNull();
    });

    it('should clear all filters', () => {
      act(() => {
        usePersonalStore.getState().setSelectedMonth('2026-01');
        usePersonalStore.getState().setSelectedAccount('acc-1');
        usePersonalStore.getState().setSelectedCategory('cat-1');
        usePersonalStore.getState().setSearchQuery('groceries');
      });

      act(() => {
        usePersonalStore.getState().clearFilters();
      });

      const state = usePersonalStore.getState();
      expect(state.selectedMonth).toBe('2026-02'); // Current month
      expect(state.selectedAccountId).toBeNull();
      expect(state.selectedCategoryId).toBeNull();
      expect(state.searchQuery).toBe('');
    });
  });

  // ==========================================
  // State Management Tests
  // ==========================================

  describe('setError', () => {
    it('should set error message', () => {
      act(() => {
        usePersonalStore.getState().setError('Test error');
      });

      expect(usePersonalStore.getState().error).toBe('Test error');
    });

    it('should clear error with null', () => {
      act(() => {
        usePersonalStore.getState().setError('Test error');
      });
      expect(usePersonalStore.getState().error).toBe('Test error');

      act(() => {
        usePersonalStore.getState().setError(null);
      });
      expect(usePersonalStore.getState().error).toBeNull();
    });
  });

  describe('reset', () => {
    it('should reset store to initial state', async () => {
      (personalApi.transactions.listRange as jest.Mock).mockResolvedValueOnce(mockTransactions);
      
      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
        usePersonalStore.getState().setSelectedAccount('acc-1');
        usePersonalStore.getState().setError('Test error');
      });

      act(() => {
        usePersonalStore.getState().reset();
      });

      const state = usePersonalStore.getState();
      expect(state.transactions).toEqual([]);
      expect(state.accounts).toEqual([]);
      expect(state.categories).toEqual([]);
      expect(state.isLoading).toBe(false);
      expect(state.selectedAccountId).toBeNull();
      expect(state.error).toBeNull();
    });
  });

  // ==========================================
  // Selector Computation Tests (without renderHook)
  // ==========================================

  describe('selector logic', () => {
    beforeEach(async () => {
      (personalApi.transactions.listRange as jest.Mock).mockResolvedValueOnce(mockTransactions);
      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });
    });

    it('should have transactions for filtering', () => {
      const state = usePersonalStore.getState();
      expect(state.transactions).toHaveLength(3);
    });

    it('should have correct month format', () => {
      const state = usePersonalStore.getState();
      expect(state.selectedMonth).toMatch(/^\d{4}-\d{2}$/);
    });

    it('should compute month boundaries correctly', () => {
      // February 2026: should include Feb 1 to Feb 28
      const [year, month] = usePersonalStore.getState().selectedMonth.split('-').map(Number);
      
      const monthStart = new Date(year, month - 1, 1);
      const monthEnd = new Date(year, month, 0);
      
      expect(monthStart.getDate()).toBe(1);
      expect(monthEnd.getDate()).toBe(28); // Feb 2026
    });
  });

  // ==========================================
  // Search Selector Tests
  // ==========================================

  describe('useFilteredTransactions with search', () => {
    beforeEach(async () => {
      (personalApi.transactions.listRange as jest.Mock).mockResolvedValueOnce(mockTransactions);
      (personalApi.categories.list as jest.Mock).mockResolvedValueOnce([
        { id: 'food', name: 'Food', icon: null, color: 'orange' },
        { id: 'salary', name: 'Salary', icon: null, color: 'green' },
      ]);
      (personalApi.accounts.list as jest.Mock).mockResolvedValueOnce([
        { id: 'cash', name: 'Cash', type: 'cash', balance: 500 },
        { id: 'bank', name: 'Bank', type: 'bank', balance: 2000 },
      ]);

      await act(async () => {
        await usePersonalStore.getState().fetchAll();
      });
    });

    it('returns all selected-month transactions for empty query', () => {
      const { result } = renderHook(() => useFilteredTransactions());
      // Jan 15 tx is outside the selected month (2026-02)
      expect(result.current.map((t) => t.id)).toEqual(['3', '2']); // newest first
    });

    it('filters by description text', () => {
      act(() => {
        usePersonalStore.getState().setSearchQuery('income');
      });
      const { result } = renderHook(() => useFilteredTransactions());
      expect(result.current.map((t) => t.id)).toEqual(['3']);
    });

    it('filters by category name', () => {
      act(() => {
        usePersonalStore.getState().setSearchQuery('salary');
      });
      const { result } = renderHook(() => useFilteredTransactions());
      expect(result.current.map((t) => t.id)).toEqual(['3']);
    });

    it('filters by account name', () => {
      act(() => {
        usePersonalStore.getState().setSearchQuery('cash');
      });
      const { result } = renderHook(() => useFilteredTransactions());
      expect(result.current.map((t) => t.id)).toEqual(['2']);
    });

    it('is case-insensitive', () => {
      act(() => {
        usePersonalStore.getState().setSearchQuery('February TRANSACTION');
      });
      const { result } = renderHook(() => useFilteredTransactions());
      expect(result.current.map((t) => t.id)).toEqual(['2']);
    });

    it('returns empty when nothing matches', () => {
      act(() => {
        usePersonalStore.getState().setSearchQuery('zzzz');
      });
      const { result } = renderHook(() => useFilteredTransactions());
      expect(result.current).toEqual([]);
    });

    it('combines with the month filter', () => {
      act(() => {
        usePersonalStore.getState().setSelectedMonth('2026-01');
        usePersonalStore.getState().setSearchQuery('cash');
      });
      const { result } = renderHook(() => useFilteredTransactions());
      expect(result.current.map((t) => t.id)).toEqual(['1']);
    });
  });

  // ==========================================
  // Account CRUD Tests
  // ==========================================

  describe('createAccount', () => {
    it('should create an account and add it to the store', async () => {
      const newAccount = {
        id: 'acc-1',
        name: 'HDFC Savings',
        type: 'bank' as const,
        balance: 1000,
        currency: 'INR',
        isActive: true,
      };
      (personalApi.accounts.create as jest.Mock).mockResolvedValue(newAccount);

      await act(async () => {
        const result = await usePersonalStore.getState().createAccount({
          name: 'HDFC Savings',
          type: 'bank',
          balance: 1000,
          currency: 'INR',
        });
        expect(result).toEqual(newAccount);
      });

      expect(usePersonalStore.getState().accounts).toContainEqual(newAccount);
    });

    it('should set error and rethrow when create fails', async () => {
      (personalApi.accounts.create as jest.Mock).mockRejectedValue(new Error('boom'));

      await expect(
        usePersonalStore.getState().createAccount({ name: 'X', type: 'cash' })
      ).rejects.toThrow('boom');

      expect(usePersonalStore.getState().error).toBe('boom');
      expect(usePersonalStore.getState().accounts).toEqual([]);
    });
  });

  describe('updateAccount', () => {
    beforeEach(async () => {
      usePersonalStore.setState({
        accounts: [
          { id: 'acc-1', name: 'Cash', type: 'cash', balance: 500, isActive: true },
        ],
      });
    });

    it('should update account optimistically then confirm with server response', async () => {
      const updated = { id: 'acc-1', name: 'Cash 2', type: 'cash', balance: 500, isActive: true };
      (personalApi.accounts.update as jest.Mock).mockResolvedValue(updated);

      await act(async () => {
        const result = await usePersonalStore.getState().updateAccount('acc-1', { name: 'Cash 2' });
        expect(result).toEqual(updated);
      });

      expect(usePersonalStore.getState().accounts).toEqual([updated]);
    });

    it('should rollback on update error', async () => {
      (personalApi.accounts.update as jest.Mock).mockRejectedValue(new Error('boom'));

      await expect(
        usePersonalStore.getState().updateAccount('acc-1', { name: 'Cash 2' })
      ).rejects.toThrow('boom');

      // Rolled back to the original
      expect(usePersonalStore.getState().accounts).toEqual([
        { id: 'acc-1', name: 'Cash', type: 'cash', balance: 500, isActive: true },
      ]);
      expect(usePersonalStore.getState().error).toBe('boom');
    });

    it('should throw if account not found', async () => {
      await expect(
        usePersonalStore.getState().updateAccount('nope', { name: 'X' })
      ).rejects.toThrow('Account nope not found');
      // No optimistic mutation happened
      expect(usePersonalStore.getState().accounts[0].name).toBe('Cash');
    });
  });

  describe('deleteAccount', () => {
    beforeEach(async () => {
      usePersonalStore.setState({
        accounts: [
          { id: 'acc-1', name: 'Cash', type: 'cash', balance: 500, isActive: true },
          { id: 'acc-2', name: 'Bank', type: 'bank', balance: 2000, isActive: true },
        ],
      });
    });

    it('should delete optimistically and remove from store', async () => {
      (personalApi.accounts.remove as jest.Mock).mockResolvedValue({ transactionIds: [], attachmentKeys: [] });

      await act(async () => {
        await usePersonalStore.getState().deleteAccount('acc-1');
      });

      expect(usePersonalStore.getState().accounts.map((a) => a.id)).toEqual(['acc-2']);
    });

    it('should rollback on delete error', async () => {
      (personalApi.accounts.remove as jest.Mock).mockRejectedValue(new Error('boom'));

      await expect(
        usePersonalStore.getState().deleteAccount('acc-1')
      ).rejects.toThrow('boom');

      expect(usePersonalStore.getState().accounts.map((a) => a.id)).toEqual(['acc-1', 'acc-2']);
      expect(usePersonalStore.getState().error).toBe('boom');
    });

    it('should throw if account not found', async () => {
      await expect(
        usePersonalStore.getState().deleteAccount('nope')
      ).rejects.toThrow('Account nope not found');
    });
  });

  // ==========================================
  // Category CRUD Action Tests
  // ==========================================

  describe('createCategory', () => {
    beforeEach(() => {
      usePersonalStore.setState({ categories: [] });
    });

    it('should create a category and prepend it', async () => {
      const newCategory = {
        id: 'cat-new',
        name: 'Books',
        icon: null,
        color: '#6366f1',
        type: 'expense' as const,
        parentId: null,
      };
      (personalApi.categories.create as jest.Mock).mockResolvedValueOnce(newCategory);

      await act(async () => {
        const created = await usePersonalStore.getState().createCategory({
          name: 'Books',
          type: 'expense',
          parentId: null,
          color: '#6366f1',
        });

        expect(created.id).toBe('cat-new');
      });

      expect(usePersonalStore.getState().categories.map((c) => c.id)).toEqual(['cat-new']);
    });

    it('should set error and rethrow on create failure', async () => {
      (personalApi.categories.create as jest.Mock).mockRejectedValue(new Error('create fail'));

      await expect(
        usePersonalStore.getState().createCategory({ name: 'Books', type: 'expense' })
      ).rejects.toThrow('create fail');

      expect(usePersonalStore.getState().error).toBe('create fail');
      expect(usePersonalStore.getState().categories).toHaveLength(0);
    });
  });

  describe('updateCategory', () => {
    beforeEach(() => {
      usePersonalStore.setState({
        categories: [
          { id: 'cat-1', name: 'Food', icon: null, color: '#f97316', type: 'expense', parentId: null },
        ],
      });
    });

    it('should update optimistically and apply server result', async () => {
      const updated = {
        id: 'cat-1',
        name: 'Food & Dining',
        icon: null,
        color: '#ef4444',
        type: 'expense' as const,
        parentId: null,
      };
      (personalApi.categories.update as jest.Mock).mockResolvedValueOnce(updated);

      await act(async () => {
        await usePersonalStore.getState().updateCategory('cat-1', { name: 'Food & Dining', color: '#ef4444' });
      });

      const category = usePersonalStore.getState().categories[0];
      expect(category).toEqual(updated);
    });

    it('should rollback on update error', async () => {
      (personalApi.categories.update as jest.Mock).mockRejectedValue(new Error('update fail'));

      await expect(
        usePersonalStore.getState().updateCategory('cat-1', { name: 'Food & Dining' })
      ).rejects.toThrow('update fail');

      expect(usePersonalStore.getState().categories[0]).toEqual({
        id: 'cat-1', name: 'Food', icon: null, color: '#f97316', type: 'expense', parentId: null,
      });
      expect(usePersonalStore.getState().error).toBe('update fail');
    });

    it('should throw if category not found', async () => {
      await expect(
        usePersonalStore.getState().updateCategory('nope', { name: 'X' })
      ).rejects.toThrow('Category nope not found');
    });
  });

  describe('deleteCategory', () => {
    beforeEach(() => {
      usePersonalStore.setState({
        categories: [
          { id: 'cat-1', name: 'Food', icon: null, color: '#f97316', type: 'expense', parentId: null },
          { id: 'cat-2', name: 'Groceries', icon: null, color: '#ef4444', type: 'expense', parentId: 'cat-1' },
        ],
      });
    });

    it('should delete optimistically and remove from store', async () => {
      (personalApi.categories.remove as jest.Mock).mockResolvedValue(undefined);

      await act(async () => {
        await usePersonalStore.getState().deleteCategory('cat-1');
      });

      expect(usePersonalStore.getState().categories.map((c) => c.id)).toEqual(['cat-2']);
    });

    it('should rollback on delete error', async () => {
      (personalApi.categories.remove as jest.Mock).mockRejectedValue(new Error('boom'));

      await expect(
        usePersonalStore.getState().deleteCategory('cat-1')
      ).rejects.toThrow('boom');

      expect(usePersonalStore.getState().categories.map((c) => c.id)).toEqual(['cat-1', 'cat-2']);
      expect(usePersonalStore.getState().error).toBe('boom');
    });

    it('should throw if category not found', async () => {
      await expect(
        usePersonalStore.getState().deleteCategory('nope')
      ).rejects.toThrow('Category nope not found');
    });
  });

  // ==========================================
  // useComputedBalance Selector Tests
  // ==========================================

  describe('useComputedBalance', () => {
    beforeEach(() => {
      usePersonalStore.setState({
        accounts: [
          { id: 'acc-cash', name: 'Cash', type: 'cash', balance: 500, isActive: true },
          { id: 'acc-credit', name: 'Credit Card', type: 'credit', balance: 0, creditLimit: 5000, isActive: true },
        ],
        transactions: [
          { id: 't1', description: 'Coffee', amount: 100, type: 'expense', category: 'food', accountId: 'acc-cash', account: 'Cash', date: '2026-02-01' },
          { id: 't2', description: 'Salary', amount: 1000, type: 'income', category: 'salary', accountId: 'acc-cash', account: 'Cash', date: '2026-02-05' },
          { id: 't3', description: 'Groceries', amount: 600, type: 'expense', category: 'food', accountId: 'acc-credit', account: 'Credit Card', date: '2026-02-06' },
          // Non-matching transaction (different account)
          { id: 't4', description: 'Other', amount: 999, type: 'expense', category: 'food', accountId: 'acc-unrelated', account: 'Unrelated', date: '2026-02-07' },
        ],
        // All-time nets from the balance aggregate (the window above may hold
        // only part of the history — balances never derive from it).
        accountNet: { 'acc-cash': 900, 'acc-credit': -600, 'acc-unrelated': -999 },
      });
    });

    it('uses opening balance + all-time net, not the loaded window', () => {
      act(() => {
        // An older month not in the window: the aggregate still counts it.
        usePersonalStore.setState({ transactions: [], accountNet: { 'acc-cash': 900 } });
      });
      const { result } = renderHook(() => useComputedBalance('acc-cash'));
      expect(result.current).toBe(1400);
    });

    it('recomputes balance as opening + income − expenses for the matching account', () => {
      const { result } = renderHook(() => useComputedBalance('acc-cash'));
      // 500 + 1000 (income) − 100 (expense) = 1400
      expect(result.current).toBe(1400);
    });

    it('handles credit account balances (expenses deepen negative balance)', () => {
      const { result } = renderHook(() => useComputedBalance('acc-credit'));
      // 0 + 0 − 600 = -600
      expect(result.current).toBe(-600);
    });

    it('ignores transactions for other accounts', () => {
      const { result } = renderHook(() => useComputedBalance('acc-cash'));
      // t4 (Unrelated) is not counted
      expect(result.current).toBe(1400);
    });

    it('returns 0 for unknown or null account id', () => {
      const { result } = renderHook(() => useComputedBalance('nope'));
      expect(result.current).toBe(0);
    });

    it('returns opening balance when the account has no net yet', () => {
      act(() => {
        usePersonalStore.setState({ accountNet: {} });
      });
      const { result } = renderHook(() => useComputedBalance('acc-cash'));
      expect(result.current).toBe(500);
    });

    it('counts a transaction created through the store (the form writes an id)', async () => {
      (personalApi.transactions.create as jest.Mock).mockImplementationOnce(
        () => new Promise(() => {}) // keep the optimistic row in place
      );
      act(() => {
        usePersonalStore.getState().createTransaction({
          type: 'expense',
          amount: 50,
          category: 'food',
          date: '2026-02-10',
          accountId: 'acc-cash',
        });
      });

      const created = usePersonalStore.getState().transactions[0];
      expect(created.accountId).toBe('acc-cash');
      expect(created.account).toBe('Cash'); // display name resolved from the id
      const { result } = renderHook(() => useComputedBalance('acc-cash'));
      expect(result.current).toBe(1350); // 1400 − 50
    });
  });

  // ==========================================
  // useMonthlyStatsFor Selector Tests
  // ==========================================

  describe('useMonthlyStatsFor', () => {
    beforeEach(() => {
      usePersonalStore.setState({
        transactions: [
          { id: 't1', description: 'Jan expense', amount: 10, type: 'expense', category: 'food', accountId: 'cash', account: 'Cash', date: '2026-01-15' },
          { id: 't2', description: 'Jan income', amount: 100, type: 'income', category: 'salary', accountId: 'bank', account: 'Bank', date: '2026-01-20' },
          { id: 't3', description: 'Feb expense', amount: 30, type: 'expense', category: 'food', accountId: 'cash', account: 'Cash', date: '2026-02-05' },
        ],
      });
    });

    it('computes stats for an arbitrary month key', () => {
      const { result } = renderHook(() => useMonthlyStatsFor('2026-01'));
      expect(result.current).toEqual({ income: 100, expenses: 10, balance: 90 });
    });

    it('is independent of the selected month', () => {
      usePersonalStore.setState({ selectedMonth: '2026-02' });
      const { result } = renderHook(() => useMonthlyStatsFor('2026-01'));
      expect(result.current).toEqual({ income: 100, expenses: 10, balance: 90 });
    });

    it('returns zeroes for an empty month', () => {
      const { result } = renderHook(() => useMonthlyStatsFor('2026-03'));
      expect(result.current).toEqual({ income: 0, expenses: 0, balance: 0 });
    });
  });

  // ==========================================
  // useMonthlyStats Selector Tests (selected month)
  // ==========================================

  describe('useMonthlyStats', () => {
    beforeEach(() => {
      usePersonalStore.setState({
        transactions: [
          { id: 't1', description: 'Jan expense', amount: 10, type: 'expense', category: 'food', accountId: 'cash', account: 'Cash', date: '2026-01-15' },
          { id: 't2', description: 'Feb expense', amount: 30, type: 'expense', category: 'food', accountId: 'cash', account: 'Cash', date: '2026-02-05' },
          { id: 't3', description: 'Feb income', amount: 200, type: 'income', category: 'salary', accountId: 'bank', account: 'Bank', date: '2026-02-12' },
        ],
        selectedMonth: '2026-02',
      });
    });

    it('computes stats from the selected month only', () => {
      const { result } = renderHook(() => useMonthlyStats());
      expect(result.current).toEqual({ income: 200, expenses: 30, balance: 170 });
    });
  });

  // ==========================================
  // useTopPayees Selector Tests
  // ==========================================

  describe('useTopPayees', () => {
    beforeEach(() => {
      usePersonalStore.setState({
        transactions: [
          { id: 't1', description: 'Whole Foods', amount: 89.42, type: 'expense', category: 'food', accountId: 'cash', account: 'Cash', date: '2026-02-01' },
          { id: 't2', description: 'Netflix', amount: 15.99, type: 'expense', category: 'entertainment', accountId: 'bank', account: 'Bank', date: '2026-02-02' },
          { id: 't3', description: 'Whole Foods', amount: 200.5, type: 'expense', category: 'food', accountId: 'cash', account: 'Cash', date: '2026-02-03' },
          // January expense must NOT count — selected month is February
          { id: 't4', description: 'Whole Foods', amount: 999, type: 'expense', category: 'food', accountId: 'cash', account: 'Cash', date: '2026-01-28' },
          // Income must NOT count
          { id: 't5', description: 'Salary', amount: 5000, type: 'income', category: 'salary', accountId: 'bank', account: 'Bank', date: '2026-02-04' },
        ],
        selectedMonth: '2026-02',
      });
    });

    it('groups February expenses by payee, sorted by amount', () => {
      const { result } = renderHook(() => useTopPayees(5));
      expect(result.current).toEqual([
        { payee: 'Whole Foods', amount: 289.92, count: 2 },
        { payee: 'Netflix', amount: 15.99, count: 1 },
      ]);
    });

    it('respects the limit', () => {
      usePersonalStore.setState({
        transactions: [
          { id: 't1', description: 'A', amount: 10, type: 'expense', category: 'food', accountId: 'cash', account: 'Cash', date: '2026-02-01' },
          { id: 't2', description: 'B', amount: 20, type: 'expense', category: 'food', accountId: 'cash', account: 'Cash', date: '2026-02-02' },
        ],
      });
      const { result } = renderHook(() => useTopPayees(1));
      expect(result.current).toHaveLength(1);
      expect(result.current[0].payee).toBe('B');
    });
  });

  // ==========================================
  // useAccountsWithBalances Selector Tests
  // ==========================================

  describe('useAccountsWithBalances', () => {
    beforeEach(() => {
      usePersonalStore.setState({
        accounts: [
          { id: 'acc-cash', name: 'Cash', type: 'cash', balance: 500, isActive: true },
          { id: 'acc-credit', name: 'Credit Card', type: 'credit', balance: 0, creditLimit: 5000, isActive: true },
        ],
        transactions: [
          { id: 't1', description: 'Coffee', amount: 100, type: 'expense', category: 'food', accountId: 'acc-cash', account: 'Cash', date: '2026-02-01' },
          { id: 't2', description: 'Salary', amount: 1000, type: 'income', category: 'salary', accountId: 'acc-cash', account: 'Cash', date: '2026-02-05' },
          { id: 't3', description: 'Groceries', amount: 600, type: 'expense', category: 'food', accountId: 'acc-credit', account: 'Credit Card', date: '2026-02-06' },
        ],
        accountNet: { 'acc-cash': 900, 'acc-credit': -600 },
      });
    });

    it('omits inactive accounts (balances only cover active ones)', () => {
      usePersonalStore.setState((state) => ({
        accounts: [...state.accounts, { id: 'acc-old', name: 'Old', type: 'bank', balance: 99, isActive: false }],
      }));
      const { result } = renderHook(() => useAccountsWithBalances());
      expect(result.current.map(({ account }) => account.id)).toEqual(['acc-cash', 'acc-credit']);
    });

    it('returns accounts paired with recomputed balances', () => {
      const { result } = renderHook(() => useAccountsWithBalances());
      expect(result.current).toHaveLength(2);
      const cash = result.current.find(({ account }) => account.id === 'acc-cash')!;
      const credit = result.current.find(({ account }) => account.id === 'acc-credit')!;
      // 500 + 1000 − 100 = 1400
      expect(cash.balance).toBe(1400);
      // 0 − 600 = −600
      expect(credit.balance).toBe(-600);
    });

    it('returns an empty array when there are no accounts', () => {
      usePersonalStore.setState({ accounts: [] });
      const { result } = renderHook(() => useAccountsWithBalances());
      expect(result.current).toEqual([]);
    });
  });
});
