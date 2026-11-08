/**
 * Personal Store — API Routing Tests (Phase 3.2)
 *
 * Proves the cache-first store's request semantics:
 * - lists load a month window (head window + older months on demand);
 * - concurrent fetches share one request;
 * - writes patch the store with the server row (no list refetch) and move
 *   account nets by the row's delta; one aggregate re-check follows once
 *   writes go quiet;
 * - responses from before a reset (sign-out) are dropped.
 */

import { act } from '@testing-library/react-native';
import { usePersonalStore } from '../personalStore';
import { personalApi } from '../../api';
import type { Transaction, Account } from '@/types';

// Mock the feature api layer like the mock-mode suite does.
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
      netByAccount: jest.fn(),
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

describe('personalStore api routing', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-02-17T12:00:00Z'));
    jest.clearAllMocks();
    usePersonalStore.getState().reset();

    (personalApi.transactions.listRange as jest.Mock).mockResolvedValue(mockTransactions);
    (personalApi.accounts.list as jest.Mock).mockResolvedValue(mockAccounts);
    (personalApi.accounts.netByAccount as jest.Mock).mockResolvedValue({ cash: -50 });
    (personalApi.categories.list as jest.Mock).mockResolvedValue([]);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  // ==========================================
  // Ranged loading
  // ==========================================

  it('fetchAll loads the head window, accounts, categories and balances in one round', async () => {
    await act(async () => {
      await usePersonalStore.getState().fetchAll();
    });

    expect(personalApi.transactions.listRange).toHaveBeenCalledTimes(1);
    expect(personalApi.transactions.listRange).toHaveBeenCalledWith('2025-12', null);
    expect(personalApi.transactions.list).not.toHaveBeenCalled();
    expect(personalApi.accounts.netByAccount).toHaveBeenCalledTimes(1);
    const state = usePersonalStore.getState();
    expect(state.loadedFrom).toBe('2025-12');
    expect(state.accountNet).toEqual({ cash: -50 });
  });

  it('shares one request between concurrent fetchAll calls (preload + tab mount)', async () => {
    await act(async () => {
      await Promise.all([
        usePersonalStore.getState().fetchAll(),
        usePersonalStore.getState().fetchAll(),
        usePersonalStore.getState().fetchTransactions(),
      ]);
    });

    expect(personalApi.transactions.listRange).toHaveBeenCalledTimes(1);
    expect(personalApi.accounts.list).toHaveBeenCalledTimes(1);
    expect(personalApi.categories.list).toHaveBeenCalledTimes(1);
  });

  it('pages in older months when the user navigates back, merging into the window', async () => {
    usePersonalStore.setState({ transactions: mockTransactions, loadedFrom: '2025-12' });
    const older: Transaction = { ...mockTransactions[0], id: 'old', date: '2025-10-05' };
    (personalApi.transactions.listRange as jest.Mock).mockResolvedValueOnce([older]);

    await act(async () => {
      usePersonalStore.getState().setSelectedMonth('2025-11');
      await Promise.resolve();
    });
    await act(async () => {
      await usePersonalStore.getState().ensureMonthLoaded('2025-11');
    });

    expect(personalApi.transactions.listRange).toHaveBeenCalledWith('2025-09', '2025-12');
    const state = usePersonalStore.getState();
    expect(state.loadedFrom).toBe('2025-09');
    expect(state.transactions.map((t) => t.id)).toEqual(['1', 'old']);
  });

  it('loads an older month picked before the first window load finished', async () => {
    usePersonalStore.getState().setSelectedMonth('2025-08'); // nothing loaded yet: no-op
    expect(personalApi.transactions.listRange).not.toHaveBeenCalled();

    await act(async () => {
      await usePersonalStore.getState().fetchAll();
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(personalApi.transactions.listRange).toHaveBeenCalledWith('2025-06', '2025-12');
  });

  it('does not fetch a month that is already loaded inside the head window', async () => {
    usePersonalStore.setState({ transactions: mockTransactions, loadedFrom: '2025-12' });

    await act(async () => {
      await usePersonalStore.getState().ensureMonthLoaded('2026-01');
    });

    expect(personalApi.transactions.listRange).not.toHaveBeenCalled();
  });

  // ==========================================
  // Writes patch instead of refetching
  // ==========================================

  it('createTransaction swaps in the server row and moves the account net — no list refetch', async () => {
    usePersonalStore.setState({ transactions: mockTransactions, accountNet: { cash: -50 } });
    (personalApi.transactions.create as jest.Mock).mockResolvedValueOnce(newTransaction);

    await act(async () => {
      await usePersonalStore.getState().createTransaction(input);
    });

    expect(personalApi.transactions.create).toHaveBeenCalledWith(input);
    expect(personalApi.transactions.listRange).not.toHaveBeenCalled();
    expect(personalApi.transactions.list).not.toHaveBeenCalled();
    const state = usePersonalStore.getState();
    expect(state.transactions).toEqual([newTransaction, ...mockTransactions]);
    expect(state.accountNet).toEqual({ cash: -150 });
  });

  it('re-checks balances with ONE aggregate query once writes go quiet', async () => {
    usePersonalStore.setState({ transactions: mockTransactions, accountNet: { cash: -50 } });
    (personalApi.transactions.create as jest.Mock).mockResolvedValue(newTransaction);
    (personalApi.accounts.netByAccount as jest.Mock).mockResolvedValue({ cash: -250 });

    await act(async () => {
      await usePersonalStore.getState().createTransaction(input);
      await usePersonalStore.getState().createTransaction(input);
    });
    expect(personalApi.accounts.netByAccount).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(1500);
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(personalApi.accounts.netByAccount).toHaveBeenCalledTimes(1);
    expect(usePersonalStore.getState().accountNet).toEqual({ cash: -250 });
  });

  it('bulk writes (refetch: false) skip the balance re-check', async () => {
    (personalApi.transactions.create as jest.Mock).mockResolvedValue(newTransaction);

    await act(async () => {
      await usePersonalStore.getState().createTransaction(input, { refetch: false });
      jest.advanceTimersByTime(5000);
    });

    expect(personalApi.accounts.netByAccount).not.toHaveBeenCalled();
  });

  it('discards a balance aggregate that raced a write (the deltas already hold the truth)', async () => {
    usePersonalStore.setState({ accountNet: { cash: 0 } });
    let releaseNet!: (net: Record<string, number>) => void;
    (personalApi.accounts.netByAccount as jest.Mock).mockReturnValueOnce(
      new Promise((r) => (releaseNet = r))
    );
    let releaseCreate!: (t: Transaction) => void;
    (personalApi.transactions.create as jest.Mock).mockReturnValueOnce(
      new Promise((r) => (releaseCreate = r))
    );

    const balances = usePersonalStore.getState().fetchBalances();
    const write = usePersonalStore.getState().createTransaction(input);
    expect(usePersonalStore.getState().accountNet).toEqual({ cash: -100 });

    await act(async () => {
      releaseNet({ cash: 0 }); // computed before the write landed
      await balances;
    });
    expect(usePersonalStore.getState().accountNet).toEqual({ cash: -100 });

    await act(async () => {
      releaseCreate(newTransaction);
      await write;
    });
  });

  it('updateTransaction patches the row and re-signs the net — no list refetch', async () => {
    usePersonalStore.setState({ transactions: mockTransactions, accountNet: { cash: -50 } });
    const updated = { ...mockTransactions[0], amount: 999 };
    (personalApi.transactions.update as jest.Mock).mockResolvedValueOnce(updated);

    await act(async () => {
      await usePersonalStore.getState().updateTransaction('1', { amount: 999 });
    });

    expect(personalApi.transactions.update).toHaveBeenCalledWith('1', { amount: 999 });
    expect(personalApi.transactions.listRange).not.toHaveBeenCalled();
    const state = usePersonalStore.getState();
    expect(state.transactions).toEqual([updated]);
    expect(state.accountNet).toEqual({ cash: -999 });
  });

  it('deleteTransaction removes the row and its delta — no list refetch', async () => {
    usePersonalStore.setState({ transactions: mockTransactions, accountNet: { cash: -50 } });
    (personalApi.transactions.delete as jest.Mock).mockResolvedValueOnce(undefined);

    await act(async () => {
      await usePersonalStore.getState().deleteTransaction('1');
    });

    expect(personalApi.transactions.delete).toHaveBeenCalledWith('1');
    expect(personalApi.transactions.listRange).not.toHaveBeenCalled();
    expect(usePersonalStore.getState().transactions).toEqual([]);
    expect(usePersonalStore.getState().accountNet).toEqual({ cash: 0 });
  });

  it('createAccount keeps the server row without refetching the list', async () => {
    const created = { ...mockAccounts[0], id: 'acc-new' };
    (personalApi.accounts.create as jest.Mock).mockResolvedValueOnce(created);
    usePersonalStore.setState({ accounts: mockAccounts });

    await act(async () => {
      await usePersonalStore
        .getState()
        .createAccount({ name: 'Bank', type: 'bank', balance: 0 });
    });

    expect(personalApi.accounts.create).toHaveBeenCalled();
    expect(personalApi.accounts.list).not.toHaveBeenCalled();
    expect(usePersonalStore.getState().accounts).toEqual([created, ...mockAccounts]);
  });

  it('deleteAccount drops its cascaded transactions and net locally', async () => {
    usePersonalStore.setState({
      accounts: [{ ...mockAccounts[0], id: 'cash' }],
      transactions: mockTransactions,
      accountNet: { cash: -50 },
    });
    (personalApi.accounts.remove as jest.Mock).mockResolvedValueOnce({ transactionIds: [], attachmentKeys: [] });

    await act(async () => {
      await usePersonalStore.getState().deleteAccount('cash');
    });

    const state = usePersonalStore.getState();
    expect(state.accounts).toEqual([]);
    expect(state.transactions).toEqual([]);
    expect(state.accountNet).toEqual({});
    expect(personalApi.transactions.listRange).not.toHaveBeenCalled();
  });

  it('deleteCategory reparents locally without refetching the list', async () => {
    usePersonalStore.setState({
      categories: [
        { id: 'cat-1', name: 'Food', icon: undefined, color: '#2563eb', type: 'expense' },
        { id: 'cat-2', name: 'Salary', icon: undefined, color: '#16a34a', type: 'income', parentId: 'cat-1' },
      ],
    });
    (personalApi.categories.remove as jest.Mock).mockResolvedValueOnce(undefined);

    await act(async () => {
      await usePersonalStore.getState().deleteCategory('cat-1');
    });

    expect(personalApi.categories.remove).toHaveBeenCalledWith('cat-1');
    expect(personalApi.categories.list).not.toHaveBeenCalled();
    expect(usePersonalStore.getState().categories).toEqual([
      { id: 'cat-2', name: 'Salary', icon: undefined, color: '#16a34a', type: 'income', parentId: null },
    ]);
  });

  // ==========================================
  // Session safety
  // ==========================================

  it("drops a response that arrives after reset() (previous user's data)", async () => {
    let release!: (rows: Transaction[]) => void;
    (personalApi.transactions.listRange as jest.Mock).mockReturnValueOnce(
      new Promise<Transaction[]>((r) => (release = r))
    );

    const pending = usePersonalStore.getState().fetchTransactions();
    usePersonalStore.getState().reset();
    await act(async () => {
      release(mockTransactions);
      await pending;
    });

    expect(usePersonalStore.getState().transactions).toEqual([]);
    expect(usePersonalStore.getState().loadedFrom).toBeNull();
  });
});
