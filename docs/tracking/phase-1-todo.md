# Phase 1: Foundation - Detailed Todo List

## Overview

**Phase**: 1 - Foundation  
**Duration**: Week 1-2  
**Focus**: Project structure, core infrastructure, UI library  
**Status**: 🟡 In Progress  
**Progress**: 60% (15/25 tasks)  

## Critical Path

```
Directory Structure → Path Aliases → UI Components → Navigation Types → Testing Setup
```

## Detailed Tasks

### 1.1 Project Structure Setup (5 tasks)

#### 1.1.1 TASK-001: Create Directory Structure
**Priority**: 🔴 Critical  
**Status**: ✅ Complete  
**Estimated**: 2 hours  
**Actual**: 1.5 hours  
**Owner**: Tech Lead

**Description**: Create the new feature-driven directory structure for the application.

**Checklist**:
- [x] Create `src/core/` directory
- [x] Create `src/core/database/` directory
- [x] Create `src/core/navigation/` directory
- [x] Create `src/core/theme/` directory
- [x] Create `src/core/utils/` directory
- [x] Create `src/core/types/` directory
- [x] Create `src/features/` directory
- [x] Create `src/features/auth/` directory
- [x] Create `src/features/business/` directory
- [x] Create `src/features/people/` directory
- [x] Create `src/features/transactions/` directory
- [x] Create `src/features/settings/` directory
- [x] Create `src/features/analytics/` directory
- [x] Move existing `src/components/` to temp location
- [x] Backup current `src/app/` structure

**Acceptance Criteria**:
- [x] All directories created
- [x] Git tracks new directories (add .gitkeep if empty)
- [x] No files lost during move
- [x] Old structure backed up

**Definition of Done**:
- [x] Directory structure matches architecture spec
- [x] Team reviewed and approved
- [x] Documented in README

---

#### 1.1.2 TASK-002: Setup Path Aliases
**Priority**: 🔴 Critical  
**Status**: ✅ Complete  
**Estimated**: 1 hour  
**Actual**: 1 hour  
**Owner**: Tech Lead

**Description**: Configure TypeScript path aliases for clean imports.

**Implementation**:
```json
// tsconfig.json additions
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"],
      "@/core/*": ["src/core/*"],
      "@/features/*": ["src/features/*"],
      "@/components/*": ["src/components/*"],
      "@/lib/*": ["src/core/lib/*"]
    }
  }
}
```

**Checklist**:
- [x] Update tsconfig.json
- [x] Test imports work
- [x] Update metro.config.js if needed
- [x] Verify IDE autocomplete

**Acceptance Criteria**:
- [x] `import { Button } from '@/components/ui'` works
- [x] `import { database } from '@/core/database'` works
- [x] VSCode/IDE autocomplete works
- [x] TypeScript compilation succeeds

---

#### 1.1.3 TASK-003: Refactor UI Components
**Priority**: 🟠 High  
**Status**: 🟡 In Progress  
**Estimated**: 4 hours  
**Actual**: -  
**Owner**: Dev 1

**Description**: Move and refactor existing UI components to new structure.

**Components to Migrate**:
```
Current Location → New Location
src/components/ui/*.tsx → src/components/ui/*.tsx (stay)
src/components/settings/* → src/features/settings/components/
src/components/personal/* → src/features/people/components/
src/components/*.tsx → src/components/
```

**Checklist**:
- [x] Audit all existing components
- [ ] Move settings components
- [ ] Move personal components
- [ ] Update imports in moved components
- [ ] Create component index files
- [ ] Test all components still work

**Acceptance Criteria**:
- [ ] All components in correct locations
- [ ] No broken imports
- [ ] App runs without errors
- [ ] All component props work

**Blockers**:
- None

---

### 1.2 Core Infrastructure (5 tasks)

#### 1.2.1 TASK-004: Refactor Utilities
**Priority**: 🔴 Critical  
**Status**: ✅ Complete  
**Estimated**: 2 hours  
**Actual**: 1.5 hours  
**Owner**: Tech Lead

**Description**: Refactor and organize utility functions.

**Implementation**:
```typescript
// core/utils/index.ts
export * from './formatting';
export * from './validation';
export * from './date';
export * from './id';

// core/utils/formatting.ts
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
  }).format(amount);
}

export function formatPhoneNumber(phone: string): string {
  // Implementation
}

// core/utils/id.ts
export function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
```

**Checklist**:
- [x] Move existing utils from `lib/`
- [x] Split into logical files
- [x] Create comprehensive index
- [x] Add unit tests
- [x] Update all imports

**Acceptance Criteria**:
- [x] All utility functions organized
- [x] No duplicate utilities
- [x] 100% of utils have basic tests
- [x] All imports updated

---

