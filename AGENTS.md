# AGENTS.md

Production-grade guidelines for agentic coding agents working in the Munsi React Native/Expo/NativeWind/Supabase codebase.

## Build/Lint/Test Commands

```bash
# Development
npm start                          # Start Expo dev server
npm run ios                        # Start iOS simulator
npm run android                    # Start Android emulator

# Testing
npm test                           # Run all tests
npm run test:watch                 # Watch mode
npm run test:coverage              # Run with coverage report
npm test -- path/to/file.test.ts   # Run single test file
npm test -- --testNamePattern="describe"  # Run tests matching pattern

# Type Checking
npm run type-check                 # TypeScript validation (always run after changes)
npm run validate                   # Run type-check + tests together

# Supabase
npx supabase gen types typescript --project-id <id> > src/types/database.types.ts
```

## Project Structure

```
src/
├── app/                    # Expo Router screens (file-based routing)
├── features/               # Feature modules (personal, business, people, settings)
│   └── {feature}/
│       ├── api/           # API layer
│       ├── hooks/         # Feature-specific hooks
│       ├── services/      # Business logic
│       ├── stores/        # Zustand state
│       ├── components/    # Feature components
│       ├── types.ts       # TypeScript types
│       └── index.ts       # Public API exports
├── shared/                 # Shared utilities (ui/, utils/, hooks/, types/)
├── providers/              # Context providers (ThemeProvider, AuthProvider)
├── services/               # Global services (supabase/, api/, storage/)
└── types/                  # Global types (Transaction, Account, database.types.ts)
```

## Import Aliases

Use path aliases: `@/*`, `@/features/*`, `@/shared/*`, `@/services/*`, `@/providers/*`, `@/config/*`

```typescript
import { Transaction } from '@/types';
import { cn } from '@/shared/utils';
import { useTheme } from '@/providers/ThemeProvider';
import { useTransactions } from '@/features/personal/hooks';
import { supabase } from '@/services/supabase/client';
```

---

## Code Style

### TypeScript
- Strict mode enabled - no `any` types without justification
- Always define return types for functions and hooks
- Use explicit interfaces for props and return types
- Use generated Supabase types: `Tables<'transactions'>`, `InsertTables<'transactions'>`

### React/React Native
- Prefer functional components with hooks
- Use `useCallback` for functions passed to children
- Use `useMemo` for expensive computations
- Handle loading, error, and empty states explicitly

```typescript
export function useTransactions(userId: string): UseTransactionsReturn {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTransactions = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const { data, error: fetchError } = await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (fetchError) throw fetchError;
      setTransactions(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch');
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  return { transactions, isLoading, error, refetch: fetchTransactions };
}
```

### Styling (NativeWind v4)
- Use NativeWind (Tailwind CSS for React Native)
- Use `cn()` utility for conditional/merged classes
- Apply `cssInterop` for custom components needing className support

```typescript
import { cn } from '@/shared/utils';

// Basic usage
<View className="p-4 rounded-lg bg-white dark:bg-gray-900" />

// Conditional classes
<View className={cn(
  'p-4 rounded-lg',
  isActive && 'bg-blue-500',
  isDisabled && 'opacity-50'
)} />
```

### Error Handling
- Wrap async operations in try/catch
- Log errors with context prefix: `console.error('[FeatureName] Operation failed:', error)`
- Convert Supabase errors to user-friendly messages

### Naming Conventions
| Type | Convention | Example |
|------|------------|---------|
| Components | PascalCase | `TransactionRow.tsx` |
| Hooks | camelCase + `use` | `useTransactions.ts` |
| Services | camelCase + Service | `transactionService.ts` |
| Types | PascalCase | `Transaction`, `MonthlyStats` |
| Utilities | camelCase | `formatCurrency`, `cn` |
| Constants | SCREAMING_SNAKE_CASE | `THEME_STORAGE_KEY` |

### File Organization
- One component/hook per file
- Co-locate tests in `__tests__` directories
- Export public API from `index.ts` barrel files

---

## Supabase Integration

### MCP (Managed / Proxy) Server

If you're running requests through an intermediate MCP (proxy/edge) server, point the client at the MCP URL and use the MCP publishable key.
This is useful when you need additional server logic, rate limiting, request signing, or to avoid exposing the raw Supabase URL behind certain environments.

Environment variables (recommended):
- `EXPO_PUBLIC_SUPABASE_MCP_URL` — optional MCP/proxy URL (if present, client will prefer this)
- `EXPO_PUBLIC_SUPABASE_MCP_ANON_KEY` — optional publishable key for the MCP server

Notes:
- MCP must preserve the underlying Supabase authentication semantics (bearer tokens, session cookies, CORS) so the client can use the normal Supabase auth flows.
- The DB schema used by the MCP must match the generated types used in the mobile app. Regenerate types after any schema change.

### Client Configuration

