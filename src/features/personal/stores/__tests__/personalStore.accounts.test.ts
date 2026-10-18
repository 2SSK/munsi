/**
 * Personal Store — account actions: optimistic writes + the accounts cache.
 *
 * - Toggling Active must flip in the store synchronously (before the network
 *   write resolves) and roll back if the write fails.
 * - createAccount shows a pending row immediately, then swaps in the server row.
 * - The accounts list is mirrored to AsyncStorage so a cold start renders the
 *   last known list; a server fetch always wins over the cache.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  usePersonalStore,
  hydrateAccountsFromCache,
  ACCOUNTS_CACHE_KEY,
  isPendingAccount,
  flushAccountsCache,
} from '../personalStore';
import { personalApi } from '../../api';
import type { Account } from '@/types';

jest.mock('@/services/supabase/client', () => ({
  supabase: { auth: { getSession: jest.fn() } },
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { supabase } = require('@/services/supabase/client');

const session = (userId: string | null) => ({
  data: { session: userId ? { user: { id: userId } } : null },
  error: null,
});

jest.mock('../../api', () => ({
  personalApi: {
    transactions: { list: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn() },
    accounts: { list: jest.fn(), create: jest.fn(), update: jest.fn(), remove: jest.fn() },
    categories: { list: jest.fn(), create: jest.fn(), update: jest.fn(), remove: jest.fn() },
  },
}));

const cash: Account = { id: 'acc-1', name: 'Cash', type: 'cash', balance: 500, isActive: true };
const bank: Account = { id: 'acc-2', name: 'Bank', type: 'bank', balance: 2000, isActive: false };

/** A promise the test resolves/rejects by hand. */
function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}


