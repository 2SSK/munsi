# Service Template

This directory contains templates for creating services, repositories, and business logic layers.

## Repository Template

### Interface Definition

```typescript
// services/item.repository.ts

import type { Item, CreateItemDTO, UpdateItemDTO } from '../types/item.types';

/**
 * Repository interface for Item data access
 * 
 * This interface defines the contract for all Item data operations.
 * Implementations can be swapped (e.g., SQLite, API, Mock) without
 * changing business logic.
 */
export interface ItemRepository {
  /**
   * Get all items
   * @returns Promise resolving to array of items
   */
  getAll(): Promise<Item[]>;

  /**
   * Get item by ID
   * @param id - Item ID
   * @returns Promise resolving to item or null if not found
   */
  getById(id: string): Promise<Item | null>;

  /**
   * Create new item
   * @param data - Item creation data
   * @returns Promise resolving to created item
   */
  create(data: CreateItemDTO): Promise<Item>;

  /**
   * Update existing item
   * @param id - Item ID
   * @param data - Item update data
   * @returns Promise resolving to updated item
   */
  update(id: string, data: UpdateItemDTO): Promise<Item>;

  /**
   * Soft delete item
   * @param id - Item ID
   */
  delete(id: string): Promise<void>;

  /**
   * Find items by partial match
   * @param query - Partial item data to match
   * @returns Promise resolving to matching items
   */
  findBy(query: Partial<Item>): Promise<Item[]>;

  /**
   * Search items by name
   * @param query - Search query string
   * @returns Promise resolving to matching items
   */
  search(query: string): Promise<Item[]>;
}
```

### SQLite Implementation

```typescript
// services/item.repository.impl.ts

import { database } from '@/core/database';
import type { ItemRepository } from './item.repository';
import type { 
  Item, 
  ItemRow, 
  CreateItemDTO, 
  UpdateItemDTO 
} from '../types/item.types';
import { generateUUID } from '@/core/utils';

/**
 * SQLite implementation of ItemRepository
 * 
 * Uses expo-sqlite for local data persistence.
 * Implements soft delete pattern.
 */
export class SQLiteItemRepository implements ItemRepository {
  async getAll(): Promise<Item[]> {
    try {
      const rows = await database.getAllAsync<ItemRow>(`
        SELECT * FROM items 
        WHERE deleted_at IS NULL 
        ORDER BY created_at DESC
      `);
      return rows.map(this.mapRowToEntity);
    } catch (error) {
      console.error('Failed to get all items:', error);
      throw new Error('Failed to fetch items');
    }
  }

  async getById(id: string): Promise<Item | null> {
    try {
      const row = await database.getFirstAsync<ItemRow>(`
        SELECT * FROM items 
        WHERE id = ? AND deleted_at IS NULL
      `, [id]);
      return row ? this.mapRowToEntity(row) : null;
    } catch (error) {
      console.error(`Failed to get item ${id}:`, error);
      throw new Error('Failed to fetch item');
    }
  }

  async create(data: CreateItemDTO): Promise<Item> {
    const id = generateUUID();
    const now = Date.now();

    try {
      await database.runAsync(
        `INSERT INTO items (id, name, description, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          id,
          data.name,
          data.description || null,
          data.status || 'active',
          now,
          now
        ]
      );

      const item = await this.getById(id);
      if (!item) {
        throw new Error('Failed to retrieve created item');
      }
      return item;
    } catch (error) {
      console.error('Failed to create item:', error);
      throw new Error('Failed to create item');
    }
  }

  async update(id: string, data: UpdateItemDTO): Promise<Item> {
    const now = Date.now();

    try {
      await database.runAsync(
        `UPDATE items 
         SET name = COALESCE(?, name),
             description = COALESCE(?, description),
             status = COALESCE(?, status),
             updated_at = ?
         WHERE id = ?`,
        [data.name, data.description, data.status, now, id]
      );

      const item = await this.getById(id);
      if (!item) {
        throw new Error('Item not found after update');
      }
      return item;
    } catch (error) {
      console.error(`Failed to update item ${id}:`, error);
      throw new Error('Failed to update item');
    }
  }

  async delete(id: string): Promise<void> {
    try {
      await database.runAsync(
        `UPDATE items SET deleted_at = ? WHERE id = ?`,
        [Date.now(), id]
      );
    } catch (error) {
      console.error(`Failed to delete item ${id}:`, error);
      throw new Error('Failed to delete item');
    }
  }

  async findBy(query: Partial<Item>): Promise<Item[]> {
    const conditions: string[] = ['deleted_at IS NULL'];
    const values: unknown[] = [];

    if (query.status) {
      conditions.push('status = ?');
      values.push(query.status);
    }

    const whereClause = conditions.join(' AND ');

    try {
      const rows = await database.getAllAsync<ItemRow>(
        `SELECT * FROM items WHERE ${whereClause}`,
        values
      );
      return rows.map(this.mapRowToEntity);
    } catch (error) {
      console.error('Failed to find items:', error);
      throw new Error('Failed to find items');
    }
  }

  async search(query: string): Promise<Item[]> {
    if (!query.trim()) {
      return this.getAll();
    }

    try {
      const rows = await database.getAllAsync<ItemRow>(
        `SELECT * FROM items 
         WHERE deleted_at IS NULL 
         AND name LIKE ?
         ORDER BY name ASC`,
        [`%${query.trim()}%`]
      );
      return rows.map(this.mapRowToEntity);
    } catch (error) {
      console.error('Failed to search items:', error);
      throw new Error('Failed to search items');
    }
  }

  private mapRowToEntity(row: ItemRow): Item {
    return {
      id: row.id,
      name: row.name,
      description: row.description || undefined,
      status: row.status as ItemStatus,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at,
    };
  }
}

