/**
 * ThemeProvider Tests
 *
 * NativeWind is replaced at the boundary by a small fake that mirrors what
 * react-native-css-interop@0.2.1 actually does on native (see the comment
 * block in ThemeProvider.tsx):
 *   - `colorScheme.set('light' | 'dark')` overrides the OS appearance,
 *     `colorScheme.set('system')` clears the override;
 *   - the scheme NativeWind reports (and styles with) is `override ?? os`,
 *     and it only changes when the native `appearanceChanged` event arrives —
 *     asynchronously, never inside `set()` itself.
 */

import React from 'react';
import { renderHook, act, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { ThemeProvider, useTheme, useToggleTheme } from '../ThemeProvider';

type Scheme = 'light' | 'dark';

interface FakeNativeWind {
  setOsScheme: (scheme: Scheme) => void;
  getEffective: () => Scheme;
  setCalls: string[];
  reset: (os?: Scheme) => void;
}

jest.mock('nativewind', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { useSyncExternalStore } = require('react');
  const state: { os: Scheme; override: Scheme | null } = { os: 'light', override: null };
  const listeners = new Set<() => void>();
  const setCalls: string[] = [];
  const effective = (): Scheme => state.override ?? state.os;
  // Native round-trip: the change reaches JS on a later tick, not inside set().
  const notifyLater = (): void => {
    setTimeout(() => listeners.forEach((l) => l()), 0);
  };
  const subscribe = (l: () => void): (() => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };

  const fake: FakeNativeWind = {
    setOsScheme: (scheme) => {
      state.os = scheme;
      notifyLater();
    },
    getEffective: effective,
    setCalls,
    reset: (os = 'light') => {
      state.os = os;
      state.override = null;
      setCalls.length = 0;
    },
  };

  return {
    __fake: fake,
    cssInterop: (c: unknown) => c,
    colorScheme: {
      set: (value: 'light' | 'dark' | 'system') => {
        setCalls.push(value);
        state.override = value === 'system' ? null : value;
        notifyLater();
      },
      get: effective,
    },
    useColorScheme: () => ({
      colorScheme: useSyncExternalStore(subscribe, effective),
      setColorScheme: jest.fn(),
      toggleColorScheme: jest.fn(),
    }),
  };
});

const fakeNw = (): FakeNativeWind =>
  (jest.requireMock('nativewind') as { __fake: FakeNativeWind }).__fake;

async function renderTheme() {
  const hook = renderHook(() => useTheme(), { wrapper: ThemeProvider });
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
  return hook;
}

