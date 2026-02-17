# Feature-Driven Architecture Migration Roadmap

## Executive Summary

This document outlines a comprehensive, phased migration plan to transform the current React Native Expo app from a flat folder structure to a production-grade feature-driven architecture. The migration prioritizes zero-downtime deployment, incremental adoption, and maintainability.

---

## Current State Analysis

### Existing Structure
```
src/
├── app/                    # Expo Router file-based routing
│   ├── (tabs)/            # Tab navigation group
│   │   ├── business.tsx   # Business tab screen
│   │   ├── people.tsx     # People tab screen
│   │   ├── settings.tsx   # Settings tab screen
│   │   └── index.tsx      # Home/Dashboard
│   ├── business/[id].tsx  # Business detail
│   ├── people/[id].tsx    # People detail
│   ├── setting/           # Settings sub-pages
│   └── _layout.tsx        # Root layout
├── components/
│   ├── ui/                # shadcn/ui primitives (26 components)
│   ├── personal/          # Personal-specific components
│   ├── settings/          # Settings-specific components
│   └── [shared components]
├── context/
│   └── ThemeContext.tsx
├── data/
│   └── mockData.ts
├── lib/
│   ├── theme.ts
│   └── utils.ts
├── types/
│   └── index.ts
└── assets/
```

### Issues with Current Structure
1. **Tight coupling**: Components know too much about data sources
2. **Poor scalability**: Adding new features pollutes global namespaces
3. **Testing difficulty**: No clear boundaries for unit testing
4. **Code duplication**: Business logic scattered across components
5. **Maintenance overhead**: Hard to locate feature-specific code

---

## Target Architecture

```
src/
├── app/                    # Thin route wrappers ONLY
│   ├── (tabs)/            # Navigation structure preserved
│   ├── business/
│   ├── people/
│   ├── setting/
│   └── _layout.tsx
├── features/              # Self-contained domain modules
│   ├── business/
│   │   ├── api/           # Business-specific API calls
│   │   ├── components/    # Business UI components
│   │   ├── hooks/         # Business custom hooks
│   │   ├── stores/        # State management
│   │   ├── types/         # Domain types
│   │   └── utils/         # Business utilities
│   ├── people/
│   └── settings/
├── shared/                # Cross-cutting concerns
│   ├── ui/                # Design system primitives
│   ├── hooks/             # Global custom hooks
│   ├── utils/             # Shared utilities
│   └── types/             # Global types
├── services/              # API layer (ports/adapters pattern)
│   ├── api/               # API client configuration
│   ├── storage/           # Local storage abstraction
│   └── analytics/         # Analytics service
├── providers/             # Global context providers
└── config/                # Environment & configuration
```

### Architectural Principles
1. **Feature Cohesion**: All code for a feature lives in one place
2. **Dependency Rule**: Features can depend on shared, never on other features
3. **Explicit Interfaces**: Clear contracts between layers
4. **Testability**: Each feature is independently testable
5. **Scalability**: New features don't affect existing ones

---

## Phase 0: Pre-Migration Foundation (Week 1)

### Objectives
- Establish migration tooling and safety nets
- Create comprehensive backup strategy
- Set up linting and code quality gates
- Document current functionality

### Duration: 3-5 days

### Step 0.1: Git Backup Strategy

```bash
# Create migration tracking branch
git checkout -b feature/architecture-migration
git push -u origin feature/architecture-migration

# Tag current state as pre-migration baseline
git tag -a v1.0-pre-migration -m "Baseline before feature-driven migration"
git push origin v1.0-pre-migration

# Create backup branch that never gets modified
git checkout -b archive/pre-migration-backup
git push -u origin archive/pre-migration-backup

# Return to migration branch
git checkout feature/architecture-migration
```

### Step 0.2: Install Migration Tooling

```bash
# Install path mapping dependencies
npm install --save-dev @typescript-eslint/eslint-plugin @typescript-eslint/parser eslint-plugin-import

# Install testing utilities
npm install --save-dev @testing-library/react-native @testing-library/react-hooks

# Install architecture validation tools
npm install --save-dev dependency-cruze madge
```

### Step 0.3: Create Migration Configuration

**File: `/src/config/migration.ts`**
```typescript
/**
 * Migration configuration and feature flags
 * Used to gradually enable new architecture
 */
export const MIGRATION_CONFIG = {
  // Phase gates - enable as each phase completes
  ENABLE_NEW_STRUCTURE: false,
  ENABLE_SHARED_LAYER: false,
  ENABLE_BUSINESS_FEATURE: false,
  ENABLE_PEOPLE_FEATURE: false,
  ENABLE_SETTINGS_FEATURE: false,
  
  // Rollback flag - emergency switch to old structure
  USE_LEGACY_STRUCTURE: true,
  
  // Debug mode for migration
  DEBUG_MIGRATION: __DEV__,
} as const;

export type MigrationConfig = typeof MIGRATION_CONFIG;
```

**File: `/tsconfig.migration.json`** (extends existing)
```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"],
      "@features/*": ["./src/features/*"],
      "@shared/*": ["./src/shared/*"],
      "@services/*": ["./src/services/*"],
      "@providers/*": ["./src/providers/*"],
      "@config/*": ["./src/config/*"]
    }
  }
}
```

### Step 0.4: Document Current Functionality

**File: `/docs/FUNCTIONALITY-MAP.md`**
```markdown
# Current Functionality Map

## Screens
- Home (index.tsx): Dashboard with summary
- Business (business.tsx): Business transactions list
- People (people.tsx): People/Contacts management
- Settings (settings.tsx): App settings

## Components Inventory
### UI Primitives (26 components)
- Button, Card, Input, Text, etc.

### Feature Components
- AddTransactionSheet
- NumericKeypad
- TransactionRow
- Settings components (5)

## Data Flow
- Mock data in data/mockData.ts
- Theme via ThemeContext
- No API layer currently

## Testing
- Current: None
- Target: Unit + Integration + E2E
```

### Step 0.5: Create Test Baseline

**File: `/scripts/verify-migration.js`**
```javascript
#!/usr/bin/env node
/**
 * Migration verification script
 * Run after each phase to ensure nothing is broken
 */

const fs = require('fs');
const path = require('path');

const checks = {
  // Phase 0: Pre-migration
  preMigration: () => {
    const required = [
      'src/app/_layout.tsx',
      'src/components/ui/button.tsx',
      'package.json',
    ];
    return required.every(file => fs.existsSync(file));
  },
  
  // Phase 1: Foundation
  foundation: () => {
    const required = [
      'src/shared/ui/button.tsx',
      'src/config/environment.ts',
      'src/providers/index.tsx',
    ];
    return required.every(file => fs.existsSync(file));
  },
  
  // Add more phases...
};

// Run checks
const phase = process.argv[2] || 'preMigration';
const passed = checks[phase]();

console.log(`Phase "${phase}" verification: ${passed ? 'PASSED' : 'FAILED'}`);
process.exit(passed ? 0 : 1);
```

### Phase 0 Deliverables
- [x] Migration branch created and pushed
- [x] Baseline tag created
- [x] Migration configuration file
- [x] Extended tsconfig with path aliases
- [x] Functionality documentation
- [x] Verification script
- [x] All existing tests passing (baseline)

### Quality Gate
```bash
# Run verification
node scripts/verify-migration.js preMigration

# Expected: PASSED
```

---

## Phase 1: Foundation & Tooling (Week 2)

### Objectives
- Create new directory structure
- Move UI primitives to shared layer
- Set up path aliases
- Establish providers structure
- ZERO functionality changes

### Duration: 5-7 days

### Critical Path
All steps must be completed in sequence. No parallel work.

