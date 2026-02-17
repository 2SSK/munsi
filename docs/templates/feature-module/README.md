# Feature Module Template

This template provides a complete structure for creating a new feature module in the Munsi application.

## Quick Start

Generate a new feature using the CLI:

```bash
npm run generate:feature [feature-name]
```

Or copy this template manually and customize.

## Directory Structure

```
features/[feature-name]/
├── api/                    # External API integration
│   └── [feature].api.ts
├── components/             # Feature-specific components
│   ├── [Feature]Card.tsx
│   ├── [Feature]Form.tsx
│   ├── [Feature]List.tsx
│   └── index.ts
├── hooks/                  # Feature-specific hooks
│   ├── use[Feature].ts
│   ├── use[Feature]List.ts
│   ├── useCreate[Feature].ts
│   ├── useUpdate[Feature].ts
│   └── useDelete[Feature].ts
├── screens/                # Feature screens
│   ├── [Feature]ListScreen.tsx
│   ├── [Feature]DetailScreen.tsx
│   └── [Feature]EditScreen.tsx
├── services/               # Business logic layer
│   ├── [feature].service.ts
│   ├── [feature].repository.ts
│   └── [feature].repository.impl.ts
├── store/                  # State management
│   └── [feature]Store.ts
├── types/                  # TypeScript definitions
│   └── [feature].types.ts
├── utils/                  # Feature utilities
│   └── [feature].utils.ts
├── __tests__/              # Tests
│   ├── [feature].service.test.ts
│   ├── [Feature]Card.test.tsx
│   └── integration.test.ts
├── index.ts                # Public API exports
└── README.md               # Feature documentation
```

## Files Explained

### 1. Types (`types/[feature].types.ts`)

Define all data structures for the feature.

```typescript
export type FeatureStatus = 'active' | 'inactive' | 'archived';

export interface Feature {
  id: string;
  name: string;
  description?: string;
  status: FeatureStatus;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface CreateFeatureDTO {
  name: string;
  description?: string;
  status?: FeatureStatus;
}

export interface UpdateFeatureDTO {
  name?: string;
  description?: string;
  status?: FeatureStatus;
}

// Database row type (snake_case for SQLite)
export interface FeatureRow {
  id: string;
  name: string;
  description: string | null;
  status: string;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}
```

### 2. Repository Interface (`services/[feature].repository.ts`)

Define the contract for data access.

```typescript
import type { Feature, CreateFeatureDTO, UpdateFeatureDTO } from '../types/[feature].types';

export interface FeatureRepository {
  getAll(): Promise<Feature[]>;
  getById(id: string): Promise<Feature | null>;
  create(data: CreateFeatureDTO): Promise<Feature>;
  update(id: string, data: UpdateFeatureDTO): Promise<Feature>;
  delete(id: string): Promise<void>;
  findBy(query: Partial<Feature>): Promise<Feature[]>;
}
```

### 3. Repository Implementation (`services/[feature].repository.impl.ts`)

Implement the repository using SQLite.

```typescript
import { database } from '@/core/database';
import type { FeatureRepository } from './[feature].repository';
import type { Feature, FeatureRow, CreateFeatureDTO, UpdateFeatureDTO } from '../types/[feature].types';
import { generateUUID } from '@/core/utils';

export class SQLiteFeatureRepository implements FeatureRepository {
  async getAll(): Promise<Feature[]> {
    const rows = await database.getAllAsync<FeatureRow>(`
      SELECT * FROM features 
      WHERE deleted_at IS NULL 
      ORDER BY created_at DESC
    `);
    return rows.map(this.mapRowToEntity);
  }
  
  async getById(id: string): Promise<Feature | null> {
    const row = await database.getFirstAsync<FeatureRow>(`
      SELECT * FROM features 
      WHERE id = ? AND deleted_at IS NULL
    `, [id]);
    return row ? this.mapRowToEntity(row) : null;
  }
  
  async create(data: CreateFeatureDTO): Promise<Feature> {
    const id = generateUUID();
    const now = Date.now();
    
    await database.runAsync(`
      INSERT INTO features (id, name, description, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [id, data.name, data.description || null, data.status || 'active', now, now]);
    
    return this.getById(id) as Promise<Feature>;
  }
  
  async update(id: string, data: UpdateFeatureDTO): Promise<Feature> {
    const now = Date.now();
    
    await database.runAsync(`
      UPDATE features 
      SET name = COALESCE(?, name),
          description = COALESCE(?, description),
          status = COALESCE(?, status),
          updated_at = ?
      WHERE id = ?
    `, [data.name, data.description, data.status, now, id]);
    
    return this.getById(id) as Promise<Feature>;
  }
  
  async delete(id: string): Promise<void> {
    await database.runAsync(`
      UPDATE features 
      SET deleted_at = ?
      WHERE id = ?
    `, [Date.now(), id]);
  }
  
  async findBy(query: Partial<Feature>): Promise<Feature[]> {
    const conditions: string[] = ['deleted_at IS NULL'];
    const values: unknown[] = [];
    
    if (query.status) {
      conditions.push('status = ?');
      values.push(query.status);
    }
    
    const whereClause = conditions.join(' AND ');
    
    const rows = await database.getAllAsync<FeatureRow>(`
      SELECT * FROM features 
      WHERE ${whereClause}
    `, values);
    
    return rows.map(this.mapRowToEntity);
  }
  
  private mapRowToEntity(row: FeatureRow): Feature {
    return {
      id: row.id,
      name: row.name,
      description: row.description || undefined,
      status: row.status as FeatureStatus,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at,
    };
  }
}

