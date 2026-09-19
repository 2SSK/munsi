/**
 * People Store — API Routing Tests (Phase 3.2)
 *
 * Proves the people store routes through the api layer (refetch-after-mutate
 * semantics, server-side filter pass-through) when the global `useApi` flag is
 * enabled. The config module is mocked so `usePeopleApi` evaluates to true.
 *
 * The mock-mode suite (peopleStore.test.ts) keeps running against the real
 * config (useApi = false) and asserts the byte-identical mock behavior.
 */

import { act } from '@testing-library/react-native';
import { usePeopleStore } from '../peopleStore';
import { peopleApi } from '../../api/peopleApi';
import type { Person } from '@/types';

// Force the store's per-feature lever (defaults to `useApi`) to true.
jest.mock('@/config', () => ({
  ...jest.requireActual('@/config'),
  useApi: true,
}));

// Mock the feature api layer like the mock-mode suite does.
jest.mock('../../api/peopleApi', () => ({
  peopleApi: {
    list: jest.fn(),
    getById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    getTransactions: jest.fn(),
    createTransaction: jest.fn(),
  },
}));

const mockPeople: Person[] = [
  { id: 'p-1', name: 'Ravi', balance: 500, transactionCount: 3 },
];

const newPerson: Person = {
  id: 'p-new',
  name: 'New Person',
  balance: 0,
  transactionCount: 0,
};

describe('peopleStore api routing (useApi = true)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    usePeopleStore.getState().reset();

    // Default resolvers so refetches always land on arrays.
    (peopleApi.list as jest.Mock).mockResolvedValue(mockPeople);
    (peopleApi.getTransactions as jest.Mock).mockResolvedValue([]);
  });

  // ==========================================
  // Filter pass-through
  // ==========================================

  it('passes type/search filters through to list()', async () => {
    const filters = { type: 'debtor' as const, searchQuery: 'ra' };

    await act(async () => {
      await usePeopleStore.getState().fetchPeople(filters);
    });

    expect(peopleApi.list).toHaveBeenCalledWith(filters);
  });

  // ==========================================
  // Refetch-after-mutate
  // ==========================================

  it('re-fetches the people list after createPerson', async () => {
    // Screen loads first (list call #1), then the mutation triggers a refetch.
    (peopleApi.list as jest.Mock)
      .mockResolvedValueOnce(mockPeople)
      .mockResolvedValueOnce([newPerson, ...mockPeople]);
    (peopleApi.create as jest.Mock).mockResolvedValueOnce(newPerson);

    await act(async () => {
      await usePeopleStore.getState().fetchPeople();
    });
    await act(async () => {
      await usePeopleStore.getState().createPerson({ name: 'New Person' });
    });

    expect(peopleApi.create).toHaveBeenCalledWith({ name: 'New Person' });
    // pre-fetch + refetch-after-mutate = two list() calls
    expect(peopleApi.list).toHaveBeenCalledTimes(2);
    expect(usePeopleStore.getState().people).toEqual([newPerson, ...mockPeople]);
  });

  it('re-fetches people and ledger after createPersonTransaction', async () => {
    usePeopleStore.setState({ people: mockPeople });
    const txn = {
      id: 'ptxn-1',
      personId: 'p-1',
      description: 'Lent money',
      amount: 100,
      type: 'credit' as const,
      date: '2026-02-18',
      category: 'principal',
    };
    (peopleApi.createTransaction as jest.Mock).mockResolvedValueOnce(txn);
    (peopleApi.list as jest.Mock).mockResolvedValueOnce(mockPeople);
    (peopleApi.getTransactions as jest.Mock).mockResolvedValueOnce([txn]);

    await act(async () => {
      await usePeopleStore.getState().createPersonTransaction({
        personId: 'p-1',
        description: 'Lent money',
        amount: 100,
        type: 'credit',
        date: '2026-02-18',
        category: 'principal',
      });
    });

    expect(peopleApi.createTransaction).toHaveBeenCalled();
    // The post-mutation refetches are the only getTransactions/list calls here.
    expect(peopleApi.getTransactions).toHaveBeenCalledWith('p-1');
    expect(peopleApi.list).toHaveBeenCalledTimes(1);
  });

  it('re-fetches people and ledger after recomputeInterest', async () => {
    usePeopleStore.setState({
      people: [{ ...mockPeople[0], interestRate: 10 }],
      personTransactions: {},
    });
    const interestTxn = {
      id: 'ptxn-interest',
      personId: 'p-1',
      description: 'Interest accrued - February 2026',
      amount: 50,
      type: 'credit' as const,
      date: '2026-02-18',
      category: 'interest',
    };
    (peopleApi.createTransaction as jest.Mock).mockResolvedValueOnce(interestTxn);
    (peopleApi.list as jest.Mock).mockResolvedValue(mockPeople);
    (peopleApi.getTransactions as jest.Mock).mockResolvedValue([]);

    await act(async () => {
      await usePeopleStore.getState().recomputeInterest('p-1');
    });

    expect(peopleApi.createTransaction).toHaveBeenCalledTimes(1);
    // The post-mutation refetches are the only getTransactions/list calls here.
    expect(peopleApi.getTransactions).toHaveBeenCalledWith('p-1');
    expect(peopleApi.list).toHaveBeenCalledTimes(1);
  });
});