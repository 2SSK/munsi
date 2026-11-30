/**
 * People Store Tests
 * 
 * Tests for the Zustand store actions and state management.
 * Selector hooks are tested separately as integration tests.
 */

import { act } from '@testing-library/react-native';
import { usePeopleStore, InterestNotice } from '../peopleStore';
import { peopleApi } from '../../api/peopleApi';
import type { Person, PersonTransaction } from '@/types';

// Mock the API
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
    updateTransaction: jest.fn(),
    deleteTransaction: jest.fn(),
  },
}));

const mockPeople: Person[] = [
  {
    id: 'person-1',
    name: 'Alice Johnson',
    note: 'Freelance client',
    balance: 500.0,
    transactionCount: 5,
  },
  {
    id: 'person-2',
    name: 'Bob Smith',
    note: 'Landlord',
    balance: -1200.0,
    transactionCount: 12,
  },
  {
    id: 'person-3',
    name: 'Carol Davis',
    balance: 0,
    transactionCount: 3,
  },
];

const mockTransactions: PersonTransaction[] = [
  {
    id: 'ptxn-1',
    personId: 'person-1',
    description: 'Payment received',
    amount: 300.0,
    type: 'credit',
    date: '2026-02-15',
  },
  {
    id: 'ptxn-2',
    personId: 'person-1',
    description: 'Service provided',
    amount: 500.0,
    type: 'debit',
    date: '2026-02-10',
  },
];

