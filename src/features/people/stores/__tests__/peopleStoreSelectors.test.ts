/**
 * People Store Selector Hook Tests
 *
 * Tests for `useInterestSummary` and `useBalanceAsOfDate` selector hooks.
 */

import { renderHook } from '@testing-library/react-native';
import { act } from '@testing-library/react-native';
import { usePeopleStore, useInterestSummary, useBalanceAsOfDate } from '../peopleStore';
import { peopleApi } from '../../api/peopleApi';
import type { Person, PersonTransaction } from '@/types';

// Mock the API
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
  {
    id: 'person-1',
    name: 'Alice Johnson',
    balance: 500.0,
    transactionCount: 2,
    interestRate: 2,
  },
  {
    id: 'person-2',
    name: 'Bob Smith',
    balance: 0,
    transactionCount: 0,
  },
];

const mockTransactions: PersonTransaction[] = [
  {
    id: 'ptxn-1',
    personId: 'person-1',
    description: 'Payment received',
    amount: 300.0,
    type: 'credit',
    date: '2026-02-10',
  },
  {
    id: 'ptxn-2',
    personId: 'person-1',
    description: 'Interest accrued - Feb 2026',
    amount: 10.0,
    type: 'credit',
    category: 'interest',
    date: '2026-02-11',
  },
  {
    id: 'ptxn-3',
    personId: 'person-1',
    description: 'Interest accrued - Jan 2026',
    amount: 5.0,
    type: 'debit',
    category: 'interest',
    date: '2026-01-31',
  },
  {
    id: 'ptxn-4',
    personId: 'person-1',
    description: 'Service provided',
    amount: 100.0,
    type: 'debit',
    date: '2026-02-15',
  },
];

describe('peopleStore selectors', () => {
  beforeEach(() => {
    usePeopleStore.getState().reset();
    jest.clearAllMocks();
  });

  describe('useInterestSummary', () => {
    beforeEach(async () => {
      (peopleApi.list as jest.Mock).mockResolvedValueOnce(mockPeople);
      (peopleApi.getTransactions as jest.Mock).mockResolvedValueOnce(
        mockTransactions
      );
      await act(async () => {
        await usePeopleStore.getState().fetchPeople();
        await usePeopleStore.getState().fetchTransactions('person-1');
      });
    });

    it('should return rate and net accrued interest', () => {
      const { result } = renderHook(() => useInterestSummary('person-1'));

      // 10 credit - 5 debit = +5 net
      expect(result.current).toEqual({
        rate: 2,
        accrued: 5,
        net: 5,
      });
    });

    it('should return null rate for person without interest rate', () => {
      const { result } = renderHook(() => useInterestSummary('person-2'));

      expect(result.current).toEqual({
        rate: null,
        accrued: 0,
        net: 0,
      });
    });

    it('should round accrued interest to 2 decimals', async () => {
      const floatTxn: PersonTransaction = {
        id: 'ptxn-float',
        personId: 'person-1',
        description: 'Interest accrued - Mar 2026',
        amount: 0.005,
        type: 'credit',
        category: 'interest',
        date: '2026-03-01',
      };

      await act(async () => {
        usePeopleStore.setState((state) => ({
          personTransactions: {
            ...state.personTransactions,
            'person-1': [...(state.personTransactions['person-1'] || []), floatTxn],
          },
        }));
      });

      const { result } = renderHook(() => useInterestSummary('person-1'));
      // 5 + 0.005 → 5.01 (round half up)
      expect(result.current.accrued).toBe(5.01);
    });
  });

  describe('useBalanceAsOfDate', () => {
    beforeEach(async () => {
      (peopleApi.list as jest.Mock).mockResolvedValueOnce(mockPeople);
      (peopleApi.getTransactions as jest.Mock).mockResolvedValueOnce(
        mockTransactions
      );
      await act(async () => {
        await usePeopleStore.getState().fetchPeople();
        await usePeopleStore.getState().fetchTransactions('person-1');
      });
    });

    it('should compute balance up to a cutoff date (inclusive)', () => {
      // Through Feb 11: 300 credit - 10 credit(int) ... wait let's sum:
      // 300 credit - 10 credit interest + 5 debit interest = 295? No...
      // credit adds (+300, +10), debit subtracts (5, 100)
      // Up to 2026-02-11: +300 +10 -5 = 305
      const { result } = renderHook(() =>
        useBalanceAsOfDate('person-1', '2026-02-11')
      );

      expect(result.current).toBe(305);
    });

    it('should exclude transactions after the cutoff date', () => {
      // Up to 2026-02-10: +300 (Feb 10) - 5 (Jan 31) = 295
      const { result } = renderHook(() =>
        useBalanceAsOfDate('person-1', '2026-02-10')
      );

      expect(result.current).toBe(295);
    });

    it('should return 0 for person with no transactions', () => {
      const { result } = renderHook(() =>
        useBalanceAsOfDate('person-2', '2026-02-11')
      );

      expect(result.current).toBe(0);
    });
  });
});