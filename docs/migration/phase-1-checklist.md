# Phase 1: Foundation - Migration Checklist

## Overview

**Phase**: 1 - Foundation  
**Duration**: Week 1-2  
**Goal**: Establish new project structure and core infrastructure  
**Status**: 🟡 In Progress

## Pre-Phase Checklist

- [ ] Pre-migration checklist complete
- [ ] Team briefed on Phase 1 objectives
- [ ] Development environments ready
- [ ] Feature branch created: `refactor/phase-1-foundation`

---

## Task 1: Directory Structure Migration

### 1.1 Create New Directory Structure
**Status**: ✅ Complete  
**Owner**: Tech Lead  
**Duration**: 2 hours

- [x] Create `src/core/` directory tree
  - [x] `src/core/database/`
  - [x] `src/core/navigation/`
  - [x] `src/core/theme/`
  - [x] `src/core/utils/`
  - [x] `src/core/types/`
  - [x] `src/core/errors/`
  
- [x] Create `src/features/` directory tree
  - [x] `src/features/auth/`
  - [x] `src/features/business/`
  - [x] `src/features/people/`
  - [x] `src/features/transactions/`
  - [x] `src/features/settings/`
  - [x] `src/features/analytics/`
  
- [x] Create feature subdirectories for each
  - [x] `api/`
  - [x] `components/`
  - [x] `hooks/`
  - [x] `screens/`
  - [x] `services/`
  - [x] `store/`
  - [x] `types/`
  - [x] `utils/`
  - [x] `__tests__/`

- [x] Backup existing `src/` directory
  ```bash
  cp -r src src-backup-monolithic
  git add src-backup-monolithic
  git commit -m "chore: backup monolithic structure"
  ```

**Verification**:
```bash
tree -L 3 src/core
tree -L 3 src/features
```

---

### 1.2 Setup Path Aliases
**Status**: ✅ Complete  
**Owner**: Tech Lead  
**Duration**: 1 hour

- [x] Update `tsconfig.json`
  ```json
  {
    "compilerOptions": {
      "baseUrl": ".",
      "paths": {
        "@/*": ["src/*"],
        "@/core/*": ["src/core/*"],
        "@/features/*": ["src/features/*"],
        "@/components/*": ["src/components/*"]
      }
    }
  }
  ```

- [x] Update `babel.config.js` (if needed)
  ```javascript
  module.exports = function(api) {
    api.cache(true);
    return {
      presets: ['babel-preset-expo'],
      plugins: [
        'nativewind/babel',
        [
          'module-resolver',
          {
            root: ['./src'],
            alias: {
              '@': './src',
            },
          },
        ],
      ],
    };
  };
  ```

- [x] Test path aliases
  ```typescript
  // Test file: src/core/test-alias.ts
  import { Button } from '@/components/ui/button';
  import { database } from '@/core/database';
  console.log('Aliases working!');
  ```

**Verification**:
- [x] TypeScript compilation succeeds: `npx tsc --noEmit`
- [x] Metro bundler starts without errors
- [x] App runs successfully
- [x] VS Code autocomplete works

---

### 1.3 Migrate Components
**Status**: 🟡 In Progress  
**Owner**: Dev 1  
**Duration**: 4 hours

#### UI Components (Keep in place)
- [x] Verify all `src/components/ui/*` components work
- [x] Add `.gitkeep` or index.ts to ensure directories tracked

#### Feature Components (Move to features)
- [ ] Move `src/components/settings/*` → `src/features/settings/components/`
  - [ ] SettingsButton.tsx
  - [ ] SettingsHeader.tsx
  - [ ] SettingsRow.tsx
  - [ ] SettingsSection.tsx
  - [ ] SettingsToggle.tsx

- [ ] Move `src/components/personal/*` → `src/features/people/components/`
  - [ ] BottomSheet.tsx
  - [ ] NumericKeypad.tsx
  - [ ] TransactionRow.tsx

- [ ] Update imports in moved components
  ```typescript
  // Old
  import { Button } from '../ui/button';
  
  // New
  import { Button } from '@/components/ui/button';
  ```

- [ ] Create component index files
  ```typescript
  // src/features/settings/components/index.ts
  export { SettingsButton } from './SettingsButton';
  export { SettingsHeader } from './SettingsHeader';
  // ... etc
  ```

