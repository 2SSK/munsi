# React Native Testing Best Practices

**For**: Munsi Architecture Migration  
**Created**: Feb 17, 2026  
**Purpose**: Guide for writing high-quality tests in React Native

---

## Table of Contents

1. [Testing Philosophy](#testing-philosophy)
2. [Test Structure](#test-structure)
3. [Provider Testing](#provider-testing)
4. [Hook Testing](#hook-testing)
5. [Component Testing](#component-testing)
6. [Common Patterns](#common-patterns)
7. [Mocking Strategies](#mocking-strategies)
8. [Accessibility Testing](#accessibility-testing)
9. [Performance Testing](#performance-testing)
10. [Troubleshooting](#troubleshooting)

---

## Testing Philosophy

### What to Test

✅ **DO TEST**:
- Business logic in services and hooks
- State management behavior
- Error handling paths
- Edge cases and boundary conditions
- Accessibility attributes
- Performance-critical code

❌ **DON'T TEST**:
- Implementation details
- Third-party library internals
- Styling (unless functional)
- React Native/Expo internals

### Coverage Goals

- **Business Logic**: 90%+ (services, hooks, utils)
- **Components**: 70%+ (UI components)
- **Integration**: Key user flows
- **E2E**: Critical app paths

---

## Test Structure

### File Organization

```
src/
  features/
    personal/
      hooks/
        useTransactions.ts
        __tests__/
          useTransactions.test.ts
      services/
        transactionService.ts
        __tests__/
          transactionService.test.ts
```

### Test File Template

```typescript
/**
 * Component/Hook/Service Tests
 * 
 * What this file tests:
 * - Key behavior 1
 * - Key behavior 2
 * - Error scenarios
 */

import { /* imports */ } from /* source */;

// Mock dependencies
jest.mock('@react-native-async-storage/async-storage');

describe('ComponentName', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Feature Group 1', () => {
    it('should do something specific', () => {
      // Arrange
      const input = /* test data */;
      
      // Act
      const result = /* function call */;
      
      // Assert
      expect(result).toBe(/* expected */);
    });
  });

  describe('Error Handling', () => {
    it('should handle errors gracefully', () => {
      // Test error scenarios
    });
  });
});
```

---

## Provider Testing

### Basic Provider Test

```typescript
import { renderHook, waitFor } from '@testing-library/react-native';
import { ThemeProvider, useTheme } from '../ThemeProvider';

it('should provide theme context', async () => {
  const { result } = renderHook(() => useTheme(), {
    wrapper: ThemeProvider,
  });

  await waitFor(() => expect(result.current.isLoading).toBe(false));

  expect(result.current.theme).toBeDefined();
});
```

### Testing AsyncStorage Integration

```typescript
import AsyncStorage from '@react-native-async-storage/async-storage';

beforeEach(() => {
  AsyncStorage.clear();
});

it('should persist to AsyncStorage', async () => {
  const { result } = renderHook(() => useTheme(), {
    wrapper: ThemeProvider,
  });

  await waitFor(() => expect(result.current.isLoading).toBe(false));

  act(() => {
    result.current.setTheme('dark');
  });

  await waitFor(async () => {
    const saved = await AsyncStorage.getItem('@munsi_theme');
    return saved === 'dark';
  });

  expect(await AsyncStorage.getItem('@munsi_theme')).toBe('dark');
});
```

### Testing Provider Error Handling

```typescript
it('should handle AsyncStorage errors', async () => {
  const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
  jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(
    new Error('Storage error')
  );

  const { result } = renderHook(() => useTheme(), {
    wrapper: ThemeProvider,
  });

  await waitFor(() => expect(result.current.isLoading).toBe(false));

  // Should still work with default
  expect(result.current.theme).toBe('system');
  expect(consoleSpy).toHaveBeenCalled();

  consoleSpy.mockRestore();
});
```

---

## Hook Testing

### Basic Hook Test

```typescript
import { renderHook, act } from '@testing-library/react-native';
import { useCounter } from '../useCounter';

it('should increment counter', () => {
  const { result } = renderHook(() => useCounter());

  expect(result.current.count).toBe(0);

  act(() => {
    result.current.increment();
  });

  expect(result.current.count).toBe(1);
});
```

### Testing Hooks with Dependencies

```typescript
it('should update when prop changes', () => {
  const { result, rerender } = renderHook(
    ({ value }) => useDebounce(value, 500),
    { initialProps: { value: 'initial' } }
  );

  expect(result.current).toBe('initial');

  rerender({ value: 'updated' });

  // Wait for debounce
  jest.advanceTimersByTime(500);

  expect(result.current).toBe('updated');
});
```

### Testing Async Hooks

```typescript
it('should handle async operations', async () => {
  const { result } = renderHook(() => useAsync(fetchData));

  // Initially loading
  expect(result.current.loading).toBe(true);

  // Wait for data
  await waitFor(() => expect(result.current.loading).toBe(false));

  expect(result.current.data).toBeDefined();
  expect(result.current.error).toBeNull();
});
```

---

## Component Testing

### Basic Component Test

```typescript
import { render, screen } from '@testing-library/react-native';
import { Button } from '../Button';

it('should render button text', () => {
  render(<Button>Click me</Button>);

  expect(screen.getByText('Click me')).toBeTruthy();
});
```

### Testing User Interactions

```typescript
import { render, fireEvent } from '@testing-library/react-native';

it('should call onPress when clicked', () => {
  const onPress = jest.fn();
  
  const { getByText } = render(
    <Button onPress={onPress}>Click me</Button>
  );

  fireEvent.press(getByText('Click me'));

  expect(onPress).toHaveBeenCalledTimes(1);
});
```

### Testing with Providers

```typescript
function renderWithProviders(ui: React.ReactElement) {
  return render(
    <ThemeProvider>
      {ui}
    </ThemeProvider>
  );
}

it('should render with theme', () => {
  renderWithProviders(<MyComponent />);
  
  expect(screen.getByTestId('component')).toBeTruthy();
});
```

---

## Common Patterns

### Testing Loading States

```typescript
it('should show loading state', () => {
  const { getByTestId } = render(<MyComponent loading />);
  
  expect(getByTestId('loading-spinner')).toBeTruthy();
});

it('should hide loading state when complete', async () => {
  const { queryByTestID } = render(<MyComponent />);
  
  await waitFor(() => {
    expect(queryByTestID('loading-spinner')).toBeNull();
  });
});
```

### Testing Error States

```typescript
it('should display error message', () => {
  const error = new Error('Something went wrong');
  
  const { getByText } = render(<MyComponent error={error} />);
  
  expect(getByText('Something went wrong')).toBeTruthy();
});
```

### Testing Conditional Rendering

```typescript
it('should render when condition is true', () => {
  const { getByText } = render(<MyComponent showContent />);
  
  expect(getByText('Content')).toBeTruthy();
});

it('should not render when condition is false', () => {
  const { queryByText } = render(<MyComponent showContent={false} />);
  
  expect(queryByText('Content')).toBeNull();
});
```

---

## Mocking Strategies

### Mocking AsyncStorage

```typescript
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
```

### Mocking Expo Router

```typescript
jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  },
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
}));
```

### Mocking React Native Modules

```typescript
jest.mock('react-native', () => ({
  ...jest.requireActual('react-native'),
  useColorScheme: jest.fn(() => 'light'),
}));
```

### Mocking Services

```typescript
jest.mock('../services/api', () => ({
  fetchData: jest.fn(() => Promise.resolve({ data: 'mock' })),
}));
```

---

## Accessibility Testing

### Testing Accessibility Labels

```typescript
it('should have accessibility label', () => {
  const { getByLabelText } = render(
    <Button accessibilityLabel="Submit button">Submit</Button>
  );
  
  expect(getByLabelText('Submit button')).toBeTruthy();
});
```

### Testing Role and State

```typescript
it('should have correct accessibility role', () => {
  const { getByRole } = render(
    <Button accessible role="button">Click</Button>
  );
  
  expect(getByRole('button')).toBeTruthy();
});

it('should indicate loading state', () => {
  const { getByText } = render(
    <Button loading accessibilityLabel="Loading...">
      Submit
    </Button>
  );
  
  const button = getByText('Submit');
  expect(button).toHaveAccessibilityState({ busy: true });
});
```

---

## Performance Testing

### Testing Memoization

```typescript
it('should not recreate function on re-render', () => {
  const { result, rerender } = renderHook(() => useCallback(() => {}, []));
  
  const firstCallback = result.current;
  rerender({});
  const secondCallback = result.current;
  
  expect(firstCallback).toBe(secondCallback);
});
```

### Testing Re-render Optimization

```typescript
it('should not re-render when props unchanged', () => {
  const renderSpy = jest.fn();
  
  function TestComponent({ value }: { value: number }) {
    renderSpy();
    return <Text>{value}</Text>;
  }
  
  const MemoizedComponent = React.memo(TestComponent);
  
  const { rerender } = render(<MemoizedComponent value={1} />);
  
  expect(renderSpy).toHaveBeenCalledTimes(1);
  
  // Re-render with same props
  rerender(<MemoizedComponent value={1} />);
  
  // Should not call render again
  expect(renderSpy).toHaveBeenCalledTimes(1);
});
```

---

## Troubleshooting

### Common Issues

#### Issue: "Cannot find module"
**Solution**: Check jest.config.js moduleNameMapper

```javascript
moduleNameMapper: {
  '^@/(.*)$': '<rootDir>/src/$1',
}
```

#### Issue: "Act warnings"
**Solution**: Wrap state updates in `act()`

```typescript
act(() => {
  result.current.setState(newValue);
});
```

#### Issue: "Timeout errors"
**Solution**: Use `waitFor` for async operations

```typescript
await waitFor(() => expect(result.current.data).toBeDefined());
```

#### Issue: "Memory leaks"
**Solution**: Clean up in afterEach

```typescript
afterEach(() => {
  jest.clearAllMocks();
  jest.clearAllTimers();
});
```

### Debugging Tests

```typescript
// Log current state
console.log(result.current);

// Debug component tree
import { debug } from '@testing-library/react-native';
const { debug } = render(<Component />);
debug();

// Check what's in the document
screen.debug();
```

---

## Best Practices Summary

### ✅ DO

- Write descriptive test names
- Test behavior, not implementation
- Use meaningful arrange-act-assert structure
- Mock external dependencies
- Test error cases
- Use `waitFor` for async operations
- Clean up after tests
- Test accessibility

### ❌ DON'T

- Test implementation details
- Couple tests together
- Ignore warnings
- Test third-party libraries
- Skip edge cases
- Mock unnecessarily
- Forget to clean up

---

## Examples from Munsi

### Provider Test (ThemeProvider)
See: `src/providers/__tests__/ThemeProvider.test.tsx`
- ✅ Comprehensive coverage
- ✅ AsyncStorage testing
- ✅ Error handling
- ✅ Loading states
- ✅ Memory optimization tests

### Service Test (transactionService)
See: `src/features/personal/services/__tests__/transactionService.test.ts`
- ✅ Pure function testing
- ✅ Edge case handling
- ✅ Data transformation
- ✅ Type safety

### Hook Test (useTransactions)
See: `src/features/personal/hooks/__tests__/useTransactions.test.ts`
- ✅ Mock data usage
- ✅ State management
- ✅ Effect testing
- ✅ Async operations

---

## Resources

### Official Docs
- [Testing Library React Native](https://callstack.github.io/react-native-testing-library/)
- [Jest Documentation](https://jestjs.io/docs/getting-started)
- [React Native Testing](https://reactnative.dev/docs/testing-overview)

### Munsi Specific
- `docs/TESTING_GUIDE.md` - Project testing guide
- `docs/PHASE_2_QA_REPORT.md` - QA standards
- `jest.config.js` - Jest configuration
- `jest.setup.js` - Test setup and mocks

---

**Questions?** Check the troubleshooting section or ask in the team chat!
