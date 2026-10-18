/**
 * useTransactionForm Tests
 *
 * Covers form validation, prefill (edit mode), and the create/update
 * submission routing: createTransaction in create mode, updateTransaction
 * with the editing id in edit mode.
 */

import { act, renderHook } from '@testing-library/react-native';
import { useTransactionForm } from '../useTransactionForm';
import i18n from '@/i18n';
import hi from '@/i18n/locales/hi.json';
import { usePersonalStore } from '../../stores/personalStore';
import { personalApi } from '../../api';

// Mock the API layer (same shape as personalStore tests)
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
    },
    categories: {
      list: jest.fn(),
    },
  },
}));

describe('useTransactionForm', () => {
  beforeEach(() => {
    usePersonalStore.getState().reset();
    jest.clearAllMocks();
  });

  describe('create mode', () => {
    it('starts with default expense state and invalid form', () => {
      const { result } = renderHook(() => useTransactionForm());

      expect(result.current.formState.type).toBe('expense');
      expect(result.current.formState.amount).toBe('');
      expect(result.current.isValid).toBe(false);
    });

    it('calls createTransaction for a valid expense', async () => {
      (personalApi.transactions.create as jest.Mock).mockResolvedValueOnce({
        id: 'txn_new',
        type: 'expense',
        amount: 50,
        category: 'food',
        description: 'Lunch',
        date: expect.any(String),
        accountId: 'cash', account: 'cash',
      });

      const { result } = renderHook(() => useTransactionForm());
      act(() => {
        result.current.setType('expense');
        result.current.setAmount('50');
        result.current.setCategory('food');
        result.current.setDescription('Lunch');
        result.current.setAccount('cash');
      });

      let success = false;
      await act(async () => {
        success = await result.current.handleSubmit();
      });

      expect(success).toBe(true);
      expect(personalApi.transactions.create).toHaveBeenCalledTimes(1);
      expect(personalApi.transactions.update).not.toHaveBeenCalled();
      expect(personalApi.transactions.create).toHaveBeenCalledWith(
        expect.objectContaining({ amount: 50, category: 'food' })
      );
    });

    it('does not submit when invalid', async () => {
      const { result } = renderHook(() => useTransactionForm());

      let success: boolean | undefined;
      await act(async () => {
        success = await result.current.handleSubmit();
      });

      expect(success).toBe(false);
      expect(personalApi.transactions.create).not.toHaveBeenCalled();
    });
    it('reports translated validation messages (English when pinned)', () => {
      const { result } = renderHook(() => useTransactionForm());
      expect(result.current.errors.amount).toBe('Amount is required');
      expect(result.current.errors.categoryId).toBe('Category is required');

      act(() => {
        result.current.setAmount('0');
      });
      expect(result.current.errors.amount).toBe('Amount must be greater than 0');
    });

    it('follows a switch to Hindi', async () => {
      const { result } = renderHook(() => useTransactionForm());
      await act(async () => {
        await i18n.changeLanguage('hi');
      });
      try {
        expect(result.current.errors.amount).toBe(hi.transactionForm.errors.amountRequired);
      } finally {
        await act(async () => {
          await i18n.changeLanguage('en');
        });
      }
    });
  });

  describe('edit mode', () => {
    const existing = {
      id: '1',
      type: 'expense' as const,
      amount: 100,
      category: 'food',
      description: 'Groceries',
      date: new Date('2026-02-17T10:00:00').toISOString(),
      accountId: 'cash', account: 'cash',
    };

    beforeEach(async () => {
      (personalApi.transactions.list as jest.Mock).mockResolvedValueOnce([
        existing,
      ]);
      await act(async () => {
        await usePersonalStore.getState().fetchTransactions();
      });
    });

    it('prefills the form via initializeForm', () => {
      const { result } = renderHook(() =>
        useTransactionForm(undefined, { transactionId: '1' })
      );

      act(() => {
        result.current.initializeForm({
          type: 'expense',
          amount: '100',
          categoryId: 'food',
          description: 'Groceries',
          accountId: 'cash',
          date: new Date('2026-02-17'),
          time: new Date('2026-02-17T10:00:00'),
        });
      });

      expect(result.current.formState.amount).toBe('100');
      expect(result.current.formState.categoryId).toBe('food');
      expect(result.current.isValid).toBe(true);
    });

    it('calls updateTransaction with the editing id', async () => {
      (personalApi.transactions.update as jest.Mock).mockResolvedValueOnce({
        ...existing,
        amount: 150,
      });

      const { result } = renderHook(() =>
        useTransactionForm(undefined, { transactionId: '1' })
      );

      act(() => {
        result.current.initializeForm({
          type: 'expense',
          amount: '150',
          categoryId: 'food',
          description: 'Groceries',
          accountId: 'cash',
          date: new Date('2026-02-17'),
          time: new Date('2026-02-17T10:00:00'),
        });
      });

      let success = false;
      await act(async () => {
        success = await result.current.handleSubmit();
      });

      expect(success).toBe(true);
      expect(personalApi.transactions.update).toHaveBeenCalledTimes(1);
      expect(personalApi.transactions.update).toHaveBeenCalledWith(
        '1',
        expect.objectContaining({ amount: 150 })
      );
      expect(personalApi.transactions.create).not.toHaveBeenCalled();
    });
  });
});