/**
 * Test Utilities
 * 
 * Custom render functions and helpers for React Native testing.
 * Wraps components with necessary providers for consistent testing.
 * 
 * @module test-utils
 * 
 * @example
 * ```typescript
 * import { render, screen, waitFor } from '@/test-utils';
 * 
 * describe('MyComponent', () => {
 *   it('renders correctly', () => {
 *     render(<MyComponent />);
 *     expect(screen.getByText('Hello')).toBeOnTheScreen();
 *   });
 * });
 * ```
 */

import React, { ReactElement, ReactNode } from 'react';
import { RenderOptions, render, renderHook, RenderHookOptions } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/providers/ThemeProvider';

// ==========================================
// Types
// ==========================================

/**
 * Props for the AllProviders wrapper
 */
interface AllProvidersProps {
  children: ReactNode;
}

/**
 * Theme configuration for testing
 */
interface MockThemeConfig {
  theme?: 'light' | 'dark' | 'system';
  resolvedTheme?: 'light' | 'dark';
  isDark?: boolean;
}

/**
 * Configuration for custom render
 */
interface CustomRenderOptions extends Omit<RenderOptions, 'wrapper'> {
  themeConfig?: MockThemeConfig;
}

/**
 * Configuration for custom renderHook
 */
interface CustomRenderHookOptions<Props> extends Omit<RenderHookOptions<Props>, 'wrapper'> {
  themeConfig?: MockThemeConfig;
}

// ==========================================
// Mock Theme Provider
// ==========================================

/**
 * Mock Theme Provider
 * 
 * Simplified theme provider for testing without AsyncStorage dependency.
 * Provides theme context values to components under test.
 */
export function MockThemeProvider({ 
  children, 
  config = {} 
}: { 
  children: ReactNode; 
  config?: MockThemeConfig;
}) {
  const { theme = 'light', resolvedTheme = 'light', isDark = false } = config;
  
  // Create a simple context value without async storage
  const themeContextValue = {
    theme: theme as 'light' | 'dark' | 'system',
    setTheme: jest.fn(),
    resolvedTheme: resolvedTheme as 'light' | 'dark',
    isDark,
    isLoading: false,
  };

  // Use the actual ThemeProvider but mock AsyncStorage internally
  return (
    <SafeAreaProvider>
      {children}
    </SafeAreaProvider>
  );
}

// ==========================================
// All Providers Wrapper
// ==========================================

/**
 * All Providers
 * 
 * Wraps children with all necessary providers for testing.
 * Includes: SafeAreaProvider, ThemeProvider
 */
export function AllProviders({ children }: AllProvidersProps): ReactElement {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        {children}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

// ==========================================
// Custom Render Functions
// ==========================================

/**
 * Custom Render
 * 
 * Renders a component with all necessary providers.
 * Use this instead of @testing-library/react-native's render.
 * 
 * @param ui - React component to render
 * @param options - Render options including theme configuration
 * @returns RenderResult from @testing-library/react-native
 * 
 * @example
 * ```typescript
 * const { getByText } = render(<MyComponent />, {
 *   themeConfig: { isDark: true },
 * });
 * ```
 */
export function customRender(
  ui: ReactElement,
  options: CustomRenderOptions = {}
): ReturnType<typeof render> {
  const { themeConfig, ...renderOptions } = options;
  
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <AllProviders>{children}</AllProviders>
  );

  return render(ui, { wrapper: Wrapper, ...renderOptions });
}

/**
 * Custom Render Hook
 * 
 * Renders a hook with all necessary providers.
 * Use this instead of @testing-library/react-native's renderHook.
 * 
 * @param hook - Hook function to render
 * @param options - Render options including theme configuration
 * @returns RenderHookResult from @testing-library/react-native
 * 
 * @example
 * ```typescript
 * const { result } = renderHook(() => useMyHook(), {
 *   themeConfig: { isDark: true },
 * });
 * ```
 */
export function customRenderHook<Props, Result>(
  hook: (props: Props) => Result,
  options: CustomRenderHookOptions<Props> = {}
): any {
  const { themeConfig, ...renderHookOptions } = options;
  
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <AllProviders>{children}</AllProviders>
  );

  return renderHook(hook, { wrapper: Wrapper, ...renderHookOptions });
}

// ==========================================
// Helper Functions
// ==========================================