describe('ThemeProvider', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    fakeNw().reset('light');
    jest.useRealTimers();
  });

  afterEach(() => {
    jest.useFakeTimers();
  });

  describe('Context and Hooks', () => {
    it('should provide theme context to children', async () => {
      const { result } = await renderTheme();
      expect(result.current).toHaveProperty('theme');
      expect(result.current).toHaveProperty('setTheme');
      expect(result.current).toHaveProperty('resolvedTheme');
      expect(result.current).toHaveProperty('isDark');
      expect(result.current).toHaveProperty('isLoading');
    });

    it('should throw error when useTheme is used outside provider', () => {
      const spy = jest.spyOn(console, 'error').mockImplementation();
      expect(() => renderHook(() => useTheme())).toThrow(
        'useTheme must be used within ThemeProvider'
      );
      spy.mockRestore();
    });

    it('should throw error when useToggleTheme is used outside provider', () => {
      const spy = jest.spyOn(console, 'error').mockImplementation();
      expect(() => renderHook(() => useToggleTheme())).toThrow(
        'useTheme must be used within ThemeProvider'
      );
      spy.mockRestore();
    });
  });

  describe('Initialization', () => {
    it('should start with loading state true', () => {
      const { result } = renderHook(() => useTheme(), { wrapper: ThemeProvider });
      expect(result.current.isLoading).toBe(true);
    });

    it('should default to system theme and pass "system" through to NativeWind', async () => {
      const { result } = await renderTheme();
      expect(result.current.theme).toBe('system');
      expect(fakeNw().setCalls).toEqual(['system']);
    });

    it('should restore a persisted preference on launch', async () => {
      await AsyncStorage.setItem('@munsi_theme', 'dark');
      const { result } = await renderTheme();
      expect(result.current.theme).toBe('dark');
      expect(result.current.isDark).toBe(true);
      expect(fakeNw().setCalls).toEqual(['dark']);
    });

    it('should stay loading until NativeWind reflects a restored explicit preference', async () => {
      await AsyncStorage.setItem('@munsi_theme', 'dark');
      const readyRenders: boolean[] = [];
      const { result } = renderHook(
        () => {
          const ctx = useTheme();
          if (!ctx.isLoading) readyRenders.push(ctx.isDark);
          return ctx;
        },
        { wrapper: ThemeProvider }
      );
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      // No "ready" render may show the OS (light) scheme before NativeWind is dark.
      expect(readyRenders.length).toBeGreaterThan(0);
      expect(readyRenders.every(Boolean)).toBe(true);
    });

    it('should follow the OS on launch in system mode', async () => {
      fakeNw().reset('dark');
      await AsyncStorage.setItem('@munsi_theme', 'system');
      const { result } = await renderTheme();
      expect(result.current.theme).toBe('system');
      expect(result.current.isDark).toBe(true);
    });

    it('should ignore invalid saved theme values', async () => {
      await AsyncStorage.setItem('@munsi_theme', 'invalid-theme');
      const { result } = await renderTheme();
      expect(result.current.theme).toBe('system');
    });

    it('should fall back to system when AsyncStorage read fails', async () => {
      // The official mock's methods are jest.fn()s: override once, never spyOn+restore
      // (restoring a jest.fn wipes its implementation for later tests).
      (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('Read error'));
      const errSpy = jest.spyOn(console, 'error').mockImplementation();
      const { result } = await renderTheme();
      expect(result.current.theme).toBe('system');
      expect(fakeNw().setCalls).toEqual(['system']);
      errSpy.mockRestore();
    });
  });

  describe('Mode switching', () => {
    it('should switch light -> dark -> system and pass each mode through verbatim', async () => {
      fakeNw().reset('dark');
      const { result } = await renderTheme();

      await act(async () => {
        await result.current.setTheme('light');
      });
      await waitFor(() => expect(result.current.isDark).toBe(false));
      expect(result.current.theme).toBe('light');
      expect(result.current.resolvedTheme).toBe('light');

      await act(async () => {
        await result.current.setTheme('dark');
      });
      await waitFor(() => expect(result.current.isDark).toBe(true));
      expect(result.current.theme).toBe('dark');

      await act(async () => {
        await result.current.setTheme('system');
      });
      expect(result.current.theme).toBe('system');
      expect(fakeNw().setCalls).toEqual(['system', 'light', 'dark', 'system']);
    });

    it('should see the OS scheme again after returning to system from an explicit mode (regression)', async () => {
      // OS is dark; user forces light, then goes back to system.
      fakeNw().reset('dark');
      const { result } = await renderTheme();

      await act(async () => {
        await result.current.setTheme('light');
      });
      await waitFor(() => expect(result.current.isDark).toBe(false));

      await act(async () => {
        await result.current.setTheme('system');
      });
      await waitFor(() => expect(result.current.isDark).toBe(true));
      expect(result.current.resolvedTheme).toBe('dark');
    });

    it('should persist the chosen mode', async () => {
      const { result } = await renderTheme();
      await act(async () => {
        await result.current.setTheme('dark');
      });
      expect(await AsyncStorage.getItem('@munsi_theme')).toBe('dark');
    });

    it('should still apply the theme if persisting fails', async () => {
      (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(new Error('Storage error'));
      const errSpy = jest.spyOn(console, 'error').mockImplementation();
      const { result } = await renderTheme();
      await act(async () => {
        await result.current.setTheme('dark');
      });
      expect(result.current.theme).toBe('dark');
      await waitFor(() => expect(result.current.isDark).toBe(true));
      errSpy.mockRestore();
    });
  });

  describe('System mode follows the OS', () => {
    it('should react to an OS scheme change while in system mode', async () => {
      const { result } = await renderTheme();
      expect(result.current.isDark).toBe(false);

      act(() => fakeNw().setOsScheme('dark'));
      await waitFor(() => expect(result.current.isDark).toBe(true));
      expect(result.current.resolvedTheme).toBe('dark');

      act(() => fakeNw().setOsScheme('light'));
      await waitFor(() => expect(result.current.isDark).toBe(false));
    });

    it('should ignore OS changes while an explicit mode is set', async () => {
      const { result } = await renderTheme();
      await act(async () => {
        await result.current.setTheme('light');
      });
      act(() => fakeNw().setOsScheme('dark'));
      // Give the (fake) native event a chance to arrive.
      await act(async () => {
        await new Promise((r) => setTimeout(r, 5));
      });
      expect(result.current.isDark).toBe(false);
    });
  });

  describe('Single source of truth', () => {
    it('isDark always equals NativeWind’s resolved scheme', async () => {
      const { result } = await renderTheme();
      const steps: Array<() => Promise<void> | void> = [
        () => result.current.setTheme('dark'),
        () => fakeNw().setOsScheme('dark'),
        () => result.current.setTheme('system'),
        () => fakeNw().setOsScheme('light'),
        () => result.current.setTheme('light'),
      ];
      for (const step of steps) {
        await act(async () => {
          await step();
          await new Promise((r) => setTimeout(r, 5));
        });
        expect(result.current.resolvedTheme).toBe(fakeNw().getEffective());
        expect(result.current.isDark).toBe(fakeNw().getEffective() === 'dark');
      }
    });
  });

  describe('useToggleTheme', () => {
    it('should toggle between light and dark based on the current resolved scheme', async () => {
      const { result } = renderHook(() => ({ theme: useTheme(), toggle: useToggleTheme() }), {
        wrapper: ThemeProvider,
      });
      await waitFor(() => expect(result.current.theme.isLoading).toBe(false));

      await act(async () => {
        result.current.toggle();
      });
      await waitFor(() => expect(result.current.theme.isDark).toBe(true));
      expect(result.current.theme.theme).toBe('dark');

      await act(async () => {
        result.current.toggle();
      });
      await waitFor(() => expect(result.current.theme.isDark).toBe(false));
      expect(result.current.theme.theme).toBe('light');
    });
  });
});
