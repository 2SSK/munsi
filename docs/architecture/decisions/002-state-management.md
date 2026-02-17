# ADR-002: State Management Strategy

## Status

**Accepted**

## Context

### Current State
The application currently uses React Context for state management (ThemeContext). As the application grows, we need a more robust state management solution.

### Goals
1. Simple and predictable state management
2. Minimal boilerplate
3. Excellent TypeScript support
4. Good developer experience (DevTools, debugging)
5. Performance optimized
6. Easy testing

### Constraints
- Must work with React Native
- Must support persistence where needed
- Must integrate well with Expo
- Team familiarity with chosen solution

## Decision

We will use a **hybrid approach** with multiple state management solutions based on use case:

### 1. Zustand - Global & Feature State
For global state and complex feature state that needs to be accessed across components.

### 2. TanStack Query (React Query) - Server State
For data fetching, caching, and synchronization with external sources.

### 3. React Context - Theme & Localization
For truly global, rarely-changing state like theme and localization.

### 4. useState/useReducer - Local State
For component-level state that doesn't need to be shared.

## Consequences

### Positive

- **Zustand Benefits:**
  - Minimal boilerplate
  - No providers needed
  - Excellent TypeScript support
  - Small bundle size (~1KB)
  - DevTools support
  - Easy to test

- **TanStack Query Benefits:**
  - Automatic caching
  - Background refetching
  - Optimistic updates
  - Request deduplication
  - Error handling
  - Pagination support

- **Flexibility**: Each tool is used for what it does best

### Negative

- **Multiple Libraries**: Team needs to learn multiple APIs
- **Decision Overhead**: Need to decide which tool to use for each state
- **Bundle Size**: Multiple libraries increase bundle size slightly

### Neutral

- **Learning Curve**: Zustand is similar to Redux but simpler

## Alternatives Considered

### Option 1: Redux Toolkit

**Description**: Industry standard state management

**Pros:**
- Mature ecosystem
- Excellent DevTools
- Well-documented patterns

**Cons:**
- Significant boilerplate
- Complex setup
- Overkill for our needs

**Decision**: Rejected - too complex, too much boilerplate

### Option 2: Jotai / Recoil

**Description**: Atomic state management

**Pros:**
- Fine-grained reactivity
- Good performance
- React-style API

**Cons:**
- Newer ecosystem
- Different mental model
- Less documentation

**Decision**: Rejected - team more familiar with store-based patterns

### Option 3: MobX

**Description**: Observable state management

**Pros:**
- Minimal boilerplate
- Automatic tracking
- Powerful

**Cons:**
- Magic/implicit behavior
- Harder to debug
- Larger bundle size

**Decision**: Rejected - prefer explicit state management

### Option 4: React Context Only

**Description**: Use only built-in React Context

**Pros:**
- No additional dependencies
- Built into React

**Cons:**
- Performance issues with frequent updates
- Provider hell
- Hard to debug

**Decision**: Rejected - doesn't scale well

## Implementation Details

### Zustand Store Structure

```typescript
// core/store/appStore.ts
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface AppState {
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      theme: 'light',
      setTheme: (theme) => set({ theme }),
    }),
    {
      name: 'app-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);

// features/business/store/businessStore.ts
interface BusinessState {
  businesses: Business[];
  selectedBusiness: Business | null;
  isLoading: boolean;
  error: Error | null;
  fetchBusinesses: () => Promise<void>;
  selectBusiness: (id: string) => void;
}

export const useBusinessStore = create<BusinessState>((set, get) => ({
  businesses: [],
  selectedBusiness: null,
  isLoading: false,
  error: null,
  
  fetchBusinesses: async () => {
    set({ isLoading: true, error: null });
    try {
      const businesses = await businessRepository.getAll();
      set({ businesses, isLoading: false });
    } catch (error) {
      set({ error: error as Error, isLoading: false });
    }
  },
  
  selectBusiness: (id: string) => {
    const business = get().businesses.find(b => b.id === id);
    set({ selectedBusiness: business || null });
  },
}));
```

### TanStack Query Setup

```typescript
// core/queryClient.ts
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 30,   // 30 minutes
      retry: 2,
      refetchOnWindowFocus: false,
    },
  },
});

// app/_layout.tsx
import { QueryClientProvider } from '@tanstack/react-query';

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <Slot />
    </QueryClientProvider>
  );
}

// Usage in component
import { useQuery, useMutation } from '@tanstack/react-query';

function BusinessList() {
  const { data: businesses, isLoading } = useQuery({
    queryKey: ['businesses'],
    queryFn: () => businessRepository.getAll(),
  });
  
  const createMutation = useMutation({
    mutationFn: businessRepository.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['businesses'] });
    },
  });
  
  // ...
}
```

### State Selection Patterns

```typescript
// Good: Select only what you need
const theme = useAppStore((state) => state.theme);

// Good: Use selectors for computed values
const activeBusinesses = useBusinessStore(
  useCallback(
    (state) => state.businesses.filter(b => b.status === 'active'),
    []
  )
);

// Bad: Destructuring causes re-renders
const { businesses, isLoading } = useBusinessStore(); // ❌ Subscribes to all changes
```

### When to Use Each Tool

| Use Case | Recommended Tool | Example |
|----------|------------------|---------|
| Theme, Locale | Context | `ThemeContext` |
| User Auth State | Zustand | `useAuthStore` |
| Feature Data | Zustand | `useBusinessStore` |
| Form State | useState | `const [form, setForm] = useState()` |
| Server Data | TanStack Query | `useQuery({ queryKey: ['businesses'] })` |
| Caching | TanStack Query | Query cache |

## Dependencies

- [ADR-001: Feature-Driven Architecture](./001-feature-driven-architecture.md)
- [ADR-003: Data Layer](./003-data-layer.md)

## References

- [Zustand Documentation](https://docs.pmnd.rs/zustand/getting-started/introduction)
- [TanStack Query Documentation](https://tanstack.com/query/latest)
- [React Query vs Zustand](https://tkdodo.eu/blog/react-query-as-a-state-manager)

## Notes

- Avoid mixing Zustand and TanStack Query for the same data
- Use Zustand for client state, TanStack Query for server state
- Document state ownership clearly in feature READMEs

## Approval

| Role | Name | Date | Status |
|------|------|------|--------|
| Author | [Tech Lead] | 2026-02-16 | ✅ |
| Tech Lead | [Name] | 2026-02-16 | ✅ |
| Architect | [Name] | 2026-02-17 | ✅ |

---

**Last Updated:** 2026-02-16
**Tags:** #state-management #zustand #tanstack-query #architecture
