# Architecture Overview

## Executive Summary

This document provides a comprehensive overview of the Munsi application's architecture, detailing the transition from a monolithic to a feature-driven architecture optimized for SaaS-grade production requirements.

## Current State Analysis

### Monolithic Architecture (Legacy)

```
src/
├── app/                    # All screens mixed together
│   ├── (tabs)/            # Tab screens
│   ├── business/          # Business detail screen
│   ├── people/            # People detail screen
│   └── setting/           # Settings screens
├── components/            # All components in one folder
│   ├── ui/               # Generic UI components
│   ├── personal/         # Personal feature components
│   └── settings/         # Settings feature components
├── context/              # Global contexts
├── data/                 # Mock data
├── lib/                  # Utilities
└── types/                # Type definitions
```

**Problems:**
- Tight coupling between features
- Difficult to understand feature boundaries
- Hard to test in isolation
- No clear ownership
- Scalability issues

### Target Architecture (Feature-Driven)

```
src/
├── core/                  # Core infrastructure (cross-cutting)
│   ├── database/         # SQLite, migrations
│   ├── navigation/       # Navigation configuration
│   ├── theme/            # Theming system
│   ├── utils/            # Shared utilities
│   └── types/            # Global types
├── features/             # Feature modules
│   ├── auth/            # Authentication feature
│   ├── business/        # Business management
│   ├── people/          # People/Contacts
│   ├── transactions/    # Transaction management
│   ├── settings/        # App settings
│   └── analytics/       # Statistics & reports
├── components/           # Shared UI components
│   └── ui/              # Primitive components
├── app/                  # Expo Router entry points
│   └── (tabs)/          # Tab configurations
└── assets/              # Static assets
```

## Architecture Principles

### 1. Feature-Driven Organization

Each feature is self-contained with clear boundaries:

```typescript
// features/business/
├── api/                  # API layer (if using external APIs)
├── components/          # Feature-specific components
├── hooks/               # Feature-specific hooks
├── screens/             # Feature screens
├── services/            # Business logic
├── store/               # State management
├── types/               # Feature types
├── utils/               # Feature utilities
├── index.ts             # Public API
└── README.md            # Feature documentation
```

### 2. Clean Architecture Layers

```
┌─────────────────────────────────────┐
│           Presentation Layer        │  UI Components, Screens
│         (React Components)          │
├─────────────────────────────────────┤
│           Business Logic            │  Hooks, Services
│            (Hooks)                  │
├─────────────────────────────────────┤
│           Data Layer                │  Repositories, API Clients
│         (Repositories)              │
├─────────────────────────────────────┤
│           Storage Layer             │  SQLite, AsyncStorage
│         (Data Sources)              │
└─────────────────────────────────────┘
```

### 3. Dependency Rule

Dependencies point inward:
- **Outer layers** depend on **inner layers**
- **Inner layers** are **independent**
- **Domain logic** has no external dependencies

## Component Architecture

### UI Component Hierarchy

```
Primitives (ui/)
    ↓
Composite Components (components/)
    ↓
Feature Components (features/X/components/)
    ↓
Screens (features/X/screens/)
```

### Component Categories

1. **Primitive Components** (`components/ui/`)
   - Button, Input, Card, etc.
   - No business logic
   - Highly reusable
   - Styled with NativeWind

2. **Composite Components** (`components/`)
   - Composed from primitives
   - May have limited business logic
   - Cross-feature reusable

3. **Feature Components** (`features/X/components/`)
   - Feature-specific
   - Business logic included
   - Not reusable across features

## State Management

### State Categories

```typescript
// 1. Local UI State
const [isOpen, setIsOpen] = useState(false);

// 2. Feature State (Zustand)
const useBusinessStore = create<BusinessState>((set) => ({
  businesses: [],
  selectedBusiness: null,
  // ...
}));

// 3. Global State (Zustand)
const useAppStore = create<AppState>((set) => ({
  theme: 'light',
  user: null,
  // ...
}));

// 4. Server State (TanStack Query)
const { data: businesses } = useQuery({
  queryKey: ['businesses'],
  queryFn: fetchBusinesses,
});
```

### State Flow

```
User Action
    ↓
Hook (Business Logic)
    ↓
Service (Data Operation)
    ↓
Repository (Data Access)
    ↓
Database (Storage)
    ↓
State Update
    ↓
UI Re-render
```

## Data Layer

### Repository Pattern

```typescript
// features/business/services/business.repository.ts
interface BusinessRepository {
  getAll(): Promise<Business[]>;
  getById(id: string): Promise<Business | null>;
  create(business: CreateBusinessDTO): Promise<Business>;
  update(id: string, data: UpdateBusinessDTO): Promise<Business>;
  delete(id: string): Promise<void>;
}

class SQLiteBusinessRepository implements BusinessRepository {
  constructor(private db: SQLiteDatabase) {}
  
  async getAll(): Promise<Business[]> {
    const result = await this.db.getAllAsync<BusinessRow>(
      'SELECT * FROM businesses WHERE deleted_at IS NULL'
    );
    return result.map(rowToBusiness);
  }
  
  // ... other methods
}
```

### Database Schema

