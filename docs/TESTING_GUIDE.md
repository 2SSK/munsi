# Testing Implementation Guide

## Overview

This document outlines the testing setup and best practices for the Munsi React Native application.

## Testing Stack

- **Jest**: Test runner and assertion library
- **@testing-library/react-native**: Component testing utilities
- **@testing-library/jest-native**: Additional matchers for React Native
- **jest-expo**: Jest preset for Expo projects

## Installation

```bash
npm install --save-dev \
  jest@^29.7.0 \
  jest-expo@^54.0.0 \
  @testing-library/react-native@^12.4.0 \
  @testing-library/jest-native@^5.4.3 \
  @testing-library/react-hooks@^8.0.1 \
  @types/jest@^29.5.11 \
  react-test-renderer@19.1.0 \
  @react-native-async-storage/async-storage@^2.0.0
```

## Configuration Files

### jest.config.js
Located in project root. Configures:
- Preset: `jest-expo`
- Transform patterns for React Native modules
- Module name mapping for path aliases
- Coverage thresholds and collection patterns

### jest.setup.js
Located in project root. Sets up:
- Testing library matchers
- Mock implementations for:
  - AsyncStorage
  - expo-router
  - expo-system-ui
  - nativewind
  - react-native-reanimated
  - react-native-gesture-handler
  - lucide-react-native icons
  - Safe area context
  - Portal components

## Running Tests

Add these scripts to package.json:

```json
{
  "scripts": {
    "test": "jest",
    "test:watch": "jest --watch",
    "test:coverage": "jest --coverage",
    "test:ci": "jest --ci --coverage --maxWorkers=2",
    "type-check": "tsc --noEmit",
    "validate": "npm run type-check && npm run test"
  }
}
```

Run tests:
```bash
# Run all tests once
npm test

# Watch mode for development
npm run test:watch

# Generate coverage report
npm run test:coverage

# Run validation (type check + tests)
npm run validate
```

## Test Structure

### Directory Organization
```
src/
├── lib/
│   └── __tests__/
│       ├── utils.test.ts
│       └── theme.test.ts
├── features/
│   └── personal/
│       ├── hooks/
│       │   └── __tests__/
│       │       ├── useTransactions.test.ts
│       │       └── useMonthlyTransactions.test.ts
│       └── services/
│           └── __tests__/
│               └── transactionService.test.ts
└── providers/
    └── __tests__/
        └── ThemeProvider.test.tsx
```

### Test File Naming
- Unit tests: `*.test.ts` or `*.test.tsx`
- Place in `__tests__` directory next to code being tested
- Mirror the source file name

## Writing Tests

### 1. Utility Function Tests

```typescript
import { cn } from '../utils';

describe('utils', () => {
  describe('cn (className utility)', () => {
    it('should merge class names correctly', () => {
      const result = cn('text-red-500', 'bg-blue-500');
      expect(result).toContain('text-red-500');
      expect(result).toContain('bg-blue-500');
    });
  });
});
```

### 2. Hook Tests

```typescript
import { renderHook, waitFor } from '@testing-library/react-native';
import { useTransactions } from '../useTransactions';

describe('useTransactions', () => {
  it('should fetch transactions on mount', async () => {
    const { result } = renderHook(() => useTransactions());
    
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    
    expect(result.current.transactions).toBeDefined();
  });
});
```

### 3. Service Tests

```typescript
import { transactionService } from '../transactionService';

describe('TransactionService', () => {
  describe('fetchTransactions', () => {
    it('should fetch transactions from mock data', async () => {
      const transactions = await transactionService.fetchTransactions();
      expect(Array.isArray(transactions)).toBe(true);
    });
  });
});
```

### 4. Component Tests (Coming in Phase 2)

```typescript
import { render, screen } from '@testing-library/react-native';
import { Button } from '../button';

describe('Button', () => {
  it('should render with text', () => {
    render(<Button>Click me</Button>);
    expect(screen.getByText('Click me')).toBeTruthy();
  });
});
```

## Mocking

### Mocking Services
```typescript
jest.mock('../../services/transactionService', () => ({
  transactionService: {
    fetchTransactions: jest.fn(),
  },
}));

// In test
(transactionService.fetchTransactions as jest.Mock).mockResolvedValue(mockData);
```

### Mocking Async Storage
```typescript
import AsyncStorage from '@react-native-async-storage/async-storage';

beforeEach(() => {
  AsyncStorage.clear();
});

it('should save to storage', async () => {
  await AsyncStorage.setItem('key', 'value');
  const value = await AsyncStorage.getItem('key');
  expect(value).toBe('value');
});
```

