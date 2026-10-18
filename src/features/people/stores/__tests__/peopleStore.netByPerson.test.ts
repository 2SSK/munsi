/**
 * People store: `netByPerson` (positive = they owe you), fetched as one
 * aggregate (person_net_balances, falling back to netting ledger rows) so the
 * People list never depends on people.balance; writes converge the net from
 * the loaded ledger instead of refetching. Plus the phone-not-saved signal.
 */
import { act } from '@testing-library/react-native';
import { usePeopleStore } from '../peopleStore';
import { peopleApi } from '../../api/peopleApi';
import type { Person, PersonTransaction } from '@/types';
import { computeNetByPerson } from '../../utils';

jest.mock('../../api/peopleApi', () => ({
  peopleApi: {
    list: jest.fn(),
    listLedgerRows: jest.fn(),
    netByPerson: jest.fn(),
    getById: jest.fn(),
    getPerson: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    getTransactions: jest.fn(),
    createTransaction: jest.fn(),
    updateTransaction: jest.fn(),
    deleteTransaction: jest.fn(),
  },
}));

const api = peopleApi as jest.Mocked<typeof peopleApi>;

// people.balance deliberately 0: the live trigger leaves it stale.
const people: Person[] = [
  { id: 'a', name: 'Asha', balance: 0, transactionCount: 2 },
  { id: 'b', name: 'Bala', balance: 0, transactionCount: 1 },
];

const ledgerA: PersonTransaction[] = [
  { id: 't1', personId: 'a', description: 'Loan', amount: 100, type: 'debit', date: '2026-10-01' },
  { id: 't2', personId: 'a', description: 'Back', amount: 30, type: 'credit', date: '2026-10-02' },
];

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('peopleStore netByPerson', () => {
  // What the server would return for listLedgerRows; tests mutate it.
  let serverRows: Array<Pick<PersonTransaction, 'personId' | 'type' | 'amount'>>;

  beforeEach(() => {
    jest.clearAllMocks();
    usePeopleStore.getState().reset();
    serverRows = [
      { personId: 'a', type: 'debit', amount: 100 },
      { personId: 'a', type: 'credit', amount: 30 },
      { personId: 'b', type: 'credit', amount: 50 },
    ];
    api.list.mockResolvedValue(people);
    api.listLedgerRows.mockImplementation(async () => serverRows);
    api.netByPerson.mockImplementation(async () => computeNetByPerson(serverRows));
    api.getById.mockResolvedValue(null);
    api.getPerson.mockImplementation(async (id: string) => people.find((p) => p.id === id) ?? null);
    api.getTransactions.mockImplementation(async (id: string) =>
      id === 'a'
        ? ledgerA
        : serverRows
            .filter((r) => r.personId === id)
            .map((r, i) => ({ ...r, id: `s${i}`, description: '', date: '2026-10-01' }))
    );
  });

  it('should start empty', () => {
    expect(usePeopleStore.getState().netByPerson).toEqual({});
  });

  it('should fetch the net per person as one aggregate on fetchPeople', async () => {
    await act(async () => {
      await usePeopleStore.getState().fetchPeople();
    });

    expect(api.netByPerson).toHaveBeenCalledTimes(1);
    expect(usePeopleStore.getState().netByPerson).toEqual({ a: 70, b: -50 });
  });

  it('should keep the people list when the net query fails', async () => {
    api.netByPerson.mockRejectedValueOnce(new Error('boom'));

    await act(async () => {
      await usePeopleStore.getState().fetchPeople();
    });

    expect(usePeopleStore.getState().people).toEqual(people);
    expect(usePeopleStore.getState().error).toBeNull();
  });

  it('should shift the net optimistically on createPersonTransaction, then converge from the ledger', async () => {
    await act(async () => {
      await usePeopleStore.getState().fetchPeople();
    });
    const pending = deferred<PersonTransaction>();
    api.createTransaction.mockReturnValueOnce(pending.promise);

    let request!: Promise<PersonTransaction>;
    act(() => {
      request = usePeopleStore.getState().createPersonTransaction({
        personId: 'b',
        description: 'Lent',
        amount: 20,
        type: 'debit',
        date: '2026-10-03',
      });
    });

    // Optimistic: -50 + 20
    expect(usePeopleStore.getState().netByPerson.b).toBe(-30);

    serverRows = [...serverRows, { personId: 'b', type: 'debit', amount: 20 }];
    pending.resolve({ id: 't9', personId: 'b', description: 'Lent', amount: 20, type: 'debit', date: '2026-10-03' });
    await act(async () => {
      await request;
    });

    expect(usePeopleStore.getState().netByPerson.b).toBe(-30);
    // No people-list / all-people net refetch after a write.
    expect(api.netByPerson).toHaveBeenCalledTimes(1);
    expect(api.list).toHaveBeenCalledTimes(1);
  });

  it('should roll the net back when createPersonTransaction fails', async () => {
    await act(async () => {
      await usePeopleStore.getState().fetchPeople();
    });
    api.createTransaction.mockRejectedValueOnce(new Error('nope'));

    await act(async () => {
      await expect(
        usePeopleStore.getState().createPersonTransaction({
          personId: 'b',
          description: 'Lent',
          amount: 20,
          type: 'debit',
          date: '2026-10-03',
        })
      ).rejects.toThrow('nope');
    });

    expect(usePeopleStore.getState().netByPerson.b).toBe(-50);
  });

  it('should shift the net optimistically on updatePersonTransaction', async () => {
    await act(async () => {
      await usePeopleStore.getState().fetchPeople();
      await usePeopleStore.getState().fetchTransactions('a');
    });
    const pending = deferred<PersonTransaction>();
    api.updateTransaction.mockReturnValueOnce(pending.promise);

    let request!: Promise<PersonTransaction>;
    act(() => {
      // debit 100 → debit 150: +50
      request = usePeopleStore.getState().updatePersonTransaction('a', 't1', { amount: 150 });
    });

    expect(usePeopleStore.getState().netByPerson.a).toBe(120);

    pending.reject(new Error('fail'));
    await act(async () => {
      await expect(request).rejects.toThrow('fail');
    });
    expect(usePeopleStore.getState().netByPerson.a).toBe(70);
  });

  it('should shift the net optimistically on deletePersonTransaction', async () => {
    await act(async () => {
      await usePeopleStore.getState().fetchPeople();
      await usePeopleStore.getState().fetchTransactions('a');
    });
    const pending = deferred<void>();
    api.deleteTransaction.mockReturnValueOnce(pending.promise);

    let request!: Promise<void>;
    act(() => {
      // remove credit 30: 70 → 100
      request = usePeopleStore.getState().deletePersonTransaction('a', 't2');
    });

    expect(usePeopleStore.getState().netByPerson.a).toBe(100);

    serverRows = serverRows.filter((r) => !(r.personId === 'a' && r.type === 'credit'));
    pending.resolve();
    await act(async () => {
      await request;
    });
    expect(usePeopleStore.getState().netByPerson.a).toBe(100);
  });
});

