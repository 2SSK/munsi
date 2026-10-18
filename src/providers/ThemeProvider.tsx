/**
 * Theme Provider — one source of truth: NativeWind's colour scheme.
 *
 * ROOT CAUSE (verified against nativewind@4.2.1 / react-native-css-interop@0.2.1
 * / react-native@0.81):
 *   - On native, `.dark { --var: … }` and `dark:` classes are NOT selected by a
 *     `dark` className. The CSS compiler turns them into "dark root variables" /
 *     `prefers-color-scheme: dark` media, resolved at runtime against css-interop's
 *     `colorScheme.get()`, which (outside tests) is just its `systemColorScheme`
 *     observable — fed only by RN `Appearance` change events.
 *   - `colorScheme.set(v)` does not touch that observable in production. It only
 *     calls `Appearance.setColorScheme(v)` ('system' → `null`, i.e. clear the
 *     override). Native then re-themes and emits `appearanceChanged`, which
 *     updates both RN's `useColorScheme()` and css-interop's observable.
 *   - The old provider resolved 'system' itself from RN `useColorScheme()` and
 *     called `colorScheme.set('light' | 'dark')`. That *overrode* Appearance, so
 *     from then on `useColorScheme()` reported the override, not the OS: 'system'
 *     could never see the OS again. React's `isDark` (RN hook) and the CSS
 *     variables (css-interop observable, also poked directly by a hack) were two
 *     separately-updated values, so screens could mix palettes (dark-palette
 *     `expense-foreground` on a light button).
 *
 * FIX:
 *   - The persisted preference ('light' | 'dark' | 'system') is passed verbatim to
 *     `colorScheme.set()`, so 'system' clears the Appearance override and the OS
 *     scheme flows through again.
 *   - `isDark` / `resolvedTheme` are read from NativeWind's `useColorScheme()` —
 *     the same observable the CSS variables use — so React state and styles can
 *     never disagree. `getColors(isDark)` therefore matches the classes.
 *   - No RN `useColorScheme()`. One guarded write to css-interop's
 *     `systemColorScheme` (see syncNativeWindScheme): on Android,
 *     Appearance.setColorScheme flips AppCompat night mode but no
 *     appearance-change event reaches JS (verified on device), so without it
 *     NativeWind never learns the new scheme and even explicit Dark stays light.
 *   - No flash: `isLoading` stays true until the preference is read and, for an
 *     explicit mode, NativeWind has actually switched to it (native round-trip),
 *     with a short timeout so a missing event can never hang the app.
 *   - Web: css-interop toggles the `dark` class on <html> only for explicit
 *     'dark'; in system-dark the root layout adds `dark` on its wrapper (web only).
 */

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, Platform } from 'react-native';
import { colorScheme as nwColorScheme, useColorScheme as useNativeWindColorScheme } from 'nativewind';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SystemUI from 'expo-system-ui';
import { tokens } from '@/shared/theme';

export type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeContextType {
  /** The user's preference. */
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  /** The scheme NativeWind is actually rendering with. */
  resolvedTheme: 'light' | 'dark';
  isDark: boolean;
  /** True until the saved preference is applied and NativeWind reflects it. */
  isLoading: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_STORAGE_KEY = '@munsi_theme';
const THEME_MODES: readonly ThemeMode[] = ['light', 'dark', 'system'];
/** Upper bound on waiting for the native appearance round-trip at launch. */
const SCHEME_SYNC_TIMEOUT_MS = 500;

function isThemeMode(value: unknown): value is ThemeMode {
  return typeof value === 'string' && (THEME_MODES as readonly string[]).includes(value);
}

/** css-interop's internal scheme observable (what colorScheme.get() reads). */
type SchemeObservable = { set: (value: 'light' | 'dark') => void };
let systemSchemeObservable: SchemeObservable | null | undefined;
function getSystemSchemeObservable(): SchemeObservable | null {
  if (systemSchemeObservable !== undefined) return systemSchemeObservable;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('react-native-css-interop/dist/runtime/native/appearance-observables');
    systemSchemeObservable = typeof mod?.systemColorScheme?.set === 'function' ? mod.systemColorScheme : null;
  } catch {
    systemSchemeObservable = null; // library layout changed: degrade, don't crash
  }
  return systemSchemeObservable ?? null;
}

