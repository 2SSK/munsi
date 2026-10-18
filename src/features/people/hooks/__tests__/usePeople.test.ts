/**
 * usePeople Hook Tests
 * 
 * Tests for the people hook that uses the Zustand store.
 */

import { act } from '@testing-library/react-native';
import { usePeople } from '../usePeople';
import { usePeopleStore } from '../../stores/peopleStore';
import { peopleApi } from '../../api/peopleApi';

// Mock the API
jest.mock('../../api/peopleApi', () => ({
  peopleApi: {
    list: jest.fn(),
    listLedgerRows: jest.fn().mockResolvedValue([]),
    getById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    getTransactions: jest.fn(),
  },
}));

const mockPeople = [
  {
    id: 'person-1',
    name: 'Alice Johnson',
    note: 'Client',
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

describe('usePeople', () => {
  beforeEach(() => {
    // Reset store to initial state
    usePeopleStore.getState().reset();
    jest.clearAllMocks();
    // Every write re-fetches; model a server that echoes what was written.
    (peopleApi.list as jest.Mock).mockImplementation(async () => usePeopleStore.getState().people);
    (peopleApi.getTransactions as jest.Mock).mockImplementation(async (personId: string) => usePeopleStore.getState().personTransactions[personId] ?? []);
  });

  describe('store integration', () => {
    it('should have empty people initially', () => {
      const state = usePeopleStore.getState();
      expect(state.people).toEqual([]);
    });

    it('should fetch people via store action', async () => {
      (peopleApi.list as jest.Mock).mockResolvedValueOnce(mockPeople);

      await act(async () => {
        await usePeopleStore.getState().fetchPeople();
      });

      const state = usePeopleStore.getState();
      expect(state.people).toEqual(mockPeople);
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

    it('should handle empty people list', async () => {
      (peopleApi.list as jest.Mock).mockResolvedValueOnce([]);

      await act(async () => {
        await usePeopleStore.getState().fetchPeople();
      });

      const state = usePeopleStore.getState();
      expect(state.people).toEqual([]);
      expect(state.error).toBeNull();
    });

    it('should support refetch', async () => {
      (peopleApi.list as jest.Mock).mockResolvedValue(mockPeople);

      // First fetch
      await act(async () => {
        await usePeopleStore.getState().fetchPeople();
      });

      expect(peopleApi.list).toHaveBeenCalledTimes(1);

      // Refetch
      await act(async () => {
        await usePeopleStore.getState().fetchPeople();
      });

      expect(peopleApi.list).toHaveBeenCalledTimes(2);
    });

    it('should clear error on successful refetch', async () => {
      // First call fails
      (peopleApi.list as jest.Mock).mockRejectedValueOnce(
        new Error('network failed')
      );

      await act(async () => {
        await usePeopleStore.getState().fetchPeople();
      });

      expect(usePeopleStore.getState().error).toBe(
        'Network error. Please check your connection.'
      );

      // Second call succeeds
      (peopleApi.list as jest.Mock).mockResolvedValueOnce(mockPeople);

      await act(async () => {
        await usePeopleStore.getState().fetchPeople();
      });

      expect(usePeopleStore.getState().error).toBeNull();
      expect(usePeopleStore.getState().people).toEqual(mockPeople);
    });
  });

  describe('filter integration', () => {
    it('should apply type filter', async () => {
      (peopleApi.list as jest.Mock).mockResolvedValueOnce(mockPeople);

      await act(async () => {
        await usePeopleStore.getState().fetchPeople({ type: 'creditor' });
      });

      expect(peopleApi.list).toHaveBeenCalledWith({ type: 'creditor' });
    });

    it('should apply search query filter', async () => {
      (peopleApi.list as jest.Mock).mockResolvedValueOnce(mockPeople);

      await act(async () => {
        await usePeopleStore.getState().fetchPeople({ searchQuery: 'alice' });
      });

      expect(peopleApi.list).toHaveBeenCalledWith({ searchQuery: 'alice' });
    });

    it('should apply combined filters', async () => {
      (peopleApi.list as jest.Mock).mockResolvedValueOnce(mockPeople);

      await act(async () => {
        await usePeopleStore.getState().fetchPeople({
          type: 'creditor',
          searchQuery: 'alice',
        });
      });

      expect(peopleApi.list).toHaveBeenCalledWith({
        type: 'creditor',
        searchQuery: 'alice',
      });
    });
  });

  describe('CRUD operations', () => {
    beforeEach(async () => {
      (peopleApi.list as jest.Mock).mockResolvedValueOnce(mockPeople);
      await act(async () => {
        await usePeopleStore.getState().fetchPeople();
      });
    });

    it('should create person optimistically', async () => {
      const newPerson = {
        id: 'new-1',
        name: 'New Person',
        note: undefined,
        balance: 0,
        transactionCount: 0,
      };
      (peopleApi.create as jest.Mock).mockResolvedValueOnce(newPerson);

      await act(async () => {
        await usePeopleStore.getState().createPerson({
          name: 'New Person',
        });
      });

      const state = usePeopleStore.getState();
      expect(state.people).toHaveLength(4);
      expect(state.people.find((p) => p.id === 'new-1')).toBeDefined();
    });

    it('should update person optimistically', async () => {
      const updatedPerson = { ...mockPeople[0], name: 'Alice Updated' };
      (peopleApi.update as jest.Mock).mockResolvedValueOnce(updatedPerson);

      await act(async () => {
        await usePeopleStore
          .getState()
          .updatePerson('person-1', { name: 'Alice Updated' });
      });

      const state = usePeopleStore.getState();
      const person = state.people.find((p) => p.id === 'person-1');
      expect(person?.name).toBe('Alice Updated');
    });

    it('should delete person optimistically', async () => {
      (peopleApi.delete as jest.Mock).mockResolvedValueOnce(undefined);

      await act(async () => {
        await usePeopleStore.getState().deletePerson('person-1');
      });

      const state = usePeopleStore.getState();
      expect(state.people).toHaveLength(2);
      expect(state.people.find((p) => p.id === 'person-1')).toBeUndefined();
    });
  });

  describe('selection', () => {
    it('should set selected person', () => {
      act(() => {
        usePeopleStore.getState().setSelectedPerson('person-1');
      });

      expect(usePeopleStore.getState().selectedPersonId).toBe('person-1');
    });

    it('should clear selected person', () => {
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
});