describe('personalStore account actions', () => {
  beforeEach(async () => {
    usePersonalStore.getState().reset();
    jest.clearAllMocks();
    await AsyncStorage.clear();
    supabase.auth.getSession.mockResolvedValue(session('u1'));
    (personalApi.accounts.list as jest.Mock).mockImplementation(
      async () => usePersonalStore.getState().accounts
    );
  });

  describe('updateAccount (Active toggle)', () => {
    beforeEach(() => usePersonalStore.setState({ accounts: [cash, bank] }));

    it('flips isActive synchronously, before the write resolves', async () => {
      const write = deferred<Account>();
      (personalApi.accounts.update as jest.Mock).mockReturnValue(write.promise);

      const pending = usePersonalStore.getState().updateAccount('acc-1', { isActive: false });

      expect(usePersonalStore.getState().accounts[0].isActive).toBe(false);
      expect(personalApi.accounts.update).toHaveBeenCalledWith('acc-1', { isActive: false });

      write.resolve({ ...cash, isActive: false });
      await pending;
      expect(usePersonalStore.getState().accounts[0].isActive).toBe(false);
    });

    it('can re-enable an inactive account (inactive accounts stay in the store)', async () => {
      (personalApi.accounts.update as jest.Mock).mockResolvedValue({ ...bank, isActive: true });

      await usePersonalStore.getState().updateAccount('acc-2', { isActive: true });

      expect(usePersonalStore.getState().accounts.find((a) => a.id === 'acc-2')?.isActive).toBe(true);
    });

    it('rolls the toggle back when the write fails', async () => {
      (personalApi.accounts.update as jest.Mock).mockRejectedValue(new Error('Account "acc-1" not found'));

      await expect(
        usePersonalStore.getState().updateAccount('acc-1', { isActive: false })
      ).rejects.toThrow('not found');

      expect(usePersonalStore.getState().accounts[0].isActive).toBe(true);
    });
  });

  describe('fetchAccounts', () => {
    it('keeps inactive accounts (Settings lists all of them)', async () => {
      (personalApi.accounts.list as jest.Mock).mockResolvedValueOnce([cash, bank]);
      await usePersonalStore.getState().fetchAccounts();
      expect(usePersonalStore.getState().accounts).toEqual([cash, bank]);
    });

    it('does not blank the current list while refreshing', async () => {
      usePersonalStore.setState({ accounts: [cash] });
      const list = deferred<Account[]>();
      (personalApi.accounts.list as jest.Mock).mockReturnValueOnce(list.promise);

      const pending = usePersonalStore.getState().fetchAccounts();
      expect(usePersonalStore.getState().accounts).toEqual([cash]);

      list.resolve([cash, bank]);
      await pending;
      expect(usePersonalStore.getState().accounts).toEqual([cash, bank]);
    });
  });

  describe('createAccount', () => {
    it('shows a pending row immediately and swaps in the server row', async () => {
      const write = deferred<Account>();
      (personalApi.accounts.create as jest.Mock).mockReturnValue(write.promise);
      const created: Account = { id: 'acc-new', name: 'HDFC', type: 'bank', balance: 10, isActive: true };

      const pending = usePersonalStore.getState().createAccount({ name: 'HDFC', type: 'bank', balance: 10 });

      const optimistic = usePersonalStore.getState().accounts;
      expect(optimistic).toHaveLength(1);
      expect(optimistic[0].name).toBe('HDFC');
      expect(isPendingAccount(optimistic[0])).toBe(true);

      write.resolve(created);
      await expect(pending).resolves.toEqual(created);
      expect(usePersonalStore.getState().accounts).toEqual([created]);
    });

    it('removes the pending row when the write fails', async () => {
      (personalApi.accounts.create as jest.Mock).mockRejectedValue(new Error('boom'));
      await expect(
        usePersonalStore.getState().createAccount({ name: 'X', type: 'cash' })
      ).rejects.toThrow('boom');
      expect(usePersonalStore.getState().accounts).toEqual([]);
    });
  });

  describe('accounts cache', () => {
    it('mirrors the accounts list to AsyncStorage (excluding pending rows)', async () => {
      usePersonalStore.setState({
        accounts: [cash, { ...bank, id: 'temp_acc_1' }],
      });
      await flushAccountsCache();
      const raw = await AsyncStorage.getItem(ACCOUNTS_CACHE_KEY);
      expect(JSON.parse(raw ?? '{}')).toEqual({ userId: 'u1', accounts: [cash] });
    });

    it('hydrates an empty store from the cache', async () => {
      await AsyncStorage.setItem(ACCOUNTS_CACHE_KEY, JSON.stringify({ userId: 'u1', accounts: [cash, bank] }));
      await hydrateAccountsFromCache();
      expect(usePersonalStore.getState().accounts).toEqual([cash, bank]);
    });

    it("ignores another user's cache (shared device after sign-out)", async () => {
      await AsyncStorage.setItem(ACCOUNTS_CACHE_KEY, JSON.stringify({ userId: 'someone-else', accounts: [cash] }));
      await hydrateAccountsFromCache();
      expect(usePersonalStore.getState().accounts).toEqual([]);
    });

    it('does not resurrect cached accounts after the server answered', async () => {
      (personalApi.accounts.list as jest.Mock).mockResolvedValueOnce([]);
      await usePersonalStore.getState().fetchAccounts();
      await AsyncStorage.setItem(ACCOUNTS_CACHE_KEY, JSON.stringify({ userId: 'u1', accounts: [cash] }));
      await hydrateAccountsFromCache();
      expect(usePersonalStore.getState().accounts).toEqual([]);
    });

    it('never overwrites accounts that are already in the store', async () => {
      usePersonalStore.setState({ accounts: [cash] });
      await AsyncStorage.setItem(ACCOUNTS_CACHE_KEY, JSON.stringify({ userId: 'u1', accounts: [bank] }));
      await hydrateAccountsFromCache();
      expect(usePersonalStore.getState().accounts).toEqual([cash]);
    });

    it('ignores a corrupt cache', async () => {
      await AsyncStorage.setItem(ACCOUNTS_CACHE_KEY, '{not json');
      await hydrateAccountsFromCache();
      expect(usePersonalStore.getState().accounts).toEqual([]);
    });
  });
});
