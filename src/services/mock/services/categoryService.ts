/**
 * Mock Category Service
 *
 * In-memory implementation of ICategoryService, backed by the shared
 * seedCategories dataset (same canonical system rows the API mode reads from
 * Supabase). Mirrors ApiCategoryService semantics:
 *   - list returns every seed row (own + system); in mock mode there is no
 *     auth concept, so userId is accepted and ignored.
 *   - create/update/delete mutate the in-memory array; reorder() applies a
 *     new position per category id.
 *   - delete is HARD here (the real one soft-deletes) — mock mode has no
 *     deleted_at rows, which keeps the parity test's row-count edition
 *     straightforward.
 *
 * @module services/mock/services/categoryService
 */

import type {
  ICategoryService,
  CategoryEntity,
  CreateCategoryData,
  UpdateCategoryData,
  CategoryReorderUpdate,
} from '@/services/types';
import { ServiceError } from '@/services/types';
import { seedCategories } from '../data';

/**
 * Generate a unique category ID (user-created rows only; system rows keep
 * their canonical uuids).
 */
function generateId(): string {
  return `cat-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * In-memory category storage
 */
let categories: CategoryEntity[] = [...seedCategories];

/**
 * Mock implementation of ICategoryService
 */
export class MockCategoryService implements ICategoryService {
  private debug: boolean;

  constructor(debug: boolean = false) {
    this.debug = debug;
    if (this.debug) {
      console.log('[MockCategoryService] Initialized with', categories.length, 'categories');
    }
  }

  /**
   * List all categories (seed rows + anything created this session)
   */
  async list(_userId?: string): Promise<CategoryEntity[]> {
    return categories.map((c) => ({ ...c }));
  }

  /**
   * Get a single category by ID
   */
  async getById(id: string): Promise<CategoryEntity | null> {
    const category = categories.find((c) => c.id === id);
    return category ? { ...category } : null;
  }

  /**
   * Create a user-owned category (appends at the end of its parent's group)
   */
  async create(data: CreateCategoryData): Promise<CategoryEntity> {
    const name = data.name?.trim();
    if (!name) {
      throw ServiceError.validation('Category name is required');
    }

    const maxPosition = categories.reduce(
      (max, c) => (c.parentId === (data.parentId ?? null) ? Math.max(max, c.position ?? 0) : max),
      0
    );

    const category: CategoryEntity = {
      id: generateId(),
      name,
      type: data.type,
      parentId: data.parentId ?? null,
      iconName: data.iconName,
      color: data.color,
      position: maxPosition + 1,
      isSystem: false,
    };

    categories.push(category);
    return { ...category };
  }

  /**
   * Update a category (system rows are mutable in mock mode — there is no RLS
   * to enforce the real API's read-only system rows)
   */
  async update(id: string, data: UpdateCategoryData): Promise<CategoryEntity> {
    const index = categories.findIndex((c) => c.id === id);
    if (index === -1) {
      throw ServiceError.notFound('Category not found');
    }

    categories[index] = {
      ...categories[index],
      ...(data.name !== undefined ? { name: data.name.trim() } : {}),
      ...(data.type !== undefined ? { type: data.type } : {}),
      ...(data.parentId !== undefined ? { parentId: data.parentId } : {}),
      ...(data.iconName !== undefined ? { iconName: data.iconName } : {}),
      ...(data.color !== undefined ? { color: data.color } : {}),
    };

    return { ...categories[index] };
  }

  /**
   * Apply a new position for each given category id
   */
  async reorder(updates: CategoryReorderUpdate[]): Promise<void> {
    for (const update of updates) {
      const category = categories.find((c) => c.id === update.id);
      if (!category) {
        throw ServiceError.notFound(`Category not found: ${update.id}`);
      }
      category.position = update.position;
    }
  }

  /**
   * Remove a category (hard delete in mock mode)
   */
  async delete(id: string): Promise<void> {
    const index = categories.findIndex((c) => c.id === id);
    if (index === -1) {
      throw ServiceError.notFound('Category not found');
    }
    categories.splice(index, 1);
  }

  /**
   * Restore the seed dataset (used by tests)
   */
  resetMockData(): void {
    categories = [...seedCategories];
  }
}

export const mockCategoryService = new MockCategoryService(__DEV__);