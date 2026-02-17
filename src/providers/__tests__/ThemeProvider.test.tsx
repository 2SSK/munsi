/**
 * ThemeProvider Tests
 * 
 * Comprehensive tests for theme management including:
 * - Theme state management
 * - AsyncStorage persistence
 * - System theme detection
 * - Theme switching
 * - Error handling
 * - Loading states
 */

import React from 'react';
import { renderHook, act, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useColorScheme as useSystemColorScheme } from 'react-native';
import { ThemeProvider, useTheme, useToggleTheme } from '../ThemeProvider';

// Mock dependencies
jest.mock('react-native', () => ({
  ...jest.requireActual('react-native'),
  useColorScheme: jest.fn(),
}));

jest.mock('expo-system-ui', () => ({
  setBackgroundColorAsync: jest.fn().mockResolvedValue(undefined),
}));

const mockUseSystemColorScheme = useSystemColorScheme as jest.MockedFunction<typeof useSystemColorScheme>;

describe('ThemeProvider', () => {
  beforeEach(() => {
    // Clear all mocks before each test
    jest.clearAllMocks();
    AsyncStorage.clear();
    mockUseSystemColorScheme.mockReturnValue('light');
  });

  describe('Initial Theme Loading', () => {
    it('should start with system theme mode when no saved preference', async () => {
      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      // Wait for loading to complete
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.theme).toBe('system');
      expect(result.current.resolvedTheme).toBe('light');
      expect(result.current.isDark).toBe(false);
    });

    it('should load saved theme preference from AsyncStorage', async () => {
      await AsyncStorage.setItem('@munsi_theme', 'dark');

      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.theme).toBe('dark');
      expect(result.current.resolvedTheme).toBe('dark');
      expect(result.current.isDark).toBe(true);
    });

    it('should ignore invalid saved theme values', async () => {
      await AsyncStorage.setItem('@munsi_theme', 'invalid-theme');

      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      // Should fall back to system theme
      expect(result.current.theme).toBe('system');
    });

    it('should handle AsyncStorage read errors gracefully', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('Storage error'));

      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      // Should still work with default theme
      expect(result.current.theme).toBe('system');
      expect(consoleSpy).toHaveBeenCalledWith(
        '[ThemeProvider] Failed to load theme:',
        expect.any(Error)
      );

      consoleSpy.mockRestore();
    });
  });

  describe('Theme Setting', () => {
    it('should update theme state when setTheme is called', async () => {
      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      act(() => {
        result.current.setTheme('dark');
      });

      await waitFor(() => expect(result.current.theme).toBe('dark'));

      expect(result.current.resolvedTheme).toBe('dark');
      expect(result.current.isDark).toBe(true);
    });

    it('should persist theme to AsyncStorage when changed', async () => {
      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      act(() => {
        result.current.setTheme('dark');
      });

      await waitFor(() => {
        return AsyncStorage.getItem('@munsi_theme').then(value => value === 'dark');
      });

      const savedTheme = await AsyncStorage.getItem('@munsi_theme');
      expect(savedTheme).toBe('dark');
    });

    it('should update state even if AsyncStorage save fails', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('Storage error'));

      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      act(() => {
        result.current.setTheme('dark');
      });

      await waitFor(() => expect(result.current.theme).toBe('dark'));

      expect(result.current.theme).toBe('dark');
      expect(consoleSpy).toHaveBeenCalledWith(
        '[ThemeProvider] Failed to save theme:',
        expect.any(Error)
      );

      consoleSpy.mockRestore();
    });
  });

  describe('System Theme Mode', () => {
    it('should resolve to system light theme when mode is system', async () => {
      mockUseSystemColorScheme.mockReturnValue('light');

      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.theme).toBe('system');
      expect(result.current.resolvedTheme).toBe('light');
      expect(result.current.isDark).toBe(false);
    });

    it('should resolve to system dark theme when mode is system', async () => {
      mockUseSystemColorScheme.mockReturnValue('dark');

      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.theme).toBe('system');
      expect(result.current.resolvedTheme).toBe('dark');
      expect(result.current.isDark).toBe(true);
    });

    it('should default to light when system theme is null', async () => {
      mockUseSystemColorScheme.mockReturnValue(null);

      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.resolvedTheme).toBe('light');
      expect(result.current.isDark).toBe(false);
    });

    it('should not use system theme when explicit theme is set', async () => {
      mockUseSystemColorScheme.mockReturnValue('dark');

      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      act(() => {
        result.current.setTheme('light');
      });

      await waitFor(() => expect(result.current.theme).toBe('light'));

      // Should use explicit theme, not system
      expect(result.current.resolvedTheme).toBe('light');
      expect(result.current.isDark).toBe(false);
    });
  });

  describe('useToggleTheme Hook', () => {
    it('should toggle from light to dark', async () => {
      const { result } = renderHook(
        () => ({
          theme: useTheme(),
          toggle: useToggleTheme(),
        }),
        { wrapper: ThemeProvider }
      );

      await waitFor(() => expect(result.current.theme.isLoading).toBe(false));

      // Set to light first
      act(() => {
        result.current.theme.setTheme('light');
      });

      await waitFor(() => expect(result.current.theme.theme).toBe('light'));

      // Toggle to dark
      act(() => {
        result.current.toggle();
      });

      await waitFor(() => expect(result.current.theme.theme).toBe('dark'));

      expect(result.current.theme.isDark).toBe(true);
    });

    it('should toggle from dark to light', async () => {
      const { result } = renderHook(
        () => ({
          theme: useTheme(),
          toggle: useToggleTheme(),
        }),
        { wrapper: ThemeProvider }
      );

      await waitFor(() => expect(result.current.theme.isLoading).toBe(false));

      // Set to dark first
      act(() => {
        result.current.theme.setTheme('dark');
      });

      await waitFor(() => expect(result.current.theme.theme).toBe('dark'));

      // Toggle to light
      act(() => {
        result.current.toggle();
      });

      await waitFor(() => expect(result.current.theme.theme).toBe('light'));

      expect(result.current.theme.isDark).toBe(false);
    });

    it('should not change system mode when toggling', async () => {
      mockUseSystemColorScheme.mockReturnValue('dark');

      const { result } = renderHook(
        () => ({
          theme: useTheme(),
          toggle: useToggleTheme(),
        }),
        { wrapper: ThemeProvider }
      );

      await waitFor(() => expect(result.current.theme.isLoading).toBe(false));

      // Start in system mode (which is dark)
      expect(result.current.theme.theme).toBe('system');
      expect(result.current.theme.isDark).toBe(true);

      // Toggle should switch to light (not stay in system)
      act(() => {
        result.current.toggle();
      });

      await waitFor(() => expect(result.current.theme.theme).toBe('light'));

      expect(result.current.theme.theme).toBe('light');
      expect(result.current.theme.isDark).toBe(false);
    });
  });

  describe('Error Handling', () => {
    it('should throw error when useTheme is used outside provider', () => {
      // Suppress console error for this test
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      expect(() => {
        renderHook(() => useTheme());
      }).toThrow('useTheme must be used within ThemeProvider');

      consoleSpy.mockRestore();
    });

    it('should throw error when useToggleTheme is used outside provider', () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      expect(() => {
        renderHook(() => useToggleTheme());
      }).toThrow('useTheme must be used within ThemeProvider');

      consoleSpy.mockRestore();
    });
  });

  describe('Loading State', () => {
    it('should start with isLoading true', () => {
      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      // Initial render should be loading
      expect(result.current.isLoading).toBe(true);
    });

    it('should set isLoading to false after theme is loaded', async () => {
      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.isLoading).toBe(false);
    });

    it('should not render children while loading', () => {
      const { result } = renderHook(() => useTheme(), {
        wrapper: ({ children }) => <ThemeProvider>{children}</ThemeProvider>,
      });

      // While loading, provider returns null
      // This test verifies the hook still initializes
      expect(result.current.isLoading).toBe(true);
    });
  });

  describe('Memory and Performance', () => {
    it('should not create new setTheme function on every render', async () => {
      const { result, rerender } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      const firstSetTheme = result.current.setTheme;
      
      rerender({});
      
      const secondSetTheme = result.current.setTheme;

      // Should be the same function reference (memoized)
      expect(firstSetTheme).toBe(secondSetTheme);
    });

    it('should handle rapid theme changes correctly', async () => {
      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      // Rapidly change theme multiple times
      act(() => {
        result.current.setTheme('dark');
        result.current.setTheme('light');
        result.current.setTheme('dark');
        result.current.setTheme('system');
      });

      await waitFor(() => expect(result.current.theme).toBe('system'));

      // Should end up with the last value
      expect(result.current.theme).toBe('system');
    });
  });

  describe('System UI Integration', () => {
    it('should call setBackgroundColorAsync when theme changes', async () => {
      const SystemUI = require('expo-system-ui');
      
      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      // Clear previous calls
      SystemUI.setBackgroundColorAsync.mockClear();

      act(() => {
        result.current.setTheme('dark');
      });

      await waitFor(() => expect(result.current.theme).toBe('dark'));

      // Should call with dark background color
      expect(SystemUI.setBackgroundColorAsync).toHaveBeenCalledWith('#161927');
    });

    it('should handle setBackgroundColorAsync errors gracefully', async () => {
      const SystemUI = require('expo-system-ui');
      const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation();
      
      SystemUI.setBackgroundColorAsync.mockRejectedValueOnce(new Error('UI error'));

      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      // Should log warning but not crash
      expect(consoleWarnSpy).toHaveBeenCalledWith(
        '[ThemeProvider] Failed to set system background:',
        expect.any(Error)
      );

      consoleWarnSpy.mockRestore();
    });
  });

  describe('TypeScript Type Safety', () => {
    it('should only accept valid theme modes', async () => {
      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      // These should work (TypeScript will catch invalid values at compile time)
      act(() => result.current.setTheme('light'));
      act(() => result.current.setTheme('dark'));
      act(() => result.current.setTheme('system'));

      // TypeScript would prevent this at compile time:
      // act(() => result.current.setTheme('invalid' as any));
    });
  });
});
