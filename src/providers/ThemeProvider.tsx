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
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SystemUI from 'expo-system-ui';
import { tokens } from '@/shared/theme';

export type ThemeMode = 'light' | 'dark' | 'system';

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
        nwColorScheme.set(resolved);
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
      nwColorScheme.set(resolved);
    } catch (error) {
      console.error('[ThemeProvider] Failed to save theme:', error);
      // Still update state even if save fails
      setThemeState(newTheme);
      const resolved = newTheme === 'system' 
        ? (systemColorScheme ?? 'light')
        : newTheme;
      nwColorScheme.set(resolved);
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
      nwColorScheme.set(systemColorScheme);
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
