/**
 * Persisted store cache (stale-while-revalidate).
 *
 * One small primitive for "show the last known data instantly, refresh in the
 * background". Each cache is:
 *
 * - **per user**: the AsyncStorage key embeds the user id
 *   (`munsi:cache:<name>:v<version>:<userId>`) and the envelope repeats it, so a
 *   shared device never shows the previous user's data;
 * - **versioned**: bump `version` whenever the cached shape changes and old
 *   entries are simply ignored (and cleared on sign-out);
 * - **debounced**: `write()` coalesces bursts (optimistic write + server
 *   confirmation + list refresh) into one `setItem` with the latest value.
 *
 * `bindStoreCache` wires a zustand store to a cache: `hydrate()` applies the
 * cached slice once (unless real data already landed), and every change of the
 * watched data slices — never loading/error flags — schedules a write.
 *
 * @module shared/utils/persistedCache
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export const PERSISTED_CACHE_PREFIX = 'munsi:cache:';

const DEFAULT_DEBOUNCE_MS = 300;

interface Envelope<T> {
  v: number;
  userId: string;
  savedAt: number;
  data: T;
}

export interface PersistedCacheOptions {
  /** Short stable name, e.g. `personal`. */
  name: string;
  /** Schema version of the cached shape. */
  version: number;
  /** Write coalescing window (default 300 ms). */
  debounceMs?: number;
}

export interface PersistedCache<T> {
  /** AsyncStorage key for a user (exposed for tests/diagnostics). */
  keyFor(userId: string): string;
  /** Cached data for `userId`, or null (missing, other version/user, corrupt). */
  read(userId: string): Promise<T | null>;
  /** Debounced write; the latest value within the window wins. */
  write(userId: string, data: T): void;
  /** Immediate write (cancels a pending debounced one). */
  writeNow(userId: string, data: T): Promise<void>;
  /** Run a pending debounced write now; resolves when storage settled. */
  flush(): Promise<void>;
  /**
   * Cancel pending writes and remove this cache's entries for every user
   * (or every user except `exceptUserId`).
   */
  clear(exceptUserId?: string): Promise<void>;
}

/** Every cache created in this JS context, so sign-out can cancel pending writes. */
const registry = new Set<PersistedCache<unknown>>();

export function createPersistedCache<T>(options: PersistedCacheOptions): PersistedCache<T> {
  const { name, version } = options;
  const debounceMs = options.debounceMs ?? DEFAULT_DEBOUNCE_MS;
  const namePrefix = `${PERSISTED_CACHE_PREFIX}${name}:`;
  const keyFor = (userId: string) => `${namePrefix}v${version}:${userId}`;

  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: { userId: string; data: T } | null = null;
  // Serialises storage operations so an older write can never land last.
  let chain: Promise<void> = Promise.resolve();

  const enqueue = (op: () => Promise<void>): Promise<void> => {
    chain = chain.then(op).catch((error: unknown) => {
      console.warn(`[Cache] ${name} storage operation failed:`, error);
    });
    return chain;
  };

  const persist = (userId: string, data: T): Promise<void> =>
    enqueue(async () => {
      const envelope: Envelope<T> = { v: version, userId, savedAt: Date.now(), data };
      await AsyncStorage.setItem(keyFor(userId), JSON.stringify(envelope));
    });

  const cancelPending = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    pending = null;
  };

  const runPending = (): Promise<void> => {
    if (timer) clearTimeout(timer);
    timer = null;
    const next = pending;
    pending = null;
    return next ? persist(next.userId, next.data) : chain;
  };

  const cache: PersistedCache<T> = {
    keyFor,

    async read(userId) {
      try {
        const raw = await AsyncStorage.getItem(keyFor(userId));
        if (!raw) return null;
        const parsed = JSON.parse(raw) as Partial<Envelope<T>>;
        if (parsed?.v !== version || parsed.userId !== userId || parsed.data == null) return null;
        return parsed.data as T;
      } catch (error) {
        console.warn(`[Cache] ${name} read failed:`, error);
        return null;
      }
    },

    write(userId, data) {
      pending = { userId, data };
      if (debounceMs <= 0) {
        void runPending();
        return;
      }
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void runPending(), debounceMs);
    },

    writeNow(userId, data) {
      cancelPending();
      return persist(userId, data);
    },

    flush() {
      return runPending();
    },

    clear(exceptUserId) {
      if (!exceptUserId || pending?.userId !== exceptUserId) cancelPending();
      return enqueue(async () => {
        const keys = await AsyncStorage.getAllKeys();
        const mine = keys.filter(
          (k) => k.startsWith(namePrefix) && !(exceptUserId && k.endsWith(`:${exceptUserId}`))
        );
        if (mine.length > 0) await AsyncStorage.multiRemove(mine);
      });
    },
  };

  registry.add(cache as PersistedCache<unknown>);
  return cache;
}