// Export singleton instance
export const itemRepository = new SQLiteItemRepository();
```

### Mock Implementation (for testing)

```typescript
// services/item.repository.mock.ts

import type { ItemRepository } from './item.repository';
import type { Item, CreateItemDTO, UpdateItemDTO } from '../types/item.types';
import { generateUUID } from '@/core/utils';

/**
 * Mock implementation of ItemRepository for testing
 * 
 * Stores data in memory, resets between tests.
 */
export class MockItemRepository implements ItemRepository {
  private items: Item[] = [];

  async getAll(): Promise<Item[]> {
    return this.items.filter((item) => !item.deletedAt);
  }

  async getById(id: string): Promise<Item | null> {
    return this.items.find((item) => item.id === id && !item.deletedAt) || null;
  }

  async create(data: CreateItemDTO): Promise<Item> {
    const now = Date.now();
    const item: Item = {
      id: generateUUID(),
      name: data.name,
      description: data.description,
      status: data.status || 'active',
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    this.items.push(item);
    return item;
  }

  async update(id: string, data: UpdateItemDTO): Promise<Item> {
    const index = this.items.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new Error('Item not found');
    }

    const updated: Item = {
      ...this.items[index],
      ...data,
      updatedAt: Date.now(),
    };
    this.items[index] = updated;
    return updated;
  }

  async delete(id: string): Promise<void> {
    const index = this.items.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new Error('Item not found');
    }
    this.items[index].deletedAt = Date.now();
  }

  async findBy(query: Partial<Item>): Promise<Item[]> {
    return this.items.filter((item) => {
      if (item.deletedAt) return false;
      return Object.entries(query).every(
        ([key, value]) => item[key as keyof Item] === value
      );
    });
  }

  async search(query: string): Promise<Item[]> {
    return this.items.filter(
      (item) =>
        !item.deletedAt &&
        item.name.toLowerCase().includes(query.toLowerCase())
    );
  }

  // Test helper methods
  clear(): void {
    this.items = [];
  }

  seed(items: Item[]): void {
    this.items = [...items];
  }
}
```

## Service Layer Template

```typescript
// services/item.service.ts

import type { ItemRepository } from './item.repository';
import type { Item, CreateItemDTO, UpdateItemDTO } from '../types/item.types';
import { ValidationError, NotFoundError } from '@/core/errors';

/**
 * Service layer for Item business logic
 * 
 * Orchestrates between presentation and data layers.
 * Handles validation, normalization, and business rules.
 */
export class ItemService {
  constructor(private repository: ItemRepository) {}

  /**
   * Get all active items
   */
  async getAll(): Promise<Item[]> {
    return this.repository.getAll();
  }

  /**
   * Get item by ID
   * @throws NotFoundError if item doesn't exist
   */
  async getById(id: string): Promise<Item> {
    const item = await this.repository.getById(id);
    if (!item) {
      throw new NotFoundError('Item', id);
    }
    return item;
  }

  /**
   * Create new item
   * @throws ValidationError if data is invalid
   */
  async create(data: CreateItemDTO): Promise<Item> {
    // Validate
    this.validateCreateData(data);

    // Normalize
    const normalizedData = {
      ...data,
      name: this.normalizeName(data.name),
      description: data.description?.trim() || undefined,
    };

    // Check for duplicates
    const existing = await this.repository.search(normalizedData.name);
    if (existing.some((item) => item.name === normalizedData.name)) {
      throw new ValidationError('Validation failed', {
        name: 'An item with this name already exists',
      });
    }

    return this.repository.create(normalizedData);
  }