### Step 1.1: Create Directory Structure

```bash
# Create new directory hierarchy
mkdir -p src/{features/{business,people,settings}/{api,components,hooks,stores,types,utils},shared/{ui,hooks,utils,types},services/{api,storage,analytics},providers,config}

# Verify structure
tree -L 3 src/ --dirsfirst
```

Expected output:
```
src/
├── app/
├── assets/
├── components/
├── config/
├── context/
├── data/
├── features/
│   ├── business/
│   │   ├── api/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── stores/
│   │   ├── types/
│   │   └── utils/
│   ├── people/
│   └── settings/
├── lib/
├── providers/
├── services/
│   ├── analytics/
│   ├── api/
│   └── storage/
├── shared/
│   ├── hooks/
│   ├── types/
│   ├── ui/
│   └── utils/
└── types/
```

### Step 1.2: Configure Path Aliases

**Update: `/tsconfig.json`**
```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"],
      "@features/*": ["./src/features/*"],
      "@features/business/*": ["./src/features/business/*"],
      "@features/people/*": ["./src/features/people/*"],
      "@features/settings/*": ["./src/features/settings/*"],
      "@shared/*": ["./src/shared/*"],
      "@services/*": ["./src/services/*"],
      "@providers/*": ["./src/providers/*"],
      "@config/*": ["./src/config/*"]
    }
  },
  "include": [
    "**/*.ts",
    "**/*.tsx",
    ".expo/types/**/*.ts",
    "expo-env.d.ts"
  ]
}
```

**Update: `/babel.config.js`**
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
            '@features': './src/features',
            '@features/business': './src/features/business',
            '@features/people': './src/features/people',
            '@features/settings': './src/features/settings',
            '@shared': './src/shared',
            '@services': './src/services',
            '@providers': './src/providers',
            '@config': './src/config',
          },
          extensions: ['.ts', '.tsx', '.js', '.jsx', '.json'],
        },
      ],
      'react-native-reanimated/plugin',
    ],
  };
};
```

Install babel plugin:
```bash
npm install --save-dev babel-plugin-module-resolver
```

### Step 1.3: Move UI Primitives to Shared Layer

```bash
# Copy (not move yet - keeping originals for rollback safety)
cp -r src/components/ui/* src/shared/ui/

# Create shared/ui index barrel file
cat > src/shared/ui/index.ts << 'EOF'
// Design System Primitives
// Re-export all UI components for clean imports

export * from './alert';
export * from './avatar';
export * from './badge';
export * from './button';
export * from './card';
export * from './checkbox';
export * from './dialog';
export * from './dropdown-menu';
export * from './icon';
export * from './input';
export * from './label';
export * from './popover';
export * from './progress';
export * from './select';
export * from './separator';
export * from './skeleton';
export * from './switch';
export * from './tabs';
export * from './text';

// FAB components
export * from './fab';
EOF
```

### Step 1.4: Create Barrel Files for Clean Imports

**File: `/src/shared/hooks/index.ts`**
```typescript
// Global shared hooks
// Export hooks as they are migrated

// Placeholder for future hooks
export {};
```

**File: `/src/shared/utils/index.ts`**
```typescript
// Shared utilities
export * from './cn';
export * from './formatters';
export * from './validators';
```

**File: `/src/shared/types/index.ts`**
```typescript
// Global shared types
export interface ApiResponse<T> {
  data: T;
  success: boolean;
  error?: string;
}

export type Theme = 'light' | 'dark' | 'system';

export interface AppConfig {
  apiUrl: string;
  environment: 'development' | 'staging' | 'production';
}
```

### Step 1.5: Migrate Utility Functions

**File: `/src/shared/utils/cn.ts`** (from lib/utils.ts)
```typescript
import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

**File: `/src/shared/utils/formatters.ts`** (new)
```typescript
export function formatCurrency(amount: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(amount);
}

export function formatDate(date: Date | string): string {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(date));
}

export function formatRelativeTime(date: Date | string): string {
  const now = new Date();
  const then = new Date(date);
  const diffInSeconds = Math.floor((now.getTime() - then.getTime()) / 1000);

  if (diffInSeconds < 60) return 'just now';
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
  if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)}d ago`;
  
  return formatDate(date);
}
```

**File: `/src/shared/utils/validators.ts`** (new)
```typescript
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidPhone(phone: string): boolean {
  return /^[\+]?[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}$/.test(phone);
}

export function isNotEmpty(value: string | null | undefined): boolean {
  return value !== null && value !== undefined && value.trim().length > 0;
}
```

### Step 1.6: Create Configuration Layer

**File: `/src/config/environment.ts`**
```typescript
import Constants from 'expo-constants';

const ENV = {
  development: {
    API_URL: 'http://localhost:3000/api',
    ANALYTICS_ENABLED: false,
    DEBUG: true,
  },
  staging: {
    API_URL: 'https://staging.api.munsi.app/api',
    ANALYTICS_ENABLED: true,
    DEBUG: true,
  },
  production: {
    API_URL: 'https://api.munsi.app/api',
    ANALYTICS_ENABLED: true,
    DEBUG: false,
  },
};

const getEnvVars = () => {
  const env = (Constants.expoConfig?.extra?.env as string) || 'development';
  return ENV[env as keyof typeof ENV] || ENV.development;
};

export const config = getEnvVars();
export type Config = typeof config;
```

**File: `/src/config/index.ts`**
```typescript
export { config } from './environment';
export { MIGRATION_CONFIG } from './migration';
export type { Config } from './environment';
export type { MigrationConfig } from './migration';
```

**Update: `/app.json`**
```json
{
  "expo": {
    "extra": {
      "env": "development"
    }
  }
}
```

### Step 1.7: Create Providers Structure

**File: `/src/providers/ThemeProvider.tsx`**
```typescript
import React, { createContext, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

type Theme = 'light' | 'dark' | 'system';

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  resolvedTheme: 'light' | 'dark';
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_STORAGE_KEY = '@munsi_theme';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemColorScheme = useColorScheme();
  const [theme, setThemeState] = useState<Theme>('system');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadTheme();
  }, []);

  const loadTheme = async () => {
    try {
      const savedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme) {
        setThemeState(savedTheme as Theme);
      }
    } catch (error) {
      console.error('Failed to load theme:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const setTheme = async (newTheme: Theme) => {
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, newTheme);
      setThemeState(newTheme);
    } catch (error) {
      console.error('Failed to save theme:', error);
    }
  };

  const resolvedTheme = theme === 'system' 
    ? (systemColorScheme ?? 'light')
    : theme;

  if (isLoading) {
    return null; // Or a loading spinner
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, resolvedTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
}
```

**File: `/src/providers/index.tsx`**
```typescript
import React from 'react';
import { ThemeProvider } from './ThemeProvider';

interface ProvidersProps {
  children: React.ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  return (
    <ThemeProvider>
      {children}
    </ThemeProvider>
  );
}

// Re-export individual providers for selective use
export { ThemeProvider, useTheme } from './ThemeProvider';
```

### Step 1.8: Update Root Layout

**File: `/src/app/_layout.tsx`** (backup first)
```bash
cp src/app/_layout.tsx src/app/_layout.tsx.backup
```

**Update: `/src/app/_layout.tsx`**
```typescript
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { Providers } from '@/providers';
import '@/global.css';

// Keep splash screen visible while loading
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <Providers>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="+not-found" />
      </Stack>
      <StatusBar style="auto" />
    </Providers>
  );
}
```

### Step 1.9: Create Services Foundation

**File: `/src/services/api/client.ts`**
```typescript
import { config } from '@config/environment';

interface RequestConfig extends RequestInit {
  params?: Record<string, string>;
}

class ApiClient {
  private baseUrl: string;

  constructor() {
    this.baseUrl = config.API_URL;
  }

  private async request<T>(
    endpoint: string,
    config: RequestConfig = {}
  ): Promise<T> {
    const { params, ...restConfig } = config;
    
    const url = new URL(endpoint, this.baseUrl);
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        url.searchParams.append(key, value);
      });
    }

    const response = await fetch(url.toString(), {
      headers: {
        'Content-Type': 'application/json',
        ...restConfig.headers,
      },
      ...restConfig,
    });

    if (!response.ok) {
      throw new Error(`API Error: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  get<T>(endpoint: string, config?: RequestConfig) {
    return this.request<T>(endpoint, { ...config, method: 'GET' });
  }

  post<T>(endpoint: string, data: unknown, config?: RequestConfig) {
    return this.request<T>(endpoint, {
      ...config,
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  patch<T>(endpoint: string, data: unknown, config?: RequestConfig) {
    return this.request<T>(endpoint, {
      ...config,
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  delete<T>(endpoint: string, config?: RequestConfig) {
    return this.request<T>(endpoint, { ...config, method: 'DELETE' });
  }
}

export const apiClient = new ApiClient();
```

**File: `/src/services/storage/asyncStorage.ts`**
```typescript
import AsyncStorage from '@react-native-async-storage/async-storage';

export const storage = {
  async getItem<T>(key: string): Promise<T | null> {
    try {
      const value = await AsyncStorage.getItem(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      console.error(`Error reading ${key}:`, error);
      return null;
    }
  },

  async setItem<T>(key: string, value: T): Promise<void> {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error(`Error writing ${key}:`, error);
    }
  },

  async removeItem(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(key);
    } catch (error) {
      console.error(`Error removing ${key}:`, error);
    }
  },

  async clear(): Promise<void> {
    try {
      await AsyncStorage.clear();
    } catch (error) {
      console.error('Error clearing storage:', error);
    }
  },
};
```

**File: `/src/services/index.ts`**
```typescript
export { apiClient } from './api/client';
export { storage } from './storage/asyncStorage';
```

### Step 1.10: Create Feature Barrel Templates

**File: `/src/features/business/index.ts`**
```typescript
// Business Feature Module
// Self-contained domain for business management

// Types
export * from './types';

// API
export * from './api';

// Hooks
export * from './hooks';

// Components (selective exports)
// export { BusinessList } from './components/BusinessList';

// Stores
// export { useBusinessStore } from './stores/businessStore';
```

**File: `/src/features/business/types/index.ts`**
```typescript
export interface Business {
  id: string;
  name: string;
  type: 'customer' | 'vendor';
  balance: number;
  phone?: string;
  email?: string;
  address?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: string;
  businessId: string;
  type: 'credit' | 'debit';
  amount: number;
  description?: string;
  date: string;
}

export interface BusinessWithTransactions extends Business {
  transactions: Transaction[];
}
```

**File: `/src/features/people/index.ts`**
```typescript
// People Feature Module
export * from './types';
```

**File: `/src/features/people/types/index.ts`**
```typescript
export interface Person {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  relation: 'family' | 'friend' | 'colleague' | 'other';
  balance: number;
  createdAt: string;
  updatedAt: string;
}
```

**File: `/src/features/settings/index.ts`**
```typescript
// Settings Feature Module
export * from './types';
```

**File: `/src/features/settings/types/index.ts`**
```typescript
export interface AppSettings {
  theme: 'light' | 'dark' | 'system';
  currency: string;
  language: string;
  notifications: boolean;
  backupEnabled: boolean;
  passcodeEnabled: boolean;
}

export interface UserProfile {
  name: string;
  email?: string;
  phone?: string;
  avatar?: string;
}
```

### Phase 1 Testing Steps

```bash
# 1. Verify TypeScript compilation
npx tsc --noEmit

# 2. Clear Metro cache
npx expo start --clear

# 3. Run the app and verify:
#    - App launches without errors
#    - Theme switching works
#    - All tabs accessible
#    - No console errors

# 4. Test path aliases work
echo "import { cn } from '@shared/utils';" > /tmp/test-alias.ts
npx tsc --noEmit /tmp/test-alias.ts --moduleResolution node
```

### Phase 1 Deliverables

| File/Directory | Status | Purpose |
|---------------|--------|---------|
| `src/shared/ui/` | ✅ | 26 UI primitives moved |
| `src/shared/utils/` | ✅ | Utility functions migrated |
| `src/shared/types/` | ✅ | Global types defined |
| `src/config/` | ✅ | Environment config |
| `src/providers/` | ✅ | ThemeProvider + barrel |
| `src/services/api/` | ✅ | API client foundation |
| `src/services/storage/` | ✅ | Storage abstraction |
| `src/features/*/types/` | ✅ | Domain types defined |
| `tsconfig.json` | ✅ | Path aliases configured |
| `babel.config.js` | ✅ | Module resolution |

### Phase 1 Quality Gate

```bash
# All checks must pass
node scripts/verify-migration.js foundation
npx tsc --noEmit
npm run lint  # if configured
# Manual: App launches and basic navigation works
```

---

## Phase 2: Shared Layer Migration (Week 3)

### Objectives
- Migrate remaining shared components
- Establish shared hooks
- Create comprehensive type definitions
- Set up service layer foundations
- Migrate theme system

### Duration: 5-7 days

### Dependencies
- ✅ Phase 1 completed
- Path aliases working
- New directory structure in place

### Step 2.1: Migrate Theme System

**File: `/src/shared/theme/index.ts`**
```typescript
import { config } from '@config/environment';

