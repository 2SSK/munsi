import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useApi } from '@/config';
import { Category } from '../types';
import { storage } from '@/services/storage/asyncStorage';

/**
 * Per-feature API lever (mirrors peopleStore.usePeopleApi): defaults to the
 * global useApi flag; flip to true to route the categories feature through
 * the real Supabase-backed api layer ahead of the Phase 3.4 cutover.
 */
export const useCategoriesApi = useApi;

type CategoryState = {
  categories: Category[];
  set: (items: Category[]) => void;
  add: (item: Category) => void;
  update: (id: string, patch: Partial<Category>) => void;
  remove: (id: string) => void;
  replaceTempId: (tempId: string, realId: string) => void;
  reorder: (idsInOrder: string[]) => void;
};

const STORAGE_KEY = 'munsi:categories';

export const useCategoryStore = create<CategoryState>()(
  persist(
    (set, get) => ({
      categories: [],
      set: (items: Category[]) => {
        set({ categories: items });
        storage.set(STORAGE_KEY, items).catch(() => {});
      },
      add: (item: Category) => set((s) => ({ categories: [...s.categories, item] })),
      update: (id: string, patch: Partial<Category>) =>
        set((s) => ({ categories: s.categories.map(c => (c.id === id ? { ...c, ...patch } : c)) })),
      remove: (id: string) => set((s) => ({ categories: s.categories.filter(c => c.id !== id) })),
      replaceTempId: (tempId: string, realId: string) =>
        set((s) => ({ categories: s.categories.map(c => (c.id === tempId ? { ...c, id: realId } : c)) })),
      reorder: (idsInOrder: string[]) =>
        set((s) => ({
          categories: idsInOrder
            .map((id, idx) => {
              const found = s.categories.find(c => c.id === id);
              return found ? { ...found, position: idx } : null;
            })
            .filter(Boolean) as Category[],
        })),
    }),
    {
      name: STORAGE_KEY,
      // provide AsyncStorage-like methods via storage wrapper
      storage: {
        getItem: async (name: string) => {
          const value = await storage.get(name).catch(() => null);
          return value ? JSON.stringify(value) : null;
        },
        setItem: async (name: string, value: string) => {
          try {
            const parsed = JSON.parse(value);
            await storage.set(name, parsed as any);
          } catch (_) {}
        },
        removeItem: async (name: string) => storage.remove(name).catch(() => {}),
      } as any,
    }
  )
);

export default useCategoryStore;