/**
 * Push the resolved scheme into NativeWind (native only; web follows the
 * `dark` class). Explicit modes are exact; 'system' reads the OS scheme once
 * the override is cleared, and re-reads shortly after because Android applies
 * the cleared override asynchronously.
 */
function syncNativeWindScheme(mode: ThemeMode): void {
  // Web follows the class; under Jest css-interop's colorScheme.set already
  // updates its own observable (NODE_ENV=test), and a pending timer would
  // outlive the test environment.
  if (Platform.OS === 'web' || process.env.NODE_ENV === 'test') return;
  const observable = getSystemSchemeObservable();
  if (!observable) return;
  const resolve = (): 'light' | 'dark' =>
    mode === 'system' ? (Appearance.getColorScheme?.() === 'dark' ? 'dark' : 'light') : mode;
  observable.set(resolve());
  if (mode === 'system') {
    setTimeout(() => observable.set(resolve()), 150);
  }
}

function applyToNativeWind(mode: ThemeMode): void {
  try {
    nwColorScheme.set(mode);
  } catch (error) {
    // Web throws when there is no `window` (static rendering).
    console.error('[ThemeProvider] Failed to apply color scheme:', error);
  }
  syncNativeWindScheme(mode);
}

export function ThemeProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const { colorScheme: nwScheme } = useNativeWindColorScheme();
  const [theme, setThemeState] = useState<ThemeMode>('system');
  const [hasLoadedPreference, setHasLoadedPreference] = useState(false);
  const [syncTimedOut, setSyncTimedOut] = useState(false);

  const resolvedTheme: 'light' | 'dark' = nwScheme === 'dark' ? 'dark' : 'light';
  const isDark = resolvedTheme === 'dark';

  // Restore the saved preference once on launch. Always apply (even 'system'),
  // which also clears an Appearance override left over from a JS reload.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let mode: ThemeMode = 'system';
      try {
        const saved = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (isThemeMode(saved)) mode = saved;
      } catch (error) {
        console.error('[ThemeProvider] Failed to load theme:', error);
      }
      if (cancelled) return;
      setThemeState(mode);
      applyToNativeWind(mode);
      setHasLoadedPreference(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const schemeMatchesPreference = theme === 'system' || theme === resolvedTheme;
  const isLoading = !hasLoadedPreference || (!schemeMatchesPreference && !syncTimedOut);

  // Never block the first paint on a native event that might not arrive.
  useEffect(() => {
    if (!hasLoadedPreference || syncTimedOut || schemeMatchesPreference) return;
    const timer = setTimeout(() => setSyncTimedOut(true), SCHEME_SYNC_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [hasLoadedPreference, syncTimedOut, schemeMatchesPreference]);

  const setTheme = useCallback(async (newTheme: ThemeMode): Promise<void> => {
    setThemeState(newTheme);
    applyToNativeWind(newTheme);
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, newTheme);
    } catch (error) {
      console.error('[ThemeProvider] Failed to save theme:', error);
    }
  }, []);

  // Native window background (visible behind screens / during transitions).
  useEffect(() => {
    if (isLoading) return;
    const backgroundColor = isDark ? tokens.dark.background : tokens.light.background;
    SystemUI.setBackgroundColorAsync(backgroundColor).catch((err: unknown) => {
      console.warn('[ThemeProvider] Failed to set system background:', err);
    });
  }, [isDark, isLoading]);

  const value = useMemo<ThemeContextType>(
    () => ({ theme, setTheme, resolvedTheme, isDark, isLoading }),
    [theme, setTheme, resolvedTheme, isDark, isLoading]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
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
 * Hook returning a function that switches to the opposite of the scheme
 * currently on screen (always leaves 'system' for an explicit mode).
 */
export function useToggleTheme(): () => void {
  const { setTheme, isDark } = useTheme();
  return useCallback(() => {
    setTheme(isDark ? 'light' : 'dark');
  }, [isDark, setTheme]);
}