// Theme tokens aligned with shadcn/ui
export const tokens = {
  light: {
    background: '#ffffff',
    foreground: '#0a0a0a',
    card: '#ffffff',
    'card-foreground': '#0a0a0a',
    primary: '#171717',
    'primary-foreground': '#fafafa',
    secondary: '#f5f5f5',
    'secondary-foreground': '#171717',
    muted: '#f5f5f5',
    'muted-foreground': '#737373',
    accent: '#f5f5f5',
    'accent-foreground': '#171717',
    destructive: '#ef4444',
    'destructive-foreground': '#fafafa',
    border: '#e5e5e5',
    input: '#e5e5e5',
    ring: '#171717',
  },
  dark: {
    background: '#0a0a0a',
    foreground: '#fafafa',
    card: '#0a0a0a',
    'card-foreground': '#fafafa',
    primary: '#e5e5e5',
    'primary-foreground': '#171717',
    secondary: '#262626',
    'secondary-foreground': '#fafafa',
    muted: '#262626',
    'muted-foreground': '#a3a3a3',
    accent: '#262626',
    'accent-foreground': '#fafafa',
    destructive: '#7f1d1d',
    'destructive-foreground': '#fafafa',
    border: '#262626',
    input: '#262626',
    ring: '#d4d4d4',
  },
};

export type ThemeTokens = typeof tokens.light;
```

**File: `/src/lib/theme.ts`** → mark as deprecated
```typescript
/**
 * @deprecated Use @shared/theme instead
 * This file is kept for backward compatibility during migration
 */
export { tokens } from '@/shared/theme';
```

### Step 2.2: Create Shared Hooks

**File: `/src/shared/hooks/useAsync.ts`**
```typescript
import { useState, useCallback } from 'react';

interface UseAsyncState<T> {
  data: T | null;
  isLoading: boolean;
  error: Error | null;
}

interface UseAsyncReturn<T> extends UseAsyncState<T> {
  execute: (...args: unknown[]) => Promise<T>;
  reset: () => void;
}