/**
 * Sign-out: cancel every pending write and remove every `munsi:cache:` entry
 * (all users, all versions). Device preferences live under other keys.
 * `exceptUserId` keeps one user's entries (a direct account switch: the
 * incoming user's cache is theirs to keep).
 */
export async function clearAllPersistedCaches(exceptUserId?: string): Promise<void> {
  await Promise.all([...registry].map((cache) => cache.clear(exceptUserId)));
  try {
    const keys = await AsyncStorage.getAllKeys();
    const stale = keys.filter(
      (k) => k.startsWith(PERSISTED_CACHE_PREFIX) && !(exceptUserId && k.endsWith(`:${exceptUserId}`))
    );
    if (stale.length > 0) await AsyncStorage.multiRemove(stale);
  } catch (error) {
    console.warn('[Cache] clearAllPersistedCaches failed:', error);
  }
}

/** The subset of a zustand store the binder needs (vanilla or hook store). */
export interface StoreLike<S> {
  getState(): S;
  setState(partial: Partial<S>): void;
  subscribe(listener: (state: S, prev: S) => void): () => void;
}

export interface BindStoreCacheOptions<S, T> {
  userId: string;
  /** Extract the persisted data slice (drop flags, pending/temp rows, …). */
  select: (state: S) => T;
  /** Turn cached data back into a state patch. */
  apply: (data: T) => Partial<S>;
  /**
   * References whose change means "data changed". Defaults to the state keys
   * that `apply` writes, so loading/error flags never trigger a write.
   */
  watch?: (state: S) => unknown[];
}

export interface StoreCacheBinding {
  /** Apply the cached slice once; true when the store was hydrated from it. */
  hydrate(): Promise<boolean>;
  /** Stop mirroring changes (pending debounced write still lands; use flush). */
  stop(): void;
}

function sameRefs(a: unknown[], b: unknown[]): boolean {
  return a.length === b.length && a.every((value, i) => Object.is(value, b[i]));
}

export function bindStoreCache<S, T>(
  store: StoreLike<S>,
  cache: PersistedCache<T>,
  options: BindStoreCacheOptions<S, T>
): StoreCacheBinding {
  const { userId, select, apply } = options;
  const watch =
    options.watch ??
    (() => {
      const keys = Object.keys(apply(select(store.getState()))) as (keyof S)[];
      return (state: S) => keys.map((k) => state[k]);
    })();

  let stopped = false;
  let applying = false;
  // Set when the watched data changes before hydration completes: the store
  // then holds something newer than the cache (a server answer, a write).
  let changedSinceBind = false;
  let last = watch(store.getState());

  const unsubscribe = store.subscribe((state) => {
    const next = watch(state);
    if (sameRefs(next, last)) return;
    last = next;
    if (applying) return;
    changedSinceBind = true;
    if (!stopped) cache.write(userId, select(state));
  });

  return {
    async hydrate() {
      const data = await cache.read(userId);
      if (!data || stopped || changedSinceBind) return false;
      applying = true;
      try {
        store.setState(apply(data));
      } finally {
        applying = false;
      }
      return true;
    },
    stop() {
      stopped = true;
      unsubscribe();
    },
  };
}
