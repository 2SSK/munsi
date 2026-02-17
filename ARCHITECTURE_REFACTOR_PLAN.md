# Munsi React Native Expo - Feature-Driven Architecture Refactoring Plan

## Executive Summary

This plan transforms the monolithic Munsi React Native Expo app into a scalable, SaaS-grade feature-driven architecture. The refactoring prioritizes zero downtime, backward compatibility, and incremental adoption.

**Total Duration:** 2-3 weeks  
**Team Size:** 1-2 developers  
**Risk Level:** Medium (mitigated through phased approach)

---

## Current State Analysis

| Aspect | Current | Target |
|--------|---------|--------|
| Architecture | Monolithic | Feature-driven |
| Code Organization | Flat, mixed concerns | Domain modules |
| Scalability | Limited | Enterprise-grade |
| Testability | Low | High (isolated features) |

---

## Target Architecture

```
src/
├── app/                    → Expo Router routing only
├── features/               → Domain modules
│   ├── personal/          → Personal finance
│   ├── people/            → People/debt tracking
│   ├── business/          → Business income
│   └── settings/          → App configuration
├── shared/                 → Shared resources
│   ├── ui/                → Design system primitives
│   ├── components/        → Shared composites
│   ├── hooks/             → Generic hooks
│   └── utils/             → Utilities
├── services/              → API, storage, analytics
├── providers/             → Global providers
├── config/                → Environment config
└── types/                 → Global types
```

---

## PHASE 1: Foundation (2-3 days)

### Commands
```bash
cd /home/ssk/Code/Projects/building/munsi

# Create directory structure
mkdir -p src/features/{personal,people,business,settings}/{components,screens,hooks,services,stores}
mkdir -p src/shared/{ui,components,hooks,utils,types}
mkdir -p src/services/{api,storage,analytics}
mkdir -p src/providers src/config

# Create barrel exports
touch src/features/{personal,people,business,settings}/index.ts
touch src/shared/index.ts

# Clear Metro cache
npx expo start --clear
```

### File: tsconfig.json
```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "jsx": "react-jsx",
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"],
      "@/features/*": ["./src/features/*"],
      "@/shared/*": ["./src/shared/*"],
      "@/services/*": ["./src/services/*"],
      "@/config/*": ["./src/config/*"]
    }
  }
}
```

### File: metro.config.js
```javascript
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  '@': __dirname + '/src',
  '@/features': __dirname + '/src/features',
  '@/shared': __dirname + '/src/shared',
  '@/services': __dirname + '/src/services',
  '@/config': __dirname + '/src/config',
};

module.exports = withNativeWind(config, { input: "./global.css", inlineRem: 16 });
```

### File: src/config/index.ts
```typescript
import Constants from 'expo-constants';

const ENV = Constants.expoConfig?.extra?.env || 'development';

export const config = {
  env: ENV,
  api: {
    baseUrl: ENV === 'production' 
      ? 'https://api.munsi.app/v1'
      : 'https://api.staging.munsi.app/v1',
    timeout: 30000,
  },
  storage: { prefix: '@munsi_' },
} as const;
```

### Checklist
- [ ] Directories created
- [ ] `npx tsc --noEmit` passes
- [ ] `npx expo start` works
- [ ] IDE path aliases resolve

---

## PHASE 2: Shared Layer Migration (3-4 days)

### Step 2.1: Move UI Primitives
```bash
mkdir -p src/shared/ui
mv src/components/ui/* src/shared/ui/
```

### File: src/shared/ui/index.ts
Export all UI primitives from single entry point.

### Step 2.2: Backward Compatibility
**File: src/components/ui/index.ts**
```typescript
/** @deprecated Use @/shared/ui instead */
export * from '@/shared/ui';
```

### Step 2.3: Move Shared Components
```bash
mkdir -p src/shared/components
mv src/components/settings src/shared/components/
mv src/components/{InitialLayout,Loader,PrimaryButton}.tsx src/shared/components/
```

### File: src/shared/index.ts
```typescript
export * from './ui';
export * from './components';
export * from './hooks';
export * from './utils';
export * from './types';
```

### Checklist
- [ ] All primitives in shared/ui/
- [ ] All composites in shared/components/
- [ ] Backward compat layer working
- [ ] App builds without errors

---

## PHASE 3: Feature Extraction (5-7 days)

### Personal Feature Structure

**File: src/features/personal/types.ts**
```typescript
import { Transaction, Account } from '@/types';

export interface PersonalState {
  transactions: Transaction[];
  accounts: Account[];
  isLoading: boolean;
  error: string | null;
}

export interface MonthlyStats {
  income: number;
  expenses: number;
  balance: number;
}
```

**File: src/features/personal/hooks/useTransactions.ts**
```typescript
import { useState, useEffect, useCallback, useMemo } from 'react';
import { Transaction, MonthlyStats } from '../types';
import { transactionService } from '../services/transactionService';

export function useTransactions() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTransactions = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await transactionService.fetchTransactions();
      setTransactions(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { fetchTransactions(); }, [fetchTransactions]);

  const stats = useMemo<MonthlyStats>(() => {
    const income = transactions
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
    const expenses = transactions
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
    return { income, expenses, balance: income - expenses };
  }, [transactions]);

  return { transactions, isLoading, error, stats, refetch: fetchTransactions };
}
```

**File: src/features/personal/services/transactionService.ts**
```typescript
import { Transaction, Account } from '@/types';

export const transactionService = {
  async fetchTransactions(): Promise<Transaction[]> {
    const { mockTransactions } = await import('@/data/mockData');
    return mockTransactions;
  },
  
  async fetchAccounts(): Promise<Account[]> {
    const { mockAccounts } = await import('@/data/mockData');
    return mockAccounts;
  },
};
```

