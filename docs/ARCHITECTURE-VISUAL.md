# Feature-Driven Architecture Visual Guide

## Target Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                         APP LAYER                           │
│                    (Expo Router Routes)                     │
├─────────────────────────────────────────────────────────────┤
│  src/app/                                                   │
│  ├── (tabs)/                                                │
│  │   ├── business.tsx    ───────┐                          │
│  │   ├── people.tsx      ───────┼──► Thin Route Wrappers   │
│  │   ├── settings.tsx    ───────┘     (No Business Logic)   │
│  │   └── _layout.tsx                                          │
│  ├── business/[id].tsx                                      │
│  ├── people/[id].tsx                                        │
│  └── _layout.tsx    ──► Providers Wrapper                   │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                     FEATURE LAYER                           │
│              (Self-Contained Domain Modules)                │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────┐  ┌─────────────────┐                   │
│  │   BUSINESS      │  │     PEOPLE      │                   │
│  │   FEATURE       │  │    FEATURE      │                   │
│  ├─────────────────┤  ├─────────────────┤                   │
│  │ api/            │  │ api/            │                   │
│  │   businessApi.ts│  │   peopleApi.ts  │                   │
│  │ components/     │  │ components/     │                   │
│  │   BusinessList  │  │   PeopleList    │                   │
│  │ hooks/          │  │ hooks/          │                   │
│  │   useBusinesses │  │   usePeople     │                   │
│  │ stores/         │  │ stores/         │                   │
│  │ types/          │  │ types/          │                   │
│  │   Business,     │  │   Person,       │                   │
│  │   Transaction   │  │   Relation      │                   │
│  │ utils/          │  │ utils/          │                   │
│  │   calculations  │  │   formatters    │                   │
│  └─────────────────┘  └─────────────────┘                   │
│                                                             │
│  ┌─────────────────┐                                        │
│  │    SETTINGS     │                                        │
│  │    FEATURE      │                                        │
│  ├─────────────────┤                                        │
│  │ api/            │                                        │
│  │ stores/         │                                        │
│  │   settingsStore │  ◄── Zustand for persistence          │
│  │ types/          │                                        │
│  │   AppSettings   │                                        │
│  └─────────────────┘                                        │
│                                                             │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                      SHARED LAYER                           │
│              (Cross-Cutting Concerns)                       │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │                    SHARED/UI                        │   │
│  │          (Design System Primitives)                 │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │  Button │ Card │ Input │ Text │ Dialog │ Tabs       │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌─────────────────┐  ┌─────────────────┐                  │
│  │  SHARED/HOOKS   │  │  SHARED/UTILS   │                  │
│  ├─────────────────┤  ├─────────────────┤                  │
│  │ useAsync        │  │ cn()            │                  │
│  │ useDebounce     │  │ formatCurrency  │                  │
│  │ useLocalStorage │  │ formatDate      │                  │
│  │ useTheme        │  │ validators      │                  │
│  └─────────────────┘  └─────────────────┘                  │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │                  SHARED/TYPES                       │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │  ApiResponse │ Theme │ AppConfig │ BaseEntity       │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                     SERVICES LAYER                          │
│            (External Service Abstractions)                  │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────┐  ┌─────────────────┐                  │
│  │   SERVICES/API  │  │ SERVICES/STORAGE│                  │
│  ├─────────────────┤  ├─────────────────┤                  │
│  │ apiClient       │  │ storage         │                  │
│  │   .get()        │  │   .getItem()    │                  │
│  │   .post()       │  │   .setItem()    │                  │
│  │   .patch()      │  │   .removeItem() │                  │
│  │   .delete()     │  │                 │                  │
│  └─────────────────┘  └─────────────────┘                  │
│                                                             │
│  ┌─────────────────┐  ┌─────────────────┐                  │
│  │ SERVICES/MOCK   │  │SERVICES/ANALYTICS                  │
│  ├─────────────────┤  ├─────────────────┤                  │
│  │ mockBusinesses  │  │ analytics       │                  │
│  │ mockPeople      │  │   .track()      │                  │
│  │ mockTransactions│  │   .screen()     │                  │
│  └─────────────────┘  └─────────────────┘                  │
│                                                             │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                  CONFIGURATION & PROVIDERS                  │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────┐  ┌─────────────────┐                  │
│  │     CONFIG      │  │    PROVIDERS    │                  │
│  ├─────────────────┤  ├─────────────────┤                  │
│  │ environment.ts  │  │ ThemeProvider   │                  │
│  │   API_URL       │  │   - Theme state │                  │
│  │   ENV           │  │   - Persistence │                  │
│  │                 │  │                 │                  │
│  │ migration.ts    │  │ AuthProvider    │  (Future)        │
│  │   Feature flags │  │   - Auth state  │                  │
│  └─────────────────┘  └─────────────────┘                  │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

## Import Rules (Dependency Direction)

```
Features ────────► Shared
    │                  │
    │                  │
    └──────────────────┘
           │
           ▼
    Services/Config
           │
           ▼
       Providers

Rules:
✅ Features can import: Shared, Services, Config, Providers
✅ Shared can import: Services, Config, Providers
✅ Services can import: Config
❌ Features CANNOT import: Other Features
❌ Shared CANNOT import: Features
❌ Services CANNOT import: Features, Shared
```

## Data Flow

```
User Action
    │
    ▼
┌─────────────┐
│   Screen    │ (Route wrapper)
└──────┬──────┘
       │
       ▼
┌─────────────┐
│  Component  │ (Feature UI)
└──────┬──────┘
       │
       ▼
┌─────────────┐
│    Hook     │ (Feature logic)
└──────┬──────┘
       │
       ▼
┌─────────────┐
│     API     │ (Data fetching)
└──────┬──────┘
       │
       ▼
┌─────────────┐
│   Service   │ (External calls)
└─────────────┘
```