**Verification**:
- [ ] No import errors
- [ ] Components render correctly
- [ ] Tests pass (if any exist)

---

## Task 2: Core Infrastructure

### 2.1 Utility Functions
**Status**: ✅ Complete  
**Owner**: Tech Lead  
**Duration**: 2 hours

- [x] Move `src/lib/utils.ts` → `src/core/utils/index.ts`
- [x] Split utilities into logical files:
  - [x] `src/core/utils/formatting.ts` - Currency, phone, date formatting
  - [x] `src/core/utils/validation.ts` - Input validation helpers
  - [x] `src/core/utils/date.ts` - Date manipulation
  - [x] `src/core/utils/id.ts` - UUID generation
  - [x] `src/core/utils/colors.ts` - Color utilities (from colord)

- [x] Create comprehensive index
  ```typescript
  // src/core/utils/index.ts
  export * from './formatting';
  export * from './validation';
  export * from './date';
  export * from './id';
  export * from './colors';
  ```

- [x] Add unit tests for utilities
  - [x] `formatting.test.ts`
  - [x] `validation.test.ts`
  - [x] `id.test.ts`

**Verification**:
```bash
npm test -- formatting
npm test -- validation
```

---

### 2.2 Error Handling System
**Status**: 🟡 In Progress  
**Owner**: Dev 2  
**Duration**: 3 hours

- [x] Create error types
  ```typescript
  // src/core/errors/types.ts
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
  ```

- [ ] Implement Error Boundary
  ```typescript
  // src/core/errors/ErrorBoundary.tsx
  export class ErrorBoundary extends React.Component {
    // Implementation
  }
  ```

- [ ] Create error logging service
  ```typescript
  // src/core/errors/logger.ts
  export const errorLogger = {
    log: (error: Error, context?: Record<string, unknown>) => {
      console.error(error, context);
      // TODO: Send to error tracking service
    },
  };
  ```

- [ ] Add error UI components
  - [ ] ErrorFallback.tsx
  - [ ] ErrorMessage.tsx
  - [ ] Toast component

**Verification**:
- [ ] Errors are caught at boundary
- [ ] Error logging works
- [ ] UI displays errors gracefully

---

### 2.3 Theme System
**Status**: ⬜ Not Started  
**Owner**: Dev 2  
**Duration**: 2 hours

- [ ] Move `src/context/ThemeContext.tsx` → `src/core/theme/ThemeContext.tsx`
- [ ] Refactor to use Zustand
  ```typescript
  // src/core/theme/themeStore.ts
  export const useThemeStore = create<ThemeState>((set) => ({
    theme: 'light',
    setTheme: (theme) => set({ theme }),
    toggleTheme: () => set((state) => ({
      theme: state.theme === 'light' ? 'dark' : 'light'
    })),
  }));
  ```
- [ ] Update all theme consumers
- [ ] Test theme switching

**Verification**:
- [ ] Theme persists across sessions
- [ ] Theme switch works on all screens
- [ ] No flickering during theme change

---

## Task 3: UI Component Standardization

### 3.1 Component Audit
**Status**: ✅ Complete  
**Owner**: Dev 1  
**Duration**: 2 hours

**Inventory Complete**:

| Component | Location | Variants | Dependencies |
|-----------|----------|----------|--------------|
| Button | ui/button.tsx | default, destructive, outline, ghost | nativewind, cva |
| Card | ui/card.tsx | default | nativewind |
| Input | ui/input.tsx | default | nativewind |
| Dialog | ui/dialog.tsx | - | @rn-primitives/dialog |
| Select | ui/select.tsx | - | @rn-primitives/select |
| Checkbox | ui/checkbox.tsx | - | @rn-primitives/checkbox |
| ... | ... | ... | ... |

**Missing Components Identified**:
- [ ] Toast/Notification
- [ ] Skeleton loader
- [ ] Empty state
- [ ] Loading spinner
- [ ] Search input

---

### 3.2 Standardize Component API
**Status**: ✅ Complete  
**Owner**: Dev 1  
**Duration**: 3 hours

- [x] Add forwardRef to all interactive components
- [x] Add displayName for debugging
- [x] Standardize variant props
- [x] Consistent NativeWind patterns
- [x] Document component props with JSDoc