// Export singleton instance
export const featureRepository = new SQLiteFeatureRepository();
```

### 4. Service Layer (`services/[feature].service.ts`)

Implement business logic.

```typescript
import type { FeatureRepository } from './[feature].repository';
import type { Feature, CreateFeatureDTO, UpdateFeatureDTO } from '../types/[feature].types';
import { ValidationError } from '@/core/errors';

export class FeatureService {
  constructor(private repository: FeatureRepository) {}
  
  async getAll(): Promise<Feature[]> {
    return this.repository.getAll();
  }
  
  async getById(id: string): Promise<Feature | null> {
    return this.repository.getById(id);
  }
  
  async create(data: CreateFeatureDTO): Promise<Feature> {
    this.validateCreateData(data);
    
    const normalizedData = {
      ...data,
      name: data.name.trim(),
      description: data.description?.trim(),
    };
    
    return this.repository.create(normalizedData);
  }
  
  async update(id: string, data: UpdateFeatureDTO): Promise<Feature> {
    this.validateUpdateData(data);
    
    const existing = await this.repository.getById(id);
    if (!existing) {
      throw new Error('Feature not found');
    }
    
    const normalizedData: UpdateFeatureDTO = {};
    if (data.name !== undefined) {
      normalizedData.name = data.name.trim();
    }
    if (data.description !== undefined) {
      normalizedData.description = data.description.trim() || undefined;
    }
    if (data.status !== undefined) {
      normalizedData.status = data.status;
    }
    
    return this.repository.update(id, normalizedData);
  }
  
  async delete(id: string): Promise<void> {
    const existing = await this.repository.getById(id);
    if (!existing) {
      throw new Error('Feature not found');
    }
    
    return this.repository.delete(id);
  }
  
  private validateCreateData(data: CreateFeatureDTO): void {
    const errors: Record<string, string> = {};
    
    if (!data.name?.trim()) {
      errors.name = 'Feature name is required';
    } else if (data.name.length > 100) {
      errors.name = 'Feature name must be less than 100 characters';
    }
    
    if (Object.keys(errors).length > 0) {
      throw new ValidationError('Validation failed', errors);
    }
  }
  
  private validateUpdateData(data: UpdateFeatureDTO): void {
    const errors: Record<string, string> = {};
    
    if (data.name !== undefined) {
      if (data.name.trim() === '') {
        errors.name = 'Feature name cannot be empty';
      } else if (data.name.length > 100) {
        errors.name = 'Feature name must be less than 100 characters';
      }
    }
    
    if (Object.keys(errors).length > 0) {
      throw new ValidationError('Validation failed', errors);
    }
  }
}

// Export singleton
export const featureService = new FeatureService(featureRepository);
```

### 5. State Store (`store/[feature]Store.ts`)

```typescript
import { create } from 'zustand';
import type { Feature } from '../types/[feature].types';

interface FeatureState {
  features: Feature[];
  selectedId: string | null;
  isLoading: boolean;
  error: Error | null;
  
  setFeatures: (features: Feature[]) => void;
  addFeature: (feature: Feature) => void;
  updateFeature: (id: string, updates: Partial<Feature>) => void;
  removeFeature: (id: string) => void;
  selectFeature: (id: string | null) => void;
  setLoading: (isLoading: boolean) => void;
  setError: (error: Error | null) => void;
}

