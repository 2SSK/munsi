/**
 * API Category Service
 *
 * Real Supabase-backed implementation of ICategoryService.
 *
 * Semantics locked from the DB schema (see PHASE3.md):
 * - categories is a hierarchy: system defaults have user_id IS NULL and are
 *   READABLE by every authenticated user (RLS) but writable by nobody.
 * - Deletes are SOFT (deleted_at = now()) — transactions reference
 *   category_id with ON DELETE SET NULL, but soft-deleting preserves the
 *   hierarchy and the app's sync-friendly design.
 * - Deleting a category reparents its children to null first, so grandchild
 *   categories stay usable.
 *
 * NOTE: the categories FEATURE (src/features/categories) keeps talking to its
 * own service (features/categories/services/categoryService.ts) — this service
 * exists solely to back the personal API layer (personalApi.categoryApi).
 *
 * @module services/api/categoryService
 */

import type {
  ICategoryService,
  CategoryEntity,
  CreateCategoryData,
  UpdateCategoryData,
} from '@/services/types';
import { ServiceError } from '@/services/types';
import { supabase } from '@/services/supabase/client';
import { requireUserId, toServiceError } from './supabaseUtils';

const CATEGORY_TYPE_VALUES = ['expense', 'income', 'transfer'];

type CategoryRow = {
  id: string;
  user_id: string | null;
  name: string;
  type: string;
  icon: string | null;
  color: string | null;
  parent_id: string | null;
  position: number;
  deleted_at: string | null;
};

/** Map a categories row onto the app CategoryEntity shape. */
export function toCategory(row: CategoryRow): CategoryEntity {
  return {
    id: row.id,
    name: row.name,
    type: CATEGORY_TYPE_VALUES.includes(row.type)
      ? (row.type as CategoryEntity['type'])
      : 'expense',
    parentId: row.parent_id,
    iconName: row.icon ?? undefined,
    color: row.color ?? undefined,
    isSystem: row.user_id === null,
  };
}

/**
 * API implementation of ICategoryService
 */
export class ApiCategoryService implements ICategoryService {
  /**
   * List the user's categories plus readable system defaults (no deleted rows)
   */
  async list(userId?: string): Promise<CategoryEntity[]> {
    const uid = await requireUserId(userId);

    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .or(`user_id.eq.${uid},user_id.is.null`)
      .is('deleted_at', null)
      .order('position', { ascending: true, nullsFirst: true });

    if (error) {
      throw toServiceError(error, 'CategoryService.list');
    }
    return ((data ?? []) as unknown as CategoryRow[]).map(toCategory);
  }

  /**
   * Get a single category by ID (only own or system rows are readable)
   */
  async getById(id: string): Promise<CategoryEntity | null> {
    await requireUserId();

    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle();

    if (error) {
      throw toServiceError(error, 'Category lookup');
    }
    return data ? toCategory(data as unknown as CategoryRow) : null;
  }

  /**
   * Create a user-owned category
   */
  async create(data: CreateCategoryData): Promise<CategoryEntity> {
    const uid = await requireUserId(data.userId);

    const { data: row, error } = await supabase
      .from('categories')
      .insert({
        user_id: uid,
        name: data.name,
        type: data.type,
        parent_id: data.parentId ?? null,
        icon: data.iconName ?? null,
        color: data.color ?? null,
      })
      .select('*')
      .single();

    if (error) {
      throw toServiceError(error, 'CategoryService.create');
    }
    if (!row) {
      throw ServiceError.notFound('Category');
    }
    return toCategory(row as unknown as CategoryRow);
  }

  /**
   * Update a user-owned category (system rows fail via RLS → FORBIDDEN)
   */
  async update(id: string, data: UpdateCategoryData): Promise<CategoryEntity> {
    await requireUserId();

    const patch: Record<string, unknown> = {};
    if (data.name !== undefined) patch.name = data.name;
    if (data.type !== undefined) patch.type = data.type;
    if (data.parentId !== undefined) patch.parent_id = data.parentId;
    if (data.iconName !== undefined) patch.icon = data.iconName;
    if (data.color !== undefined) patch.color = data.color;

    const { data: row, error } = await supabase
      .from('categories')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      throw toServiceError(error, `Category "${id}"`);
    }
    if (!row) {
      throw ServiceError.notFound('Category', id);
    }
    return toCategory(row as unknown as CategoryRow);
  }

  /**
   * Soft-delete a user-owned category: reparent children to null, then set
   * deleted_at (system rows fail via RLS → FORBIDDEN).
   */
  async delete(id: string): Promise<void> {
    await requireUserId();

    // 1. Detach children so they stay usable as top-level categories.
    const { error: reparentError } = await supabase
      .from('categories')
      .update({ parent_id: null })
      .eq('parent_id', id);

    if (reparentError) {
      throw toServiceError(reparentError, `Category "${id}" (reparent children)`);
    }

    // 2. Soft-delete the category itself.
    const { data, error } = await supabase
      .from('categories')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id)
      .select('id')
      .single();

    if (error) {
      throw toServiceError(error, `Category "${id}"`);
    }
    if (!data) {
      throw ServiceError.notFound('Category', id);
    }
  }
}

/**
 * Singleton instance
 */
export const apiCategoryService = new ApiCategoryService();