export function useAsync<T>(
  asyncFunction: (...args: unknown[]) => Promise<T>,
  immediate = false
): UseAsyncReturn<T> {
  const [state, setState] = useState<UseAsyncState<T>>({
    data: null,
    isLoading: false,
    error: null,
  });

  const execute = useCallback(
    async (...args: unknown[]) => {
      setState({ data: null, isLoading: true, error: null });
      
      try {
        const data = await asyncFunction(...args);
        setState({ data, isLoading: false, error: null });
        return data;
      } catch (error) {
        setState({ 
          data: null, 
          isLoading: false, 
          error: error instanceof Error ? error : new Error(String(error)) 
        });
        throw error;
      }
    },
    [asyncFunction]
  );

  const reset = useCallback(() => {
    setState({ data: null, isLoading: false, error: null });
  }, []);

  return { ...state, execute, reset };
}
```

**File: `/src/shared/hooks/useDebounce.ts`**
```typescript
import { useState, useEffect } from 'react';

export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(timer);
    };
  }, [value, delay]);

  return debouncedValue;
}
```

**File: `/src/shared/hooks/useLocalStorage.ts`**
```typescript
import { useState, useEffect, useCallback } from 'react';
import { storage } from '@services/storage/asyncStorage';

export function useLocalStorage<T>(key: string, initialValue: T) {
  const [storedValue, setStoredValue] = useState<T>(initialValue);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadValue = async () => {
      const value = await storage.getItem<T>(key);
      if (value !== null) {
        setStoredValue(value);
      }
      setIsLoading(false);
    };

    loadValue();
  }, [key]);

  const setValue = useCallback(
    async (value: T | ((prev: T) => T)) => {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      await storage.setItem(key, valueToStore);
    },
    [key, storedValue]
  );

  const removeValue = useCallback(async () => {
    setStoredValue(initialValue);
    await storage.removeItem(key);
  }, [key, initialValue]);

  return { value: storedValue, setValue, removeValue, isLoading };
}
```

**Update: `/src/shared/hooks/index.ts`**
```typescript
export { useAsync } from './useAsync';
export { useDebounce } from './useDebounce';
export { useLocalStorage } from './useLocalStorage';
```

### Step 2.3: Create Mock Data Service

**File: `/src/services/mock/mockData.ts`** (migrating from data/mockData.ts)
```typescript
import type { Business, Transaction } from '@features/business/types';
import type { Person } from '@features/people/types';

export const mockBusinesses: Business[] = [
  {
    id: '1',
    name: 'Acme Corporation',
    type: 'customer',
    balance: 5000,
    phone: '+1 (555) 123-4567',
    email: 'contact@acme.com',
    createdAt: '2024-01-15T00:00:00Z',
    updatedAt: '2024-02-10T00:00:00Z',
  },
  {
    id: '2',
    name: 'TechStart Inc',
    type: 'vendor',
    balance: -2500,
    phone: '+1 (555) 987-6543',
    createdAt: '2024-01-20T00:00:00Z',
    updatedAt: '2024-02-12T00:00:00Z',
  },
];

export const mockTransactions: Transaction[] = [
  {
    id: 't1',
    businessId: '1',
    type: 'credit',
    amount: 3000,
    description: 'Invoice #001',
    date: '2024-02-01T00:00:00Z',
  },
  {
    id: 't2',
    businessId: '1',
    type: 'debit',
    amount: 1000,
    description: 'Payment received',
    date: '2024-02-05T00:00:00Z',
  },
];

export const mockPeople: Person[] = [
  {
    id: 'p1',
    name: 'John Doe',
    phone: '+1 (555) 111-2222',
    email: 'john@example.com',
    relation: 'friend',
    balance: 150,
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-02-14T00:00:00Z',
  },
  {
    id: 'p2',
    name: 'Jane Smith',
    phone: '+1 (555) 333-4444',
    relation: 'family',
    balance: -75,
    createdAt: '2024-01-10T00:00:00Z',
    updatedAt: '2024-02-13T00:00:00Z',
  },
];
```

**File: `/src/services/mock/index.ts`**
```typescript
export { mockBusinesses, mockTransactions, mockPeople } from './mockData';
```

### Step 2.4: Migrate Global Types

**File: `/src/types/index.ts`** → deprecate and re-export
```typescript
/**
 * @deprecated Import from feature modules or @shared/types instead
 * This barrel is maintained for backward compatibility
 */

// Re-export from shared
export * from '@/shared/types';

// Re-export feature types (for convenience during migration)
export * from '@/features/business/types';
export * from '@/features/people/types';
export * from '@/features/settings/types';
```

### Step 2.5: Update Shared Utils Barrel

**File: `/src/lib/utils.ts`** → mark as deprecated
```typescript
/**
 * @deprecated Use @shared/utils instead
 */
export * from '@/shared/utils';
```

### Step 2.6: Update Context Directory

**File: `/src/context/ThemeContext.tsx`** → deprecate
```typescript
/**
 * @deprecated Use @providers instead
 */
export { ThemeProvider, useTheme } from '@/providers';
```

### Phase 2 Testing Steps

```bash
# 1. TypeScript compilation
npx tsc --noEmit

# 2. Test path aliases
node -e "
const ts = require('typescript');
const config = ts.readConfigFile('./tsconfig.json', ts.sys.readFile);
console.log('Paths configured:', !!config.config.compilerOptions.paths);
"

# 3. Verify all exports work
node -e "
const shared = require('./src/shared');
console.log('Shared exports:', Object.keys(shared));
"

# 4. Manual test: Launch app
# - Check theme switching
# - Navigate all tabs
# - Check console for errors
```

### Phase 2 Deliverables

| Component | Status | Location |
|-----------|--------|----------|
| useAsync | ✅ | `src/shared/hooks/` |
| useDebounce | ✅ | `src/shared/hooks/` |
| useLocalStorage | ✅ | `src/shared/hooks/` |
| Theme tokens | ✅ | `src/shared/theme/` |
| Mock data service | ✅ | `src/services/mock/` |
| Type re-exports | ✅ | `src/types/` (deprecated) |
| Utility re-exports | ✅ | `src/lib/` (deprecated) |
| Context re-exports | ✅ | `src/context/` (deprecated) |

### Phase 2 Quality Gate

```bash
# Verification checklist
node scripts/verify-migration.js shared-layer
npx tsc --noEmit

# Manual verification:
# [ ] All hooks work in components
# [ ] Theme switching functions
# [ ] No import errors
# [ ] No console warnings
```

---

## Phase 3: Pilot Feature Migration - Business (Week 4-5)

### Objectives
- Fully migrate Business feature as pilot
- Prove feature-driven pattern works
- Establish patterns for remaining features
- Create comprehensive API layer
- Set up state management

### Duration: 10-14 days

### Dependencies
- ✅ Phase 2 completed
- ✅ Shared layer stable

### Step 3.1: Business Feature Structure

```bash
# Create business feature directories
mkdir -p src/features/business/{api,components,hooks,stores,types,utils}

# Verify structure
tree src/features/business/
```

### Step 3.2: Business Types

**File: `/src/features/business/types/index.ts`** (enhanced)
```typescript
// Domain entities
export interface Business {
  id: string;
  name: string;
  type: 'customer' | 'vendor';
  balance: number;
  phone?: string;
  email?: string;
  address?: string;
  avatar?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: string;
  businessId: string;
  type: 'credit' | 'debit';
  amount: number;
  description?: string;
  category?: string;
  attachments?: string[];
  date: string;
  createdAt: string;
}

// Composite types
export interface BusinessWithTransactions extends Business {
  transactions: Transaction[];
}

export interface BusinessSummary {
  totalBusinesses: number;
  totalReceivable: number;
  totalPayable: number;
  netBalance: number;
}