export const useFeatureStore = create<FeatureState>((set) => ({
  features: [],
  selectedId: null,
  isLoading: false,
  error: null,
  
  setFeatures: (features) => set({ features, isLoading: false }),
  
  addFeature: (feature) => set((state) => ({
    features: [...state.features, feature],
  })),
  
  updateFeature: (id, updates) => set((state) => ({
    features: state.features.map((item) =>
      item.id === id ? { ...item, ...updates } : item
    ),
  })),
  
  removeFeature: (id) => set((state) => ({
    features: state.features.filter((item) => item.id !== id),
    selectedId: state.selectedId === id ? null : state.selectedId,
  })),
  
  selectFeature: (id) => set({ selectedId: id }),
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),
}));
```

### 6. Hooks (`hooks/use[Feature].ts`)

```typescript
import { useState, useEffect, useCallback } from 'react';
import { featureService } from '../services/[feature].service';
import { useFeatureStore } from '../store/[feature]Store';
import type { Feature, CreateFeatureDTO, UpdateFeatureDTO } from '../types/[feature].types';

// Hook for list
export function useFeatureList() {
  const [features, setFeatures] = useState<Feature[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  
  const fetchFeatures = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const data = await featureService.getAll();
      setFeatures(data);
    } catch (err) {
      setError(err as Error);
    } finally {
      setIsLoading(false);
    }
  }, []);
  
  useEffect(() => {
    fetchFeatures();
  }, [fetchFeatures]);
  
  return { features, isLoading, error, refresh: fetchFeatures };
}

// Hook for single item
export function useFeature(id: string) {
  const [feature, setFeature] = useState<Feature | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  
  const fetchFeature = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const data = await featureService.getById(id);
      setFeature(data);
    } catch (err) {
      setError(err as Error);
    } finally {
      setIsLoading(false);
    }
  }, [id]);
  
  useEffect(() => {
    if (id) {
      fetchFeature();
    }
  }, [id, fetchFeature]);
  
  return { feature, isLoading, error, refresh: fetchFeature };
}

// Hook for create
export function useCreateFeature() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const addFeature = useFeatureStore((state) => state.addFeature);
  
  const create = useCallback(async (data: CreateFeatureDTO) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const feature = await featureService.create(data);
      addFeature(feature);
      return feature;
    } catch (err) {
      setError(err as Error);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [addFeature]);
  
  return { create, isLoading, error };
}

// Hook for update
export function useUpdateFeature() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const updateFeatureInStore = useFeatureStore((state) => state.updateFeature);
  
  const update = useCallback(async (id: string, data: UpdateFeatureDTO) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const feature = await featureService.update(id, data);
      updateFeatureInStore(id, feature);
      return feature;
    } catch (err) {
      setError(err as Error);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [updateFeatureInStore]);
  
  return { update, isLoading, error };
}

// Hook for delete
export function useDeleteFeature() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const removeFeature = useFeatureStore((state) => state.removeFeature);
  
  const deleteFeature = useCallback(async (id: string) => {
    setIsLoading(true);
    setError(null);
    
    try {
      await featureService.delete(id);
      removeFeature(id);
    } catch (err) {
      setError(err as Error);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [removeFeature]);
  
  return { deleteFeature, isLoading, error };
}
```

### 7. Components (`components/[Feature]Card.tsx`)

```typescript
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { Feature } from '../types/[feature].types';

interface FeatureCardProps {
  feature: Feature;
  onPress?: (id: string) => void;
}

export function FeatureCard({ feature, onPress }: FeatureCardProps) {
  return (
    <Pressable onPress={() => onPress?.(feature.id)}>
      <Card className="p-4 m-2">
        <View className="flex-row justify-between items-center">
          <View className="flex-1">
            <Text className="text-lg font-semibold">{feature.name}</Text>
            {feature.description && (
              <Text className="text-sm text-muted-foreground mt-1" numberOfLines={2}>
                {feature.description}
              </Text>
            )}
          </View>
          <Badge variant={getStatusVariant(feature.status)}>
            {feature.status}
          </Badge>
        </View>
      </Card>
    </Pressable>
  );
}

function getStatusVariant(status: string) {
  switch (status) {
    case 'active': return 'default';
    case 'inactive': return 'secondary';
    case 'archived': return 'outline';
    default: return 'default';
  }
}
```

### 8. Screens (`screens/[Feature]ListScreen.tsx`)

```typescript
import { FlatList } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '@/components/Screen';
import { FAB } from '@/components/ui/fab';
import { EmptyState } from '@/components/EmptyState';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { useFeatureList } from '../hooks/use[Feature]';
import { FeatureCard } from '../components/[Feature]Card';

export function FeatureListScreen() {
  const router = useRouter();
  const { features, isLoading, refresh } = useFeatureList();
  
  if (isLoading) {
    return (
      <Screen>
        <LoadingSpinner />
      </Screen>
    );
  }
  
  if (features.length === 0) {
    return (
      <Screen>
        <EmptyState
          title="No Features"
          description="Create your first feature to get started"
          action={{
            label: 'Add Feature',
            onPress: () => router.push('/feature/new'),
          }}
        />
        <FAB onPress={() => router.push('/feature/new')} />
      </Screen>
    );
  }
  
  return (
    <Screen>
      <FlatList
        data={features}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <FeatureCard
            feature={item}
            onPress={(id) => router.push(`/feature/${id}`)}
          />
        )}
        onRefresh={refresh}
        refreshing={isLoading}
      />
      <FAB onPress={() => router.push('/feature/new')} />
    </Screen>
  );
}
```

### 9. Index File (`index.ts`)

```typescript
// Screens
export { FeatureListScreen } from './screens/[Feature]ListScreen';
export { FeatureDetailScreen } from './screens/[Feature]DetailScreen';
export { FeatureEditScreen } from './screens/[Feature]EditScreen';

