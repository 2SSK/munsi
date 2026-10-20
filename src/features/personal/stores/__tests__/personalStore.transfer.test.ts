/**
 * Personal store — transfers are written and deleted as one unit, so a
 * failure can never leave a single orphan leg.
 */
import { act } from '@testing-library/react-native';
import { usePersonalStore } from '../personalStore';
import { personalApi } from '../../api';
import type { Transaction } from '@/types';

jest.mock('../../api', () => ({
  personalApi: {
    transactions: {
      list: jest.fn(),
      listRange: jest.fn(),
      createTransfer: jest.fn(),
      deleteTransfer: jest.fn(),
    },
    accounts: { list: jest.fn(), netByAccount: jest.fn() },
    categories: { list: jest.fn() },
    attachments: { removeForTransaction: jest.fn() },
  },
}));

const leg = (direction: 'out' | 'in', id: string, accountId: string): Transaction => ({
  id,
  description: 'ATM',
  amount: 2000,
  type: 'transfer',
  transferDirection: direction,
  transferId: 'tid-1',
  category: '',
  accountId,
  account: accountId,
  date: '2026-02-17',
});

const input = {
  transferId: 'tid-1',
  fromAccountId: 'bank',
  toAccountId: 'cash',
  amount: 2000,
  description: 'ATM',
  date: '2026-02-17',
};

describe('personalStore transfers', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    usePersonalStore.getState().reset();
    usePersonalStore.setState({ accountNet: { bank: 0, cash: 0 } });
    (personalApi.accounts.netByAccount as jest.Mock).mockResolvedValue({ bank: -2000, cash: 2000 });
    (personalApi.attachments.removeForTransaction as jest.Mock).mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows both legs at once and swaps in the server rows', async () => {
    const server = [leg('out', 't-out', 'bank'), leg('in', 't-in', 'cash')];
    (personalApi.transactions.createTransfer as jest.Mock).mockResolvedValue(server);

    let pending!: Promise<unknown>;
    act(() => {
      pending = usePersonalStore.getState().createTransfer(input);
    });
    const optimistic = usePersonalStore.getState();
    expect(optimistic.transactions).toHaveLength(2);
    expect(optimistic.accountNet).toEqual({ bank: -2000, cash: 2000 });

    await act(async () => {
      await pending;
    });
    const state = usePersonalStore.getState();
    expect(state.transactions.map((t) => t.id).sort()).toEqual(['t-in', 't-out']);
    expect(state.accountNet).toEqual({ bank: -2000, cash: 2000 });
    expect(personalApi.transactions.createTransfer).toHaveBeenCalledTimes(1);
  });

  it('rolls back both legs when the save fails', async () => {
    (personalApi.transactions.createTransfer as jest.Mock).mockRejectedValue(new Error('offline'));

    await act(async () => {
      await expect(usePersonalStore.getState().createTransfer(input)).rejects.toThrow('offline');
    });
    const state = usePersonalStore.getState();
    expect(state.transactions).toHaveLength(0);
    expect(state.accountNet).toEqual({ bank: 0, cash: 0 });
  });

  it('deletes both legs together and restores them on failure', async () => {
    const legs = [leg('out', 't-out', 'bank'), leg('in', 't-in', 'cash')];
    usePersonalStore.setState({ transactions: legs, accountNet: { bank: -2000, cash: 2000 } });
    (personalApi.transactions.deleteTransfer as jest.Mock).mockRejectedValueOnce(new Error('offline'));

    await act(async () => {
      await expect(usePersonalStore.getState().deleteTransfer('tid-1')).rejects.toThrow('offline');
    });
    expect(usePersonalStore.getState().transactions).toHaveLength(2);
    expect(usePersonalStore.getState().accountNet).toEqual({ bank: -2000, cash: 2000 });

    (personalApi.transactions.deleteTransfer as jest.Mock).mockResolvedValueOnce(['t-out', 't-in']);
    await act(async () => {
      await usePersonalStore.getState().deleteTransfer('tid-1');
    });
    expect(usePersonalStore.getState().transactions).toHaveLength(0);
    expect(usePersonalStore.getState().accountNet).toEqual({ bank: 0, cash: 0 });
    expect(personalApi.attachments.removeForTransaction).toHaveBeenCalledTimes(2);
  });
});