```typescript
// src/services/supabase/client.ts
import { AppState, Platform } from 'react-native';
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, processLock } from '@supabase/supabase-js';
// import type { Database } from '@/types/database.types';

// Prefer MCP env vars when present so we can route through the MCP proxy in staging/production
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_MCP_URL ?? process.env.EXPO_PUBLIC_SUPABASE_URL!;
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_MCP_ANON_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

// If you generate Supabase types, replace `any` with `Database` for stronger typing.
export const supabase = createClient<any>(
  SUPABASE_URL,
  SUPABASE_KEY,
  {
    auth: {
      storage: Platform.OS !== 'web' ? AsyncStorage : undefined,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      // processLock is supported in newer supabase-js; include if your version exposes it.
      storageKey: 'munsi-auth',
    },
  }
);

// Auto-refresh on app state change (call once in _layout.tsx)
export function setupSupabaseAutoRefresh() {
  if (Platform.OS === 'web') return () => {};
  return AppState.addEventListener('change', (state) => {
    state === 'active' ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh();
  }).remove;
}
```

### Auth Provider Pattern

```typescript
// src/providers/AuthProvider.tsx
export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setIsLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  return (
    <AuthContext.Provider value={{ session, isLoading, isAuthenticated: !!session }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
```

### Row Level Security (Required)

**Always enable RLS for user-owned tables:**

```sql
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions FORCE ROW LEVEL SECURITY;

-- Use (SELECT auth.uid()) pattern for caching
CREATE POLICY "users_own_transactions" ON transactions
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Always index RLS columns
CREATE INDEX idx_transactions_user_id ON transactions (user_id);
```

### Real-Time Subscriptions

```typescript
export function useRealtimeTransactions(userId: string) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  useEffect(() => {
    const channel = supabase
      .channel(`transactions:${userId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'transactions',
        filter: `user_id=eq.${userId}`,
      }, (payload) => {
        if (payload.eventType === 'INSERT') {
          setTransactions(prev => [payload.new as Transaction, ...prev]);
        } else if (payload.eventType === 'DELETE') {
          setTransactions(prev => prev.filter(t => t.id !== payload.old.id));
        }
      })
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [userId]);

  return transactions;
}
```

### Optimistic Updates

```typescript
export function useOptimisticDelete() {
  const deleteTransaction = useCallback(async (id: string, transactions: Transaction[]) => {
    const previous = transactions.find(t => t.id === id);
    setTransactions(prev => prev.filter(t => t.id !== id));

    try {
      const { error } = await supabase.from('transactions').delete().eq('id', id);
      if (error) throw error;
    } catch (error) {
      if (previous) setTransactions(prev => [...prev, previous]);
      throw error;
    }
  }, []);
}
```

---

## Performance

### FlashList Optimization

```typescript
import { FlashList } from '@shopify/flash-list';

<FlashList
  data={transactions}
  renderItem={({ item }) => <TransactionRow transaction={item} />}
  estimatedItemSize={60}
  keyExtractor={(item) => item.id}
/>
```

### Query Optimization

```sql
-- Composite indexes for common queries
CREATE INDEX idx_transactions_user_date ON transactions (user_id, created_at DESC);

-- Enable REPLICA IDENTITY FULL for real-time old_record data
ALTER TABLE transactions REPLICA IDENTITY FULL;
```

### Image Optimization

```typescript
// Use Supabase image transformations
const url = supabase.storage.from('avatars').getPublicUrl(path, {
  transform: { width: 200, height: 200, quality: 80 }
}).data.publicUrl;
```

---

## Testing

```typescript
import { renderHook, waitFor } from '@testing-library/react-native';

describe('useTransactions', () => {
  beforeEach(() => jest.clearAllMocks());

  it('should fetch transactions on mount', async () => {
    const { result } = renderHook(() => useTransactions('user-1'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.transactions).toBeDefined();
  });
});

// Mock Supabase
jest.mock('@/services/supabase/client', () => ({
  supabase: {
    from: jest.fn().mockReturnValue({
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockResolvedValue({ data: [], error: null }),
    }),
  },
}));
```

---

## Architecture

### Feature Isolation
Features should not import from each other. Use:
1. Props for data passing
2. Shared types from `@/types`
3. Global state (Zustand) for cross-feature state

### Service Layer Pattern

```typescript
class TransactionService {
  async fetchTransactions(userId: string): Promise<Transaction[]> {
    const { data, error } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', userId);
    if (error) throw error;
    return data;
  }
}
export const transactionService = new TransactionService();
```

---

## Security Checklist

- [ ] RLS enabled on all user-data tables
- [ ] RLS policies use `(SELECT auth.uid())` pattern
- [ ] Indexes created on all RLS columns
- [ ] Storage bucket policies configured
- [ ] Service role key NEVER exposed to client
- [ ] Environment variables use `EXPO_PUBLIC_` prefix only for safe values

---

## Known Issues

- **NativeWind v4 + Jest**: UI component tests skipped due to `cssInterop` compatibility
- **`src/components/`** holds app-level composites only (layout, brand, keypad, add-transaction sheet); primitives live in `src/shared/ui`, utilities in `src/shared/utils` (the old `src/components/ui` and `src/lib` twins were removed)

---

## After Making Changes

1. Run `npm run type-check` to verify TypeScript
2. Run `npm test` to ensure tests pass
3. Update tests if adding new functionality
4. If modifying Supabase schema, regenerate types: `npx supabase gen types typescript --project-id <id> > src/types/database.types.ts`