### Mocking Navigation
```typescript
import { router } from 'expo-router';

it('should navigate on press', () => {
  // router.push is already mocked in jest.setup.js
  router.push('/settings');
  expect(router.push).toHaveBeenCalledWith('/settings');
});
```

## Coverage Targets

### Current Thresholds
```javascript
coverageThresholds: {
  global: {
    statements: 30,
    branches: 20,
    functions: 30,
    lines: 30,
  },
}
```

### Goal Thresholds (Phase 3)
```javascript
coverageThresholds: {
  global: {
    statements: 80,
    branches: 70,
    functions: 80,
    lines: 80,
  },
}
```

## Best Practices

### 1. Test Behavior, Not Implementation
```typescript
// ❌ Bad - testing implementation
it('should call useState', () => {
  expect(useState).toHaveBeenCalled();
});

// ✅ Good - testing behavior
it('should update count when button pressed', () => {
  const { result } = renderHook(() => useCounter());
  act(() => result.current.increment());
  expect(result.current.count).toBe(1);
});
```

### 2. Use Descriptive Test Names
```typescript
// ❌ Bad
it('works', () => { ... });

// ✅ Good
it('should calculate monthly stats correctly with mixed income and expenses', () => { ... });
```

### 3. Arrange-Act-Assert Pattern
```typescript
it('should refetch transactions', async () => {
  // Arrange
  const mockData = [{ id: '1', amount: 100 }];
  (service.fetch as jest.Mock).mockResolvedValue(mockData);
  const { result } = renderHook(() => useTransactions());
  
  // Act
  await result.current.refetch();
  
  // Assert
  expect(result.current.transactions).toEqual(mockData);
});
```

### 4. Test Edge Cases
```typescript
describe('calculateMonthlyStats', () => {
  it('should handle empty transactions', () => { ... });
  it('should handle only income', () => { ... });
  it('should handle only expenses', () => { ... });
  it('should handle negative balance', () => { ... });
  it('should handle month boundaries correctly', () => { ... });
});
```

### 5. Clean Up After Tests
```typescript
afterEach(() => {
  jest.clearAllMocks();
  AsyncStorage.clear();
});
```

## Debugging Tests

### Run Single Test File
```bash
npm test -- useTransactions.test.ts
```

### Run Tests Matching Pattern
```bash
npm test -- --testNamePattern="should fetch"
```

### Update Snapshots
```bash
npm test -- -u
```

### Verbose Output
```bash
npm test -- --verbose
```

### Debug in VSCode
Add to `.vscode/launch.json`:
```json
{
  "type": "node",
  "request": "launch",
  "name": "Jest Debug",
  "program": "${workspaceFolder}/node_modules/.bin/jest",
  "args": ["--runInBand", "--no-cache"],
  "console": "integratedTerminal",
  "internalConsoleOptions": "neverOpen"
}
```

## Common Issues

### 1. Transform Errors
**Problem:** `SyntaxError: Unexpected token`

**Solution:** Add module to `transformIgnorePatterns` in jest.config.js

### 2. Async Storage Mock Not Working
**Problem:** AsyncStorage methods undefined

**Solution:** Verify jest.setup.js imports the mock correctly

### 3. Hook Errors
**Problem:** "Hooks can only be called inside the body of a function component"

**Solution:** Use `renderHook` from `@testing-library/react-native`

### 4. Timer Issues
**Problem:** Tests timeout waiting for async operations

**Solution:** Use `waitFor` with increased timeout or `jest.advanceTimersByTime()`

## CI/CD Integration

### GitHub Actions Example
```yaml
name: Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - run: npm ci
      - run: npm run validate
      - uses: codecov/codecov-action@v3
        with:
          file: ./coverage/lcov.info
```

## Next Steps

### Phase 2 Testing Goals
1. Add tests for migrated utilities
2. Test ThemeProvider thoroughly
3. Add snapshot tests for UI components
4. Achieve 50% code coverage

### Phase 3 Testing Goals
1. Integration tests for feature modules
2. E2E tests with Detox
3. Visual regression testing
4. Achieve 80% code coverage

## Resources

- [Jest Documentation](https://jestjs.io/)
- [Testing Library Docs](https://testing-library.com/docs/react-native-testing-library/intro)
- [React Native Testing Guide](https://reactnative.dev/docs/testing-overview)
- [Expo Testing Guide](https://docs.expo.dev/develop/unit-testing/)

---

**Last Updated:** February 17, 2026  
**Status:** Initial Setup Complete