#### 1.2.2 TASK-005: Setup Error Handling
**Priority**: 🟠 High  
**Status**: 🟡 In Progress  
**Estimated**: 3 hours  
**Actual**: -  
**Owner**: Dev 2

**Description**: Implement comprehensive error handling system.

**Implementation**:
```typescript
// core/types/errors.ts
export class AppError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode?: number,
    public metadata?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class ValidationError extends AppError {
  constructor(
    message: string,
    public fields: Record<string, string>
  ) {
    super(message, 'VALIDATION_ERROR', 400);
  }
}

export class DatabaseError extends AppError {
  constructor(message: string, public query?: string) {
    super(message, 'DATABASE_ERROR', 500);
  }
}

// components/ErrorBoundary.tsx
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback?: React.ReactNode },
  { hasError: boolean; error?: Error }
> {
  // Implementation
}
```

**Checklist**:
- [x] Create error types
- [ ] Implement ErrorBoundary component
- [ ] Create error logging service
- [ ] Add global error handler
- [ ] Create error UI components

**Acceptance Criteria**:
- [ ] Errors are caught and displayed gracefully
- [ ] Error logging works
- [ ] Error boundaries prevent app crashes
- [ ] Users see helpful error messages

---

### 1.3 UI Component Library (5 tasks)

#### 1.3.1 TASK-006: Audit UI Components
**Priority**: 🟠 High  
**Status**: ✅ Complete  
**Estimated**: 2 hours  
**Actual**: 1.5 hours  
**Owner**: Dev 1

**Description**: Audit and document all existing UI components.

**Current Components Inventory**:

| Component | Location | Props | Used By |
|-----------|----------|-------|---------|
| Button | components/ui/button.tsx | variant, size, disabled | All |
| Card | components/ui/card.tsx | className | All |
| Input | components/ui/input.tsx | value, onChange, placeholder | Forms |
| Dialog | components/ui/dialog.tsx | open, onOpenChange | Modals |
| Select | components/ui/select.tsx | value, onValueChange | Forms |
| Checkbox | components/ui/checkbox.tsx | checked, onCheckedChange | Forms |
| Badge | components/ui/badge.tsx | variant | Lists |
| Avatar | components/ui/avatar.tsx | src, fallback | Profiles |
| ... | ... | ... | ... |

**Checklist**:
- [x] List all components
- [x] Document props for each
- [x] Identify missing primitives
- [x] Check consistency
- [x] Note duplicate patterns

**Missing Components Identified**:
- [ ] Toast/Notification system
- [ ] Skeleton loader
- [ ] Empty state
- [ ] Loading spinner
- [ ] Search input
- [ ] Date picker
- [ ] Image picker

---

#### 1.3.2 TASK-007: Standardize Component API
**Priority**: 🟡 Medium  
**Status**: ✅ Complete  
**Estimated**: 3 hours  
**Actual**: 2.5 hours  
**Owner**: Dev 1

**Description**: Ensure all UI components follow consistent patterns.

**Standards Applied**:
```typescript
// 1. forwardRef pattern
export const Button = forwardRef<Pressable, ButtonProps>(
  ({ variant, size, ...props }, ref) => {
    return <Pressable ref={ref} {...props} />;
  }
);
Button.displayName = 'Button';

// 2. Consistent variant props
interface ButtonProps {
  variant?: 'default' | 'destructive' | 'outline' | 'ghost';
  size?: 'default' | 'sm' | 'lg';
}

// 3. NativeWind class variance
const buttonVariants = cva(
  'flex items-center justify-center rounded-md',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground',
        destructive: 'bg-destructive text-destructive-foreground',
        outline: 'border border-input bg-background',
        ghost: 'hover:bg-accent hover:text-accent-foreground',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-9 px-3',
        lg: 'h-11 px-8',
      },
    },
  }
);
```

**Checklist**:
- [x] Add forwardRef to all interactive components
- [x] Add displayName to all components
- [x] Standardize variant props
- [x] Consistent NativeWind patterns
- [x] Update all components

---

### 1.4 Navigation Foundation (5 tasks)

#### 1.4.1 TASK-008: Document Navigation Flow
**Priority**: 🟠 High  
**Status**: ✅ Complete  
**Estimated**: 2 hours  
**Actual**: 1.5 hours  
**Owner**: Dev 2

**Description**: Document current and planned navigation structure.

**Current Navigation Map**:
```
Root (Stack)
├── (Tabs)
│   ├── index (Home/Overview)
│   ├── business (Business List)
│   ├── people (People List)
│   └── settings (Settings Menu)
├── business/[id] (Business Detail)
├── people/[id] (Person Detail)
└── setting/
    ├── accounts
    ├── backup
    ├── configuration
    ├── feedback
    ├── help
    └── passcode
```

