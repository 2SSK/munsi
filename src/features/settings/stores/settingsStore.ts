/**
 * Settings Store
 *
 * Persisted user preferences for the settings feature. For now this holds the
 * selected display currency (INR by default).
 *
 * @module features/settings/stores/settingsStore
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export const SETTINGS_STORAGE_KEY = 'munsi:settings';

export const DEFAULT_CURRENCY = 'INR';

export interface SettingsStore {
  /** ISO currency code used for all amount displays */
  currency: string;
  /** Update the display currency */
  setCurrency: (currency: string) => void;
  /** Reset the store back to its defaults */
  reset: () => void;
}

const initialState = {
  currency: DEFAULT_CURRENCY,
};

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      ...initialState,
      setCurrency: (currency: string) => set({ currency }),
      reset: () => set(initialState),
    }),
    {
      name: SETTINGS_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