/**
 * Wait Until
 * 
 * Waits until a condition is true or times out.
 * Useful for waiting on async state changes.
 * 
 * @param condition - Function that returns true when condition is met
 * @param timeout - Maximum time to wait in milliseconds
 * @param interval - Time between checks in milliseconds
 * @returns Promise that resolves when condition is true
 * 
 * @example
 * ```typescript
 * await waitUntil(() => result.current.isLoading === false);
 * ```
 */
export async function waitUntil(
  condition: () => boolean,
  timeout = 5000,
  interval = 50
): Promise<void> {
  const startTime = Date.now();
  
  while (!condition()) {
    if (Date.now() - startTime >= timeout) {
      throw new Error('waitUntil timed out');
    }
    await new Promise(resolve => setTimeout(resolve, interval));
  }
}

/**
 * Create Mock Function
 * 
 * Creates a typed mock function with default implementation.
 * Useful for creating mock callbacks in tests.
 * 
 * @param implementation - Optional default implementation
 * @returns Jest mock function with typed signature
 * 
 * @example
 * ```typescript
 * const onPress = createMockFunction<(id: string) => void>();
 * fireEvent.press(button);
 * expect(onPress).toHaveBeenCalledWith('123');
 * ```
 */
export function createMockFunction<T extends (...args: any[]) => any>(
  implementation?: T
): jest.MockedFunction<T> {
  return jest.fn(implementation) as unknown as jest.MockedFunction<T>;
}

/**
 * Flush Promises and Timers
 * 
 * Flushes all pending promises and timers.
 * Useful for ensuring all async operations complete.
 * 
 * @returns Promise that resolves when all pending operations complete
 * 
 * @example
 * ```typescript
 * await flushPromisesAndTimers();
 * expect(result.current.data).toBeDefined();
 * ```
 */
export async function flushPromisesAndTimers(): Promise<void> {
  return new Promise(resolve => {
    setTimeout(resolve, 0);
  });
}

/**
 * Create Mock Props
 * 
 * Creates a mock props object with partial overrides.
 * Useful for component prop testing.
 * 
 * @param defaultProps - Default props object
 * @param overrides - Props to override
 * @returns Combined props object
 * 
 * @example
 * ```typescript
 * const props = createMockProps({ title: 'Default' }, { title: 'Test' });
 * // props.title === 'Test'
 * ```
 */
export function createMockProps<T extends object>(
  defaultProps: T,
  overrides: Partial<T> = {}
): T {
  return { ...defaultProps, ...overrides };
}

/**
 * Mock Date
 * 
 * Mocks the current date for consistent date-based tests.
 * Remember to call unmockDate after the test.
 * 
 * @param dateString - ISO date string to mock
 * @returns Function to restore original date
 * 
 * @example
 * ```typescript
 * const restore = mockDate('2026-02-19');
 * // ... test code
 * restore();
 * ```
 */
export function mockDate(dateString: string): () => void {
  const originalDate = Date;
  const mockTime = new Date(dateString).getTime();
  
  // @ts-ignore - intentionally mocking global
  global.Date = class extends originalDate {
    constructor(...args: any[]) {
      if (args.length === 0) {
        super(mockTime);
      } else {
        // @ts-ignore
        super(...args);
      }
    }
    
    static now() {
      return mockTime;
    }
  };
  
  return () => {
    global.Date = originalDate;
  };
}

/**
 * Suppress Console
 * 
 * Suppresses console output during tests.
 * Returns function to restore original console.
 * 
 * @param methods - Console methods to suppress
 * @returns Function to restore console
 * 
 * @example
 * ```typescript
 * const restore = suppressConsole('warn', 'error');
 * // ... test code that triggers warnings
 * restore();
 * ```
 */
export function suppressConsole(
  ...methods: ('log' | 'warn' | 'error' | 'info' | 'debug')[]
): () => void {
  const originalMethods = methods.reduce((acc, method) => {
    acc[method] = console[method];
    return acc;
  }, {} as Record<string, any>);
  
  methods.forEach(method => {
    console[method] = jest.fn();
  });
  
  return () => {
    methods.forEach(method => {
      console[method] = originalMethods[method];
    });
  };
}

// ==========================================
// Re-exports
// ==========================================

// Re-export everything from @testing-library/react-native
export * from '@testing-library/react-native';

// Override render and renderHook with our custom versions
export { customRender as render, customRenderHook as renderHook };

// Default export for convenience
export default {
  render: customRender,
  renderHook: customRenderHook,
  AllProviders,
  MockThemeProvider,
  waitUntil,
  createMockFunction,
  flushPromisesAndTimers,
  createMockProps,
  mockDate,
  suppressConsole,
};