// DTOs for API operations
export interface CreateBusinessInput {
  name: string;
  type: 'customer' | 'vendor';
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
}

export interface UpdateBusinessInput extends Partial<CreateBusinessInput> {
  id: string;
}

export interface CreateTransactionInput {
  businessId: string;
  type: 'credit' | 'debit';
  amount: number;
  description?: string;
  category?: string;
  date: string;
}

// Filter and query types
export interface BusinessFilters {
  type?: 'customer' | 'vendor' | 'all';
  searchQuery?: string;
  minBalance?: number;
  maxBalance?: number;
  sortBy: 'name' | 'balance' | 'recent';
  sortOrder: 'asc' | 'desc';
}

// API response types
export interface BusinessListResponse {
  businesses: Business[];
  total: number;
  page: number;
  pageSize: number;
}
```

### Step 3.3: Business API Layer

**File: `/src/features/business/api/businessApi.ts`**
```typescript
import { apiClient } from '@services/api/client';
import type {
  Business,
  BusinessListResponse,
  BusinessWithTransactions,
  CreateBusinessInput,
  UpdateBusinessInput,
  BusinessFilters,
  CreateTransactionInput,
  Transaction,
} from '../types';
import { mockBusinesses, mockTransactions } from '@services/mock';

// Feature flag for mock mode
const USE_MOCK = true;

const BASE_URL = '/businesses';

export const businessApi = {
  // List businesses with filters
  async list(filters?: BusinessFilters): Promise<BusinessListResponse> {
    if (USE_MOCK) {
      let businesses = [...mockBusinesses];
      
      // Apply filters
      if (filters?.type && filters.type !== 'all') {
        businesses = businesses.filter(b => b.type === filters.type);
      }
      
      if (filters?.searchQuery) {
        const query = filters.searchQuery.toLowerCase();
        businesses = businesses.filter(b => 
          b.name.toLowerCase().includes(query) ||
          b.email?.toLowerCase().includes(query)
        );
      }
      
      // Apply sorting
      businesses.sort((a, b) => {
        const sortField = filters?.sortBy ?? 'name';
        const order = filters?.sortOrder === 'desc' ? -1 : 1;
        
        if (sortField === 'name') {
          return order * a.name.localeCompare(b.name);
        }
        if (sortField === 'balance') {
          return order * (a.balance - b.balance);
        }
        return order * (new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      });
      
      return {
        businesses,
        total: businesses.length,
        page: 1,
        pageSize: businesses.length,
      };
    }
    
    return apiClient.get<BusinessListResponse>(BASE_URL, {
      params: filters as Record<string, string>,
    });
  },

  // Get single business by ID
  async getById(id: string): Promise<Business> {
    if (USE_MOCK) {
      const business = mockBusinesses.find(b => b.id === id);
      if (!business) throw new Error(`Business ${id} not found`);
      return business;
    }
    
    return apiClient.get<Business>(`${BASE_URL}/${id}`);
  },

  // Get business with transactions
  async getWithTransactions(id: string): Promise<BusinessWithTransactions> {
    if (USE_MOCK) {
      const business = await this.getById(id);
      const transactions = mockTransactions.filter(t => t.businessId === id);
      return { ...business, transactions };
    }
    
    return apiClient.get<BusinessWithTransactions>(`${BASE_URL}/${id}/transactions`);
  },

  // Create new business
  async create(data: CreateBusinessInput): Promise<Business> {
    if (USE_MOCK) {
      const newBusiness: Business = {
        ...data,
        id: Math.random().toString(36).substr(2, 9),
        balance: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      mockBusinesses.push(newBusiness);
      return newBusiness;
    }
    
    return apiClient.post<Business>(BASE_URL, data);
  },

  // Update existing business
  async update({ id, ...data }: UpdateBusinessInput): Promise<Business> {
    if (USE_MOCK) {
      const index = mockBusinesses.findIndex(b => b.id === id);
      if (index === -1) throw new Error(`Business ${id} not found`);
      
      mockBusinesses[index] = {
        ...mockBusinesses[index],
        ...data,
        updatedAt: new Date().toISOString(),
      };
      return mockBusinesses[index];
    }
    
    return apiClient.patch<Business>(`${BASE_URL}/${id}`, data);
  },

  // Delete business
  async delete(id: string): Promise<void> {
    if (USE_MOCK) {
      const index = mockBusinesses.findIndex(b => b.id === id);
      if (index !== -1) mockBusinesses.splice(index, 1);
      return;
    }
    
    return apiClient.delete<void>(`${BASE_URL}/${id}`);
  },

  // Add transaction to business
  async addTransaction(data: CreateTransactionInput): Promise<Transaction> {
    if (USE_MOCK) {
      const newTransaction: Transaction = {
        ...data,
        id: `t${Math.random().toString(36).substr(2, 9)}`,
        createdAt: new Date().toISOString(),
      };
      mockTransactions.push(newTransaction);
      
      // Update business balance
      const business = mockBusinesses.find(b => b.id === data.businessId);
      if (business) {
        const multiplier = data.type === 'credit' ? 1 : -1;
        business.balance += data.amount * multiplier;
        business.updatedAt = new Date().toISOString();
      }
      
      return newTransaction;
    }
    
    return apiClient.post<Transaction>(`${BASE_URL}/${data.businessId}/transactions`, data);
  },

  // Get summary statistics
  async getSummary() {
    if (USE_MOCK) {
      const totalReceivable = mockBusinesses
        .filter(b => b.balance > 0)
        .reduce((sum, b) => sum + b.balance, 0);
      
      const totalPayable = mockBusinesses
        .filter(b => b.balance < 0)
        .reduce((sum, b) => sum + Math.abs(b.balance), 0);
      
      return {
        totalBusinesses: mockBusinesses.length,
        totalReceivable,
        totalPayable,
        netBalance: totalReceivable - totalPayable,
      };
    }
    
    return apiClient.get(`${BASE_URL}/summary`);
  },
};
```

**File: `/src/features/business/api/index.ts`**
```typescript
export { businessApi } from './businessApi';
```

### Step 3.4: Business Hooks

**File: `/src/features/business/hooks/useBusinesses.ts`**
```typescript
import { useState, useEffect, useCallback } from 'react';
import { businessApi } from '../api';
import type { Business, BusinessFilters } from '../types';

interface UseBusinessesReturn {
  businesses: Business[];
  isLoading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
}

export function useBusinesses(filters?: BusinessFilters): UseBusinessesReturn {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchBusinesses = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await businessApi.list(filters);
      setBusinesses(response.businesses);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to fetch businesses'));
    } finally {
      setIsLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchBusinesses();
  }, [fetchBusinesses]);

  return { businesses, isLoading, error, refetch: fetchBusinesses };
}
```

**File: `/src/features/business/hooks/useBusiness.ts`**
```typescript
import { useState, useEffect } from 'react';
import { businessApi } from '../api';
import type { Business, BusinessWithTransactions } from '../types';

interface UseBusinessReturn {
  business: Business | null;
  transactions: BusinessWithTransactions['transactions'];
  isLoading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
}

export function useBusiness(id: string): UseBusinessReturn {
  const [data, setData] = useState<BusinessWithTransactions | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchBusiness = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const businessData = await businessApi.getWithTransactions(id);
      setData(businessData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to fetch business'));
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
    business: data,
    transactions: data?.transactions ?? [],
    isLoading,
    error,
    refetch: fetchBusiness,
  };
}
```

**File: `/src/features/business/hooks/useCreateBusiness.ts`**
```typescript
import { useState, useCallback } from 'react';
import { businessApi } from '../api';
import type { Business, CreateBusinessInput } from '../types';

