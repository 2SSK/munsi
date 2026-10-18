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
 * This service backs the shared ICategoryService seam consumed by the
 * categories feature's api layer (features/categories/api/categoriesApi.ts,
 * ROADMAP Phase 3.5a): api mode lists/creates/updates/reorders through it.
 *
 * @module services/api/categoryService
 */

import type {
  ICategoryService,
  CategoryEntity,
  CategoryReorderUpdate,
  CreateCategoryData,
  UpdateCategoryData,
} from '@/services/types';
import { ServiceError } from '@/services/types';
import { supabase } from '@/services/supabase/client';
import { requireUserId, toServiceError } from './supabaseUtils';
import { createInflight } from '@/shared/utils/inflight';

const categoryListInflight = createInflight();

const CATEGORY_TYPE_VALUES = ['expense', 'income', 'transfer'];

/** categories.id is a uuid, so a batch can only reference uuid-shaped ids. */
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
    position: row.position,
    isSystem: row.user_id === null,
  };
}

/**
 * Validate a reorder batch before it reaches the network and return the
 * canonical payload for the reorder_categories RPC.
 *
 * Rejects, in this order: non-arrays, blank/ill-formed ids, non-integer or
 * negative positions, and duplicated ids (a duplicate would make the RPC's
 * updated-count check ambiguous). An empty batch is a valid no-op and is
 * returned as-is so reorder() can skip the request entirely.
 *
 * Pure + exported so the batching contract is unit-testable without Supabase.
 */
export function normalizeCategoryReorder(
  updates: CategoryReorderUpdate[]
): CategoryReorderUpdate[] {
  if (!Array.isArray(updates)) {
    throw ServiceError.validation('Category reorder expects an array of updates');
  }

  const seen = new Set<string>();
  const normalized: CategoryReorderUpdate[] = [];

  for (const update of updates) {
    const id = update?.id;
    if (typeof id !== 'string' || !UUID_PATTERN.test(id)) {
      throw ServiceError.validation(
        `Category reorder received an invalid category id: ${String(id)}`
      );
    }
    if (!Number.isInteger(update.position) || update.position < 0) {
      throw ServiceError.validation(
        `Category reorder expects a non-negative integer position for "${id}", got ${String(
          update.position
        )}`
      );
    }
    if (seen.has(id)) {
      throw ServiceError.validation(
        `Category reorder received "${id}" more than once`
      );
    }
    seen.add(id);
    normalized.push({ id, position: update.position });
  }

  return normalized;
}

/**
 * API implementation of ICategoryService
 */
export class ApiCategoryService implements ICategoryService {
  /**
   * List the user's categories plus readable system defaults (no deleted rows)
   */
  /**
   * The personal store and the categories feature store both list the same
   * table on launch; concurrent calls for one user share a single request.
   */
  async list(userId?: string): Promise<CategoryEntity[]> {
    const uid = await requireUserId(userId);
    return categoryListInflight.run(uid, () => this.listUncached(uid));
  }

  private async listUncached(userId?: string): Promise<CategoryEntity[]> {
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
   * Persist a new category order in ONE atomic request.
   *
   * The RPC (reorder_categories, migration 010) applies every position in a
   * single statement, so a batch is all-or-nothing: a system default in the
   * list fails the whole request rather than leaving a half-applied order.
   * That matters because categories.position has no UNIQUE constraint — the
   * store writes absolute 0-based slots, so a partial write would be
   * indistinguishable from a successful reorder.
   */
  async reorder(updates: CategoryReorderUpdate[]): Promise<void> {
    const payload = normalizeCategoryReorder(updates);
    if (payload.length === 0) return;

    await requireUserId();

    const { data, error } = await supabase.rpc('reorder_categories', {
      p_updates: payload,
    });

    if (error) {
      throw toServiceError(error, 'CategoryService.reorder');
    }

    // The RPC only returns the ids it actually updated and raises on a short
    // count, so this is a belt-and-braces check on the documented contract.
    const updatedIds = (data ?? []) as string[];
    if (updatedIds.length !== payload.length) {
      throw new ServiceError(
        'CategoryService.reorder: some categories could not be reordered',
        'FORBIDDEN',
        403
      );
    }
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