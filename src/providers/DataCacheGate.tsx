/**
 * DataCacheGate — cache-first launch.
 *
 * For a signed-in user it hydrates every store from its persisted cache
 * (bounded by HYDRATE_TIMEOUT_MS) before the screens first render, so the
 * tabs paint last-known data instead of spinners; then it preloads every tab
 * in the background (stale-while-revalidate). Signed out, it renders straight
 * through.
 *
 * Rendering `null` for the few ms of hydration (AsyncStorage answers in
 * ~5–30 ms) avoids a spinner flash; the timeout caps a slow storage read so
 * the app never waits on it — late cache data is then simply not applied over
 * fresher state.
 *
 * @module providers/DataCacheGate
 */
import React, { useEffect, useState, type PropsWithChildren } from 'react';
import { useUserId } from './AuthProvider';
import { bindAllStoreCaches, preloadAllStores } from './data/storeCaches';
import { markPerf, sinceStart } from '@/shared/utils/perfMarks';

/** Upper bound on holding the first paint for the cache read. */
export const HYDRATE_TIMEOUT_MS = 300;

export function DataCacheGate({ children }: PropsWithChildren): React.ReactElement | null {
  const userId = useUserId();
  const [readyFor, setReadyFor] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    let stop: (() => void) | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    // Deferred one microtask: on a user switch AuthProvider (a parent, whose
    // effects run after this one) resets the stores in the same commit, and
    // that reset must not count as "fresh data" for the new user's binding.
    void Promise.resolve().then(async () => {
      if (cancelled) return;
      const caches = bindAllStoreCaches(userId);
      stop = caches.stop;
      const started = sinceStart();
      const timeout = new Promise<string[]>((resolve) => {
        timer = setTimeout(() => resolve([]), HYDRATE_TIMEOUT_MS);
      });
      const hydrated = await Promise.race([caches.hydrate(), timeout]);
      if (timer) clearTimeout(timer);
      if (cancelled) return;
      markPerf('cache:hydrated', {
        tookMs: sinceStart() - started,
        stores: hydrated.length > 0 ? hydrated.join('+') : 'none',
      });
      setReadyFor(userId);
      void preloadAllStores(userId);
    });

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      stop?.();
    };
  }, [userId]);

  if (!userId || readyFor === userId) return <>{children}</>;
  return null;
}

export default DataCacheGate;
