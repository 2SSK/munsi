import { create } from 'zustand';
import { Category } from '../types';
import { createPersistedCache } from '@/shared/utils/persistedCache';

type CategoryState = {
  categories: Category[];
  set: (items: Category[]) => void;
  add: (item: Category) => void;
  update: (id: string, patch: Partial<Category>) => void;
  remove: (id: string) => void;
  replaceTempId: (tempId: string, realId: string) => void;
  reorder: (idsInOrder: string[]) => void;
};

/**
 * Category tree for the categories feature (Settings → Categories, business
 * detail, statements).
 *
 * Persistence is the shared per-user cache (`categoriesCache`, wired by the
 * DataCacheGate) rather than zustand `persist`: the old `munsi:categories`
 * key was not user-scoped, so a second account on the device briefly saw the
 * first one's tree. The legacy key is removed on sign-out.
 */
export const useCategoryStore = create<CategoryState>()((set) => ({
  categories: [],
  set: (items: Category[]) => set({ categories: items }),
  add: (item: Category) => set((s) => ({ categories: [...s.categories, item] })),
  update: (id: string, patch: Partial<Category>) =>
    set((s) => ({ categories: s.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
  remove: (id: string) => set((s) => ({ categories: s.categories.filter((c) => c.id !== id) })),
  replaceTempId: (tempId: string, realId: string) =>
    set((s) => ({ categories: s.categories.map((c) => (c.id === tempId ? { ...c, id: realId } : c)) })),
  reorder: (idsInOrder: string[]) =>
    set((s) => ({
      categories: idsInOrder
        .map((id, idx) => {
          const found = s.categories.find((c) => c.id === id);
          return found ? { ...found, position: idx } : null;
        })
        .filter(Boolean) as Category[],
    })),
}));

// ==========================================
// Persisted cache (stale-while-revalidate)
// ==========================================

/** Pre-cache persisted keys (zustand persist + storage wrapper), cleared on sign-out. */
export const LEGACY_CATEGORY_STORAGE_KEYS = ['munsi:categories', '@munsi_munsi:categories'];

export interface CategoriesCacheData {
  categories: Category[];
}

export const categoriesCache = createPersistedCache<CategoriesCacheData>({ name: 'categories', version: 1 });

export function selectCategoriesCache(state: CategoryState): CategoriesCacheData {
  return { categories: state.categories.filter((c) => !c.id.startsWith('temp-')) };
}

export function applyCategoriesCache(data: CategoriesCacheData): Partial<CategoryState> {
  return { categories: data.categories ?? [] };
}

export function watchCategoriesCache(state: CategoryState): unknown[] {
  return [state.categories];
}

export default useCategoryStore;
