/**
 * Personal Store — deleteAccount (review H5).
 *
 * The delete_account RPC (020_hardening.sql) removes the account, its
 * transactions, and soft-deletes the OTHER leg of each transfer. The store must
 * drop every affected row (not just the account's own), move the other
 * account's net by the removed leg, and best-effort delete the receipt files.
 */
import { act } from '@testing-library/react-native';
import { usePersonalStore } from '../personalStore';
import { personalApi } from '../../api';
import type { Account, Transaction } from '@/types';

jest.mock('../../api', () => ({
  personalApi: {
    transactions: { list: jest.fn(), listRange: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn() },
    accounts: {
      list: jest.fn(),
      netByAccount: jest.fn(async () => ({})),
      create: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    },
    categories: { list: jest.fn(), create: jest.fn(), update: jest.fn(), remove: jest.fn() },
    attachments: { removeObjects: jest.fn() },
  },
}));

const cash: Account = { id: 'cash', name: 'Cash', type: 'cash', balance: 0, isActive: true };
const bank: Account = { id: 'bank', name: 'Bank', type: 'bank', balance: 0, isActive: true };

const expense: Transaction = {
  id: 'e1',
  description: 'Tea',
  amount: 20,
  type: 'expense',
  category: 'food',
  accountId: 'cash',
  account: 'Cash',
  date: '2026-10-10',
};
const outLeg: Transaction = {
  id: 'tr-out',
  description: 'To bank',
  amount: 100,
  type: 'transfer',
  category: '',
  accountId: 'cash',
  account: 'Cash',
  date: '2026-10-11',
  transferId: 'tr-1',
  transferDirection: 'out',
};
const inLeg: Transaction = { ...outLeg, id: 'tr-in', accountId: 'bank', account: 'Bank', transferDirection: 'in' };
const salary: Transaction = {
  id: 's1',
  description: 'Salary',
  amount: 1000,
  type: 'income',
  category: 'salary',
  accountId: 'bank',
  account: 'Bank',
  date: '2026-10-01',
};

describe('personalStore.deleteAccount', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    usePersonalStore.getState().reset();
    usePersonalStore.setState({
      accounts: [cash, bank],
      transactions: [outLeg, inLeg, expense, salary],
      // cash: -20 - 100 ; bank: +1000 + 100
      accountNet: { cash: -120, bank: 1100 },
    });
    (personalApi.attachments.removeObjects as jest.Mock).mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('drops the paired transfer leg in the other account and moves its net', async () => {
    (personalApi.accounts.remove as jest.Mock).mockResolvedValue({
      transactionIds: ['e1', 'tr-out', 'tr-in'],
      attachmentKeys: [],
    });

    await act(async () => {
      await usePersonalStore.getState().deleteAccount('cash');
    });

    const state = usePersonalStore.getState();
    expect(state.accounts.map((a) => a.id)).toEqual(['bank']);
    expect(state.transactions.map((t) => t.id)).toEqual(['s1']);
    expect(state.accountNet).toEqual({ bank: 1000 });
    expect(personalApi.attachments.removeObjects).not.toHaveBeenCalled();
  });

  it('removes the returned receipt objects from storage', async () => {
    (personalApi.accounts.remove as jest.Mock).mockResolvedValue({
      transactionIds: ['e1', 'tr-out', 'tr-in'],
      attachmentKeys: ['u1/tr-out/r.jpg'],
    });

    await act(async () => {
      await usePersonalStore.getState().deleteAccount('cash');
    });

    expect(personalApi.attachments.removeObjects).toHaveBeenCalledWith(['u1/tr-out/r.jpg']);
  });

  it('does not fail the delete when receipt cleanup fails', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    (personalApi.accounts.remove as jest.Mock).mockResolvedValue({
      transactionIds: ['e1'],
      attachmentKeys: ['u1/e1/r.jpg'],
    });
    (personalApi.attachments.removeObjects as jest.Mock).mockRejectedValue(new Error('storage down'));

    await act(async () => {
      await usePersonalStore.getState().deleteAccount('cash');
    });

    expect(usePersonalStore.getState().accounts.map((a) => a.id)).toEqual(['bank']);
    errorSpy.mockRestore();
  });

  it('keeps the other account untouched on the legacy path (no ids returned)', async () => {
    (personalApi.accounts.remove as jest.Mock).mockResolvedValue({ transactionIds: [], attachmentKeys: [] });

    await act(async () => {
      await usePersonalStore.getState().deleteAccount('cash');
    });

    const state = usePersonalStore.getState();
    expect(state.transactions.map((t) => t.id)).toEqual(['tr-in', 's1']);
    expect(state.accountNet).toEqual({ bank: 1100 });
  });

  it('rolls everything back when the delete fails', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    (personalApi.accounts.remove as jest.Mock).mockRejectedValue(new Error('boom'));

    await expect(usePersonalStore.getState().deleteAccount('cash')).rejects.toThrow('boom');

    const state = usePersonalStore.getState();
    expect(state.accounts.map((a) => a.id)).toEqual(['cash', 'bank']);
    expect(state.transactions.map((t) => t.id).sort()).toEqual(['e1', 's1', 'tr-in', 'tr-out']);
    expect(state.accountNet).toEqual({ cash: -120, bank: 1100 });
    errorSpy.mockRestore();
  });

  it('re-checks balances once the write settles (legs outside the loaded window)', async () => {
    (personalApi.accounts.remove as jest.Mock).mockResolvedValue({
      transactionIds: ['e1', 'tr-out', 'tr-in', 'old-leg-not-loaded'],
      attachmentKeys: [],
    });

    await act(async () => {
      await usePersonalStore.getState().deleteAccount('cash');
    });
    (personalApi.accounts.netByAccount as jest.Mock).mockClear();
    await act(async () => {
      jest.runOnlyPendingTimers();
    });

    expect(personalApi.accounts.netByAccount).toHaveBeenCalled();
  });
});