interface UseCreateBusinessReturn {
  createBusiness: (data: CreateBusinessInput) => Promise<Business>;
  isLoading: boolean;
  error: Error | null;
  reset: () => void;
}

export function useCreateBusiness(): UseCreateBusinessReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const createBusiness = useCallback(async (data: CreateBusinessInput) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const business = await businessApi.create(data);
      return business;
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to create business');
      setError(error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    setError(null);
    setIsLoading(false);
  }, []);

  return { createBusiness, isLoading, error, reset };
}
```

**File: `/src/features/business/hooks/useAddTransaction.ts`**
```typescript
import { useState, useCallback } from 'react';
import { businessApi } from '../api';
import type { Transaction, CreateTransactionInput } from '../types';

interface UseAddTransactionReturn {
  addTransaction: (data: CreateTransactionInput) => Promise<Transaction>;
  isLoading: boolean;
  error: Error | null;
  reset: () => void;
}

export function useAddTransaction(): UseAddTransactionReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const addTransaction = useCallback(async (data: CreateTransactionInput) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const transaction = await businessApi.addTransaction(data);
      return transaction;
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to add transaction');
      setError(error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    setError(null);
    setIsLoading(false);
  }, []);

  return { addTransaction, isLoading, error, reset };
}
```

**Update: `/src/features/business/hooks/index.ts`**
```typescript
export { useBusinesses } from './useBusinesses';
export { useBusiness } from './useBusiness';
export { useCreateBusiness } from './useCreateBusiness';
export { useAddTransaction } from './useAddTransaction';
```

### Step 3.5: Business Components

**File: `/src/features/business/components/BusinessList.tsx`**
```typescript
import React from 'react';
import { View, FlatList, RefreshControl } from 'react-native';
import { Text } from '@shared/ui';
import { useBusinesses } from '../hooks';
import type { Business } from '../types';

interface BusinessListProps {
  onSelectBusiness: (business: Business) => void;
  onAddBusiness: () => void;
}

function BusinessCard({ business, onPress }: { business: Business; onPress: () => void }) {
  const balanceColor = business.balance >= 0 ? 'text-green-600' : 'text-red-600';
  
  return (
    <TouchableOpacity 
      onPress={onPress}
      className="bg-card p-4 mb-2 rounded-lg border border-border"
    >
      <View className="flex-row justify-between items-center">
        <View>
          <Text className="font-semibold text-lg">{business.name}</Text>
          <Text className="text-muted-foreground text-sm capitalize">
            {business.type}
          </Text>
        </View>
        <View className="items-end">
          <Text className={`font-bold text-lg ${balanceColor}`}>
            ${Math.abs(business.balance).toLocaleString()}
          </Text>
          <Text className="text-muted-foreground text-xs">
            {business.balance >= 0 ? 'Receivable' : 'Payable'}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

export function BusinessList({ onSelectBusiness, onAddBusiness }: BusinessListProps) {
  const { businesses, isLoading, error, refetch } = useBusinesses();

  if (isLoading) {
    return (
      <View className="flex-1 justify-center items-center">
        <Text>Loading businesses...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View className="flex-1 justify-center items-center p-4">
        <Text className="text-red-500 text-center mb-4">{error.message}</Text>
        <Button onPress={refetch} title="Retry" />
      </View>
    );
  }

  return (
    <View className="flex-1">
      <FlatList
        data={businesses}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <BusinessCard 
            business={item} 
            onPress={() => onSelectBusiness(item)} 
          />
        )}
        contentContainerClassName="p-4"
        refreshControl={
          <RefreshControl refreshing={isLoading} onRefresh={refetch} />
        }
        ListEmptyComponent={
          <View className="flex-1 justify-center items-center py-8">
            <Text className="text-muted-foreground mb-4">No businesses yet</Text>
            <Button onPress={onAddBusiness} title="Add Business" />
          </View>
        }
      />
    </View>
  );
}
```

**File: `/src/features/business/components/AddTransactionSheet.tsx`**
```typescript
import React, { useState } from 'react';
import { View, TextInput } from 'react-native';
import { Button, Text, Sheet } from '@shared/ui';
import { useAddTransaction } from '../hooks';
import { NumericKeypad } from '@/components/NumericKeypad';

interface AddTransactionSheetProps {
  businessId: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function AddTransactionSheet({
  businessId,
  isOpen,
  onClose,
  onSuccess,
}: AddTransactionSheetProps) {
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<'credit' | 'debit'>('credit');
  const { addTransaction, isLoading } = useAddTransaction();

  const handleSubmit = async () => {
    try {
      await addTransaction({
        businessId,
        type,
        amount: parseFloat(amount),
        description: description || undefined,
        date: new Date().toISOString(),
      });
      onSuccess();
      onClose();
      resetForm();
    } catch (error) {
      // Error handled by hook
    }
  };

  const resetForm = () => {
    setAmount('');
    setDescription('');
    setType('credit');
  };

  return (
    <Sheet isOpen={isOpen} onClose={onClose} snapPoints={['85%']}>
      <View className="p-4">
        <Text className="text-xl font-bold mb-4">Add Transaction</Text>
        
        {/* Type Selector */}
        <View className="flex-row mb-4">
          <Button
            variant={type === 'credit' ? 'default' : 'outline'}
            onPress={() => setType('credit')}
            className="flex-1 mr-2"
          >
            Credit (You Give)
          </Button>
          <Button
            variant={type === 'debit' ? 'default' : 'outline'}
            onPress={() => setType('debit')}
            className="flex-1 ml-2"
          >
            Debit (You Get)
          </Button>
        </View>

        {/* Amount Display */}
        <View className="bg-muted p-4 rounded-lg mb-4">
          <Text className="text-3xl font-bold text-center">
            ${amount || '0'}
          </Text>
        </View>

        {/* Description */}
        <TextInput
          placeholder="Description (optional)"
          value={description}
          onChangeText={setDescription}
          className="border border-input p-3 rounded-lg mb-4"
        />

        {/* Keypad */}
        <NumericKeypad
          value={amount}
          onChange={setAmount}
        />

        {/* Submit */}
        <Button
          onPress={handleSubmit}
          disabled={!amount || parseFloat(amount) <= 0 || isLoading}
          className="mt-4"
        >
          {isLoading ? 'Adding...' : 'Add Transaction'}
        </Button>
      </View>
    </Sheet>
  );
}
```

**File: `/src/features/business/components/index.ts`**
```typescript
export { BusinessList } from './BusinessList';
export { AddTransactionSheet } from './AddTransactionSheet';
// Future exports:
// export { BusinessCard } from './BusinessCard';
// export { BusinessDetail } from './BusinessDetail';
// export { CreateBusinessForm } from './CreateBusinessForm';
```

### Step 3.6: Business Utilities

**File: `/src/features/business/utils/calculations.ts`**
```typescript
import type { Business, Transaction } from '../types';

export function calculateNetBalance(businesses: Business[]): number {
  return businesses.reduce((sum, b) => sum + b.balance, 0);
}

export function calculateTotalReceivable(businesses: Business[]): number {
  return businesses
    .filter(b => b.balance > 0)
    .reduce((sum, b) => sum + b.balance, 0);
}

export function calculateTotalPayable(businesses: Business[]): number {
  return businesses
    .filter(b => b.balance < 0)
    .reduce((sum, b) => sum + Math.abs(b.balance), 0);
}

export function formatBusinessBalance(balance: number): {
  amount: string;
  type: 'receivable' | 'payable' | 'settled';
  color: string;
} {
  if (balance > 0) {
    return {
      amount: `$${balance.toLocaleString()}`,
      type: 'receivable',
      color: 'text-green-600',
    };
  }
  if (balance < 0) {
    return {
      amount: `$${Math.abs(balance).toLocaleString()}`,
      type: 'payable',
      color: 'text-red-600',
    };
  }
  return {
    amount: '$0',
    type: 'settled',
    color: 'text-muted-foreground',
  };
}

export function sortTransactions(
  transactions: Transaction[],
  sortBy: 'date' | 'amount' = 'date',
  order: 'asc' | 'desc' = 'desc'
): Transaction[] {
  return [...transactions].sort((a, b) => {
    let comparison = 0;
    
    if (sortBy === 'date') {
      comparison = new Date(a.date).getTime() - new Date(b.date).getTime();
    } else {
      comparison = a.amount - b.amount;
    }
    
    return order === 'desc' ? -comparison : comparison;
  });
}
```

**File: `/src/features/business/utils/index.ts`**
```typescript
export {
  calculateNetBalance,
  calculateTotalReceivable,
  calculateTotalPayable,
  formatBusinessBalance,
  sortTransactions,
} from './calculations';
```

### Step 3.7: Business Feature Barrel

**Update: `/src/features/business/index.ts`**
```typescript
// Business Feature Module
// Complete self-contained domain for business management

// Types
export * from './types';

// API
export * from './api';

// Hooks
export * from './hooks';

// Components
export * from './components';

// Utilities
export * from './utils';
```

### Step 3.8: Update Business Screen

**File: `/src/app/(tabs)/business.tsx`** (using new architecture)
```typescript
import React, { useState } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { useRouter } from 'expo-router';
import { BusinessList } from '@/features/business';
import type { Business } from '@/features/business';
import { Button, Text } from '@/shared/ui';
import { FAB } from '@/components/ui/fab';

export default function BusinessScreen() {
  const router = useRouter();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const handleSelectBusiness = (business: Business) => {
    router.push(`/business/${business.id}`);
  };

  const handleAddBusiness = () => {
    setIsAddModalOpen(true);
  };

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen 
        options={{ 
          title: 'Business',
          headerShown: true,
        }} 
      />
      
      <BusinessList
        onSelectBusiness={handleSelectBusiness}
        onAddBusiness={handleAddBusiness}
      />

      <FAB
        icon="plus"
        onPress={handleAddBusiness}
        className="absolute bottom-6 right-6"
      />

      {/* Add Business Modal would go here */}
    </View>
  );
}
```

### Phase 3 Testing Steps

```bash
# 1. TypeScript check
npx tsc --noEmit

