/**
 * People Store — API Routing Tests (Phase 3.2)
 *
 * Proves the people store's request semantics: filters pass through,
 * concurrent fetches share one request, writes patch the store with the
 * server row (the ledger → balance/net is derived locally when the ledger is
 * loaded, refetched only when it isn't), and the people list is never
 * re-downloaded after a write.
 */

import { act } from '@testing-library/react-native';
import { usePeopleStore } from '../peopleStore';
import { peopleApi } from '../../api/peopleApi';
import type { Person } from '@/types';

// Mock the feature api layer like the mock-mode suite does.
jest.mock('../../api/peopleApi', () => ({
  peopleApi: {
    list: jest.fn(),
    listLedgerRows: jest.fn().mockResolvedValue([]),
    netByPerson: jest.fn().mockResolvedValue({}),
    getById: jest.fn(),
    getPerson: jest.fn(),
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

describe('peopleStore api routing', () => {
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

  it('shares one request between concurrent fetchPeople calls (preload + tab)', async () => {
    await act(async () => {
      await Promise.all([usePeopleStore.getState().fetchPeople(), usePeopleStore.getState().fetchPeople()]);
    });
    expect(peopleApi.list).toHaveBeenCalledTimes(1);
    expect(peopleApi.netByPerson).toHaveBeenCalledTimes(1);
  });

  // ==========================================
  // Writes patch instead of refetching
  // ==========================================

  it('createPerson keeps the server row without refetching the list', async () => {
    (peopleApi.create as jest.Mock).mockResolvedValueOnce(newPerson);

    await act(async () => {
      await usePeopleStore.getState().fetchPeople();
    });
    await act(async () => {
      await usePeopleStore.getState().createPerson({ name: 'New Person' });
    });

    expect(peopleApi.create).toHaveBeenCalledWith({ name: 'New Person' });
    expect(peopleApi.list).toHaveBeenCalledTimes(1);
    expect(usePeopleStore.getState().people).toEqual([...mockPeople, newPerson]);
  });

  it('createPersonTransaction with the ledger loaded: no refetch at all', async () => {
    usePeopleStore.setState({ people: mockPeople, personTransactions: { 'p-1': [] } });
    const txn = {
      id: 'ptxn-1',
      personId: 'p-1',
      description: 'Lent money',
      amount: 100,
      type: 'debit' as const,
      date: '2026-02-18',
      category: 'principal',
    };
    (peopleApi.createTransaction as jest.Mock).mockResolvedValueOnce(txn);

    await act(async () => {
      await usePeopleStore.getState().createPersonTransaction({
        personId: 'p-1',
        description: 'Lent money',
        amount: 100,
        type: 'debit',
        date: '2026-02-18',
        category: 'principal',
      });
    });

    expect(peopleApi.createTransaction).toHaveBeenCalled();
    expect(peopleApi.getTransactions).not.toHaveBeenCalled();
    expect(peopleApi.getPerson).not.toHaveBeenCalled();
    expect(peopleApi.list).not.toHaveBeenCalled();
    const state = usePeopleStore.getState();
    expect(state.personTransactions['p-1']).toEqual([txn]);
    expect(state.people[0]).toMatchObject({ balance: 100, transactionCount: 1 });
    expect(state.netByPerson['p-1']).toBe(100);
  });

  it('createPersonTransaction without the ledger loaded: refetches that ledger + person only', async () => {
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
    (peopleApi.getTransactions as jest.Mock).mockResolvedValueOnce([txn]);
    (peopleApi.getPerson as jest.Mock).mockResolvedValueOnce(mockPeople[0]);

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

    expect(peopleApi.getTransactions).toHaveBeenCalledWith('p-1');
    expect(peopleApi.getPerson).toHaveBeenCalledWith('p-1');
    expect(peopleApi.list).not.toHaveBeenCalled();
  });

  it('recomputeInterest refetches only the ledger it could not see', async () => {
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
    (peopleApi.getTransactions as jest.Mock).mockResolvedValue([]);
    (peopleApi.getPerson as jest.Mock).mockResolvedValue(mockPeople[0]);

    await act(async () => {
      await usePeopleStore.getState().recomputeInterest('p-1');
    });

    expect(peopleApi.createTransaction).toHaveBeenCalledTimes(1);
    expect(peopleApi.getTransactions).toHaveBeenCalledWith('p-1');
    expect(peopleApi.list).not.toHaveBeenCalled();
  });

  it("drops a response that arrives after reset() (previous user's data)", async () => {
    let release!: (people: Person[]) => void;
    (peopleApi.list as jest.Mock).mockReturnValueOnce(new Promise<Person[]>((r) => (release = r)));

    const pending = usePeopleStore.getState().fetchPeople();
    usePeopleStore.getState().reset();
    await act(async () => {
      release(mockPeople);
      await pending;
    });

    expect(usePeopleStore.getState().people).toEqual([]);
  });

  it('remembers recently opened people (their ledgers are cached)', async () => {
    await act(async () => {
      await usePeopleStore.getState().fetchTransactions('a');
      await usePeopleStore.getState().fetchTransactions('b');
      await usePeopleStore.getState().fetchTransactions('a');
    });
    expect(usePeopleStore.getState().recentPersonIds).toEqual(['a', 'b']);
  });
});
