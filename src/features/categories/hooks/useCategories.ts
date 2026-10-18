import { useCallback, useEffect, useState } from 'react';
import useCategoryStore from '../stores/useCategoryStore';
import { categoriesApi } from '../api';
import { Category, CategoryTreeNode } from '../types';
import { useUserId } from '@/providers';

/**
 * Fetch the category tree into the store. Concurrent callers (preload, every
 * mounted useCategories) share one request (see apiCategoryService.list).
 * Exported for the launch preload.
 */
export async function loadCategories(userId: string): Promise<void> {
  const data = await categoriesApi.list(userId);
  useCategoryStore.getState().set(data);
}

export function useCategories() {
  const userId = useUserId();

  const categories = useCategoryStore((s) => s.categories);
  const addLocal = useCategoryStore((s) => s.add);
  const updateLocal = useCategoryStore((s) => s.update);
  const removeLocal = useCategoryStore((s) => s.remove);
  const reorderLocal = useCategoryStore((s) => s.reorder);

  const [isLoading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    if (!userId) return;
    // Spinner only when nothing is cached yet; otherwise refresh quietly.
    setLoading(useCategoryStore.getState().categories.length === 0);
    setError(null);
    try {
      await loadCategories(userId);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [userId]);

  // NOTE: categories realtime (the deleted useRealtimeCategories no-op) is
  // intentionally absent — a subscription would have to live outside the
  // api-layer seam and violate the mock-mode no-network rule. If desired,
  // reintroduce it through the seam (see ROADMAP Phase 3.5a acceptance).

  useEffect(() => {
    fetch();
  }, [fetch]);

  const create = useCallback(async (payload: Partial<Category>) => {
    if (!userId) throw new Error('Not authenticated');
    // optimistic local add with temp id
    const tempId = `temp-${Date.now()}`;
    const temp: Category = { id: tempId, name: payload.name ?? 'New', user_id: userId, parent_id: payload.parent_id ?? null, icon: payload.icon ?? null, color: payload.color ?? null, position: payload.position ?? null } as Category;
    addLocal(temp);
    try {
      const created = await categoriesApi.create(userId, {
        name: payload.name ?? 'New',
        parent_id: payload.parent_id ?? null,
        icon: payload.icon ?? null,
        color: payload.color ?? null,
      });
      // replace temp id
      useCategoryStore.getState().replaceTempId(tempId, created.id);
      return created;
    } catch (err) {
      // rollback
      removeLocal(tempId);
      throw err;
    }
  }, [userId, addLocal, removeLocal]);

  const update = useCallback(async (id: string, patch: Partial<Category>) => {
    updateLocal(id, patch);
    try {
      return await categoriesApi.update(id, patch);
    } catch (err) {
      throw err;
    }
  }, [updateLocal]);

  const remove = useCallback(async (id: string) => {
    removeLocal(id);
    try {
      await categoriesApi.remove(id);
    } catch (err) {
      throw err;
    }
  }, [removeLocal]);

  const reorder = useCallback(async (idsInOrder: string[]) => {
    reorderLocal(idsInOrder);
    try {
      const updates = idsInOrder.map((id, idx) => ({ id, position: idx }));
      await categoriesApi.reorder(updates);
    } catch (err) {
      throw err;
    }
  }, [reorderLocal]);

  const tree: CategoryTreeNode[] = [];
  const map = new Map<string, Category & { children?: Category[] }>();
  categories.forEach((c) => map.set(c.id, { ...c, children: [] }));
  map.forEach((node) => {
    if (node.parent_id) {
      const parent = map.get(node.parent_id);
      if (parent) parent.children!.push(node);
      else tree.push(node);
    } else {
      tree.push(node);
    }
  });

  return {
    categories,
    tree,
    isLoading,
    error,
    refetch: fetch,
    create,
    update,
    remove,
    reorder,
  } as const;
}

export default useCategories;
