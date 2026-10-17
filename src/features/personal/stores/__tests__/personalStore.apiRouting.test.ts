/**
 * Personal Store — API Routing Tests (Phase 3.2)
 *
 * Proves the personal store routes through the api layer (refetch-after-mutate
 * semantics, server-side filter pass-through) when the global `useApi` flag is
 * enabled. The config module is mocked so `usePersonalApi` evaluates to true.
 *
 * The mock-mode suite (personalStore.test.ts) keeps running against the real
 * config (useApi = false) and asserts the byte-identical mock behavior.
 */

import { act } from '@testing-library/react-native';
import { usePersonalStore } from '../personalStore';
import { personalApi } from '../../api';
import type { Transaction, Account } from '@/types';

// Force the store's per-feature lever (defaults to `useApi`) to true.
jest.mock('@/config', () => ({
  ...jest.requireActual('@/config'),
  useApi: true,
}));

// Mock the feature api layer like the mock-mode suite does.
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
  },
}));

const mockTransactions: Transaction[] = [
  {
    id: '1',
    description: 'Existing transaction',
    amount: 50,
    type: 'expense',
    category: 'food',
    accountId: 'cash', account: 'Cash',
    date: '2026-02-10',
  },
];

const mockAccounts: Account[] = [
  {
    id: 'acc-1',
    name: 'Cash',
    type: 'cash',
    balance: 500,
    currency: 'INR',
  },
];

const newTransaction: Transaction = {
  id: 'txn-new',
  description: 'Created via api',
  amount: 100,
  type: 'expense',
  category: 'food',
  accountId: 'cash', account: 'Cash',
  date: '2026-02-18',
};

const input = {
  type: 'expense' as const,
  amount: 100,
  category: 'food',
  description: 'Created via api',
  date: '2026-02-18',
  accountId: 'cash', account: 'Cash',
};

describe('personalStore api routing (useApi = true)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    usePersonalStore.getState().reset();

    // Default resolvers: list() must always return an array so the store
    // never sets an "undefined" list after a refetch.
    (personalApi.transactions.list as jest.Mock).mockResolvedValue(mockTransactions);
    (personalApi.accounts.list as jest.Mock).mockResolvedValue(mockAccounts);
    (personalApi.categories.list as jest.Mock).mockResolvedValue([]);
  });

  // ==========================================
  // Filter pass-through (requirement: month/date params to list())
  // ==========================================

  it('passes month/date filters through to transactions.list()', async () => {
    const filters = { startDate: '2026-02-01', endDate: '2026-02-28' };

    await act(async () => {
      await usePersonalStore.getState().fetchTransactions(filters);
    });

    expect(personalApi.transactions.list).toHaveBeenCalledWith(filters);
  });

  it('requests the full list when no filters are given (balance computation)', async () => {
    await act(async () => {
      await usePersonalStore.getState().fetchTransactions();
    });

    expect(personalApi.transactions.list).toHaveBeenCalledWith(undefined);
  });

  // ==========================================
  // Refetch-after-mutate
  // ==========================================

  it('re-fetches the transaction list after createTransaction', async () => {
    // Screen loads first (list call #1), then the mutation triggers a refetch.
    (personalApi.transactions.list as jest.Mock)
      .mockResolvedValueOnce(mockTransactions)
      .mockResolvedValueOnce([newTransaction, ...mockTransactions]);
    (personalApi.transactions.create as jest.Mock).mockResolvedValueOnce(newTransaction);

    await act(async () => {
      await usePersonalStore.getState().fetchTransactions();
    });
    await act(async () => {
      await usePersonalStore.getState().createTransaction(input);
    });

    expect(personalApi.transactions.create).toHaveBeenCalledWith(input);
    // pre-fetch + refetch-after-mutate = two list() calls
    expect(personalApi.transactions.list).toHaveBeenCalledTimes(2);
    expect(usePersonalStore.getState().transactions).toEqual([
      newTransaction,
      ...mockTransactions,
    ]);
  });

  it('re-fetches the transaction list after updateTransaction', async () => {
    usePersonalStore.setState({ transactions: mockTransactions });
    const updated = { ...mockTransactions[0], amount: 999 };
    (personalApi.transactions.update as jest.Mock).mockResolvedValueOnce(updated);
    (personalApi.transactions.list as jest.Mock).mockResolvedValueOnce([updated]);

    await act(async () => {
      await usePersonalStore.getState().updateTransaction('1', { amount: 999 });
    });

    expect(personalApi.transactions.update).toHaveBeenCalledWith('1', { amount: 999 });
    // the post-mutation refetch is the only list() call in this test
    expect(personalApi.transactions.list).toHaveBeenCalledTimes(1);
    expect(usePersonalStore.getState().transactions).toEqual([updated]);
  });

  it('re-fetches the transaction list after deleteTransaction', async () => {
    usePersonalStore.setState({ transactions: mockTransactions });
    (personalApi.transactions.delete as jest.Mock).mockResolvedValueOnce(undefined);
    (personalApi.transactions.list as jest.Mock).mockResolvedValueOnce([]);

    await act(async () => {
      await usePersonalStore.getState().deleteTransaction('1');
    });

    expect(personalApi.transactions.delete).toHaveBeenCalledWith('1');
    expect(personalApi.transactions.list).toHaveBeenCalledTimes(1);
    expect(usePersonalStore.getState().transactions).toEqual([]);
  });

  it('re-fetches the accounts list after createAccount', async () => {
    const created = { ...mockAccounts[0], id: 'acc-new' };
    (personalApi.accounts.create as jest.Mock).mockResolvedValueOnce(created);
    (personalApi.accounts.list as jest.Mock).mockResolvedValueOnce([
      created,
      ...mockAccounts,
    ]);

    await act(async () => {
      await usePersonalStore
        .getState()
        .createAccount({ name: 'Bank', type: 'bank', balance: 0 });
    });

    expect(personalApi.accounts.create).toHaveBeenCalled();
    expect(personalApi.accounts.list).toHaveBeenCalledTimes(1);
    expect(usePersonalStore.getState().accounts).toEqual([created, ...mockAccounts]);
  });

  it('re-fetches the categories list after deleteCategory', async () => {
    usePersonalStore.setState({
      categories: [
        { id: 'cat-1', name: 'Food', icon: undefined, color: '#2563eb', type: 'expense' },
        { id: 'cat-2', name: 'Salary', icon: undefined, color: '#16a34a', type: 'income' },
      ],
    });
    (personalApi.categories.remove as jest.Mock).mockResolvedValueOnce(undefined);
    (personalApi.categories.list as jest.Mock).mockResolvedValueOnce([
      { id: 'cat-2', name: 'Salary', icon: undefined, color: '#16a34a', type: 'income' },
    ]);

    await act(async () => {
      await usePersonalStore.getState().deleteCategory('cat-1');
    });

    expect(personalApi.categories.remove).toHaveBeenCalledWith('cat-1');
    expect(personalApi.categories.list).toHaveBeenCalledTimes(1);
    expect(usePersonalStore.getState().categories).toEqual([
      { id: 'cat-2', name: 'Salary', icon: undefined, color: '#16a34a', type: 'income' },
    ]);
  });
});