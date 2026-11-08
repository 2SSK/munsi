/**
 * persistedCache — per-user, versioned, debounced AsyncStorage cache plus the
 * zustand binder that hydrates a store from it and mirrors data slices back.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createStore } from 'zustand/vanilla';
import {
  createPersistedCache,
  bindStoreCache,
  clearAllPersistedCaches,
  PERSISTED_CACHE_PREFIX,
} from '../persistedCache';

interface Data {
  items: string[];
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.useRealTimers();
});

describe('createPersistedCache', () => {
  it('round-trips data for the same user', async () => {
    const cache = createPersistedCache<Data>({ name: 't', version: 1, debounceMs: 0 });
    await cache.writeNow('u1', { items: ['a'] });
    await expect(cache.read('u1')).resolves.toEqual({ items: ['a'] });
  });

  it('keys by user: another user never reads it', async () => {
    const cache = createPersistedCache<Data>({ name: 't', version: 1 });
    await cache.writeNow('u1', { items: ['a'] });
    await expect(cache.read('u2')).resolves.toBeNull();
  });

  it('ignores an envelope from an older schema version', async () => {
    const v1 = createPersistedCache<Data>({ name: 't', version: 1 });
    await v1.writeNow('u1', { items: ['a'] });
    const v2 = createPersistedCache<Data>({ name: 't', version: 2 });
    await expect(v2.read('u1')).resolves.toBeNull();
  });

  it('ignores an envelope whose embedded user id does not match the key', async () => {
    const cache = createPersistedCache<Data>({ name: 't', version: 1 });
    await AsyncStorage.setItem(
      cache.keyFor('u1'),
      JSON.stringify({ v: 1, userId: 'u2', savedAt: 1, data: { items: ['x'] } })
    );
    await expect(cache.read('u1')).resolves.toBeNull();
  });

  it('returns null for corrupt JSON instead of throwing', async () => {
    const cache = createPersistedCache<Data>({ name: 't', version: 1 });
    await AsyncStorage.setItem(cache.keyFor('u1'), '{nope');
    await expect(cache.read('u1')).resolves.toBeNull();
  });

  it('debounces writes and persists only the latest value', async () => {
    jest.useFakeTimers();
    // The official mock's setItem is already a jest.fn — count calls on it
    // (spyOn + mockRestore would strip its implementation for later tests).
    const setItem = AsyncStorage.setItem as jest.Mock;
    const before = setItem.mock.calls.length;
    const cache = createPersistedCache<Data>({ name: 'd', version: 1, debounceMs: 300 });
    cache.write('u1', { items: ['1'] });
    cache.write('u1', { items: ['2'] });
    cache.write('u1', { items: ['3'] });
    expect(setItem.mock.calls.length).toBe(before);
    jest.advanceTimersByTime(300);
    jest.useRealTimers();
    await cache.flush();
    expect(setItem.mock.calls.length).toBe(before + 1);
    await expect(cache.read('u1')).resolves.toEqual({ items: ['3'] });
  });

  it('flush() writes a pending debounced value immediately', async () => {
    const cache = createPersistedCache<Data>({ name: 'f', version: 1, debounceMs: 10_000 });
    cache.write('u1', { items: ['now'] });
    await cache.flush();
    await expect(cache.read('u1')).resolves.toEqual({ items: ['now'] });
  });

  it('clear() cancels a pending write and removes every user entry', async () => {
    const cache = createPersistedCache<Data>({ name: 'c', version: 1, debounceMs: 10_000 });
    await cache.writeNow('u1', { items: ['a'] });
    await cache.writeNow('u2', { items: ['b'] });
    cache.write('u1', { items: ['pending'] });
    await cache.clear();
    await cache.flush();
    await expect(cache.read('u1')).resolves.toBeNull();
    await expect(cache.read('u2')).resolves.toBeNull();
  });
});

describe('clearAllPersistedCaches', () => {
  it('removes every cache entry and leaves unrelated keys alone', async () => {
    const a = createPersistedCache<Data>({ name: 'a', version: 1 });
    const b = createPersistedCache<Data>({ name: 'b', version: 3 });
    await a.writeNow('u1', { items: ['a'] });
    await b.writeNow('u1', { items: ['b'] });
    await AsyncStorage.setItem('munsi:theme', 'dark');
    b.write('u1', { items: ['pending'] });

    await clearAllPersistedCaches();
    await b.flush();

    const keys = await AsyncStorage.getAllKeys();
    expect(keys.filter((k) => k.startsWith(PERSISTED_CACHE_PREFIX))).toEqual([]);
    expect(await AsyncStorage.getItem('munsi:theme')).toBe('dark');
  });
});

describe('clearAllPersistedCaches(exceptUserId)', () => {
  it("keeps the incoming user's entries on a direct account switch", async () => {
    const a = createPersistedCache<Data>({ name: 'sw', version: 1 });
    await a.writeNow('old', { items: ['o'] });
    await a.writeNow('new', { items: ['n'] });
    await clearAllPersistedCaches('new');
    await expect(a.read('old')).resolves.toBeNull();
    await expect(a.read('new')).resolves.toEqual({ items: ['n'] });
  });
});

describe('bindStoreCache', () => {
  interface S {
    items: string[];
    isLoading: boolean;
  }
  const makeStore = (items: string[] = []) =>
    createStore<S>()(() => ({ items, isLoading: false }));
  const select = (s: S): Data => ({ items: s.items.filter((i) => !i.startsWith('temp')) });
  const apply = (data: Data): Partial<S> => ({ items: data.items });

  it('hydrates the store from the cache and reports it', async () => {
    const cache = createPersistedCache<Data>({ name: 'b1', version: 1, debounceMs: 0 });
    await cache.writeNow('u1', { items: ['cached'] });
    const store = makeStore();
    const binding = bindStoreCache(store, cache, { userId: 'u1', select, apply });
    await expect(binding.hydrate()).resolves.toBe(true);
    expect(store.getState().items).toEqual(['cached']);
    binding.stop();
  });

  it('does not overwrite data that landed before hydration finished', async () => {
    const cache = createPersistedCache<Data>({ name: 'b2', version: 1, debounceMs: 0 });
    await cache.writeNow('u1', { items: ['stale'] });
    const store = makeStore();
    const binding = bindStoreCache(store, cache, { userId: 'u1', select, apply });
    const hydrating = binding.hydrate();
    store.setState({ items: [] }); // e.g. the server answered "empty" first
    await expect(hydrating).resolves.toBe(false);
    expect(store.getState().items).toEqual([]);
    binding.stop();
  });

  it('mirrors data-slice changes (not flag changes) back to the cache', async () => {
    const cache = createPersistedCache<Data>({ name: 'b3', version: 1, debounceMs: 0 });
    const write = jest.spyOn(cache, 'write');
    const store = makeStore();
    const binding = bindStoreCache(store, cache, { userId: 'u1', select, apply });
    await binding.hydrate();

    store.setState({ isLoading: true });
    expect(write).not.toHaveBeenCalled();

    store.setState({ items: ['a', 'temp_1'] });
    expect(write).toHaveBeenCalledWith('u1', { items: ['a'] });
    binding.stop();
    store.setState({ items: ['b'] });
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('skips writes while equal slices are produced (custom keys)', async () => {
    const cache = createPersistedCache<Data>({ name: 'b4', version: 1, debounceMs: 0 });
    const write = jest.spyOn(cache, 'write');
    const store = makeStore(['x']);
    const binding = bindStoreCache(store, cache, {
      userId: 'u1',
      select,
      apply,
      watch: (s) => [s.items],
    });
    store.setState({ isLoading: true });
    store.setState({ isLoading: false });
    expect(write).not.toHaveBeenCalled();
    binding.stop();
  });
});
