# Architecture Guide

## Introduction

This guide provides a deep dive into the Munsi application architecture. It's intended for developers who want to understand the system design, make architectural decisions, or contribute to core infrastructure.

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Feature-Driven Architecture](#feature-driven-architecture)
3. [Clean Architecture Layers](#clean-architecture-layers)
4. [Data Flow](#data-flow)
5. [State Management](#state-management)
6. [Navigation](#navigation)
7. [Data Layer](#data-layer)
8. [Testing Strategy](#testing-strategy)
9. [Common Patterns](#common-patterns)

## Architecture Overview

### High-Level Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                        Presentation Layer                        │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │
│  │   Screens   │  │ Components  │  │        Hooks            │  │
│  │             │  │             │  │  (Business Logic)       │  │
│  │  - Views    │  │  - UI       │  │                         │  │
│  │  - Layout   │  │  - Feature  │  │  - useBusiness          │  │
│  └──────┬──────┘  └──────┬──────┘  │  - useTransactions      │  │
│         │                │         └─────────────────────────┘  │
│         └────────────────┘                                      │
└────────────────────────┬────────────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────────────┐
│                      Application Layer                           │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │                      Services                            │    │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐  │    │
│  │  │  Business   │  │  People     │  │  Transactions   │  │    │
│  │  │  Service    │  │  Service    │  │  Service        │  │    │
│  │  └─────────────┘  └─────────────┘  └─────────────────┘  │    │
│  └─────────────────────────────────────────────────────────┘    │
└────────────────────────┬────────────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────────────┐
│                        Data Layer                                │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │                   Repository Pattern                     │    │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐  │    │
│  │  │  Business   │  │  People     │  │  Transactions   │  │    │
│  │  │ Repository  │  │ Repository  │  │ Repository      │  │    │
│  │  └─────────────┘  └─────────────┘  └─────────────────┘  │    │
│  └─────────────────────────────────────────────────────────┘    │
└────────────────────────┬────────────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────────────┐
│                      Storage Layer                               │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │                      SQLite                              │    │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐  │    │
│  │  │ businesses  │  │   people    │  │  transactions   │  │    │
│  │  │    table    │  │    table    │  │     table       │  │    │
│  │  └─────────────┘  └─────────────┘  └─────────────────┘  │    │
│  └─────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────┘
```

## Feature-Driven Architecture

### What is Feature-Driven Architecture?

Feature-Driven Architecture organizes code by **feature** rather than by **technical layer**. This means all code related to a specific feature lives together in a single directory.

### Benefits

1. **High Cohesion**: Everything related to a feature is together
2. **Low Coupling**: Features are independent
3. **Clear Boundaries**: Easy to understand what belongs where
4. **Scalable**: New features follow a clear pattern
5. **Team Friendly**: Teams can own features independently

### Feature Structure

```
src/features/business/
├── api/                    # External API calls (if any)
│   └── business.api.ts
├── components/             # Feature-specific components
│   ├── BusinessCard.tsx
│   ├── BusinessList.tsx
│   └── BusinessForm.tsx
├── hooks/                  # Feature-specific hooks
│   ├── useBusiness.ts
│   ├── useBusinessList.ts
│   └── useCreateBusiness.ts
├── screens/                # Feature screens
│   ├── BusinessListScreen.tsx
│   ├── BusinessDetailScreen.tsx
│   └── BusinessEditScreen.tsx
├── services/               # Business logic
│   ├── business.service.ts
│   ├── business.repository.ts
│   └── business.repository.impl.ts
├── store/                  # State management
│   └── businessStore.ts
├── types/                  # TypeScript types
│   └── business.types.ts
├── utils/                  # Feature utilities
│   └── business.utils.ts
├── __tests__/              # Tests
│   ├── business.service.test.ts
│   └── BusinessCard.test.tsx
├── index.ts                # Public API exports
└── README.md               # Feature documentation
```

### Public API Pattern

Each feature exports only what should be public:

```typescript
// features/business/index.ts

// Screens - what other features might navigate to
export { BusinessListScreen } from './screens/BusinessListScreen';
export { BusinessDetailScreen } from './screens/BusinessDetailScreen';

// Components - reusable within the app
export { BusinessCard } from './components/BusinessCard';

// Hooks - for other features to use
export { useBusiness } from './hooks/useBusiness';
export { useBusinessList } from './hooks/useBusinessList';

// Types
export type { 
  Business, 
  CreateBusinessDTO, 
  UpdateBusinessDTO 
} from './types/business.types';

// Services - for complex operations
export { BusinessService } from './services/business.service';

// NOT exported (internal implementation):
// - Repository implementations
// - Internal components
// - Store implementation details
// - Internal utilities
```

### Cross-Feature Communication

Features should not import from each other. Instead, use these patterns:

#### Pattern 1: Props

```typescript
// features/business/components/BusinessCard.tsx
interface BusinessCardProps {
  business: Business;
  onSelect: (businessId: string) => void;
  transactionCount?: number; // From transactions feature
}

// features/transactions/screens/TransactionScreen.tsx
import { BusinessCard } from '@/features/business';

function TransactionScreen() {
  const { count } = useTransactionCount(businessId);
  
  return (
    <BusinessCard 
      business={business}
      onSelect={handleSelect}
      transactionCount={count} // Pass data via props
    />
  );
}
```

#### Pattern 2: Events

```typescript
// core/events/eventBus.ts
type EventCallback = (data: unknown) => void;

class EventBus {
  private events: Map<string, EventCallback[]> = new Map();
  
  on(event: string, callback: EventCallback) {
    if (!this.events.has(event)) {
      this.events.set(event, []);
    }
    this.events.get(event)!.push(callback);
  }
  
  emit(event: string, data: unknown) {
    this.events.get(event)?.forEach(cb => cb(data));
  }
}

export const eventBus = new EventBus();

// features/business/services/business.service.ts
import { eventBus } from '@/core/events';

async function deleteBusiness(id: string) {
  await repository.delete(id);
  eventBus.emit('business:deleted', { id });
}

// features/transactions/store/transactionStore.ts
eventBus.on('business:deleted', ({ id }) => {
  // Clean up transactions for deleted business
  removeTransactionsByBusiness(id);
});
```

#### Pattern 3: Global State

```typescript
// Use Zustand for shared state
const useAppStore = create<AppState>((set) => ({
  selectedBusinessId: null,
  setSelectedBusinessId: (id) => set({ selectedBusinessId: id }),
}));

// Any feature can use this
const selectedId = useAppStore((state) => state.selectedBusinessId);
```

## Clean Architecture Layers

### Dependency Rule

Dependencies can only point **inward**:

```
Presentation (depends on) → Application (depends on) → Domain (depends on) → Data
```

### Layer Responsibilities

#### 1. Presentation Layer

**Responsibilities**:
- Render UI
- Handle user input
- Call hooks for business logic
- No direct data access

**Examples**:
```typescript
// screens/BusinessListScreen.tsx
export function BusinessListScreen() {
  const { businesses, isLoading } = useBusinessList();
  const router = useRouter();
  
  if (isLoading) return <LoadingSpinner />;
  
  return (
    <Screen>
      <FlatList
        data={businesses}
        renderItem={({ item }) => (
          <BusinessCard 
            business={item} 
            onPress={() => router.push(`/business/${item.id}`)}
          />
        )}
      />
    </Screen>
  );
}
```

#### 2. Application Layer (Hooks & Services)

**Responsibilities**:
- Orchestrate business logic
- Coordinate between presentation and data
- Manage state
- Handle side effects

**Examples**:
```typescript
// hooks/useBusinessList.ts
export function useBusinessList() {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      const data = await businessService.getAll();
      setBusinesses(data);
      setIsLoading(false);
    };
    load();
  }, []);
  
  return { businesses, isLoading };
}

// services/business.service.ts
export class BusinessService {
  constructor(private repository: BusinessRepository) {}
  
  async createBusiness(data: CreateBusinessDTO): Promise<Business> {
    // Validation
    if (!data.name?.trim()) {
      throw new ValidationError('Name is required');
    }
    
    // Business logic
    const normalizedData = {
      ...data,
      name: data.name.trim(),
    };
    
    // Data access
    return this.repository.create(normalizedData);
  }
}
```

#### 3. Data Layer (Repository)

**Responsibilities**:
- Abstract data access
- Map between entities and database rows
- Handle database transactions
- No business logic

**Examples**:
```typescript
// services/business.repository.ts (interface)
export interface BusinessRepository {
  getAll(): Promise<Business[]>;
  getById(id: string): Promise<Business | null>;
  create(data: CreateBusinessDTO): Promise<Business>;
  update(id: string, data: UpdateBusinessDTO): Promise<Business>;
  delete(id: string): Promise<void>;
}

// services/business.repository.impl.ts (implementation)
export class SQLiteBusinessRepository implements BusinessRepository {
  constructor(private db: SQLiteDatabase) {}
  
  async getAll(): Promise<Business[]> {
    const rows = await this.db.getAllAsync<BusinessRow>(
      'SELECT * FROM businesses WHERE deleted_at IS NULL'
    );
    return rows.map(this.mapRowToEntity);
  }
  
  private mapRowToEntity(row: BusinessRow): Business {
    return {
      id: row.id,
      name: row.name,
      type: row.type as BusinessType,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
```

## Data Flow

### Complete Data Flow Example

```
User clicks "Create Business" button
         ↓
Presentation Layer: Screen calls hook
         ↓
Hook: Calls service method
         ↓
Service: Validates input, applies business logic
         ↓
Service: Calls repository
         ↓
Repository: Executes SQL, maps result
         ↓
SQLite: Persists data
         ↓
Repository: Returns entity
         ↓
Service: Returns result
         ↓
Hook: Updates state
         ↓
Presentation: Re-renders with new data
```

### Code Example

```typescript
// 1. User interaction in Screen
// screens/BusinessCreateScreen.tsx
export function BusinessCreateScreen() {
  const [name, setName] = useState('');
  const { createBusiness, isLoading, error } = useCreateBusiness();
  
  const handleSubmit = async () => {
    await createBusiness({ name, type: 'retail' });
    router.back();
  };
  
  return (
    <View>
      <Input value={name} onChangeText={setName} />
      <Button onPress={handleSubmit} disabled={isLoading}>
        Create
      </Button>
    </View>
  );
}

// 2. Hook orchestrates the operation
// hooks/useCreateBusiness.ts
export function useCreateBusiness() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const addBusiness = useBusinessStore((s) => s.addBusiness);
  
  const createBusiness = async (data: CreateBusinessDTO) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const business = await businessService.create(data);
      addBusiness(business); // Update local state
      return business;
    } catch (err) {
      setError(err as Error);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };
  
  return { createBusiness, isLoading, error };
}

// 3. Service applies business logic
// services/business.service.ts
export class BusinessService {
  async create(data: CreateBusinessDTO): Promise<Business> {
    // Validation
    if (!data.name?.trim()) {
      throw new ValidationError('Name is required');
    }
    
    // Business logic
    const normalizedData = {
      ...data,
      name: data.name.trim(),
    };
    
    // Delegate to repository
    return this.repository.create(normalizedData);
  }
}

// 4. Repository handles data access
// services/business.repository.impl.ts
export class SQLiteBusinessRepository {
  async create(data: CreateBusinessDTO): Promise<Business> {
    const id = generateUUID();
    const now = Date.now();
    
    await this.db.runAsync(
      'INSERT INTO businesses (id, name, type, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      [id, data.name, data.type, now, now]
    );
    
    return this.getById(id) as Promise<Business>;
  }
}
```

## State Management

### When to Use What

| State Type | Solution | Use Case |
|------------|----------|----------|
| Local UI | useState | Form inputs, toggles, modals |
| Feature State | Zustand | Business list, selected items |
| Global State | Zustand | Theme, user, auth |
| Server State | TanStack Query | API data, caching |
| URL State | Expo Router | Current screen, params |

### Zustand Best Practices

```typescript
// 1. Small, focused stores
interface BusinessState {
  businesses: Business[];
  selectedId: string | null;
  isLoading: boolean;
  fetchBusinesses: () => Promise<void>;
  selectBusiness: (id: string | null) => void;
}

export const useBusinessStore = create<BusinessState>((set, get) => ({
  businesses: [],
  selectedId: null,
  isLoading: false,
  
  fetchBusinesses: async () => {
    set({ isLoading: true });
    const businesses = await businessRepository.getAll();
    set({ businesses, isLoading: false });
  },
  
  selectBusiness: (id) => set({ selectedId: id }),
}));

// 2. Select only what you need
// GOOD: Component only re-renders when selectedId changes
const selectedId = useBusinessStore((state) => state.selectedId);

// BAD: Component re-renders on any store change
const { selectedId } = useBusinessStore();

// 3. Use selectors for derived state
const totalBalance = useTransactionStore(
  useCallback(
    (state) => state.transactions.reduce((sum, t) => sum + t.amount, 0),
    []
  )
);
```

## Navigation

### Expo Router File Structure

```
app/
├── _layout.tsx              # Root layout (wraps everything)
├── (tabs)/                  # Tab group
│   ├── _layout.tsx         # Tab configuration
│   ├── index.tsx           # Home/Dashboard
│   ├── business.tsx        # Business list tab
│   ├── people.tsx          # People list tab
│   └── settings.tsx        # Settings tab
├── business/                # Business routes
│   └── [id].tsx            # Business detail (dynamic route)
├── people/
│   └── [id].tsx
└── transactions/
    └── [id].tsx
```

### Navigation Types

```typescript
// core/navigation/types.ts
export type RootStackParamList = {
  '(tabs)': NavigatorScreenParams<TabParamList>;
  'business/[id]': { id: string };
  'people/[id]': { id: string };
};

export type TabParamList = {
  index: undefined;
  business: undefined;
  people: undefined;
  settings: undefined;
};

// Usage in screen
import { useLocalSearchParams } from 'expo-router';

export default function BusinessDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Use id to fetch business details
}
```

### Navigation from Code

```typescript
import { router } from 'expo-router';

// Navigate to screen
router.push('/business/123');

// Navigate with params
router.push({
  pathname: '/business/[id]',
  params: { id: '123' }
});

// Go back
router.back();

// Replace current screen
router.replace('/business');

// Navigate to tabs
router.push('/(tabs)/business');
```

## Data Layer Deep Dive

### Repository Pattern Benefits

1. **Testability**: Easy to mock for testing
2. **Flexibility**: Can swap implementations
3. **Single Responsibility**: Only data access
4. **Caching**: Can add caching layer

### Repository Implementation

```typescript
// 1. Define interface
export interface BusinessRepository {
  getAll(): Promise<Business[]>;
  getById(id: string): Promise<Business | null>;
  create(data: CreateBusinessDTO): Promise<Business>;
  update(id: string, data: UpdateBusinessDTO): Promise<Business>;
  delete(id: string): Promise<void>;
  search(query: string): Promise<Business[]>;
}

// 2. Create implementation
export class SQLiteBusinessRepository implements BusinessRepository {
  constructor(private db: SQLiteDatabase) {}
  
  async getAll(): Promise<Business[]> {
    const rows = await this.db.getAllAsync<BusinessRow>(
      'SELECT * FROM businesses WHERE deleted_at IS NULL ORDER BY name'
    );
    return rows.map(this.mapRowToEntity);
  }
  
  async search(query: string): Promise<Business[]> {
    const rows = await this.db.getAllAsync<BusinessRow>(
      `SELECT * FROM businesses 
       WHERE deleted_at IS NULL 
       AND name LIKE ?
       ORDER BY name`,
      [`%${query}%`]
    );
    return rows.map(this.mapRowToEntity);
  }
  
  private mapRowToEntity(row: BusinessRow): Business {
    return {
      id: row.id,
      name: row.name,
      type: row.type as BusinessType,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at,
    };
  }
}

// 3. Create mock for testing
export class MockBusinessRepository implements BusinessRepository {
  private businesses: Business[] = [];
  
  async getAll(): Promise<Business[]> {
    return this.businesses.filter(b => !b.deletedAt);
  }
  
  async create(data: CreateBusinessDTO): Promise<Business> {
    const business: Business = {
      id: generateUUID(),
      ...data,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      deletedAt: null,
    };
    this.businesses.push(business);
    return business;
  }
  
  // ... other methods
}
```

## Testing Strategy

### Test Organization

```
features/business/
├── components/
│   ├── BusinessCard.tsx
│   └── BusinessCard.test.tsx        # Co-located
├── hooks/
│   ├── useBusiness.ts
│   └── useBusiness.test.ts
├── services/
│   ├── business.service.ts
│   └── business.service.test.ts
└── __tests__/
    └── integration.test.ts           # Integration tests
```

### Unit Test Example

```typescript
// services/business.service.test.ts
import { BusinessService } from './business.service';
import { MockBusinessRepository } from './business.repository.mock';

describe('BusinessService', () => {
  let service: BusinessService;
  let repository: MockBusinessRepository;
  
  beforeEach(() => {
    repository = new MockBusinessRepository();
    service = new BusinessService(repository);
  });
  
  describe('create', () => {
    it('should create a business with valid data', async () => {
      const data = { name: 'Test Business', type: 'retail' };
      const business = await service.create(data);
      
      expect(business.name).toBe('Test Business');
      expect(business.id).toBeDefined();
    });
    
    it('should throw error for empty name', async () => {
      await expect(service.create({ name: '' }))
        .rejects
        .toThrow('Name is required');
    });
    
    it('should trim the name', async () => {
      const business = await service.create({ name: '  Test  ' });
      expect(business.name).toBe('Test');
    });
  });
});
```

### Component Test Example

```typescript
// components/BusinessCard.test.tsx
import { render, fireEvent } from '@testing-library/react-native';
import { BusinessCard } from './BusinessCard';

const mockBusiness = {
  id: '1',
  name: 'Test Business',
  type: 'retail',
};

describe('BusinessCard', () => {
  it('renders business name', () => {
    const { getByText } = render(
      <BusinessCard business={mockBusiness} onPress={() => {}} />
    );
    
    expect(getByText('Test Business')).toBeTruthy();
  });
  
  it('calls onPress when pressed', () => {
    const onPress = jest.fn();
    const { getByTestId } = render(
      <BusinessCard business={mockBusiness} onPress={onPress} />
    );
    
    fireEvent.press(getByTestId('business-card'));
    expect(onPress).toHaveBeenCalledWith('1');
  });
});
```

## Common Patterns

### 1. Loading States

```typescript
function BusinessListScreen() {
  const { businesses, isLoading, error } = useBusinessList();
  
  if (isLoading) return <LoadingSpinner />;
  if (error) return <ErrorMessage error={error} />;
  if (businesses.length === 0) return <EmptyState />;
  
  return <BusinessList businesses={businesses} />;
}
```

### 2. Optimistic Updates

```typescript
function useDeleteBusiness() {
  const deleteBusiness = useBusinessStore((s) => s.deleteBusiness);
  const addBusiness = useBusinessStore((s) => s.addBusiness);
  
  return async (id: string) => {
    // Optimistically remove
    const business = getBusinessById(id);
    deleteBusiness(id);
    
    try {
      await businessRepository.delete(id);
    } catch (error) {
      // Rollback on error
      addBusiness(business);
      throw error;
    }
  };
}
```

### 3. Pull-to-Refresh

```typescript
function BusinessListScreen() {
  const { businesses, isLoading, refresh } = useBusinessList();
  const [refreshing, setRefreshing] = useState(false);
  
  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };
  
  return (
    <FlatList
      data={businesses}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    />
  );
}
```

### 4. Infinite Scroll

```typescript
function TransactionListScreen() {
  const { transactions, loadMore, hasMore, isLoading } = useTransactions();
  
  return (
    <FlashList
      data={transactions}
      onEndReached={hasMore ? loadMore : undefined}
      onEndReachedThreshold={0.5}
      ListFooterComponent={isLoading ? <LoadingSpinner /> : null}
    />
  );
}
```

### 5. Form Handling

```typescript
function BusinessForm({ initialData }: { initialData?: Business }) {
  const [formData, setFormData] = useState({
    name: initialData?.name || '',
    type: initialData?.type || 'retail',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  
  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.name.trim()) newErrors.name = 'Name is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };
  
  const handleSubmit = async () => {
    if (!validate()) return;
    await businessService.create(formData);
  };
  
  return (
    <View>
      <Input
        value={formData.name}
        onChangeText={(text) => setFormData({ ...formData, name: text })}
        error={errors.name}
      />
      <Button onPress={handleSubmit}>Save</Button>
    </View>
  );
}
```

## Further Reading

- [Architecture Decision Records](../architecture/decisions/)
- [API Documentation](../api/)
- [Feature Development Workflow](./feature-workflow.md)
- [Troubleshooting Guide](./troubleshooting.md)
- [Expo Router Docs](https://docs.expo.dev/router/introduction/)
- [Zustand Docs](https://docs.pmnd.rs/zustand)