**File: src/features/personal/index.ts**
```typescript
// Types
export * from './types';

// Hooks
export { useTransactions } from './hooks/useTransactions';

// Services
export { transactionService } from './services/transactionService';

// Components
export { TransactionList } from './components/TransactionList';
export { MonthNavigator } from './components/MonthNavigator';
export { StatsGrid } from './components/StatsGrid';

// Screens
export { PersonalScreen } from './screens/PersonalScreen';
```

### Repeat for Other Features

Each feature (people, business, settings) follows the same pattern:
1. Create `types.ts` for domain types
2. Create hooks in `hooks/` directory
3. Create services in `services/` directory
4. Create components in `components/` directory
5. Create screens in `screens/` directory
6. Export all from `index.ts`

---

## PHASE 4: App Layer Refactoring (2-3 days)

### File: src/app/(tabs)/index.tsx
```typescript
import { PersonalScreen } from '@/features/personal';

export default function ExpensesTab() {
  return <PersonalScreen />;
}
```

### File: src/app/_layout.tsx (No changes needed)
The root layout stays the same - it provides global providers.

### Migration Strategy for Screens

Instead of deleting existing screen files immediately:

1. Create new feature screen components
2. Have tab files import and render feature screens
3. Keep old files as backup until Phase 5
4. Mark old files with `// @deprecated` comments

---

## PHASE 5: Cleanup & Optimization (2-3 days)

### Remove Legacy Code
```bash
# After verifying everything works
rm -rf src/components/ui/  # Now in shared/ui/
rm -rf src/context/        # Merged to providers/
rm -f src/lib/utils.ts     # Now in shared/utils/
```

### Update Imports
Search and replace patterns:
```bash
# Update all imports from old locations
find src -name "*.tsx" -exec sed -i "s|@/components/ui|@/shared/ui|g" {} \;
find src -name "*.tsx" -exec sed -i "s|@/components/settings|@/shared/components/settings|g" {} \;
```

### Add Architecture Validation
**File: .github/workflows/architecture-check.yml**
```yaml
name: Architecture Check
on: [push, pull_request]
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Check import violations
        run: |
          if grep -r "from '@/components'" src/ --include="*.tsx"; then
            echo "❌ Found imports to deprecated paths"
            exit 1
          fi
```

---

## Mobile-Specific Considerations

### iOS-Specific
- Safe area insets preserved via SafeAreaProvider
- Status bar style managed in _layout.tsx
- iOS-specific shadows in components

### Android-Specific  
- Edge-to-edge enabled in app.json
- Elevation props for Android shadows
- Back button handling in dialogs

### Expo Router
- Keep `app/` directory for routing only
- Route files should be thin wrappers
- Use `expo-router` hooks in feature screens

### Metro Bundler
- Clear cache after path changes: `npx expo start --clear`
- Verify path aliases resolve correctly
- Check for circular dependencies

---

## Risk Mitigation

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Import errors | High | Medium | Backward compat layer, TypeScript checks |
| Broken navigation | Medium | High | Keep existing routes, thin wrappers |
| State management issues | Medium | High | Gradual migration, keep Context working |
| Performance regression | Low | Medium | Profile after each phase, lazy loading |
| Team confusion | Medium | Low | Documentation, clear file naming |

---

## Rollback Strategy

### Per-Phase Rollback
```bash
# Phase 1: Restore configs
git checkout tsconfig.json metro.config.js
rm -rf src/features src/shared src/services src/config

# Phase 2: Restore components
git checkout src/components/
rm -rf src/shared/

# Phase 3: Keep old screens
# Just revert tab files to use old screens
```

### Full Rollback
```bash
git checkout main
git branch -D feat/architecture-refactor
```

---

## Completion Checklist

### Phase 1
- [ ] Directory structure created
- [ ] tsconfig.json updated with path aliases
- [ ] metro.config.js updated
- [ ] App starts without errors

### Phase 2
- [ ] All UI primitives moved to shared/ui/
- [ ] All shared components moved to shared/components/
- [ ] Backward compatibility layer working
- [ ] No import errors

### Phase 3
- [ ] Personal feature complete with types, hooks, services
- [ ] People feature complete
- [ ] Business feature complete
- [ ] Settings feature complete

### Phase 4
- [ ] All tab screens use feature screens
- [ ] Routing still works correctly
- [ ] Navigation state preserved

### Phase 5
- [ ] Legacy code removed
- [ ] All imports updated
- [ ] Architecture validation in CI
- [ ] Documentation updated

### Final Verification
- [ ] App builds successfully (iOS & Android)
- [ ] All screens render correctly
- [ ] Navigation works smoothly
- [ ] No console errors
- [ ] Performance acceptable
- [ ] TypeScript strict mode passes

---

## Post-Migration Architecture Benefits

1. **Feature Isolation**: Each feature is self-contained
2. **Code Discoverability**: Clear location for any code
3. **Testing**: Features can be tested in isolation
4. **Scaling**: New features follow established pattern
5. **Onboarding**: New devs understand structure quickly
6. **Refactoring**: Changes isolated to specific features

---

## Next Steps After Migration

1. Add unit tests for each feature
2. Implement proper error boundaries per feature
3. Add feature flags for A/B testing
4. Set up module boundaries with ESLint
5. Document each feature's public API

---

**Document Version:** 1.0  
**Created:** 2026-02-16  
**Author:** Mobile Development Team