  /**
   * Update existing item
   * @throws NotFoundError if item doesn't exist
   * @throws ValidationError if data is invalid
   */
  async update(id: string, data: UpdateItemDTO): Promise<Item> {
    // Verify exists
    const existing = await this.getById(id);

    // Validate
    this.validateUpdateData(data);

    // Normalize
    const normalizedData: UpdateItemDTO = {};
    if (data.name !== undefined) {
      normalizedData.name = this.normalizeName(data.name);
    }
    if (data.description !== undefined) {
      normalizedData.description = data.description.trim() || undefined;
    }
    if (data.status !== undefined) {
      normalizedData.status = data.status;
    }

    // Check for name conflicts if name changed
    if (normalizedData.name && normalizedData.name !== existing.name) {
      const duplicates = await this.repository.search(normalizedData.name);
      if (duplicates.some((item) => item.name === normalizedData.name)) {
        throw new ValidationError('Validation failed', {
          name: 'An item with this name already exists',
        });
      }
    }

    return this.repository.update(id, normalizedData);
  }

  /**
   * Delete item (soft delete)
   * @throws NotFoundError if item doesn't exist
   */
  async delete(id: string): Promise<void> {
    await this.getById(id); // Verify exists
    return this.repository.delete(id);
  }

  /**
   * Search items by name
   */
  async search(query: string): Promise<Item[]> {
    if (!query.trim()) {
      return this.getAll();
    }
    return this.repository.search(query.trim());
  }

  /**
   * Get items by status
   */
  async getByStatus(status: ItemStatus): Promise<Item[]> {
    return this.repository.findBy({ status });
  }

  // Private helpers

  private validateCreateData(data: CreateItemDTO): void {
    const errors: Record<string, string> = {};

    if (!data.name?.trim()) {
      errors.name = 'Name is required';
    } else {
      const normalized = data.name.trim();
      if (normalized.length < 2) {
        errors.name = 'Name must be at least 2 characters';
      }
      if (normalized.length > 100) {
        errors.name = 'Name must be less than 100 characters';
      }
    }

    if (Object.keys(errors).length > 0) {
      throw new ValidationError('Validation failed', errors);
    }
  }

  private validateUpdateData(data: UpdateItemDTO): void {
    const errors: Record<string, string> = {};

    if (data.name !== undefined) {
      if (data.name.trim() === '') {
        errors.name = 'Name cannot be empty';
      } else {
        const normalized = data.name.trim();
        if (normalized.length < 2) {
          errors.name = 'Name must be at least 2 characters';
        }
        if (normalized.length > 100) {
          errors.name = 'Name must be less than 100 characters';
        }
      }
    }

    if (Object.keys(errors).length > 0) {
      throw new ValidationError('Validation failed', errors);
    }
  }

  private normalizeName(name: string): string {
    return name.trim().replace(/\s+/g, ' ');
  }
}

// Export singleton instance
export const itemService = new ItemService(itemRepository);
```

## Service Testing Template

```typescript
// services/item.service.test.ts

import { ItemService } from './item.service';
import { MockItemRepository } from './item.repository.mock';
import { ValidationError, NotFoundError } from '@/core/errors';

