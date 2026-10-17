/**
 * Categories Feature API Layer
 *
 * The single data-access seam for the categories feature (ROADMAP Phase 3.5a),
 * backed by apiCategoryService (Supabase). This file maps the
 * ICategoryService's camelCase entities onto the feature's snake_case Category
 * shape that the stores, hooks and components already consume.
 *
 * @module features/categories/api
 */

import { apiCategoryService } from '@/services/api';
import type {
  CategoryEntity,
  CategoryReorderUpdate,
  CreateCategoryData,
  UpdateCategoryData,
} from '@/services/types';
import type { Category, CategoryType } from '../types';

/**
 * Map an ICategoryService entity onto the feature Category shape.
 * Pure + exported so the mapping contract is unit-testable.
 */
export function toCategoryFromEntity(entity: CategoryEntity): Category {
  return {
    id: entity.id,
    name: entity.name,
    type: entity.type,
    parent_id: entity.parentId ?? null,
    icon: entity.iconName ?? null,
    color: entity.color ?? null,
    position: entity.position ?? null,
  };
}

/** Feature-facing payload for creating a category. */
export interface CreateCategoryInput {
  name: string;
  type?: CategoryType;
  parent_id?: string | null;
  icon?: string | null;
  color?: string | null;
}

/** Translate a feature patch into UpdateCategoryData without losing nulls. */
export function toUpdateData(patch: Partial<Category>): UpdateCategoryData {
  const data: UpdateCategoryData = {};
  if (patch.name !== undefined) data.name = patch.name;
  if (patch.type !== undefined) data.type = patch.type;
  if (patch.parent_id !== undefined) data.parentId = patch.parent_id;
  if (patch.icon !== undefined) data.iconName = patch.icon ?? undefined;
  if (patch.color !== undefined) data.color = patch.color ?? undefined;
  return data;
}

function toCreateData(userId: string, input: CreateCategoryInput): CreateCategoryData {
  return {
    userId,
    name: input.name,
    type: input.type ?? 'expense',
    // undefined → api service inserts null; keeps null-clearing semantics.
    parentId: input.parent_id ?? undefined,
    iconName: input.icon ?? undefined,
    color: input.color ?? undefined,
  };
}

export interface CategoryApi {
  list(userId: string): Promise<Category[]>;
  create(userId: string, input: CreateCategoryInput): Promise<Category>;
  update(id: string, patch: Partial<Category>): Promise<Category>;
  remove(id: string): Promise<void>;
  reorder(updates: CategoryReorderUpdate[]): Promise<void>;
}

export const categoriesApi: CategoryApi = {
  async list(userId) {
    const rows = await apiCategoryService.list(userId);
    return rows.map(toCategoryFromEntity);
  },

  async create(userId, input) {
    const created = await apiCategoryService.create(toCreateData(userId, input));
    return toCategoryFromEntity(created);
  },

  async update(id, patch) {
    const updated = await apiCategoryService.update(id, toUpdateData(patch));
    return toCategoryFromEntity(updated);
  },

  async remove(id) {
    await apiCategoryService.delete(id);
  },

  async reorder(updates) {
    await apiCategoryService.reorder(updates);
  },
};

export default categoriesApi;