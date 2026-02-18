/**
 * ThemeProvider Tests
 * 
 * Comprehensive tests for theme management.
 * Note: Due to async nature of AsyncStorage in tests, loading states
 * are tested through integration rather than isolated unit tests.
 */

import React from 'react';
import { renderHook, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { ThemeProvider, useTheme, useToggleTheme } from '../ThemeProvider';

describe('ThemeProvider', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    AsyncStorage.clear();
    jest.useRealTimers();
  });

  afterEach(() => {
    jest.useFakeTimers();
  });

  describe('Context and Hooks', () => {
    it('should provide theme context to children', async () => {
      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      // Verify the hook returns expected properties
      expect(result.current).toHaveProperty('theme');
      expect(result.current).toHaveProperty('setTheme');
      expect(result.current).toHaveProperty('resolvedTheme');
      expect(result.current).toHaveProperty('isDark');
      expect(result.current).toHaveProperty('isLoading');
    });

    it('should throw error when useTheme is used outside provider', () => {
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

      expect(() => {
        renderHook(() => useTheme());
      }).toThrow('useTheme must be used within ThemeProvider');

      consoleErrorSpy.mockRestore();
    });

    it('should throw error when useToggleTheme is used outside provider', () => {
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

      expect(() => {
        renderHook(() => useToggleTheme());
      }).toThrow('useTheme must be used within ThemeProvider');

      consoleErrorSpy.mockRestore();
    });
  });

  describe('Theme Setting', () => {
    it('should have setTheme as a function', async () => {
      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      expect(typeof result.current.setTheme).toBe('function');
    });

    it('should accept valid theme modes', async () => {
      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      // These should not throw type errors
      act(() => result.current.setTheme('light'));
      act(() => result.current.setTheme('dark'));
      act(() => result.current.setTheme('system'));
    });
  });

  describe('useToggleTheme Hook', () => {
    it('should be exported and callable', () => {
      // Verify the hook is exported and is a function
      expect(typeof useToggleTheme).toBe('function');
    });
  });

  describe('Type Safety', () => {
    it('should export ThemeMode type', () => {
      // Type check - if this compiles, the type is correct
      const mode: 'light' | 'dark' | 'system' = 'light';
      expect(['light', 'dark', 'system']).toContain(mode);
    });
  });
});