describe('peopleStore', () => {
  beforeEach(() => {
    // Reset store to initial state
    usePeopleStore.getState().reset();
    jest.clearAllMocks();
    // Every write re-fetches; model a server that echoes what was written
    // (refetch semantics are covered by peopleStore.apiRouting).
    (peopleApi.list as jest.Mock).mockImplementation(async () => usePeopleStore.getState().people);
    (peopleApi.getTransactions as jest.Mock).mockImplementation(async (personId: string) => usePeopleStore.getState().personTransactions[personId] ?? []);
  });

  // ==========================================
  // Initial State Tests
  // ==========================================

  describe('initial state', () => {
    it('should have correct initial state', () => {
      const state = usePeopleStore.getState();

      expect(state.people).toEqual([]);
      expect(state.selectedPersonId).toBeNull();
      expect(state.personTransactions).toEqual({});
      expect(state.isLoading).toBe(false);
      expect(state.isLoadingPeople).toBe(false);
      expect(state.isLoadingTransactions).toBe(false);
      expect(state.error).toBeNull();
    });
  });

  // ==========================================
  // Fetch Actions Tests
  // ==========================================

  describe('fetchPeople', () => {
    it('should fetch people successfully', async () => {
      (peopleApi.list as jest.Mock).mockResolvedValueOnce(mockPeople);

      await act(async () => {
        await usePeopleStore.getState().fetchPeople();
      });

      const state = usePeopleStore.getState();
      expect(state.people).toEqual(mockPeople);
      expect(state.isLoadingPeople).toBe(false);
      expect(state.error).toBeNull();
    });

    it('should handle fetch errors', async () => {
      (peopleApi.list as jest.Mock).mockRejectedValueOnce(
        new Error('network failed')
      );

      await act(async () => {
        await usePeopleStore.getState().fetchPeople();
      });

      const state = usePeopleStore.getState();
      expect(state.people).toEqual([]);
      expect(state.error).toBe('Network error. Please check your connection.');
    });

    it('should apply filters when fetching', async () => {
      (peopleApi.list as jest.Mock).mockResolvedValueOnce([]);

      await act(async () => {
        await usePeopleStore.getState().fetchPeople({ type: 'creditor' });
      });

      expect(peopleApi.list).toHaveBeenCalledWith({ type: 'creditor' });
    });

    it('should handle "not found" errors', async () => {
      (peopleApi.list as jest.Mock).mockRejectedValueOnce(
        new Error('Person not found')
      );

      await act(async () => {
        await usePeopleStore.getState().fetchPeople();
      });

      const state = usePeopleStore.getState();
      expect(state.error).toBe('Item not found. It may have been deleted.');
    });

    it('should handle generic errors', async () => {
      (peopleApi.list as jest.Mock).mockRejectedValueOnce('Something went wrong');

      await act(async () => {
        await usePeopleStore.getState().fetchPeople();
      });

      const state = usePeopleStore.getState();
      expect(state.error).toBe(
        'An unexpected error occurred. Please try again.'
      );
    });
  });

  describe('fetchPerson', () => {
    it('should fetch a single person successfully', async () => {
      const personWithStats = {
        ...mockPeople[0],
        stats: {
          balance: 500,
          totalCredited: 300,
          totalDebited: 500,
          transactionCount: 2,
          lastActivity: '2026-02-15',
        },
      };
      void personWithStats;
      // The person row only — the ledger is loaded by fetchTransactions.
      (peopleApi.getPerson as jest.Mock).mockResolvedValueOnce(mockPeople[0]);

      const result = await act(async () => {
        return usePeopleStore.getState().fetchPerson('person-1');
      });

      expect(result).toEqual(mockPeople[0]);
      expect(peopleApi.getPerson).toHaveBeenCalledWith('person-1');
      expect(peopleApi.getById).not.toHaveBeenCalled();
    });

    it('should return null if person not found', async () => {
      (peopleApi.getPerson as jest.Mock).mockResolvedValueOnce(null);

      const result = await act(async () => {
        return usePeopleStore.getState().fetchPerson('non-existent');
      });

      expect(result).toBeNull();
    });
  });

  describe('fetchTransactions', () => {
    it('should fetch transactions for a person', async () => {
      (peopleApi.getTransactions as jest.Mock).mockResolvedValueOnce(
        mockTransactions
      );

      await act(async () => {
        await usePeopleStore.getState().fetchTransactions('person-1');
      });

      const state = usePeopleStore.getState();
      expect(state.personTransactions['person-1']).toEqual(mockTransactions);
      expect(state.isLoadingTransactions).toBe(false);
    });

    it('should handle transaction fetch errors', async () => {
      (peopleApi.getTransactions as jest.Mock).mockRejectedValueOnce(
        new Error('Failed')
      );

      await act(async () => {
        await usePeopleStore.getState().fetchTransactions('person-1');
      });

      const state = usePeopleStore.getState();
      expect(state.error).toBe('Failed');
    });
  });

  // ==========================================
  // CRUD Actions Tests
  // ==========================================

  describe('createPerson', () => {
    it('should create person with optimistic update', async () => {
      const newPerson: Person = {
        id: 'new-person',
        name: 'John Doe',
        note: 'New client',
        balance: 0,
        transactionCount: 0,
      };

      (peopleApi.create as jest.Mock).mockResolvedValueOnce(newPerson);

      const result = await act(async () => {
        return usePeopleStore.getState().createPerson({
          name: 'John Doe',
          note: 'New client',
        });
      });

      const state = usePeopleStore.getState();
      expect(state.people).toContainEqual(newPerson);
      expect(result).toEqual(newPerson);
    });

    it('should add optimistic person immediately', () => {
      const createPromise = new Promise<Person>(() => {}); // Never resolves
      (peopleApi.create as jest.Mock).mockReturnValueOnce(createPromise);

      // Start creation (don't await)
      usePeopleStore.getState().createPerson({
        name: 'John Doe',
      });

      const state = usePeopleStore.getState();
      // Should have a temp person
      expect(state.people).toHaveLength(1);
      expect(state.people[0].id).toMatch(/^temp_/);
    });

    it('should rollback on create error', async () => {
      (peopleApi.create as jest.Mock).mockRejectedValueOnce(
        new Error('Create failed')
      );

      await act(async () => {
        try {
          await usePeopleStore.getState().createPerson({
            name: 'John Doe',
          });
          fail('Should have thrown');
        } catch (e) {
          // Expected
        }
      });

      const state = usePeopleStore.getState();
      expect(state.people).toEqual([]);
      expect(state.error).toBe('Create failed');
    });
  });

  describe('updatePerson', () => {
    beforeEach(async () => {
      (peopleApi.list as jest.Mock).mockResolvedValueOnce(mockPeople);
      await act(async () => {
        await usePeopleStore.getState().fetchPeople();
      });
    });

    it('should update person with optimistic update', async () => {
      const updatedPerson = { ...mockPeople[0], name: 'Alice Updated' };
      (peopleApi.update as jest.Mock).mockResolvedValueOnce(updatedPerson);

      await act(async () => {
        await usePeopleStore
          .getState()
          .updatePerson('person-1', { name: 'Alice Updated' });
      });

      const state = usePeopleStore.getState();
      const updated = state.people.find((p) => p.id === 'person-1');
      expect(updated?.name).toBe('Alice Updated');
    });

    it('should throw if person not found', async () => {
      await act(async () => {
        try {
          await usePeopleStore
            .getState()
            .updatePerson('non-existent', { name: 'Test' });
          fail('Should have thrown');
        } catch (e) {
          expect((e as Error).message).toContain('not found');
        }
      });
    });

    it('should rollback on update error', async () => {
      (peopleApi.update as jest.Mock).mockRejectedValueOnce(
        new Error('Update failed')
      );

      await act(async () => {
        try {
          await usePeopleStore
            .getState()
            .updatePerson('person-1', { name: 'Test' });
          fail('Should have thrown');
        } catch (e) {
          // Expected
        }
      });

      const state = usePeopleStore.getState();
      const unchanged = state.people.find((p) => p.id === 'person-1');
      expect(unchanged?.name).toBe('Alice Johnson'); // Original value
      expect(state.error).toBe('Update failed');
    });
  });

  describe('deletePerson', () => {
    beforeEach(async () => {
      (peopleApi.list as jest.Mock).mockResolvedValueOnce(mockPeople);
      await act(async () => {
        await usePeopleStore.getState().fetchPeople();
      });
    });

    it('should delete person with optimistic update', async () => {
      (peopleApi.delete as jest.Mock).mockResolvedValueOnce(undefined);

      await act(async () => {
        await usePeopleStore.getState().deletePerson('person-1');
      });

      const state = usePeopleStore.getState();
      expect(state.people.find((p) => p.id === 'person-1')).toBeUndefined();
    });

    it('should clear selected person if deleted', async () => {
      // Set selected person
      act(() => {
        usePeopleStore.getState().setSelectedPerson('person-1');
      });

      (peopleApi.delete as jest.Mock).mockResolvedValueOnce(undefined);

      await act(async () => {
        await usePeopleStore.getState().deletePerson('person-1');
      });

      const state = usePeopleStore.getState();
      expect(state.selectedPersonId).toBeNull();
    });

    it('should rollback on delete error', async () => {
      (peopleApi.delete as jest.Mock).mockRejectedValueOnce(
        new Error('Delete failed')
      );

      await act(async () => {
        try {
          await usePeopleStore.getState().deletePerson('person-1');
          fail('Should have thrown');
        } catch (e) {
          // Expected
        }
      });

      const state = usePeopleStore.getState();
      expect(state.people.find((p) => p.id === 'person-1')).toBeDefined();
      expect(state.error).toBe('Delete failed');
    });
  });

  // ==========================================
  // Selection Actions Tests
  // ==========================================

  describe('setSelectedPerson', () => {
    it('should set selected person', () => {
      act(() => {
        usePeopleStore.getState().setSelectedPerson('person-1');
      });

      expect(usePeopleStore.getState().selectedPersonId).toBe('person-1');
    });

    it('should clear selected person with null', () => {
      act(() => {
        usePeopleStore.getState().setSelectedPerson('person-1');
      });
      expect(usePeopleStore.getState().selectedPersonId).toBe('person-1');

      act(() => {
        usePeopleStore.getState().setSelectedPerson(null);
      });
      expect(usePeopleStore.getState().selectedPersonId).toBeNull();
    });
  });

  // ==========================================
  // State Management Tests
  // ==========================================

  describe('setError', () => {
    it('should set error message', () => {
      act(() => {
        usePeopleStore.getState().setError('Test error');
      });

      expect(usePeopleStore.getState().error).toBe('Test error');
    });

    it('should clear error with null', () => {
      act(() => {
        usePeopleStore.getState().setError('Test error');
      });
      expect(usePeopleStore.getState().error).toBe('Test error');

      act(() => {
        usePeopleStore.getState().setError(null);
      });
      expect(usePeopleStore.getState().error).toBeNull();
    });
  });

  describe('reset', () => {
    it('should reset store to initial state', async () => {
      (peopleApi.list as jest.Mock).mockResolvedValueOnce(mockPeople);

      await act(async () => {
        await usePeopleStore.getState().fetchPeople();
        usePeopleStore.getState().setSelectedPerson('person-1');
        usePeopleStore.getState().setError('Test error');
      });

      act(() => {
        usePeopleStore.getState().reset();
      });

      const state = usePeopleStore.getState();
      expect(state.people).toEqual([]);
      expect(state.selectedPersonId).toBeNull();
      expect(state.isLoading).toBe(false);
      expect(state.error).toBeNull();
    });
  });

  // ==========================================
  // Selector Computation Tests
  // ==========================================

  describe('selector logic', () => {
    beforeEach(async () => {
      (peopleApi.list as jest.Mock).mockResolvedValueOnce(mockPeople);
      await act(async () => {
        await usePeopleStore.getState().fetchPeople();
      });
    });

    it('should have people for filtering', () => {
      const state = usePeopleStore.getState();
      expect(state.people).toHaveLength(3);
    });

    it('should classify people by balance correctly', () => {
      const state = usePeopleStore.getState();

      const creditors = state.people.filter((p) => p.balance > 0);
      const debtors = state.people.filter((p) => p.balance < 0);
      const settled = state.people.filter((p) => p.balance === 0);

      expect(creditors).toHaveLength(1);
      expect(debtors).toHaveLength(1);
      expect(settled).toHaveLength(1);
    });

    it('should compute total balance correctly', () => {
      const state = usePeopleStore.getState();
      const totalBalance = state.people.reduce((sum, p) => sum + p.balance, 0);

      // 500 + (-1200) + 0 = -700
      expect(totalBalance).toBe(-700);
    });
  });

  // ==========================================
  // Person Transaction Actions Tests
  // ==========================================

  describe('createPersonTransaction', () => {
    beforeEach(async () => {
      (peopleApi.list as jest.Mock).mockResolvedValueOnce(mockPeople);
      await act(async () => {
        await usePeopleStore.getState().fetchPeople();
      });
    });

    it('should add a transaction optimistically and replace temp with real txn', async () => {
      const realTxn: PersonTransaction = {
        id: 'ptxn-real-1',
        personId: 'person-1',
        description: 'Payment received',
        amount: 100,
        type: 'credit',
        date: '2026-02-20',
      };
      (peopleApi.createTransaction as jest.Mock).mockResolvedValueOnce(realTxn);

      const result = await act(async () => {
        return usePeopleStore.getState().createPersonTransaction({
          personId: 'person-1',
          description: 'Payment received',
          amount: 100,
          type: 'credit',
          date: '2026-02-20',
        });
      });

      const state = usePeopleStore.getState();
      // Temp replaced by real txn
      expect(state.personTransactions['person-1']).toContainEqual(realTxn);
      expect(
        state.personTransactions['person-1'].some((t) =>
          t.id.startsWith('temp_ptxn_')
        )
      ).toBe(false);
      // They paid you 100 (credit) → they owe you less: 500 - 100 = 400
      expect(state.people.find((p) => p.id === 'person-1')?.balance).toBe(400);
      expect(
        state.people.find((p) => p.id === 'person-1')?.transactionCount
      ).toBe(6);
      expect(result).toEqual(realTxn);
    });

    it('should rollback transaction and person balance on error', async () => {
      (peopleApi.createTransaction as jest.Mock).mockRejectedValueOnce(
        new Error('Create failed')
      );

      await act(async () => {
        try {
          await usePeopleStore.getState().createPersonTransaction({
            personId: 'person-1',
            description: 'Payment received',
            amount: 100,
            type: 'credit',
            date: '2026-02-20',
          });
          fail('Should have thrown');
        } catch (e) {
          // Expected
        }
      });

      const state = usePeopleStore.getState();
      expect(state.personTransactions['person-1']).toBeUndefined();
      expect(state.people.find((p) => p.id === 'person-1')?.balance).toBe(500);
      expect(state.error).toBe('Create failed');
    });
  });

  // ==========================================
  // Interest Actions Tests
  // ==========================================

  describe('recomputeInterest', () => {
    const interestPeople: Person[] = [
      {
        id: 'person-1',
        name: 'Alice Johnson',
        note: 'Freelance client',
        balance: 500.0,
        transactionCount: 5,
        interestRate: 2,
      },
      {
        id: 'person-2',
        name: 'Bob Smith',
        note: 'Landlord',
        balance: -200.0,
        transactionCount: 12,
        interestRate: 5,
      },
      {
        id: 'person-3',
        name: 'Carol Davis',
        balance: 0,
        transactionCount: 3,
        interestRate: 2,
      },
      {
        id: 'person-4',
        name: 'No Rate Person',
        balance: 100,
        transactionCount: 2,
      },
    ];

    beforeEach(async () => {
      (peopleApi.list as jest.Mock).mockResolvedValueOnce(interestPeople);
      await act(async () => {
        await usePeopleStore.getState().fetchPeople();
      });
    });

    it('should accrue debit interest when they owe you (positive balance)', async () => {
      // 500 * 2% = 10; a debit grows what they owe you
      const interestTxn: PersonTransaction = {
        id: 'ptxn-int-1',
        personId: 'person-1',
        description: 'Interest accrued',
        amount: 10,
        type: 'debit',
        date: '2026-02-20',
        category: 'interest',
      };
      (peopleApi.createTransaction as jest.Mock).mockResolvedValueOnce(
        interestTxn
      );

      await act(async () => {
        await usePeopleStore.getState().recomputeInterest('person-1');
      });

      expect(peopleApi.createTransaction).toHaveBeenCalledWith({
        personId: 'person-1',
        description: expect.stringContaining('Interest accrued'),
        amount: 10,
        type: 'debit',
        date: expect.any(String),
        category: 'interest',
        interestMonth: expect.stringMatching(/^\d{4}-\d{2}$/),
      });

      const state = usePeopleStore.getState();
      expect(state.people.find((p) => p.id === 'person-1')?.balance).toBe(510);
      expect(state.personTransactions['person-1']).toContainEqual(interestTxn);
    });

    it('should accrue credit interest when you owe them (negative balance)', async () => {
      // 200 * 5% = 10; a credit grows what you owe them
      const interestTxn: PersonTransaction = {
        id: 'ptxn-int-2',
        personId: 'person-2',
        description: 'Interest accrued',
        amount: 10,
        type: 'credit',
        date: '2026-02-20',
        category: 'interest',
      };
      (peopleApi.createTransaction as jest.Mock).mockResolvedValueOnce(
        interestTxn
      );

      await act(async () => {
        await usePeopleStore.getState().recomputeInterest('person-2');
      });

      expect(peopleApi.createTransaction).toHaveBeenCalledWith({
        personId: 'person-2',
        description: expect.stringContaining('Interest accrued'),
        amount: 10,
        type: 'credit',
        date: expect.any(String),
        category: 'interest',
        interestMonth: expect.stringMatching(/^\d{4}-\d{2}$/),
      });

      const state = usePeopleStore.getState();
      expect(state.people.find((p) => p.id === 'person-2')?.balance).toBe(-210);
    });

    it('should throw if no interest rate is set', async () => {
      await act(async () => {
        try {
          await usePeopleStore.getState().recomputeInterest('person-4');
          fail('Should have thrown');
        } catch (e) {
          expect((e as Error).message).toContain(
            'Set an interest rate on this person first'
          );
        }
      });
    });

    it('should throw if balance is zero', async () => {
      await act(async () => {
        try {
          await usePeopleStore.getState().recomputeInterest('person-3');
          fail('Should have thrown');
        } catch (e) {
          expect((e as Error).message).toContain(
            'Nothing to accrue interest on'
          );
        }
      });
    });

    it("stamps the row with the device's local month (YYYY-MM)", async () => {
      jest.useFakeTimers({ now: new Date(2026, 9, 31, 23, 30) }); // local 31 Oct 23:30
      try {
        (peopleApi.createTransaction as jest.Mock).mockResolvedValueOnce({
          id: 'ptxn-int-m',
          personId: 'person-1',
          description: 'Interest accrued',
          amount: 10,
          type: 'debit',
          date: '2026-10-31',
          category: 'interest',
        });
        await act(async () => {
          await usePeopleStore.getState().recomputeInterest('person-1');
        });
        expect(peopleApi.createTransaction).toHaveBeenCalledWith(
          expect.objectContaining({ interestMonth: '2026-10' })
        );
      } finally {
        jest.useRealTimers();
      }
    });

    it('posts once when tapped twice while the first accrual is in flight', async () => {
      let release!: (t: PersonTransaction) => void;
      (peopleApi.createTransaction as jest.Mock).mockReturnValueOnce(
        new Promise<PersonTransaction>((r) => (release = r))
      );
      const interestTxn: PersonTransaction = {
        id: 'ptxn-int-once',
        personId: 'person-1',
        description: 'Interest accrued',
        amount: 10,
        type: 'debit',
        date: '2026-02-20',
        category: 'interest',
      };

      const first = usePeopleStore.getState().recomputeInterest('person-1');
      const second = usePeopleStore.getState().recomputeInterest('person-1');
      await act(async () => {
        release(interestTxn);
        await Promise.all([first, second]);
      });

      expect(peopleApi.createTransaction).toHaveBeenCalledTimes(1);
      expect(usePeopleStore.getState().people.find((p) => p.id === 'person-1')?.balance).toBe(510);
    });

    it('reports "already accrued this month" when the server rejects a duplicate month', async () => {
      const conflict = Object.assign(new Error('PeopleService.createTransaction: duplicate record'), {
        code: 'CONFLICT',
      });
      (peopleApi.createTransaction as jest.Mock).mockRejectedValueOnce(conflict);

      const attempt = usePeopleStore.getState().recomputeInterest('person-1');
      await expect(attempt).rejects.toThrow(/already been added for/);
      // An expected notice, not a failure: the screen shows it without logging an error.
      await expect(attempt).rejects.toBeInstanceOf(InterestNotice);
      expect(usePeopleStore.getState().people.find((p) => p.id === 'person-1')?.balance).toBe(500);
    });

    it('should throw if person not found', async () => {
      await act(async () => {
        try {
          await usePeopleStore.getState().recomputeInterest('non-existent');
          fail('Should have thrown');
        } catch (e) {
          expect((e as Error).message).toContain('not found');
        }
      });
    });
  });

  describe('updatePersonTransaction', () => {
    beforeEach(async () => {
      (peopleApi.list as jest.Mock).mockResolvedValueOnce(mockPeople);
      (peopleApi.getTransactions as jest.Mock).mockResolvedValueOnce(mockTransactions);
      await act(async () => {
        await usePeopleStore.getState().fetchPeople();
        await usePeopleStore.getState().fetchTransactions('person-1');
      });
    });

    it('should apply the patch optimistically before the API resolves', async () => {
      let resolveUpdate: (txn: PersonTransaction) => void = () => {};
      (peopleApi.updateTransaction as jest.Mock).mockImplementationOnce(
        () => new Promise<PersonTransaction>((resolve) => { resolveUpdate = resolve; })
      );

      let pending: Promise<PersonTransaction> = Promise.resolve(mockTransactions[0]);
      act(() => {
        pending = usePeopleStore.getState().updatePersonTransaction('person-1', 'ptxn-1', {
          amount: 250,
          type: 'debit',
        });
      });

      const optimistic = usePeopleStore.getState().personTransactions['person-1'].find((t) => t.id === 'ptxn-1');
      expect(optimistic).toMatchObject({ amount: 250, type: 'debit', description: 'Payment received' });

      await act(async () => {
        resolveUpdate({ ...mockTransactions[0], amount: 250, type: 'debit' });
        await pending;
      });
    });

    it('patches the ledger with the server row and derives the balance from it (no refetch)', async () => {
      const updated: PersonTransaction = { ...mockTransactions[0], description: 'Rent', date: '2026-02-01' };
      (peopleApi.updateTransaction as jest.Mock).mockResolvedValueOnce(updated);
      const listCalls = (peopleApi.list as jest.Mock).mock.calls.length;
      const ledgerCalls = (peopleApi.getTransactions as jest.Mock).mock.calls.length;

      let result: PersonTransaction | undefined;
      await act(async () => {
        result = await usePeopleStore.getState().updatePersonTransaction('person-1', 'ptxn-1', {
          description: 'Rent',
          date: '2026-02-01',
        });
      });

      expect(peopleApi.updateTransaction).toHaveBeenCalledWith('ptxn-1', { description: 'Rent', date: '2026-02-01' });
      expect(result).toEqual(updated);
      expect((peopleApi.getTransactions as jest.Mock).mock.calls.length).toBe(ledgerCalls);
      expect((peopleApi.list as jest.Mock).mock.calls.length).toBe(listCalls);
      expect(peopleApi.getPerson).not.toHaveBeenCalled();
      const state = usePeopleStore.getState();
      expect(state.personTransactions['person-1'][0]).toEqual(updated);
      // debit 500 − credit 300 = they owe you 200
      expect(state.people.find((p) => p.id === 'person-1')?.balance).toBe(200);
      expect(state.netByPerson['person-1']).toBe(200);
    });

    it('should roll back and set error when the API fails', async () => {
      (peopleApi.updateTransaction as jest.Mock).mockRejectedValueOnce(new Error('Update failed'));
      const before = usePeopleStore.getState().personTransactions['person-1'];

      await act(async () => {
        await expect(
          usePeopleStore.getState().updatePersonTransaction('person-1', 'ptxn-1', { amount: 999 })
        ).rejects.toThrow('Update failed');
      });

      const state = usePeopleStore.getState();
      expect(state.personTransactions['person-1']).toEqual(before);
      expect(state.error).toBe('Update failed');
    });
  });

  describe('deletePersonTransaction', () => {
    beforeEach(async () => {
      (peopleApi.list as jest.Mock).mockResolvedValueOnce(mockPeople);
      (peopleApi.getTransactions as jest.Mock).mockResolvedValueOnce(mockTransactions);
      await act(async () => {
        await usePeopleStore.getState().fetchPeople();
        await usePeopleStore.getState().fetchTransactions('person-1');
      });
    });

    it('should remove the entry optimistically before the API resolves', async () => {
      let resolveDelete: () => void = () => {};
      (peopleApi.deleteTransaction as jest.Mock).mockImplementationOnce(
        () => new Promise<void>((resolve) => { resolveDelete = resolve; })
      );

      let pending: Promise<void> = Promise.resolve();
      act(() => {
        pending = usePeopleStore.getState().deletePersonTransaction('person-1', 'ptxn-1');
      });

      expect(usePeopleStore.getState().personTransactions['person-1'].map((t) => t.id)).toEqual(['ptxn-2']);

      await act(async () => {
        resolveDelete();
        await pending;
      });
    });

    it('removes the row and derives the balance from the ledger (no refetch)', async () => {
      (peopleApi.deleteTransaction as jest.Mock).mockResolvedValueOnce(undefined);
      const listCalls = (peopleApi.list as jest.Mock).mock.calls.length;
      const ledgerCalls = (peopleApi.getTransactions as jest.Mock).mock.calls.length;

      await act(async () => {
        await usePeopleStore.getState().deletePersonTransaction('person-1', 'ptxn-1');
      });

      expect(peopleApi.deleteTransaction).toHaveBeenCalledWith('ptxn-1');
      expect((peopleApi.getTransactions as jest.Mock).mock.calls.length).toBe(ledgerCalls);
      expect((peopleApi.list as jest.Mock).mock.calls.length).toBe(listCalls);
      const state = usePeopleStore.getState();
      expect(state.personTransactions['person-1']).toEqual([mockTransactions[1]]);
      expect(state.people.find((p) => p.id === 'person-1')?.balance).toBe(500);
    });

    it('should roll back and set error when the API fails', async () => {
      (peopleApi.deleteTransaction as jest.Mock).mockRejectedValueOnce(new Error('Delete failed'));

      await act(async () => {
        await expect(
          usePeopleStore.getState().deletePersonTransaction('person-1', 'ptxn-1')
        ).rejects.toThrow('Delete failed');
      });

      const state = usePeopleStore.getState();
      expect(state.personTransactions['person-1']).toEqual(mockTransactions);
      expect(state.error).toBe('Delete failed');
    });
  });
});