## Feature Module Structure

```
Each feature follows this exact structure:

features/[feature-name]/
│
├── api/
│   ├── [feature]Api.ts      # API calls for this domain
│   └── index.ts             # Barrel export
│
├── components/
│   ├── [Component].tsx      # Feature-specific UI
│   └── index.ts             # Barrel export
│
├── hooks/
│   ├── use[Feature].ts      # Data fetching hooks
│   └── index.ts             # Barrel export
│
├── stores/
│   └── [feature]Store.ts    # State management (if needed)
│
├── types/
│   ├── index.ts             # Domain types
│   └── [feature].types.ts   # (Optional) Split types
│
├── utils/
│   ├── calculations.ts      # Business logic
│   ├── formatters.ts        # Display logic
│   └── index.ts             # Barrel export
│
└── index.ts                 # Feature barrel

Key Principles:
1. Every file has a specific home
2. Barrel files for clean imports
3. No external dependencies on other features
4. Business logic in utils, not components
5. API layer isolated from UI
```

## File Naming Conventions

```
Components:   PascalCase.tsx       (BusinessList.tsx)
Hooks:        camelCase.ts         (useBusinesses.ts)
API:          camelCase.ts         (businessApi.ts)
Types:        camelCase.ts         (business.types.ts)
Utils:        camelCase.ts         (calculations.ts)
Tests:        Component.test.tsx   (BusinessList.test.tsx)
Stories:      Component.stories.tsx (BusinessList.stories.tsx)
```

## Import Examples

### In a Screen (App Layer)
```typescript
// src/app/(tabs)/business.tsx
import { BusinessList } from '@/features/business';
import { Button, Text } from '@/shared/ui';
import { useTheme } from '@/providers';
```

### In a Feature Component
```typescript
// src/features/business/components/BusinessList.tsx
import { Text, Button } from '@/shared/ui';
import { useBusinesses } from '@/features/business';
import { formatCurrency } from '@/shared/utils';
```

### In a Feature Hook
```typescript
// src/features/business/hooks/useBusinesses.ts
import { businessApi } from '@/features/business';
import type { BusinessFilters } from '@/features/business';
```

### In Shared Components
```typescript
// src/shared/ui/Button.tsx
import { cn } from '@/shared/utils';
// ❌ Never import from features here
```

## Testing Strategy

```
┌──────────────────────────────────────────────────────────┐
│                    TESTING PYRAMID                       │
├──────────────────────────────────────────────────────────┤
│                                                          │
│                    ▲                                     │
│                   ╱ ╲                                    │
│                  ╱   ╲                                   │
│                 ╱ E2E ╲          ~5%                     │
│                ╱  Tests ╲                                  │
│               ╱___________╲                                │
│              ╱             ╲                               │
│             ╱  Integration  ╲    ~15%                    │
│            ╱     Tests       ╲                             │
│           ╱_____________________╲                          │
│          ╱                       ╲                         │
│         ╱       Unit Tests        ╲   ~80%               │
│        ╱_____________________________╲                     │
│                                                          │
└──────────────────────────────────────────────────────────┘

Unit Tests:       Jest + React Native Testing Library
Integration Tests: React Native Testing Library
E2E Tests:        Detox (future)

What to Test:
✅ Hooks (business logic)
✅ Utilities (pure functions)
✅ Components (rendering)
✅ API layer (mock responses)
❌ Don't test: Third-party libs, Simple UI
```

## Build & Bundle Analysis

```
Target Metrics:

Bundle Size:     < 10 MB
Startup Time:    < 2 seconds
Build Time:      < 30 seconds
Memory Usage:    < 100 MB

Optimization Strategies:
1. Tree shaking (dead code elimination)
2. Code splitting (future: React.lazy)
3. Image optimization
4. Lazy loading heavy features
5. Minimize dependencies
```

## Error Handling Strategy

```
┌──────────────────────────────────────────────────────────┐
│                   ERROR BOUNDARIES                       │
├──────────────────────────────────────────────────────────┤
│                                                          │
│  Root                                                    │
│  └── ErrorBoundary (catches app crashes)                 │
│      └── Providers                                       │
│          └── Stack (Expo Router)                         │
│              └── ErrorBoundary (catches screen errors)   │
│                  └── Screen                              │
│                      └── Feature                         │
│                          └── Component                   │
│                              └── Local try/catch         │
│                                                          │
│  Error Types:                                            │
│  - Network errors: Show retry UI                         │
│  - Validation errors: Show inline errors                 │
│  - Unexpected errors: Show error boundary fallback       │
│                                                          │
└──────────────────────────────────────────────────────────┘
```

## State Management Decision Tree

```
Where does this state belong?

Is it local UI state?
├── YES → useState in component
│
Is it server state?
├── YES → Use API + SWR/React Query (or custom hooks)
│   └── Cache duration?
│       ├── Short → In-memory (hook state)
│       └── Long → AsyncStorage (custom storage)
│
Is it global app state?
├── YES → Zustand store
│   └── Does it persist?
│       ├── YES → Zustand + persist middleware
│       └── NO → Zustand only
│
Is it feature-specific state?
├── YES → Feature store (Zustand)
│
Is it theme/settings?
└── YES → ThemeProvider / SettingsStore
```

## Migration Progress Tracker

```
Phase 0: Pre-Migration     ████████░░  80%
Phase 1: Foundation        ████████░░  80%
Phase 2: Shared Layer      ██████░░░░  60%
Phase 3: Business Feature  ████░░░░░░  40%
Phase 4: Other Features    ░░░░░░░░░░   0%
Phase 5: Cleanup           ░░░░░░░░░░   0%

Overall: 52%
```