# 2. Test Business feature module exports
node -e "
const business = require('./src/features/business');
console.log('Business exports:', Object.keys(business));
"

# 3. Run app and test Business tab
# - List displays correctly
# - Pull-to-refresh works
# - Navigation to detail works
# - Add transaction flow works

# 4. Unit tests (if configured)
npm test -- --testPathPattern=business
```

### Phase 3 Deliverables

| Component | Status | Notes |
|-----------|--------|-------|
| Business Types | ✅ | Complete domain model |
| Business API | ✅ | Mock + real ready |
| useBusinesses | ✅ | List with filters |
| useBusiness | ✅ | Detail with transactions |
| useCreateBusiness | ✅ | Create mutation |
| useAddTransaction | ✅ | Transaction mutation |
| BusinessList | ✅ | Main list component |
| AddTransactionSheet | ✅ | Transaction form |
| Calculation utils | ✅ | Business logic |
| Updated Screen | ✅ | Uses new architecture |

### Phase 3 Quality Gate

```bash
# Verification
node scripts/verify-migration.js business-feature

# Manual checks:
# [ ] Business list loads
# [ ] Search/filter works
# [ ] Add transaction updates balance
# [ ] Navigation to detail works
# [ ] No console errors
# [ ] TypeScript strict mode passes
```

---

## Phase 4: Remaining Features Migration (Week 6-7)

### Objectives
- Migrate People feature following Business patterns
- Migrate Settings feature
- Remove deprecated files
- Full feature parity

### Duration: 10-14 days

### Dependencies
- ✅ Business feature complete and stable
- ✅ Patterns established

### Step 4.1: People Feature Migration

Create all files following Business pattern:

**Files to create:**
- `src/features/people/types/index.ts` - Domain types
- `src/features/people/api/peopleApi.ts` - API layer
- `src/features/people/hooks/usePeople.ts` - List hook
- `src/features/people/hooks/usePerson.ts` - Detail hook
- `src/features/people/components/PeopleList.tsx` - List component
- `src/features/people/components/index.ts` - Barrel
- `src/features/people/index.ts` - Feature barrel

**Reference implementation (abbreviated):**

**File: `/src/features/people/types/index.ts`**
```typescript
export interface Person {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  relation: 'family' | 'friend' | 'colleague' | 'other';
  avatar?: string;
  balance: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePersonInput {
  name: string;
  phone?: string;
  email?: string;
  relation: Person['relation'];
  notes?: string;
}
```

**File: `/src/features/people/api/peopleApi.ts`**
```typescript
import { mockPeople } from '@services/mock';
import type { Person, CreatePersonInput } from '../types';

const USE_MOCK = true;

export const peopleApi = {
  async list() {
    if (USE_MOCK) return { people: mockPeople, total: mockPeople.length };
    // Real API implementation
  },
  
  async getById(id: string) {
    if (USE_MOCK) {
      const person = mockPeople.find(p => p.id === id);
      if (!person) throw new Error('Person not found');
      return person;
    }
    // Real API implementation
  },
  
  async create(data: CreatePersonInput) {
    if (USE_MOCK) {
      const person: Person = {
        ...data,
        id: Math.random().toString(36).substr(2, 9),
        balance: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      mockPeople.push(person);
      return person;
    }
    // Real API implementation
  },
};
```

### Step 4.2: Settings Feature Migration

**Files to create:**
- `src/features/settings/types/index.ts` - Settings types
- `src/features/settings/stores/settingsStore.ts` - Settings state
- `src/features/settings/hooks/useSettings.ts` - Settings hook
- `src/features/settings/index.ts` - Feature barrel

**File: `/src/features/settings/stores/settingsStore.ts`**
```typescript
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppSettings } from '../types';

interface SettingsState extends AppSettings {
  updateSettings: (settings: Partial<AppSettings>) => void;
  resetSettings: () => void;
}

const defaultSettings: AppSettings = {
  theme: 'system',
  currency: 'USD',
  language: 'en',
  notifications: true,
  backupEnabled: false,
  passcodeEnabled: false,
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...defaultSettings,
      updateSettings: (settings) => set((state) => ({ ...state, ...settings })),
      resetSettings: () => set(defaultSettings),
    }),
    {
      name: 'munsi-settings',
      storage: {
        getItem: async (name) => {
          const value = await AsyncStorage.getItem(name);
          return value ? JSON.parse(value) : null;
        },
        setItem: async (name, value) => {
          await AsyncStorage.setItem(name, JSON.stringify(value));
        },
        removeItem: async (name) => {
          await AsyncStorage.removeItem(name);
        },
      },
    }
  )
);
```

**Note:** Add Zustand dependency:
```bash
npm install zustand
```

### Step 4.3: Update Screen Files

**Update: `/src/app/(tabs)/people.tsx`**
```typescript
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { useRouter } from 'expo-router';
import { PeopleList } from '@/features/people';
import type { Person } from '@/features/people';
import { FAB } from '@/components/ui/fab';