describe('peopleStore phone not saved', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    usePeopleStore.getState().reset();
    api.list.mockImplementation(async () => usePeopleStore.getState().people);
    api.listLedgerRows.mockResolvedValue([]);
    api.netByPerson.mockResolvedValue({});
  });

  it('should report phoneNotSaved from createPerson without storing the flag', async () => {
    api.create.mockResolvedValueOnce({
      id: 'p1',
      name: 'Ravi',
      balance: 0,
      transactionCount: 0,
      phoneNotSaved: true,
    });

    let result!: Awaited<ReturnType<ReturnType<typeof usePeopleStore.getState>['createPerson']>>;
    await act(async () => {
      result = await usePeopleStore.getState().createPerson({ name: 'Ravi', phone: '98765 43210' });
    });

    expect(result.phoneNotSaved).toBe(true);
    const stored = usePeopleStore.getState().people.find((p) => p.id === 'p1');
    expect(stored).toBeDefined();
    expect(stored).not.toHaveProperty('phoneNotSaved');
    expect(stored?.phone).toBeUndefined();
  });

  it('should report phoneNotSaved from updatePerson and keep the rest of the save', async () => {
    usePeopleStore.setState({ people: [{ id: 'p1', name: 'Ravi', balance: 0, transactionCount: 0 }] });
    api.update.mockResolvedValueOnce({
      id: 'p1',
      name: 'Ravi K',
      balance: 0,
      transactionCount: 0,
      phoneNotSaved: true,
    });

    let result!: Awaited<ReturnType<ReturnType<typeof usePeopleStore.getState>['updatePerson']>>;
    await act(async () => {
      result = await usePeopleStore.getState().updatePerson('p1', { name: 'Ravi K', phone: '999' });
    });

    expect(result.phoneNotSaved).toBe(true);
    const stored = usePeopleStore.getState().people.find((p) => p.id === 'p1');
    expect(stored?.name).toBe('Ravi K');
    expect(stored).not.toHaveProperty('phoneNotSaved');
    // Phone was not stored: do not show the optimistic number as if it were.
    expect(stored?.phone).toBeUndefined();
  });
});
