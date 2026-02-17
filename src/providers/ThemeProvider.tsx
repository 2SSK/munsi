/**
 * Theme Provider - Modern Implementation
 * 
 * Provides theme management with AsyncStorage persistence
 * Supports 'light', 'dark', and 'system' theme modes
 * 
 * This wraps the existing ThemeContext for consistency
 * and provides a unified provider interface.
 */

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useColorScheme as useSystemColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SystemUI from 'expo-system-ui';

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
        setThemeState(savedTheme as ThemeMode);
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
    } catch (error) {
      console.error('[ThemeProvider] Failed to save theme:', error);
      // Still update state even if save fails
      setThemeState(newTheme);
    }
  }, []);

  // Resolve actual theme based on mode
  const resolvedTheme: 'light' | 'dark' = 
    theme === 'system' 
      ? (systemColorScheme ?? 'light')
      : theme;

  const isDark = resolvedTheme === 'dark';

  // Update system UI colors when theme changes
  useEffect(() => {
    if (!isLoading) {
      const backgroundColor = isDark ? '#161927' : '#f6f7f9';
      SystemUI.setBackgroundColorAsync(backgroundColor).catch(err => {
        console.warn('[ThemeProvider] Failed to set system background:', err);
      });
    }
  }, [isDark, isLoading]);

  // Show loading state while theme is being loaded
  if (isLoading) {
    return null;
  }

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
