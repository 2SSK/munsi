/**
 * Cache-first launch, end to end at the store level (no UI):
 * - hydrating all stores from the per-user caches;
 * - the launch preload costs one request per dataset even while screens
 *   mount and ask for the same data;
 * - a jsdom/Jest timing benchmark: cached first data vs network first data
 *   (network modelled with a fixed latency). Numbers are printed with a
 *   `[perf-bench]` prefix and recorded in docs/performance.md.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Transaction, Account, Person } from '@/types';
import { bindAllStoreCaches, preloadAllStores } from '../data/storeCaches';
import { clearAllStoreCaches } from '../data/clearCaches';
import { usePersonalStore, personalCache, selectPersonalCache } from '@/features/personal/stores/personalStore';
import { usePeopleStore } from '@/features/people/stores/peopleStore';
import { useBusinessStore } from '@/features/business/stores/businessStore';
import useCategoryStore from '@/features/categories/stores/useCategoryStore';
import { personalApi } from '@/features/personal/api';
import { peopleApi } from '@/features/people/api/peopleApi';
import { businessApi } from '@/features/business/api';
import { categoriesApi } from '@/features/categories/api';
import { addMonths, headWindowStart, monthKeyOf } from '@/features/personal/utils/transactionWindow';

/** Simulated round trip for one request (a typical mobile RTT to Supabase). */
const RTT_MS = 150;
const later = <T,>(value: T) => new Promise<T>((r) => setTimeout(() => r(value), RTT_MS));

jest.mock('@/features/personal/api', () => ({
  personalApi: {
    transactions: { listRange: jest.fn(), list: jest.fn() },
    accounts: { list: jest.fn(), netByAccount: jest.fn() },
    categories: { list: jest.fn() },
  },
}));
jest.mock('@/features/people/api/peopleApi', () => ({
  peopleApi: { list: jest.fn(), netByPerson: jest.fn(), getTransactions: jest.fn() },
}));
jest.mock('@/features/business/api', () => ({
  businessApi: { businesses: { list: jest.fn() }, transactions: { list: jest.fn() } },
}));
jest.mock('@/features/categories/api', () => ({
  categoriesApi: { list: jest.fn() },
}));
jest.mock('@/providers', () => ({ useUserId: () => 'u1' }));

/** Rows spread over the current and previous month (inside the cache window). */
const THIS_MONTH = monthKeyOf(new Date());
const LAST_MONTH = addMonths(THIS_MONTH, -1);
const makeTransactions = (n: number): Transaction[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `t${i}`,
    date: `${i % 2 ? LAST_MONTH : THIS_MONTH}-${String(1 + (i % 28)).padStart(2, '0')}`,
    amount: 10 + i,
    type: i % 5 === 0 ? 'income' : 'expense',
    category: `c${i % 12}`,
    description: `Transaction number ${i} at some merchant`,
    accountId: `a${i % 3}`,
    account: `Account ${i % 3}`,
  }));
const accounts: Account[] = [0, 1, 2].map((i) => ({ id: `a${i}`, name: `Account ${i}`, type: 'bank', balance: 100 }));
const people: Person[] = [{ id: 'p1', name: 'Asha', balance: 0, transactionCount: 0 }];

function mockNetwork(rows: Transaction[]) {
  (personalApi.transactions.listRange as jest.Mock).mockImplementation(() => later(rows));
  (personalApi.accounts.list as jest.Mock).mockImplementation(() => later(accounts));
  (personalApi.accounts.netByAccount as jest.Mock).mockImplementation(() => later({ a0: -50 }));
  (personalApi.categories.list as jest.Mock).mockImplementation(() => later([]));
  (peopleApi.list as jest.Mock).mockImplementation(() => later(people));
  (peopleApi.netByPerson as jest.Mock).mockImplementation(() => later({ p1: 20 }));
  (businessApi.businesses.list as jest.Mock).mockImplementation(() => later([]));
  (businessApi.transactions.list as jest.Mock).mockImplementation(() => later([]));
  (categoriesApi.list as jest.Mock).mockImplementation(() => later([]));
}