```sql
-- Core Tables
businesses
  - id (TEXT PRIMARY KEY)
  - name (TEXT NOT NULL)
  - type (TEXT)
  - created_at (INTEGER)
  - updated_at (INTEGER)
  - deleted_at (INTEGER)

people
  - id (TEXT PRIMARY KEY)
  - name (TEXT NOT NULL)
  - phone (TEXT)
  - email (TEXT)
  - created_at (INTEGER)
  - updated_at (INTEGER)
  - deleted_at (INTEGER)

transactions
  - id (TEXT PRIMARY KEY)
  - business_id (TEXT FK)
  - person_id (TEXT FK)
  - amount (REAL)
  - type (TEXT) -- 'credit' | 'debit'
  - description (TEXT)
  - created_at (INTEGER)
  - updated_at (INTEGER)
  - deleted_at (INTEGER)
```

## Navigation Architecture

### Expo Router Structure

```
app/
├── _layout.tsx              # Root layout
├── (tabs)/                  # Tab group
│   ├── _layout.tsx         # Tab layout
│   ├── index.tsx           # Home/Overview
│   ├── business.tsx        # Business list
│   ├── people.tsx          # People list
│   └── settings.tsx        # Settings
├── business/
│   └── [id].tsx            # Business detail
├── people/
│   └── [id].tsx            # Person detail
├── transactions/
│   └── [id].tsx            # Transaction detail
└── settings/
    ├── _layout.tsx         # Settings stack
    ├── accounts.tsx
    ├── backup.tsx
    └── ...
```

### Navigation Types

```typescript
// types/navigation.ts
export type RootStackParamList = {
  '(tabs)': undefined;
  'business/[id]': { id: string };
  'people/[id]': { id: string };
  'transactions/[id]': { id: string };
};

export type TabParamList = {
  index: undefined;
  business: undefined;
  people: undefined;
  settings: undefined;
};
```

## Feature Module Structure

### Business Feature Example

```typescript
// features/business/index.ts
export { BusinessListScreen } from './screens/BusinessListScreen';
export { BusinessDetailScreen } from './screens/BusinessDetailScreen';
export { BusinessCard } from './components/BusinessCard';
export { useBusinessStore } from './store/businessStore';
export { businessRepository } from './services/business.repository';
export type { Business, CreateBusinessDTO } from './types/business.types';

// features/business/screens/BusinessListScreen.tsx
export function BusinessListScreen() {
  const { businesses, isLoading } = useBusinessList();
  
  return (
    <Screen>
      <FlatList
        data={businesses}
        renderItem={({ item }) => <BusinessCard business={item} />}
      />
      <FAB onPress={() => router.push('/business/new')} />
    </Screen>
  );
}

// features/business/hooks/useBusinessList.ts
export function useBusinessList() {
  const { businesses, fetchBusinesses } = useBusinessStore();
  
  useEffect(() => {
    fetchBusinesses();
  }, []);
  
  return { businesses, isLoading: !businesses };
}
```

## Error Handling

### Error Boundaries

```typescript
// components/ErrorBoundary.tsx
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  
  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    logErrorToService(error, errorInfo);
  }
  
  render() {
    if (this.state.hasError) {
      return <ErrorFallback onReset={() => this.setState({ hasError: false })} />;
    }
    return this.props.children;
  }
}
```

### Error Types

```typescript
// core/types/errors.ts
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

export class NetworkError extends AppError {
  constructor(message: string = 'Network connection failed') {
    super(message, 'NETWORK_ERROR', 503);
  }
}
```

## Performance Guidelines

### Optimization Strategies

1. **Memoization**
   ```typescript
   const BusinessCard = memo(({ business, onPress }: Props) => {
     // Component logic
   });
   ```

2. **Virtualization**
   ```typescript
   <FlashList
     data={businesses}
     estimatedItemSize={100}
     renderItem={renderItem}
   />
   ```

3. **Code Splitting**
   ```typescript
   const BusinessDetailScreen = lazy(
     () => import('./features/business/screens/BusinessDetailScreen')
   );
   ```

4. **State Selectors**
   ```typescript
   const business = useBusinessStore(
     useCallback(state => state.businesses.find(b => b.id === id), [id])
   );
   ```

## Testing Strategy

### Test Pyramid

```
        /\
       /  \
      / E2E \              (5%)  Detox
     /________\
    /          \
   / Integration \         (15%)  React Native Testing Library
  /______________\
 /                \
/     Unit Tests    \      (80%)  Jest
/______________________\
```

### Test File Locations

```
features/business/
├── components/
│   ├── BusinessCard.tsx
│   └── BusinessCard.test.tsx        # Co-located tests
├── hooks/
│   ├── useBusinessList.ts
│   └── useBusinessList.test.ts
├── services/
│   ├── business.repository.ts
│   └── business.repository.test.ts
└── __tests__/
    └── integration.test.tsx         # Integration tests
```

## Security Considerations

1. **Data Storage**
   - Use encrypted storage for sensitive data
   - Implement proper access controls
   - Regular security audits

2. **Input Validation**
   - Validate all user inputs
   - Sanitize data before storage
   - Use TypeScript for compile-time safety

3. **Network Security**
   - HTTPS only
   - Certificate pinning
   - Request signing

## Monitoring & Analytics

### Metrics to Track

1. **Performance**
   - Screen load times
   - API response times
   - Database query performance

2. **Usage**
   - Feature adoption
   - User flows
   - Error rates

3. **Business**
   - Daily Active Users
   - Feature usage
   - Conversion rates

## Migration Strategy

See [Migration Documentation](../migration/) for detailed migration plans.

## References

- [Feature Module Template](../templates/feature-module/)
- [ADR Index](./decisions/)
- [API Documentation](../api/)
