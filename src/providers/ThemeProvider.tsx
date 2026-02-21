/**
 * Theme Provider - Modern Implementation
 * 
 * Provides theme management with AsyncStorage persistence
 * Supports 'light', 'dark', and 'system' theme modes
 * 
 * Uses NativeWind's colorScheme.set() for proper dark mode handling
 * to avoid CSS Interop race conditions with Expo Router.
 * 
 * @see https://www.nativewind.dev/docs/core-concepts/dark-mode
 * @see https://github.com/nativewind/nativewind/issues/1432
 */

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useColorScheme as useSystemColorScheme } from 'react-native';
import { colorScheme as nwColorScheme } from 'nativewind';
// Direct import to fix: colorScheme.set() in production does NOT update colorSchemeObservable,
// only systemColorScheme is read by colorScheme.get(). We update it directly.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { systemColorScheme: nwSystemColorScheme } = require('react-native-css-interop/dist/runtime/native/appearance-observables');
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SystemUI from 'expo-system-ui';
import { tokens } from '@/shared/theme';

export type ThemeMode = 'light' | 'dark' | 'system';

/**
 * Apply a resolved color scheme to NativeWind.
 *
 * Problem: `colorScheme.set()` from nativewind calls `Appearance.setColorScheme()`
 * internally but in production it does NOT update the `colorSchemeObservable` that
 * `colorScheme.get()` reads from. `colorScheme.get()` falls back to `systemColorScheme`,
 * which is only updated by the native OS `appearanceChanged` event — an event that
 * `Appearance.setColorScheme()` does NOT emit programmatically on iOS/Android.
 *
 * Fix: Update `systemColorScheme` (the observable that `colorScheme.get()` reads) directly,
 * which triggers all NativeWind reactive subscribers and activates dark: CSS classes.
 */
function applyNativeWindColorScheme(resolved: 'light' | 'dark') {
  nwColorScheme.set(resolved);
  // Directly update the internal observable that colorScheme.get() reads from,
  // since colorScheme.set() only updates it in test environments.
  if (nwSystemColorScheme && typeof nwSystemColorScheme.set === 'function') {
    nwSystemColorScheme.set(resolved);
  }
}

interface ThemeContextType {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  resolvedTheme: 'light' | 'dark';
  isDark: boolean;
  isLoading: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_STORAGE_KEY = '@munsi_theme';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemColorScheme = useSystemColorScheme();
  const [theme, setThemeState] = useState<ThemeMode>('system');
  const [isLoading, setIsLoading] = useState(true);

  // Load saved theme preference on mount
  useEffect(() => {
    loadTheme();
  }, []);

  const loadTheme = async () => {
    try {
      const savedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme && ['light', 'dark', 'system'].includes(savedTheme)) {
        const loadedTheme = savedTheme as ThemeMode;
        setThemeState(loadedTheme);
        
        // Apply theme to NativeWind's colorScheme on load
        const resolved = loadedTheme === 'system' 
          ? (systemColorScheme ?? 'light')
          : loadedTheme;
        applyNativeWindColorScheme(resolved);
      }
    } catch (error) {
      console.error('[ThemeProvider] Failed to load theme:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const setTheme = useCallback(async (newTheme: ThemeMode) => {
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, newTheme);
      setThemeState(newTheme);
      
      // Resolve and apply to NativeWind's colorScheme
      // This is the correct way to handle dark mode in NativeWind v4 + Expo Router
      const resolved = newTheme === 'system' 
        ? (systemColorScheme ?? 'light')
        : newTheme;
      applyNativeWindColorScheme(resolved);
    } catch (error) {
      console.error('[ThemeProvider] Failed to save theme:', error);
      // Still update state even if save fails
      setThemeState(newTheme);
      const resolved = newTheme === 'system' 
        ? (systemColorScheme ?? 'light')
        : newTheme;
      applyNativeWindColorScheme(resolved);
    }
  }, [systemColorScheme]);

  // Resolve actual theme based on mode
  const resolvedTheme: 'light' | 'dark' = 
    theme === 'system' 
      ? (systemColorScheme ?? 'light')
      : theme;

  const isDark = resolvedTheme === 'dark';

  // Sync with system color scheme changes when in 'system' mode
  useEffect(() => {
    if (theme === 'system' && systemColorScheme) {
      applyNativeWindColorScheme(systemColorScheme);
    }
  }, [theme, systemColorScheme]);

  // Update system UI colors when theme changes
  useEffect(() => {
    if (!isLoading) {
      const backgroundColor = isDark ? tokens.dark.background : tokens.light.background;
      SystemUI.setBackgroundColorAsync(backgroundColor).catch(err => {
        console.warn('[ThemeProvider] Failed to set system background:', err);
      });
    }
  }, [isDark, isLoading]);

  return (
    <ThemeContext.Provider 
      value={{ 
        theme, 
        setTheme, 
        resolvedTheme, 
        isDark,
        isLoading 
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

/**
 * Hook to access theme context
 * @throws {Error} If used outside ThemeProvider
 */
export function useTheme(): ThemeContextType {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
}

/**
 * Hook to toggle between light and dark theme
 * Does not affect 'system' mode
 */
export function useToggleTheme() {
  const { theme, setTheme, isDark } = useTheme();
  
  return useCallback(() => {
    const newTheme = isDark ? 'light' : 'dark';
    setTheme(newTheme);
  }, [isDark, setTheme]);
}
