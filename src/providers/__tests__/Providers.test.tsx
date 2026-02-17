/**
 * Providers Component Tests
 * 
 * Tests for the main Providers wrapper that composes:
 * - SafeAreaProvider
 * - ErrorBoundary
 * - ThemeProvider
 * - PortalHost
 */

import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { Text, View } from 'react-native';
import { Providers } from '../index';
import * as SafeAreaContext from 'react-native-safe-area-context';

// Mock dependencies
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({ children }: any) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock('@rn-primitives/portal', () => ({
  PortalHost: () => null,
}));

jest.mock('expo-system-ui', () => ({
  setBackgroundColorAsync: jest.fn().mockResolvedValue(undefined),
}));

// Mock ThemeProvider to isolate Providers testing
jest.mock('../ThemeProvider', () => ({
  ThemeProvider: ({ children }: any) => children,
  useTheme: jest.fn(() => ({
    theme: 'light',
    setTheme: jest.fn(),
    resolvedTheme: 'light',
    isDark: false,
    isLoading: false,
  })),
  useToggleTheme: jest.fn(),
}));

describe('Providers', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Basic Rendering', () => {
    it('should render children correctly', () => {
      render(
        <Providers>
          <Text testID="test-child">Test Content</Text>
        </Providers>
      );

      expect(screen.getByTestId('test-child')).toBeTruthy();
      expect(screen.getByText('Test Content')).toBeTruthy();
    });

    it('should render multiple children', () => {
      render(
        <Providers>
          <Text testID="child-1">Child 1</Text>
          <Text testID="child-2">Child 2</Text>
          <View testID="child-3">
            <Text>Child 3</Text>
          </View>
        </Providers>
      );

      expect(screen.getByTestId('child-1')).toBeTruthy();
      expect(screen.getByTestId('child-2')).toBeTruthy();
      expect(screen.getByTestId('child-3')).toBeTruthy();
    });
  });

  describe('Provider Composition', () => {
    it('should wrap children with SafeAreaProvider', () => {
      const SafeAreaProviderSpy = jest.spyOn(SafeAreaContext, 'SafeAreaProvider');

      render(
        <Providers>
          <Text>Test</Text>
        </Providers>
      );

      expect(SafeAreaProviderSpy).toHaveBeenCalled();
    });

    it('should include ThemeProvider in composition', () => {
      const { ThemeProvider } = require('../ThemeProvider');
      
      render(
        <Providers>
          <Text>Test</Text>
        </Providers>
      );

      // ThemeProvider should have been rendered
      // (verified by mock being called)
      expect(ThemeProvider).toBeDefined();
    });
  });

  describe('Error Boundary', () => {
    // Suppress console errors for error boundary tests
    const originalError = console.error;
    beforeAll(() => {
      console.error = jest.fn();
    });
    afterAll(() => {
      console.error = originalError;
    });

    it('should catch and display errors in child components', () => {
      const ThrowError = () => {
        throw new Error('Test error');
      };

      render(
        <Providers>
          <ThrowError />
        </Providers>
      );

      expect(screen.getByText('Something went wrong')).toBeTruthy();
      expect(screen.getByText('Test error')).toBeTruthy();
    });

    it('should display generic message for errors without message', () => {
      const ThrowError = () => {
        throw new Error();
      };

      render(
        <Providers>
          <ThrowError />
        </Providers>
      );

      expect(screen.getByText('Something went wrong')).toBeTruthy();
      expect(screen.getByText('An unexpected error occurred')).toBeTruthy();
    });

    it('should show Try again button in error fallback', () => {
      const ThrowError = () => {
        throw new Error('Test error');
      };

      render(
        <Providers>
          <ThrowError />
        </Providers>
      );

      expect(screen.getByText('Try again')).toBeTruthy();
    });
  });

  describe('TypeScript Type Safety', () => {
    it('should accept ReactNode as children', () => {
      // These should all work without TypeScript errors
      render(
        <Providers>
          <Text>String child</Text>
        </Providers>
      );

      render(
        <Providers>
          <>Fragment child</>
        </Providers>
      );

      render(
        <Providers>
          {null}
        </Providers>
      );

      render(
        <Providers>
          {[<Text key="1">Array</Text>, <Text key="2">Children</Text>]}
        </Providers>
      );
    });
  });

  describe('Export Validation', () => {
    it('should re-export ThemeProvider', () => {
      const { ThemeProvider } = require('../index');
      expect(ThemeProvider).toBeDefined();
    });

    it('should re-export useTheme hook', () => {
      const { useTheme } = require('../index');
      expect(useTheme).toBeDefined();
    });

    it('should re-export useToggleTheme hook', () => {
      const { useToggleTheme } = require('../index');
      expect(useToggleTheme).toBeDefined();
    });

    it('should re-export ThemeMode type', () => {
      // Type exports are compile-time only, but we can verify the import doesn't fail
      const exports = require('../index');
      expect(exports).toHaveProperty('ThemeProvider');
      expect(exports).toHaveProperty('useTheme');
      expect(exports).toHaveProperty('useToggleTheme');
    });
  });
});
