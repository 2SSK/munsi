# Feature Development Workflow

This guide outlines the standard workflow for developing new features in the Munsi application.

## Table of Contents

1. [Feature Development Lifecycle](#feature-development-lifecycle)
2. [Before You Start](#before-you-start)
3. [Step-by-Step Workflow](#step-by-step-workflow)
4. [Code Standards](#code-standards)
5. [Testing Requirements](#testing-requirements)
6. [Documentation Requirements](#documentation-requirements)
7. [Review Process](#review-process)
8. [Common Patterns](#common-patterns)

## Feature Development Lifecycle

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   Design    │───→│  Implement  │───→│    Test     │
│  & Plan     │    │             │    │             │
└─────────────┘    └─────────────┘    └──────┬──────┘
                                             │
┌─────────────┐    ┌─────────────┐    ┌──────▼──────┐
│   Deploy    │←───│   Review    │←───│   Document  │
│             │    │             │    │             │
└─────────────┘    └─────────────┘    └─────────────┘
```

## Before You Start

### 1. Check Prerequisites

- [ ] You have the [latest codebase](./quickstart.md)
- [ ] You understand the [architecture](./architecture-guide.md)
- [ ] Your development environment is working
- [ ] You have access to the tracking board

### 2. Feature Ticket

Ensure your feature has:
- [ ] Clear acceptance criteria
- [ ] Design mockups (if UI feature)
- [ ] Technical requirements
- [ ] Estimated effort
- [ ] Assigned reviewer

### 3. Branch Creation

```bash
# Pull latest main
git checkout main
git pull origin main

# Create feature branch
git checkout -b feature/business-management

# Or with ticket number
git checkout -b feature/MUN-123-business-list
```

## Step-by-Step Workflow

### Step 1: Design & Planning (10% of time)

#### 1.1 Review Requirements

Read the feature ticket and understand:
- What problem does this solve?
- Who are the users?
- What are the acceptance criteria?
- Are there any dependencies?

#### 1.2 Technical Design

Create a brief technical design document:

```markdown
## Feature: Business Management

### Overview
Allow users to create, view, edit, and delete business profiles.

### Data Model
```typescript
interface Business {
  id: string;
  name: string;
  type: BusinessType;
  createdAt: number;
  updatedAt: number;
}
```

### API/Repository Methods
- `getAll(): Promise<Business[]>`
- `create(data: CreateBusinessDTO): Promise<Business>`
- `update(id, data): Promise<Business>`
- `delete(id): Promise<void>`

### Screens
1. BusinessListScreen - List all businesses
2. BusinessDetailScreen - View single business
3. BusinessEditScreen - Create/edit business

### Components
- BusinessCard - Display business in list
- BusinessForm - Form for create/edit
- BusinessHeader - Header with actions

### State Management
- Local: Form state
- Zustand: Business list cache
- No server state (local only)

### Navigation
- Tab: /(tabs)/business
- Detail: /business/[id]
- Edit: /business/[id]/edit
- New: /business/new
```

#### 1.3 Break Down Tasks

Create sub-tasks in your tracking system:

```markdown
- [ ] Create feature directory structure
- [ ] Define TypeScript types
- [ ] Create repository interface
- [ ] Implement repository
- [ ] Create service layer
- [ ] Implement hooks
- [ ] Create components
- [ ] Create screens
- [ ] Add navigation
- [ ] Write unit tests
- [ ] Write integration tests
- [ ] Update documentation
```

### Step 2: Setup Feature Module (5% of time)

#### 2.1 Generate Feature Structure

```bash
# Use the generator
npm run generate:feature business

# Or manually create structure
mkdir -p src/features/business/{api,components,hooks,screens,services,store,types,utils,__tests__}
touch src/features/business/index.ts
touch src/features/business/README.md
```

#### 2.2 Create Public API

```typescript
// src/features/business/index.ts

// Export screens
export { BusinessListScreen } from './screens/BusinessListScreen';
export { BusinessDetailScreen } from './screens/BusinessDetailScreen';
export { BusinessEditScreen } from './screens/BusinessEditScreen';

// Export components
export { BusinessCard } from './components/BusinessCard';
export { BusinessForm } from './components/BusinessForm';

// Export hooks
export { useBusiness } from './hooks/useBusiness';
export { useBusinessList } from './hooks/useBusinessList';
export { useCreateBusiness } from './hooks/useCreateBusiness';
export { useUpdateBusiness } from './hooks/useUpdateBusiness';
export { useDeleteBusiness } from './hooks/useDeleteBusiness';

// Export types
export type { 
  Business, 
  BusinessType,
  CreateBusinessDTO, 
  UpdateBusinessDTO 
} from './types/business.types';

// Export service
export { BusinessService } from './services/business.service';
```

#### 2.3 Create Feature README

```markdown
# Business Feature

## Overview
Manage business profiles and track transactions by business.

## Public API

### Screens
- `BusinessListScreen` - List view
- `BusinessDetailScreen` - Detail view  
- `BusinessEditScreen` - Create/edit form

### Hooks
- `useBusiness(id)` - Get single business
- `useBusinessList()` - Get all businesses
- `useCreateBusiness()` - Create business
- `useUpdateBusiness()` - Update business
- `useDeleteBusiness()` - Delete business

### Types
See `types/business.types.ts`

## Usage

```tsx
import { BusinessListScreen, useBusiness } from '@/features/business';
```

## Dependencies
- `@/core/database`
- `@/components/ui`
```

### Step 3: Define Types (5% of time)

```typescript
// src/features/business/types/business.types.ts

export type BusinessType = 'retail' | 'service' | 'manufacturing' | 'other';

export interface Business {
  id: string;
  name: string;
  type: BusinessType;
  description?: string;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface CreateBusinessDTO {
  name: string;
  type?: BusinessType;
  description?: string;
}

export interface UpdateBusinessDTO {
  name?: string;
  type?: BusinessType;
  description?: string;
}

// Database row type (snake_case)
export interface BusinessRow {
  id: string;
  name: string;
  type: string;
  description: string | null;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}
```

### Step 4: Implement Repository (10% of time)

#### 4.1 Define Interface

```typescript
// src/features/business/services/business.repository.ts

export interface BusinessRepository {
  getAll(): Promise<Business[]>;
  getById(id: string): Promise<Business | null>;
  create(data: CreateBusinessDTO): Promise<Business>;
  update(id: string, data: UpdateBusinessDTO): Promise<Business>;
  delete(id: string): Promise<void>;
  search(query: string): Promise<Business[]>;
}
```

#### 4.2 Implement Repository

```typescript
// src/features/business/services/business.repository.impl.ts

import { database } from '@/core/database';
import type { BusinessRepository } from './business.repository';
import type { Business, BusinessRow, CreateBusinessDTO, UpdateBusinessDTO } from '../types';
import { generateUUID } from '@/core/utils';

export class SQLiteBusinessRepository implements BusinessRepository {
  async getAll(): Promise<Business[]> {
    const rows = await database.getAllAsync<BusinessRow>(`
      SELECT * FROM businesses 
      WHERE deleted_at IS NULL 
      ORDER BY name ASC
    `);
    return rows.map(this.mapRowToEntity);
  }
  
  async getById(id: string): Promise<Business | null> {
    const row = await database.getFirstAsync<BusinessRow>(`
      SELECT * FROM businesses 
      WHERE id = ? AND deleted_at IS NULL
    `, [id]);
    return row ? this.mapRowToEntity(row) : null;
  }
  
  async create(data: CreateBusinessDTO): Promise<Business> {
    const id = generateUUID();
    const now = Date.now();
    
    await database.runAsync(`
      INSERT INTO businesses (id, name, type, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [id, data.name, data.type || 'other', data.description || null, now, now]);
    
    return this.getById(id) as Promise<Business>;
  }
  
  async update(id: string, data: UpdateBusinessDTO): Promise<Business> {
    const now = Date.now();
    
    await database.runAsync(`
      UPDATE businesses 
      SET name = COALESCE(?, name),
          type = COALESCE(?, type),
          description = COALESCE(?, description),
          updated_at = ?
      WHERE id = ?
    `, [data.name, data.type, data.description, now, id]);
    
    return this.getById(id) as Promise<Business>;
  }
  
  async delete(id: string): Promise<void> {
    await database.runAsync(`
      UPDATE businesses 
      SET deleted_at = ?
      WHERE id = ?
    `, [Date.now(), id]);
  }
  
  async search(query: string): Promise<Business[]> {
    const rows = await database.getAllAsync<BusinessRow>(`
      SELECT * FROM businesses 
      WHERE deleted_at IS NULL 
      AND name LIKE ?
      ORDER BY name ASC
    `, [`%${query}%`]);
    return rows.map(this.mapRowToEntity);
  }
  
  private mapRowToEntity(row: BusinessRow): Business {
    return {
      id: row.id,
      name: row.name,
      type: row.type as BusinessType,
      description: row.description || undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at,
    };
  }
}

// Export singleton instance
export const businessRepository = new SQLiteBusinessRepository();
```

### Step 5: Implement Service Layer (10% of time)

```typescript
// src/features/business/services/business.service.ts

import { businessRepository } from './business.repository.impl';
import type { BusinessRepository } from './business.repository';
import type { Business, CreateBusinessDTO, UpdateBusinessDTO } from '../types';
import { ValidationError } from '@/core/errors';

export class BusinessService {
  constructor(private repository: BusinessRepository) {}
  
  async getAll(): Promise<Business[]> {
    return this.repository.getAll();
  }
  
  async getById(id: string): Promise<Business | null> {
    return this.repository.getById(id);
  }
  
  async create(data: CreateBusinessDTO): Promise<Business> {
    // Validation
    this.validateCreateData(data);
    
    // Normalize
    const normalizedData = {
      ...data,
      name: data.name.trim(),
      description: data.description?.trim(),
    };
    
    return this.repository.create(normalizedData);
  }
  
  async update(id: string, data: UpdateBusinessDTO): Promise<Business> {
    // Validation
    this.validateUpdateData(data);
    
    // Normalize
    const normalizedData: UpdateBusinessDTO = {};
    if (data.name !== undefined) {
      normalizedData.name = data.name.trim();
    }
    if (data.type !== undefined) {
      normalizedData.type = data.type;
    }
    if (data.description !== undefined) {
      normalizedData.description = data.description.trim() || undefined;
    }
    
    return this.repository.update(id, normalizedData);
  }
  
  async delete(id: string): Promise<void> {
    const existing = await this.repository.getById(id);
    if (!existing) {
      throw new Error('Business not found');
    }
    
    // TODO: Check for related transactions
    // const hasTransactions = await transactionRepository.hasBusinessTransactions(id);
    // if (hasTransactions) {
    //   throw new Error('Cannot delete business with transactions');
    // }
    
    return this.repository.delete(id);
  }
  
  async search(query: string): Promise<Business[]> {
    if (!query.trim()) {
      return this.repository.getAll();
    }
    return this.repository.search(query.trim());
  }
  
  private validateCreateData(data: CreateBusinessDTO): void {
    const errors: Record<string, string> = {};
    
    if (!data.name?.trim()) {
      errors.name = 'Business name is required';
    } else if (data.name.length > 100) {
      errors.name = 'Business name must be less than 100 characters';
    }
    
    if (Object.keys(errors).length > 0) {
      throw new ValidationError('Validation failed', errors);
    }
  }
  
  private validateUpdateData(data: UpdateBusinessDTO): void {
    const errors: Record<string, string> = {};
    
    if (data.name !== undefined) {
      if (data.name.trim() === '') {
        errors.name = 'Business name cannot be empty';
      } else if (data.name.length > 100) {
        errors.name = 'Business name must be less than 100 characters';
      }
    }
    
    if (Object.keys(errors).length > 0) {
      throw new ValidationError('Validation failed', errors);
    }
  }
}

// Export singleton
export const businessService = new BusinessService(businessRepository);
```

### Step 6: Implement Hooks (15% of time)

#### 6.1 List Hook

```typescript
// src/features/business/hooks/useBusinessList.ts

import { useState, useEffect, useCallback } from 'react';
import { businessService } from '../services/business.service';
import { useBusinessStore } from '../store/businessStore';
import type { Business } from '../types';

interface UseBusinessListReturn {
  businesses: Business[];
  isLoading: boolean;
  error: Error | null;
  refresh: () => Promise<void>;
  search: (query: string) => Promise<void>;
}

export function useBusinessList(): UseBusinessListReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const businesses = useBusinessStore((state) => state.businesses);
  const setBusinesses = useBusinessStore((state) => state.setBusinesses);
  
  const fetchBusinesses = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const data = await businessService.getAll();
      setBusinesses(data);
    } catch (err) {
      setError(err as Error);
    } finally {
      setIsLoading(false);
    }
  }, [setBusinesses]);
  
  const search = useCallback(async (query: string) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const data = await businessService.search(query);
      setBusinesses(data);
    } catch (err) {
      setError(err as Error);
    } finally {
      setIsLoading(false);
    }
  }, [setBusinesses]);
  
  useEffect(() => {
    fetchBusinesses();
  }, [fetchBusinesses]);
  
  return {
    businesses,
    isLoading,
    error,
    refresh: fetchBusinesses,
    search,
  };
}
```

#### 6.2 Single Item Hook

```typescript
// src/features/business/hooks/useBusiness.ts

import { useState, useEffect } from 'react';
import { businessService } from '../services/business.service';
import type { Business } from '../types';

interface UseBusinessReturn {
  business: Business | null;
  isLoading: boolean;
  error: Error | null;
  refresh: () => Promise<void>;
}

export function useBusiness(id: string): UseBusinessReturn {
  const [business, setBusiness] = useState<Business | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  
  const fetchBusiness = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const data = await businessService.getById(id);
      setBusiness(data);
    } catch (err) {
      setError(err as Error);
    } finally {
      setIsLoading(false);
    }
  };
  
  useEffect(() => {
    if (id) {
      fetchBusiness();
    }
  }, [id]);
  
  return {
    business,
    isLoading,
    error,
    refresh: fetchBusiness,
  };
}
```

#### 6.3 Mutations Hook

```typescript
// src/features/business/hooks/useCreateBusiness.ts

import { useState, useCallback } from 'react';
import { businessService } from '../services/business.service';
import { useBusinessStore } from '../store/businessStore';
import type { Business, CreateBusinessDTO } from '../types';

interface UseCreateBusinessReturn {
  create: (data: CreateBusinessDTO) => Promise<Business>;
  isLoading: boolean;
  error: Error | null;
}

export function useCreateBusiness(): UseCreateBusinessReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const addBusiness = useBusinessStore((state) => state.addBusiness);
  
  const create = useCallback(async (data: CreateBusinessDTO): Promise<Business> => {
    setIsLoading(true);
    setError(null);
    
    try {
      const business = await businessService.create(data);
      addBusiness(business);
      return business;
    } catch (err) {
      setError(err as Error);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [addBusiness]);
  
  return { create, isLoading, error };
}
```

### Step 7: Create State Store (5% of time)

```typescript
// src/features/business/store/businessStore.ts

import { create } from 'zustand';
import type { Business } from '../types';

interface BusinessState {
  businesses: Business[];
  selectedId: string | null;
  
  // Actions
  setBusinesses: (businesses: Business[]) => void;
  addBusiness: (business: Business) => void;
  updateBusiness: (id: string, updates: Partial<Business>) => void;
  removeBusiness: (id: string) => void;
  selectBusiness: (id: string | null) => void;
}

export const useBusinessStore = create<BusinessState>((set) => ({
  businesses: [],
  selectedId: null,
  
  setBusinesses: (businesses) => set({ businesses }),
  
  addBusiness: (business) => set((state) => ({
    businesses: [...state.businesses, business],
  })),
  
  updateBusiness: (id, updates) => set((state) => ({
    businesses: state.businesses.map((b) =>
      b.id === id ? { ...b, ...updates } : b
    ),
  })),
  
  removeBusiness: (id) => set((state) => ({
    businesses: state.businesses.filter((b) => b.id !== id),
    selectedId: state.selectedId === id ? null : state.selectedId,
  })),
  
  selectBusiness: (id) => set({ selectedId: id }),
}));
```

### Step 8: Create Components (15% of time)

#### 8.1 Card Component

```typescript
// src/features/business/components/BusinessCard.tsx

import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { Building2 } from 'lucide-react-native';
import type { Business } from '../types';

interface BusinessCardProps {
  business: Business;
  onPress?: (id: string) => void;
  transactionCount?: number;
}

export function BusinessCard({ business, onPress, transactionCount }: BusinessCardProps) {
  return (
    <Pressable onPress={() => onPress?.(business.id)}>
      <Card className="p-4 m-2 flex-row items-center">
        <View className="w-12 h-12 rounded-full bg-primary/10 items-center justify-center">
          <Icon name={Building2} className="w-6 h-6 text-primary" />
        </View>
        
        <View className="flex-1 ml-4">
          <Text className="text-lg font-semibold">{business.name}</Text>
          <Badge variant="secondary">{business.type}</Badge>
        </View>
        
        {transactionCount !== undefined && (
          <View className="items-end">
            <Text className="text-sm text-muted-foreground">
              {transactionCount} transactions
            </Text>
          </View>
        )}
      </Card>
    </Pressable>
  );
}
```

#### 8.2 Form Component

```typescript
// src/features/business/components/BusinessForm.tsx

import { useState } from 'react';
import { View } from 'react-native';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectItem } from '@/components/ui/select';
import type { Business, CreateBusinessDTO, UpdateBusinessDTO } from '../types';

const BUSINESS_TYPES = [
  { value: 'retail', label: 'Retail' },
  { value: 'service', label: 'Service' },
  { value: 'manufacturing', label: 'Manufacturing' },
  { value: 'other', label: 'Other' },
];

interface BusinessFormProps {
  initialData?: Business;
  onSubmit: (data: CreateBusinessDTO | UpdateBusinessDTO) => void;
  onCancel?: () => void;
  isLoading?: boolean;
  errors?: Record<string, string>;
}

export function BusinessForm({
  initialData,
  onSubmit,
  onCancel,
  isLoading,
  errors = {},
}: BusinessFormProps) {
  const [name, setName] = useState(initialData?.name || '');
  const [type, setType] = useState(initialData?.type || 'retail');
  const [description, setDescription] = useState(initialData?.description || '');
  
  const handleSubmit = () => {
    const data = initialData
      ? { name, type, description }
      : { name, type, description };
    onSubmit(data);
  };
  
  return (
    <View className="space-y-4">
      <View>
        <Label>Business Name</Label>
        <Input
          value={name}
          onChangeText={setName}
          placeholder="Enter business name"
        />
        {errors.name && (
          <Text className="text-sm text-destructive mt-1">{errors.name}</Text>
        )}
      </View>
      
      <View>
        <Label>Type</Label>
        <Select value={type} onValueChange={setType}>
          {BUSINESS_TYPES.map((t) => (
            <SelectItem key={t.value} value={t.value} label={t.label} />
          ))}
        </Select>
      </View>
      
      <View>
        <Label>Description</Label>
        <Input
          value={description}
          onChangeText={setDescription}
          placeholder="Optional description"
          multiline
          numberOfLines={3}
        />
      </View>
      
      <View className="flex-row space-x-2 mt-4">
        {onCancel && (
          <Button variant="outline" onPress={onCancel} className="flex-1">
            Cancel
          </Button>
        )}
        <Button onPress={handleSubmit} disabled={isLoading} className="flex-1">
          {isLoading ? 'Saving...' : initialData ? 'Update' : 'Create'}
        </Button>
      </View>
    </View>
  );
}
```

### Step 9: Create Screens (10% of time)

#### 9.1 List Screen

```typescript
// src/features/business/screens/BusinessListScreen.tsx

import { FlatList, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '@/components/Screen';
import { FAB } from '@/components/ui/fab';
import { EmptyState } from '@/components/EmptyState';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { useBusinessList } from '../hooks/useBusinessList';
import { BusinessCard } from '../components/BusinessCard';

export function BusinessListScreen() {
  const router = useRouter();
  const { businesses, isLoading, refresh } = useBusinessList();
  
  if (isLoading) {
    return (
      <Screen>
        <LoadingSpinner />
      </Screen>
    );
  }
  
  if (businesses.length === 0) {
    return (
      <Screen>
        <EmptyState
          title="No Businesses"
          description="Create your first business to get started"
          action={{
            label: 'Add Business',
            onPress: () => router.push('/business/new'),
          }}
        />
        <FAB onPress={() => router.push('/business/new')} />
      </Screen>
    );
  }
  
  return (
    <Screen>
      <FlatList
        data={businesses}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <BusinessCard
            business={item}
            onPress={(id) => router.push(`/business/${id}`)}
          />
        )}
        onRefresh={refresh}
        refreshing={isLoading}
      />
      <FAB onPress={() => router.push('/business/new')} />
    </Screen>
  );
}
```

### Step 10: Add Navigation (5% of time)

```typescript
// app/(tabs)/business.tsx
export { BusinessListScreen as default } from '@/features/business';

// app/business/[id].tsx
import { useLocalSearchParams } from 'expo-router';
import { BusinessDetailScreen } from '@/features/business';

export default function BusinessDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <BusinessDetailScreen id={id} />;
}

// app/business/new.tsx
export { BusinessEditScreen as default } from '@/features/business';
```

## Code Standards

### Naming Conventions

| Type | Convention | Example |
|------|------------|---------|
| Components | PascalCase | `BusinessCard` |
| Hooks | camelCase with `use` | `useBusinessList` |
| Services | PascalCase | `BusinessService` |
| Types | PascalCase | `CreateBusinessDTO` |
| Constants | UPPER_SNAKE_CASE | `MAX_BUSINESS_NAME_LENGTH` |
| Files | camelCase or PascalCase | `businessCard.tsx` or `BusinessCard.tsx` |

### File Organization

```typescript
// 1. Imports: External → Internal → Types
import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { useBusiness } from '../hooks/useBusiness';
import type { Business } from '../types';

// 2. Types (if needed)
interface Props {
  business: Business;
}

// 3. Component
export function BusinessCard({ business }: Props) {
  return <View>...</View>;
}
```

### Error Handling

```typescript
// Always handle errors at the hook level
const [error, setError] = useState<Error | null>(null);

try {
  await operation();
} catch (err) {
  setError(err as Error);
  // Log to error tracking service
  console.error('Operation failed:', err);
}

// Display errors in UI
{error && <ErrorMessage error={error} />}
```

## Testing Requirements

### Minimum Test Coverage

| Type | Coverage | Required |
|------|----------|----------|
| Services | 90% | Yes |
| Hooks | 70% | Yes |
| Components | 60% | Yes |
| Screens | 40% | No |

### Test Structure

```typescript
describe('Feature', () => {
  describe('Component/Function', () => {
    describe('when [condition]', () => {
      it('should [expected behavior]', () => {
        // Test
      });
    });
  });
});
```

## Documentation Requirements

Every feature must include:

1. **Feature README** - Overview and usage
2. **JSDoc comments** - All public APIs
3. **Type definitions** - All interfaces/types
4. **Code examples** - Complex features

## Review Process

### Before Submitting PR

- [ ] All tests passing
- [ ] Linting passes
- [ ] TypeScript compiles
- [ ] Feature works on iOS
- [ ] Feature works on Android
- [ ] Documentation updated
- [ ] CHANGELOG updated (if applicable)

### PR Template

```markdown
## Feature: [Name]

### Description
[Brief description]

### Changes
- [List of changes]

### Testing
- [How to test]

### Screenshots
[If UI changes]

### Checklist
- [ ] Tests passing
- [ ] Documentation updated
- [ ] Code reviewed
```

---

## Quick Reference

### File Templates

Available in `/docs/templates/`

### Common Commands

```bash
# Generate feature
npm run generate:feature [name]

# Run tests
npm test -- [pattern]

# Type check
npx tsc --noEmit

# Lint
npm run lint
```

### Getting Help

- Architecture questions: See [Architecture Guide](./architecture-guide.md)
- Setup issues: See [Quick Start](./quickstart.md)
- Troubleshooting: See [Troubleshooting Guide](./troubleshooting.md)