const requestCount = () =>
  [
    personalApi.transactions.listRange,
    personalApi.transactions.list,
    personalApi.accounts.list,
    personalApi.accounts.netByAccount,
    personalApi.categories.list,
    peopleApi.list,
    peopleApi.netByPerson,
    businessApi.businesses.list,
    businessApi.transactions.list,
    categoriesApi.list,
  ].reduce((sum, fn) => sum + (fn as jest.Mock).mock.calls.length, 0);

function resetAll() {
  usePersonalStore.getState().reset();
  usePeopleStore.getState().reset();
  useBusinessStore.getState().reset();
  useCategoryStore.getState().set([]);
}

beforeEach(async () => {
  jest.clearAllMocks();
  resetAll();
  await AsyncStorage.clear();
});

describe('bindAllStoreCaches', () => {
  it('hydrates every store that has a cache for the user', async () => {
    const seeded = { ...usePersonalStore.getState(), transactions: makeTransactions(3), accounts, loadedFrom: headWindowStart() };
    await personalCache.writeNow('u1', selectPersonalCache(seeded));

    const caches = bindAllStoreCaches('u1');
    await expect(caches.hydrate()).resolves.toEqual(['personal']);
    expect(usePersonalStore.getState().accounts).toEqual(accounts);
    expect(usePersonalStore.getState().loadedFrom).toBe(headWindowStart());
    expect(usePersonalStore.getState().transactions).toHaveLength(3);
    caches.stop();
  });

  it('writes store changes back (debounced) and clearAllStoreCaches wipes them', async () => {
    const caches = bindAllStoreCaches('u1');
    await caches.hydrate();
    usePeopleStore.setState({ people });
    caches.stop();
    await new Promise((r) => setTimeout(r, 350));

    const keys = await AsyncStorage.getAllKeys();
    expect(keys).toContain('munsi:cache:people:v1:u1');

    await clearAllStoreCaches();
    expect((await AsyncStorage.getAllKeys()).filter((k) => k.startsWith('munsi:cache:'))).toEqual([]);
  });
});

describe('preloadAllStores', () => {
  it('warms every tab once, and screens mounting meanwhile join the same requests', async () => {
    mockNetwork(makeTransactions(5));

    await Promise.all([
      preloadAllStores('u1'),
      // what the tabs fire on mount while the preload is in flight
      usePersonalStore.getState().fetchAll(),
      usePeopleStore.getState().fetchPeople(),
      useBusinessStore.getState().fetchAll(),
    ]);

    // personal: window + accounts + categories + balances; people: list + net;
    // business: sources + transactions; categories tree: 1.
    expect(requestCount()).toBe(9);
    expect(personalApi.transactions.list).not.toHaveBeenCalled();
    expect(usePeopleStore.getState().netByPerson).toEqual({ p1: 20 });
  });
});

describe('[perf-bench] time to first personal data', () => {
  const now = () => performance.now();

  it.each([300, 2000])('cache vs network with %i cached transactions', async (rows) => {
    const txns = makeTransactions(rows);

    // Network-only launch: first data = the window request resolving.
    mockNetwork(txns);
    let t0 = now();
    await usePersonalStore.getState().fetchAll();
    const networkMs = now() - t0;
    expect(usePersonalStore.getState().transactions).toHaveLength(rows);

    // Persist what that launch produced, then simulate a fresh start.
    await personalCache.writeNow('u1', selectPersonalCache(usePersonalStore.getState()));
    const bytes = ((await AsyncStorage.getItem(personalCache.keyFor('u1'))) ?? '').length;
    resetAll();

    t0 = now();
    const caches = bindAllStoreCaches('u1');
    await caches.hydrate();
    const cacheMs = now() - t0;
    caches.stop();
    expect(usePersonalStore.getState().transactions).toHaveLength(rows);

    console.info(
      `[perf-bench] rows=${rows} cacheBytes=${bytes} cachedFirstData=${cacheMs.toFixed(1)}ms ` +
        `networkFirstData=${networkMs.toFixed(1)}ms (RTT ${RTT_MS}ms, parallel requests)`
    );
    // Generous bound so CI noise never flakes; typical is single-digit ms.
    expect(cacheMs).toBeLessThan(networkMs);
  });
});