describe('ItemService', () => {
  let service: ItemService;
  let repository: MockItemRepository;

  beforeEach(() => {
    repository = new MockItemRepository();
    service = new ItemService(repository);
  });

  afterEach(() => {
    repository.clear();
  });

  describe('getAll', () => {
    it('should return empty array when no items', async () => {
      const items = await service.getAll();
      expect(items).toEqual([]);
    });

    it('should return all active items', async () => {
      await repository.create({ name: 'Item 1' });
      await repository.create({ name: 'Item 2' });

      const items = await service.getAll();
      expect(items).toHaveLength(2);
    });

    it('should not return deleted items', async () => {
      const item = await repository.create({ name: 'Item 1' });
      await repository.delete(item.id);

      const items = await service.getAll();
      expect(items).toHaveLength(0);
    });
  });

  describe('getById', () => {
    it('should return item when exists', async () => {
      const created = await repository.create({ name: 'Test Item' });

      const item = await service.getById(created.id);
      expect(item.name).toBe('Test Item');
    });

    it('should throw NotFoundError when item does not exist', async () => {
      await expect(service.getById('non-existent')).rejects.toThrow(
        NotFoundError
      );
    });

    it('should throw NotFoundError when item is deleted', async () => {
      const item = await repository.create({ name: 'Test' });
      await repository.delete(item.id);

      await expect(service.getById(item.id)).rejects.toThrow(NotFoundError);
    });
  });

  describe('create', () => {
    it('should create item with valid data', async () => {
      const item = await service.create({ name: 'New Item' });

      expect(item.name).toBe('New Item');
      expect(item.id).toBeDefined();
      expect(item.createdAt).toBeDefined();
    });

    it('should normalize name (trim and collapse spaces)', async () => {
      const item = await service.create({ name: '  Multiple   Spaces  ' });

      expect(item.name).toBe('Multiple Spaces');
    });

    it('should throw ValidationError for empty name', async () => {
      await expect(service.create({ name: '' })).rejects.toThrow(
        ValidationError
      );
    });

    it('should throw ValidationError for short name', async () => {
      await expect(service.create({ name: 'A' })).rejects.toThrow(
        ValidationError
      );
    });

    it('should throw ValidationError for long name', async () => {
      const longName = 'A'.repeat(101);
      await expect(service.create({ name: longName })).rejects.toThrow(
        ValidationError
      );
    });

    it('should throw ValidationError for duplicate name', async () => {
      await service.create({ name: 'Unique Name' });

      await expect(service.create({ name: 'Unique Name' })).rejects.toThrow(
        ValidationError
      );
    });
  });

  describe('update', () => {
    it('should update item with valid data', async () => {
      const item = await repository.create({ name: 'Original' });

      const updated = await service.update(item.id, { name: 'Updated' });

      expect(updated.name).toBe('Updated');
      expect(updated.id).toBe(item.id);
    });

    it('should throw NotFoundError when item does not exist', async () => {
      await expect(
        service.update('non-existent', { name: 'New Name' })
      ).rejects.toThrow(NotFoundError);
    });

    it('should throw ValidationError for invalid name', async () => {
      const item = await repository.create({ name: 'Valid' });

      await expect(service.update(item.id, { name: '' })).rejects.toThrow(
        ValidationError
      );
    });

    it('should throw ValidationError for duplicate name', async () => {
      await repository.create({ name: 'First' });
      const second = await repository.create({ name: 'Second' });

      await expect(
        service.update(second.id, { name: 'First' })
      ).rejects.toThrow(ValidationError);
    });

    it('should allow keeping same name during update', async () => {
      const item = await repository.create({ name: 'Same Name' });

      const updated = await service.update(item.id, {
        name: 'Same Name',
        description: 'New description',
      });

      expect(updated.name).toBe('Same Name');
    });
  });

  describe('delete', () => {
    it('should soft delete item', async () => {
      const item = await repository.create({ name: 'To Delete' });

      await service.delete(item.id);

      const items = await repository.getAll();
      expect(items).toHaveLength(0);
    });

    it('should throw NotFoundError when item does not exist', async () => {
      await expect(service.delete('non-existent')).rejects.toThrow(
        NotFoundError
      );
    });
  });

  describe('search', () => {
    it('should return all items when query is empty', async () => {
      await repository.create({ name: 'Item 1' });
      await repository.create({ name: 'Item 2' });

      const results = await service.search('');
      expect(results).toHaveLength(2);
    });

    it('should return matching items', async () => {
      await repository.create({ name: 'Apple' });
      await repository.create({ name: 'Banana' });
      await repository.create({ name: 'Apricot' });

      const results = await service.search('Ap');
      expect(results).toHaveLength(2);
      expect(results.map((r) => r.name)).toContain('Apple');
      expect(results.map((r) => r.name)).toContain('Apricot');
    });

    it('should be case insensitive', async () => {
      await repository.create({ name: 'Apple' });

      const results = await service.search('apple');
      expect(results).toHaveLength(1);
    });
  });
});
```

## Service Best Practices

1. **Single Responsibility**: Each service should handle one entity
2. **No UI Logic**: Services should not know about React
3. **Pure Business Logic**: Validation, calculations, orchestration
4. **Error Handling**: Throw domain-specific errors
5. **Transaction Boundaries**: Handle multi-step operations
6. **Testability**: Easy to mock dependencies
7. **Documentation**: JSDoc comments for all public methods

## Error Types

```typescript
// core/errors/types.ts

export class AppError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode?: number
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class ValidationError extends AppError {
  constructor(message: string, public fields: Record<string, string>) {
    super(message, 'VALIDATION_ERROR', 400);
  }
}

export class NotFoundError extends AppError {
  constructor(entity: string, id: string) {
    super(`${entity} with id ${id} not found`, 'NOT_FOUND', 404);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 'CONFLICT', 409);
  }
}
```
