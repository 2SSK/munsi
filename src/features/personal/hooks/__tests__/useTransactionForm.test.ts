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
      listRange: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      createTransfer: jest.fn(),
    },
    accounts: {
      list: jest.fn(),
      netByAccount: jest.fn(async () => ({})),
    },
    categories: {
      list: jest.fn(),
    },
    attachments: {
      upload: jest.fn(async () => ({ id: 'att_new' })),
      listForTransaction: jest.fn(async () => []),
      remove: jest.fn(async () => undefined),
      removeForTransaction: jest.fn(async () => undefined),
    },
  },
}));

jest.mock('@/services/supabase/client', () => ({
  supabase: {
    auth: {
      getUser: jest.fn(async () => ({ data: { user: { id: 'u1' } }, error: null })),
      getSession: jest.fn(async () => ({ data: { session: { user: { id: 'u1' } } } })),
    },
  },
}));

jest.mock('expo-image-picker', () => ({
  MediaTypeOptions: { Images: 'Images' },
  getMediaLibraryPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  requestCameraPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  launchImageLibraryAsync: jest.fn(async () => ({
    canceled: false,
    assets: [{ uri: 'file:///cache/receipt.jpg' }],
  })),
  launchCameraAsync: jest.fn(),
}));

/** Let the background (fire-and-forget) save chain settle. */
async function flushBackground(): Promise<void> {
  for (let i = 0; i < 10; i += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
}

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
      (personalApi.transactions.listRange as jest.Mock).mockResolvedValueOnce([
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
  describe('attachments', () => {
    const existingTxn = {
      id: '1',
      type: 'expense' as const,
      amount: 100,
      category: 'food',
      description: 'Groceries',
      date: new Date('2026-02-17T10:00:00').toISOString(),
      accountId: 'cash', account: 'cash',
    };
    const remote = {
      id: 'att_1',
      transactionId: '1',
      bucket: 'attachments',
      objectKey: 'u1/1/x.jpg',
      mimeType: 'image/jpeg',
      fileSize: 10,
      createdAt: '2026-02-17T10:00:00Z',
      url: 'https://signed/u1/1/x.jpg',
    };

    function fillValidExpense(result: { current: ReturnType<typeof useTransactionForm> }) {
      act(() => {
        result.current.setType('expense');
        result.current.setAmount('50');
        result.current.setCategory('food');
        result.current.setAccount('cash');
      });
    }

    it('uploads picked photos to the created transaction after it is saved', async () => {
      (personalApi.transactions.create as jest.Mock).mockResolvedValueOnce({ ...existingTxn, id: 'txn_new' });
      (personalApi.transactions.listRange as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() => useTransactionForm());
      fillValidExpense(result);
      await act(async () => {
        await result.current.pickImage();
      });
      expect(result.current.attachmentUris).toEqual(['file:///cache/receipt.jpg']);
      expect(result.current.attachmentsDirty).toBe(true);

      await act(async () => {
        await result.current.handleSubmit();
        await flushBackground();
      });

      expect(personalApi.attachments.upload).toHaveBeenCalledWith('file:///cache/receipt.jpg', {
        userId: 'u1',
        transactionId: 'txn_new',
      });
    });

    it('attaches transfer photos to the out leg only', async () => {
      (personalApi.transactions.createTransfer as jest.Mock).mockResolvedValueOnce([
        { ...existingTxn, id: 'leg_out', type: 'transfer', transferDirection: 'out' },
        { ...existingTxn, id: 'leg_in', type: 'transfer', transferDirection: 'in' },
      ]);
      (personalApi.transactions.listRange as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() => useTransactionForm());
      act(() => {
        result.current.setType('transfer');
        result.current.setAmount('20');
        result.current.setFromAccount('cash');
        result.current.setToAccount('bank');
      });
      await act(async () => {
        await result.current.pickImage();
      });
      await act(async () => {
        await result.current.handleSubmit();
        await flushBackground();
      });

      expect(personalApi.attachments.upload).toHaveBeenCalledTimes(1);
      expect(personalApi.attachments.upload).toHaveBeenCalledWith(
        'file:///cache/receipt.jpg',
        expect.objectContaining({ transactionId: 'leg_out' })
      );
      expect(personalApi.transactions.createTransfer).toHaveBeenCalledTimes(1);
      expect(personalApi.transactions.create).not.toHaveBeenCalled();
    });

    it('does not upload anything when the transaction fails to save', async () => {
      (personalApi.transactions.create as jest.Mock).mockRejectedValueOnce(new Error('offline'));
      const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);

      const { result } = renderHook(() => useTransactionForm());
      fillValidExpense(result);
      await act(async () => {
        await result.current.pickImage();
      });
      await act(async () => {
        await result.current.handleSubmit();
        await flushBackground();
      });

      expect(personalApi.attachments.upload).not.toHaveBeenCalled();
      errorSpy.mockRestore();
    });

    describe('edit mode', () => {
      beforeEach(async () => {
        (personalApi.transactions.listRange as jest.Mock).mockResolvedValue([existingTxn]);
        (personalApi.attachments.listForTransaction as jest.Mock).mockResolvedValue([remote]);
        await act(async () => {
          await usePersonalStore.getState().fetchTransactions();
        });
      });

      it('loads existing attachments as remote thumbnails (not dirty)', async () => {
        const { result } = renderHook(() => useTransactionForm(undefined, { transactionId: '1' }));
        await act(async () => {
          await flushBackground();
        });

        expect(personalApi.attachments.listForTransaction).toHaveBeenCalledWith('1');
        expect(result.current.attachmentUris).toEqual([remote.url]);
        expect(result.current.attachmentsDirty).toBe(false);
      });

      it('keeps loaded attachments across initializeForm', async () => {
        const { result } = renderHook(() => useTransactionForm(undefined, { transactionId: '1' }));
        await act(async () => {
          await flushBackground();
        });
        act(() => {
          result.current.initializeForm({ type: 'expense', amount: '100', categoryId: 'food', accountId: 'cash' });
        });

        expect(result.current.attachmentUris).toEqual([remote.url]);
      });

      it('removes a loaded attachment only when the edit is saved', async () => {
        (personalApi.transactions.update as jest.Mock).mockResolvedValueOnce(existingTxn);
        const { result } = renderHook(() => useTransactionForm(undefined, { transactionId: '1' }));
        await act(async () => {
          await flushBackground();
        });
        act(() => {
          result.current.initializeForm({ type: 'expense', amount: '100', categoryId: 'food', accountId: 'cash' });
          result.current.removeAttachment(remote.url);
        });

        expect(result.current.attachmentUris).toEqual([]);
        expect(result.current.attachmentsDirty).toBe(true);
        expect(personalApi.attachments.remove).not.toHaveBeenCalled();

        await act(async () => {
          await result.current.handleSubmit();
          await flushBackground();
        });

        expect(personalApi.attachments.remove).toHaveBeenCalledWith('att_1');
        expect(personalApi.attachments.upload).not.toHaveBeenCalled();
      });
    });
  });
});