// Components
export { FeatureCard } from './components/[Feature]Card';
export { FeatureForm } from './components/[Feature]Form';

// Hooks
export { useFeature } from './hooks/use[Feature]';
export { useFeatureList } from './hooks/use[Feature]List';
export { useCreateFeature } from './hooks/useCreate[Feature]';
export { useUpdateFeature } from './hooks/useUpdate[Feature]';
export { useDeleteFeature } from './hooks/useDelete[Feature]';

// Types
export type {
  Feature,
  FeatureStatus,
  CreateFeatureDTO,
  UpdateFeatureDTO,
} from './types/[feature].types';

// Service
export { FeatureService } from './services/[feature].service';
```

### 10. README (`README.md`)

```markdown
# Feature Module

## Overview
Brief description of what this feature does.

## Public API

### Screens
- FeatureListScreen - List all features
- FeatureDetailScreen - View single feature
- FeatureEditScreen - Create/edit feature

### Hooks
- useFeature(id) - Get single feature
- useFeatureList() - Get all features
- useCreateFeature() - Create feature
- useUpdateFeature() - Update feature
- useDeleteFeature() - Delete feature

### Components
- FeatureCard - Display feature in list
- FeatureForm - Form for create/edit

## Usage

\`\`\`typescript
import { FeatureListScreen, useFeatureList } from '@/features/feature';
\`\`\`

## Database Schema

See migration for table definition.

## Dependencies
- @/core/database
- @/components/ui
```

## Database Migration

Create a migration for the new feature:

```sql
-- migrations/00X_feature_table.sql
CREATE TABLE IF NOT EXISTS features (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'active' CHECK(status IN ('active', 'inactive', 'archived')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_features_name ON features(name);
CREATE INDEX IF NOT EXISTS idx_features_status ON features(status);
```

## Testing Template

```typescript
// __tests__/feature.service.test.ts
import { FeatureService } from '../services/[feature].service';
import { MockFeatureRepository } from './mocks';

describe('FeatureService', () => {
  let service: FeatureService;
  let repository: MockFeatureRepository;
  
  beforeEach(() => {
    repository = new MockFeatureRepository();
    service = new FeatureService(repository);
  });
  
  describe('create', () => {
    it('should create feature with valid data', async () => {
      const data = { name: 'Test' };
      const feature = await service.create(data);
      expect(feature.name).toBe('Test');
    });
    
    it('should throw error for empty name', async () => {
      await expect(service.create({ name: '' }))
        .rejects
        .toThrow('name is required');
    });
  });
});
```

## Navigation Routes

Add to your navigation structure:

```typescript
// app/(tabs)/feature.tsx
export { FeatureListScreen as default } from '@/features/feature';

// app/feature/[id].tsx
import { useLocalSearchParams } from 'expo-router';
import { FeatureDetailScreen } from '@/features/feature';

export default function FeatureDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <FeatureDetailScreen id={id} />;
}

// app/feature/new.tsx
export { FeatureEditScreen as default } from '@/features/feature';
```

## Checklist

Before marking feature complete:

- [ ] All files created
- [ ] Types defined
- [ ] Repository implemented
- [ ] Service layer complete
- [ ] Store configured
- [ ] Hooks working
- [ ] Components built
- [ ] Screens functional
- [ ] Navigation configured
- [ ] Tests written
- [ ] Documentation complete
- [ ] Code reviewed

---

Replace `Feature` and `feature` with your actual feature name (e.g., `Business`/`business`).