**Example Standard**:
```typescript
export interface ButtonProps extends PressableProps {
  variant?: 'default' | 'destructive' | 'outline' | 'ghost';
  size?: 'default' | 'sm' | 'lg';
  isLoading?: boolean;
}

export const Button = forwardRef<View, ButtonProps>(
  ({ variant = 'default', size = 'default', isLoading, children, ...props }, ref) => {
    return (
      <Pressable
        ref={ref}
        className={buttonVariants({ variant, size })}
        disabled={isLoading}
        {...props}
      >
        {isLoading ? <ActivityIndicator /> : children}
      </Pressable>
    );
  }
);

Button.displayName = 'Button';
```

---

### 3.3 Create Component Index
**Status**: ✅ Complete  
**Owner**: Dev 1  
**Duration**: 1 hour

- [x] Create `src/components/ui/index.ts`
  ```typescript
  export { Button, type ButtonProps } from './button';
  export { Card, type CardProps } from './card';
  export { Input, type InputProps } from './input';
  // ... all components
  ```

**Verification**:
```typescript
// Can import all from single location
import { Button, Card, Input, Dialog } from '@/components/ui';
```

---

## Task 4: Navigation Foundation

### 4.1 Document Navigation Flow
**Status**: ✅ Complete  
**Owner**: Dev 2  
**Duration**: 2 hours

- [x] Map all current screens
- [x] Identify navigation patterns
- [x] Document deep links
- [x] Plan new routes

**Current Navigation Structure**:
```
app/
├── (tabs)/
│   ├── _layout.tsx
│   ├── index.tsx (Home)
│   ├── business.tsx
│   ├── people.tsx
│   ├── settings.tsx
├── business/
│   └── [id].tsx
├── people/
│   └── [id].tsx
└── setting/
    ├── _layout.tsx
    ├── accounts.tsx
    ├── backup.tsx
    ├── configuration.tsx
    ├── feedback.tsx
    ├── help.tsx
    └── passcode.tsx
```

---

### 4.2 Create Navigation Types
**Status**: ⬜ Not Started  
**Owner**: Dev 2  
**Duration**: 3 hours

- [ ] Create type definitions
  ```typescript
  // src/core/navigation/types.ts
  export type RootStackParamList = {
    '(tabs)': NavigatorScreenParams<TabParamList>;
    'business/[id]': { id: string };
    'business/new': undefined;
    'business/[id]/edit': { id: string };
    'people/[id]': { id: string };
    'people/new': undefined;
    'transactions/[id]': { id: string };
  };
  
  export type TabParamList = {
    index: undefined;
    business: undefined;
    people: undefined;
    transactions: undefined;
    settings: undefined;
  };
  ```

- [ ] Create typed hooks
  ```typescript
  // src/core/navigation/hooks.ts
  export function useAppRouter() {
    return useRouter();
  }
  
  export function useAppNavigation() {
    return useNavigation<NavigationProp<RootStackParamList>>();
  }
  ```

- [ ] Update existing screens to use types

**Verification**:
- [ ] No TypeScript errors
- [ ] Autocomplete works for routes
- [ ] Route params are typed

---

### 4.3 Navigation Refactoring Plan
**Status**: ⬜ Not Started  
**Owner**: Dev 2  
**Duration**: 4 hours

- [ ] Update tab navigation structure
- [ ] Add new routes for business management
- [ ] Add new routes for people management
- [ ] Update settings navigation
- [ ] Test all navigation flows

**New Navigation Structure**:
```
app/
├── (tabs)/
│   ├── _layout.tsx
│   ├── index.tsx (Dashboard)
│   ├── business.tsx (Business List)
│   ├── people.tsx (People List)
│   ├── transactions.tsx (Transactions)
│   └── settings.tsx (Settings)
├── business/
│   ├── [id].tsx (Detail)
│   ├── new.tsx (Create)
│   └── [id]/edit.tsx (Edit)
├── people/
│   ├── [id].tsx
│   ├── new.tsx
│   └── [id]/edit.tsx
└── settings/
    └── (keep existing)
```

---

## Task 5: Testing Infrastructure

### 5.1 Jest Configuration
**Status**: ⬜ Not Started  
**Owner**: Dev 3  
**Duration**: 4 hours

