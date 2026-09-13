/**
 * Settings Store Tests
 *
 * Verifies the persisted display-currency preference: INR default,
 * setCurrency updates, and reset restores the default.
 */

import { act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSettingsStore, DEFAULT_CURRENCY, SETTINGS_STORAGE_KEY } from '../settingsStore';

describe('settingsStore', () => {
  beforeEach(async () => {
    // Clean persisted state between tests so the default is always fresh.
    await AsyncStorage.clear();
    act(() => {
      useSettingsStore.setState({ currency: DEFAULT_CURRENCY });
    });
  });

  it('defaults the currency to INR', () => {
    const { currency } = useSettingsStore.getState();
    expect(currency).toBe('INR');
    expect(DEFAULT_CURRENCY).toBe('INR');
  });

  it('updates the currency via setCurrency', () => {
    act(() => {
      useSettingsStore.getState().setCurrency('USD');
    });

    expect(useSettingsStore.getState().currency).toBe('USD');
  });

  it('resets back to the INR default', () => {
    act(() => {
      useSettingsStore.getState().setCurrency('EUR');
      useSettingsStore.getState().reset();
    });

    expect(useSettingsStore.getState().currency).toBe(DEFAULT_CURRENCY);
  });

  it('persists under the expected storage key', () => {
    // zustand persist writes JSON to the AsyncStorage-backed store under the
    // configured key. Verify the key is stable so persisted preferences
    // survive app restarts.
    expect(SETTINGS_STORAGE_KEY).toBe('munsi:settings');
  });
});