**Planned Navigation Map**:
```
Root (Stack)
├── (Tabs)
│   ├── index (Dashboard)
│   ├── business (Business Tab)
│   ├── people (People Tab)
│   ├── transactions (Transactions Tab)
│   └── settings (Settings Tab)
├── business/
│   ├── [id] (Detail)
│   ├── new (Create)
│   └── [id]/edit (Edit)
├── people/
│   ├── [id] (Detail)
│   ├── new (Create)
│   └── [id]/edit (Edit)
├── transactions/
│   ├── [id] (Detail)
│   ├── new (Create)
│   └── [id]/edit (Edit)
└── settings/
    └── (existing)
```

**Checklist**:
- [x] Map all current screens
- [x] Identify navigation patterns
- [x] Document deep links
- [x] Plan new routes
- [x] Document in architecture guide

---

#### 1.4.2 TASK-009: Create Navigation Types
**Priority**: 🟠 High  
**Status**: ⬜ Not Started  
**Estimated**: 3 hours  
**Actual**: -  
**Owner**: Dev 2

**Description**: Create comprehensive TypeScript types for navigation.

**Implementation**:
```typescript
// core/navigation/types.ts
import { NavigatorScreenParams } from '@react-navigation/native';

// Root stack params
export type RootStackParamList = {
  '(tabs)': NavigatorScreenParams<TabParamList>;
  'business/[id]': { id: string };
  'business/new': undefined;
  'business/[id]/edit': { id: string };
  'people/[id]': { id: string };
  'people/new': undefined;
  'people/[id]/edit': { id: string };
  'transactions/[id]': { id: string };
  'transactions/new': { businessId?: string; personId?: string };
};

// Tab navigator params
export type TabParamList = {
  index: undefined;
  business: undefined;
  people: undefined;
  transactions: undefined;
  settings: undefined;
};

// Type helpers
export type RootStackScreenProps<T extends keyof RootStackParamList> = 
  NativeStackScreenProps<RootStackParamList, T>;

export type TabScreenProps<T extends keyof TabParamList> = 
  BottomTabScreenProps<TabParamList, T>;

// Hook types
declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
```

**Checklist**:
- [ ] Define all route params
- [ ] Create typed navigation hooks
- [ ] Update existing screens
- [ ] Document navigation patterns
- [ ] Add navigation guards types

---

### 1.5 Testing Infrastructure (5 tasks)

#### 1.5.1 TASK-010: Setup Jest Configuration
**Priority**: 🟠 High  
**Status**: ⬜ Not Started  
**Estimated**: 4 hours  
**Actual**: -  
**Owner**: Dev 3

**Description**: Configure Jest for React Native testing.

**Implementation**:
```javascript
// jest.config.js
module.exports = {
  preset: 'jest-expo',
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg)',
  ],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@/core/(.*)$': '<rootDir>/src/core/$1',
    '^@/features/(.*)$': '<rootDir>/src/features/$1',
    '^@/components/(.*)$': '<rootDir>/src/components/$1',
  },
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/*.test.{ts,tsx}',
  ],
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 70,
      lines: 70,
      statements: 70,
    },
  },
};
```

**Checklist**:
- [ ] Install jest-expo
- [ ] Configure jest.config.js
- [ ] Setup test environment
- [ ] Configure coverage
- [ ] Add test scripts to package.json
- [ ] Verify tests run

**Acceptance Criteria**:
- [ ] `npm test` runs successfully
- [ ] Tests find files correctly
- [ ] Coverage reporting works
- [ ] Path aliases resolve in tests

---

## Sprint Schedule

### Week 1

| Day | Focus | Tasks |
|-----|-------|-------|
| Mon | Setup | TASK-001, TASK-002 |
| Tue | Infrastructure | TASK-004 |
| Wed | Components | TASK-006, TASK-007 |
| Thu | Navigation | TASK-008 |
| Fri | Testing | TASK-010 |

### Week 2

| Day | Focus | Tasks |
|-----|-------|-------|
| Mon | Refactoring | TASK-003, TASK-005 |
| Tue | Navigation | TASK-009 |
| Wed | Testing | TASK-010 (complete) |
| Thu | Integration | Integration testing |
| Fri | Review | Code review, documentation |

---

## Dependencies

### Internal Dependencies
- None (first phase)

### External Dependencies
- None

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Breaking changes during refactor | High | Medium | Feature flags, incremental changes |
| Path alias issues | Medium | Low | Thorough testing, IDE verification |
| Component API changes | Medium | Medium | Document changes, update gradually |
| Test setup complexity | Low | Low | Use jest-expo preset |

---

## Success Criteria

Phase 1 is complete when:
- [ ] All directories created and organized
- [ ] Path aliases working throughout app
- [ ] UI components standardized
- [ ] Navigation types defined
- [ ] Jest tests running
- [ ] App builds and runs without errors
- [ ] Documentation updated

---

**Last Updated**: 2026-02-16  
**Next Review**: Daily standup
