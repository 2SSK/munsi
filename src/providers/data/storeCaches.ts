/**
 * Store caches + launch preload — the composition root for "data in
 * milliseconds".
 *
 * Providers already compose every feature store (AuthProvider resets them on
 * sign-out), so the cross-feature wiring lives here rather than in a feature:
 *
 * - `bindAllStoreCaches(userId)` binds each store's data slices to its
 *   per-user persisted cache and can hydrate them all at once;
 * - `preloadAllStores(userId)` warms every tab in parallel (each store
 *   de-duplicates in-flight requests, so screens mounting meanwhile join it);
 * - `clearAllStoreCaches()` (./clearCaches) is what sign-out calls.
 *
 * @module providers/data/storeCaches
 */
import { bindStoreCache, type StoreCacheBinding } from '@/shared/utils/persistedCache';
import { notePerfSource, markPerf, sinceStart } from '@/shared/utils/perfMarks';
import {
  usePersonalStore,
  personalCache,
  selectPersonalCache,
  applyPersonalCache,
  watchPersonalCache,
} from '@/features/personal/stores/personalStore';
import {
  usePeopleStore,
  peopleCache,
  selectPeopleCache,
  applyPeopleCache,
  watchPeopleCache,
} from '@/features/people/stores/peopleStore';
import {
  useBusinessStore,
  businessCache,
  selectBusinessCache,
  applyBusinessCache,
  watchBusinessCache,
} from '@/features/business/stores/businessStore';
import useCategoryStore, {
  categoriesCache,
  selectCategoriesCache,
  applyCategoriesCache,
  watchCategoriesCache,
} from '@/features/categories/stores/useCategoryStore';
import { loadCategories } from '@/features/categories/hooks/useCategories';

export interface AllStoreCaches {
  /** Hydrate every store; resolves with the names hydrated from cache. */
  hydrate(): Promise<string[]>;
  /** Stop mirroring (on sign-out / user switch). */
  stop(): void;
}

export function bindAllStoreCaches(userId: string): AllStoreCaches {
  const bindings: Array<[string, StoreCacheBinding]> = [
    [
      'personal',
      bindStoreCache(usePersonalStore, personalCache, {
        userId,
        select: selectPersonalCache,
        apply: applyPersonalCache,
        watch: watchPersonalCache,
      }),
    ],
    [
      'people',
      bindStoreCache(usePeopleStore, peopleCache, {
        userId,
        select: selectPeopleCache,
        apply: applyPeopleCache,
        watch: watchPeopleCache,
      }),
    ],
    [
      'business',
      bindStoreCache(useBusinessStore, businessCache, {
        userId,
        select: selectBusinessCache,
        apply: applyBusinessCache,
        watch: watchBusinessCache,
      }),
    ],
    [
      'categories',
      bindStoreCache(useCategoryStore, categoriesCache, {
        userId,
        select: selectCategoriesCache,
        apply: applyCategoriesCache,
        watch: watchCategoriesCache,
      }),
    ],
  ];

  return {
    async hydrate() {
      const results = await Promise.all(
        bindings.map(async ([name, binding]) => ((await binding.hydrate()) ? name : null))
      );
      const hydrated = results.filter((name): name is string => name !== null);
      for (const name of hydrated) notePerfSource(name, 'cache');
      return hydrated;
    },
    stop() {
      for (const [, binding] of bindings) binding.stop();
    },
  };
}

/**
 * Warm every tab's store once, in parallel. Failures are recorded in each
 * store's `error` and never reject this promise.
 */
export async function preloadAllStores(userId: string): Promise<void> {
  const started = sinceStart();
  await Promise.allSettled([
    usePersonalStore.getState().fetchAll(),
    usePeopleStore.getState().fetchPeople(),
    useBusinessStore.getState().fetchAll(),
    loadCategories(userId),
  ]);
  markPerf('preload:done', { tookMs: sinceStart() - started });
}

export { clearAllStoreCaches } from './clearCaches';
