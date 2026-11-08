/**
 * App + device context for feedback and support messages, gathered without
 * extra native modules (expo-application / expo-device are not installed):
 *
 * - appVersion: app.json `expo.version` via expo-constants.
 * - platform / osVersion: Platform.OS / Platform.Version.
 * - device: Android "Manufacturer Model" from Platform.constants; iOS only
 *   exposes the idiom (iPhone / iPad) without expo-device; null on web.
 */
import { Platform } from 'react-native';
import Constants from 'expo-constants';

export interface AppInfo {
  appVersion: string;
  platform: string;
  osVersion: string;
  device: string | null;
}

const IOS_IDIOMS: Record<string, string> = {
  phone: 'iPhone',
  pad: 'iPad',
  tv: 'Apple TV',
  carplay: 'CarPlay',
  mac: 'Mac',
  vision: 'Apple Vision',
};

type PlatformConstantsLike = {
  Manufacturer?: string;
  Brand?: string;
  Model?: string;
  interfaceIdiom?: string;
};

/** Human device label from Platform.constants, or null when unknown. */
export function describeDevice(os: string, constants: PlatformConstantsLike | undefined): string | null {
  if (!constants) return null;
  if (os === 'android') {
    const maker = constants.Manufacturer || constants.Brand || '';
    const model = constants.Model || '';
    if (!model) return maker || null;
    // Many models already start with the maker ("Pixel 8" vs "Google Pixel 8").
    const label = model.toLowerCase().startsWith(maker.toLowerCase()) ? model : `${maker} ${model}`;
    return label.trim() || null;
  }
  if (os === 'ios') {
    const idiom = constants.interfaceIdiom;
    return idiom ? IOS_IDIOMS[idiom] ?? idiom : null;
  }
  return null;
}

export function getAppInfo(): AppInfo {
  return {
    appVersion: Constants.expoConfig?.version ?? 'unknown',
    platform: Platform.OS,
    osVersion: String(Platform.Version ?? ''),
    device: describeDevice(Platform.OS, Platform.constants as PlatformConstantsLike | undefined),
  };
}