- [ ] Install dependencies
  ```bash
  npm install --save-dev jest jest-expo @testing-library/react-native @testing-library/jest-native
  ```

- [ ] Create jest.config.js
  ```javascript
  module.exports = {
    preset: 'jest-expo',
    setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
    moduleNameMapper: {
      '^@/(.*)$': '<rootDir>/src/$1',
    },
    collectCoverageFrom: [
      'src/**/*.{ts,tsx}',
      '!src/**/*.d.ts',
    ],
  };
  ```

- [ ] Create jest.setup.js
  ```javascript
  import '@testing-library/jest-native/extend-expect';
  
  // Mock AsyncStorage
  jest.mock('@react-native-async-storage/async-storage', () =>
    require('@react-native-async-storage/async-storage/jest/async-storage-mock')
  );
  ```

- [ ] Add test scripts
  ```json
  {
    "scripts": {
      "test": "jest",
      "test:watch": "jest --watch",
      "test:coverage": "jest --coverage"
    }
  }
  ```

**Verification**:
```bash
npm test
```

---

### 5.2 Test Utilities
**Status**: ⬜ Not Started  
**Owner**: Dev 3  **Duration**: 3 hours

- [ ] Create test renderers
  ```typescript
  // src/test/test-utils.tsx
  export function renderWithProviders(
    ui: React.ReactElement,
    options?: RenderOptions
  ) {
    return render(ui, {
      wrapper: Providers,
      ...options,
    });
  }
  ```

- [ ] Create mock providers
  ```typescript
  // src/test/mocks/providers.tsx
  export function Providers({ children }: { children: React.ReactNode }) {
    return (
      <ThemeProvider>
        <NavigationContainer>
          {children}
        </NavigationContainer>
      </ThemeProvider>
    );
  }
  ```

- [ ] Create mock data generators
  ```typescript
  // src/test/mocks/generators.ts
  export function generateBusiness(overrides?: Partial<Business>): Business {
    return {
      id: generateUUID(),
      name: 'Test Business',
      type: 'retail',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      deletedAt: null,
      ...overrides,
    };
  }
  ```

---

### 5.3 Write Initial Tests
**Status**: ⬜ Not Started  
**Owner**: Dev 3  **Duration**: 4 hours

- [ ] Test core utilities
  - [ ] formatting.test.ts
  - [ ] validation.test.ts
  - [ ] id.test.ts
  - [ ] date.test.ts

- [ ] Test UI components
  - [ ] Button.test.tsx
  - [ ] Input.test.tsx
  - [ ] Card.test.tsx

- [ ] Test hooks
  - [ ] useTheme.test.ts

---

## Phase 1 Verification Checklist

### Code Quality

- [ ] **Linting**
  ```bash
  npm run lint
  ```
  - [ ] No errors
  - [ ] Warnings documented

- [ ] **TypeScript**
  ```bash
  npx tsc --noEmit
  ```
  - [ ] No errors

- [ ] **Tests**
  ```bash
  npm test
  ```
  - [ ] All tests passing
  - [ ] Coverage acceptable

### Build Verification

- [ ] **iOS**
  ```bash
  npm run ios
  ```
  - [ ] Builds successfully
  - [ ] Runs without crashes
  - [ ] Navigation works
  - [ ] Theme switching works

- [ ] **Android**
  ```bash
  npm run android
  ```
  - [ ] Builds successfully
  - [ ] Runs without crashes
  - [ ] Navigation works
  - [ ] Theme switching works

### Documentation

- [ ] Phase 1 changes documented
- [ ] Architecture guide updated
- [ ] README updated
- [ ] Breaking changes noted

---

## Sign-Off

### Phase Completion Criteria

Phase 1 is complete when:
- [ ] All tasks in this checklist are complete
- [ ] Code review passed
- [ ] All tests passing
- [ ] App builds on iOS and Android
- [ ] Documentation updated
- [ ] Phase 2 ready to begin

### Approvals

| Role | Name | Date | Status |
|------|------|------|--------|
| Tech Lead | | | ⬜ |
| Code Reviewer | | | ⬜ |
| QA | | | ⬜ |

---

**Next Phase**: [Phase 2: Data Layer](./phase-2-checklist.md)
