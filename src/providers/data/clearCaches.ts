/**
 * Sign-out cache wipe. Kept apart from storeCaches.ts so AuthProvider can use
 * it without importing hooks that import the providers barrel (a cycle).
 *
 * @module providers/data/clearCaches
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearAllPersistedCaches } from '@/shared/utils/persistedCache';
import { LEGACY_CATEGORY_STORAGE_KEYS } from '@/features/categories/stores/useCategoryStore';

/** Pre-shared-cache keys that held per-user data. */
export const LEGACY_CACHE_KEYS = ['munsi:accounts-cache:v1', ...LEGACY_CATEGORY_STORAGE_KEYS];

/**
 * Every store cache (`munsi:cache:*`) and the legacy per-user keys.
 * `exceptUserId` keeps the incoming user's cache on a direct account switch.
 */
export async function clearAllStoreCaches(exceptUserId?: string): Promise<void> {
  await clearAllPersistedCaches(exceptUserId);
  try {
    await AsyncStorage.multiRemove(LEGACY_CACHE_KEYS);
  } catch (error) {
    console.warn('[Cache] Legacy cache cleanup failed:', error);
  }
}