export default function PeopleScreen() {
  const router = useRouter();
  
  const handleSelectPerson = (person: Person) => {
    router.push(`/people/${person.id}`);
  };

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: 'People' }} />
      <PeopleList onSelectPerson={handleSelectPerson} />
      <FAB icon="plus" onPress={() => {}} />
    </View>
  );
}
```

### Step 4.4: Update Settings Screen

**Update: `/src/app/(tabs)/settings.tsx`**
```typescript
import { View, ScrollView } from 'react-native';
import { Stack } from 'expo-router';
import { useSettingsStore } from '@/features/settings';
import { Text, Switch } from '@/shared/ui';

export default function SettingsScreen() {
  const { theme, notifications, updateSettings } = useSettingsStore();

  return (
    <ScrollView className="flex-1 bg-background">
      <Stack.Screen options={{ title: 'Settings' }} />
      
      <View className="p-4">
        <Text className="text-lg font-semibold mb-4">Preferences</Text>
        
        <View className="flex-row justify-between items-center py-3 border-b border-border">
          <Text>Notifications</Text>
          <Switch
            value={notifications}
            onValueChange={(value) => updateSettings({ notifications: value })}
          />
        </View>
        
        {/* More settings... */}
      </View>
    </ScrollView>
  );
}
```

### Phase 4 Testing Steps

```bash
# Test all features
npx tsc --noEmit

# Verify all exports
node -e "
console.log('Business:', Object.keys(require('./src/features/business')));
console.log('People:', Object.keys(require('./src/features/people')));
console.log('Settings:', Object.keys(require('./src/features/settings')));
"

# Full app test
# [ ] All tabs functional
# [ ] Navigation works
# [ ] Settings persist
# [ ] No console errors
```

---

## Phase 5: Cleanup & Optimization (Week 8)

### Objectives
- Remove legacy files
- Optimize imports
- Final testing
- Documentation update

### Duration: 5-7 days

### Step 5.1: Remove Legacy Directories

```bash
# After confirming everything works, remove legacy files

# Remove legacy directories
rm -rf src/components/ui/fab  # If migrated
# Keep: src/components/ui/ for primitives still in use during transition

# Mark deprecated files
echo '// @deprecated - Remove after migration verification' >> src/lib/utils.ts
echo '// @deprecated - Remove after migration verification' >> src/context/ThemeContext.tsx
echo '// @deprecated - Remove after migration verification' >> src/data/mockData.ts

# Update .gitignore to exclude legacy backups
 echo "*.backup" >> .gitignore
```

### Step 5.2: Update Import Paths

Search and replace remaining old imports:

```bash
# Find remaining old-style imports
grep -r "from '@/components'" src/ --include="*.ts" --include="*.tsx"
grep -r "from '../components'" src/ --include="*.ts" --include="*.tsx"
grep -r "from '@/lib'" src/ --include="*.ts" --include="*.tsx"
grep -r "from '@/context'" src/ --include="*.ts" --include="*.tsx"

# Update to new imports (manual review recommended)
# '@/components/ui' -> '@/shared/ui'
# '@/lib/utils' -> '@/shared/utils'
# '@/context' -> '@/providers'
```

### Step 5.3: Final TypeScript Configuration

**Update: `/tsconfig.json`** (clean up)
```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"],
      "@features/*": ["./src/features/*"],
      "@shared/*": ["./src/shared/*"],
      "@services/*": ["./src/services/*"],
      "@providers/*": ["./src/providers/*"],
      "@config/*": ["./src/config/*"]
    },
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true
  },
  "include": [
    "**/*.ts",
    "**/*.tsx",
    ".expo/types/**/*.ts",
    "expo-env.d.ts"
  ],
  "exclude": [
    "node_modules",
    "**/*.test.ts",
    "**/*.spec.ts"
  ]
}
```

### Step 5.4: Remove Migration Config

**File: `/src/config/migration.ts`** - Update for production
```typescript
/**
 * Migration complete - feature-driven architecture active
 * This file can be removed in a future cleanup
 */
export const MIGRATION_CONFIG = {
  ENABLE_NEW_STRUCTURE: true,
  ENABLE_SHARED_LAYER: true,
  ENABLE_BUSINESS_FEATURE: true,
  ENABLE_PEOPLE_FEATURE: true,
  ENABLE_SETTINGS_FEATURE: true,
  USE_LEGACY_STRUCTURE: false,
  DEBUG_MIGRATION: __DEV__,
} as const;
```

### Step 5.5: Create Architecture Documentation

**File: `/docs/ARCHITECTURE.md`**
```markdown
# Munsi App Architecture

## Overview
Feature-driven architecture for scalability and maintainability.

## Directory Structure

### Features
Each feature is self-contained:
```
features/[feature-name]/
├── api/           # API layer
├── components/    # UI components
├── hooks/         # Custom hooks
├── stores/        # State management
├── types/         # Domain types
└── utils/         # Utilities
```

### Import Rules
- Features can import from `shared/`, `services/`, `providers/`, `config/`
- Features CANNOT import from other features
- Shared CANNOT import from features

## State Management
- Global: Zustand for settings, React Context for theme
- Server: React Query (future) or custom hooks
- Local: Component state

## API Pattern
All API calls go through feature-specific API files:
```typescript
import { businessApi } from '@/features/business';
const data = await businessApi.list();
```
```

### Phase 5 Deliverables

- [x] Legacy files marked for removal
- [x] All imports use new path aliases
- [x] TypeScript strict mode passes
- [x] Documentation updated
- [x] Final testing complete

---

## Critical Path Summary

```mermaid
gantt
    title Migration Timeline
    dateFormat  YYYY-MM-DD
    section Phase 0
    Backup & Setup           :done, p0, 2024-01-01, 3d
    section Phase 1
    Foundation               :done, p1, after p0, 7d
    section Phase 2
    Shared Layer             :done, p2, after p1, 7d
    section Phase 3
    Business Feature         :active, p3, after p2, 14d
    section Phase 4
    People & Settings        :p4, after p3, 14d
    section Phase 5
    Cleanup & Docs           :p5, after p4, 7d
```

### Sequential Dependencies
1. Phase 0 → Phase 1 (backup required)
2. Phase 1 → Phase 2 (paths must work)
3. Phase 2 → Phase 3 (shared layer ready)
4. Phase 3 → Phase 4 (patterns established)
5. Phase 4 → Phase 5 (all features migrated)

### Parallelizable Work
- Within Phase 3: UI components can be developed in parallel
- Within Phase 4: People and Settings can be done in parallel
- Testing can happen alongside development

---

## Rollback Strategy

### Emergency Rollback

```bash
# If critical issue found, rollback to baseline
git checkout v1.0-pre-migration
git checkout -b hotfix/rollback-migration

# Or restore specific files from backup
git checkout archive/pre-migration-backup -- src/app/_layout.tsx
```

### Gradual Rollback

If only one feature has issues:
1. Revert that feature's screen to use old imports
2. Keep other migrated features
3. Fix issue in isolation

---

## Success Metrics

| Metric | Before | After | Target |
|--------|--------|-------|--------|
| Build time | TBD | TBD | < 30s |
| Bundle size | TBD | TBD | < 10MB |
| Test coverage | 0% | > 60% | > 80% |
| Type errors | ? | 0 | 0 |
| Import cycles | ? | 0 | 0 |

---

## Appendix: Commands Reference

### Daily Development
```bash
# Start app
npm start

# Type check
npx tsc --noEmit

# Lint (if configured)
npm run lint

# Test (if configured)
npm test
```

### Migration Commands
```bash
# Verify phase
node scripts/verify-migration.js [phase-name]

# Check dependencies
cd scripts && npx dependency-cruiser src/ --config .dependency-cruiser.js
```

---

*Document Version: 1.0*
*Last Updated: 2024*
*Status: Draft - Ready for Review*
