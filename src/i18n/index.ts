/**
 * Internationalisation (i18next + react-i18next).
 *
 * - English (`en.json`) is the source of truth: every key lives there first
 *   and its shape types `t()` (see `i18next.d.ts`).
 * - Initialisation is synchronous (resources are bundled, `initAsync: false`),
 *   so the very first render already has strings. The initial language is the
 *   device locale (via `Intl`, which Hermes supports), falling back to `en`.
 * - The user's explicit choice is persisted in AsyncStorage and restored by
 *   `hydrateLanguage()`; the root layout holds rendering until that resolves
 *   so a saved non-device language never flashes the device language first.
 *
 * Adding a language: add `locales/<code>.json` and register it in `resources` below.
 *
 * @module i18n
 */

// i18next picks plural forms (`_one`/`_other`) via Intl.PluralRules, which
// Hermes does not fully implement; this pure-JS polyfill installs itself only
// when the native one is missing or incomplete.
import 'intl-pluralrules';
import AsyncStorage from '@react-native-async-storage/async-storage';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
// Per-locale imports: the 'date-fns/locale' barrel would bundle every locale.
import { enUS } from 'date-fns/locale/en-US';
import { hi as hiDateLocale } from 'date-fns/locale/hi';
import type { Locale } from 'date-fns';

import en from './locales/en.json';
import hi from './locales/hi.json';

export const LANGUAGE_STORAGE_KEY = '@munsi_language';

export interface SupportedLanguage {
  /** BCP-47 base code, also the locale file name. */
  code: string;
  /** English name. */
  label: string;
  /** Name in the language itself. */
  native: string;
  /** date-fns locale for worded dates. */
  dateLocale: Locale;
  /** Locale tag for Intl date formatting (month names etc.). */
  intlLocale: string;
}

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', native: 'English', dateLocale: enUS, intlLocale: 'en-US' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी', dateLocale: hiDateLocale, intlLocale: 'hi-IN' },
] as const satisfies readonly SupportedLanguage[];

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];

export const DEFAULT_LANGUAGE: LanguageCode = 'en';

const resources = {
  en: { translation: en },
  hi: { translation: hi },
} as const;

export function isSupportedLanguage(code: unknown): code is LanguageCode {
  return typeof code === 'string' && SUPPORTED_LANGUAGES.some((l) => l.code === code);
}

/** Device locale ("hi-IN" → "hi") if supported, else English. */
export function detectDeviceLanguage(): LanguageCode {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale ?? '';
    const base = locale.split(/[-_]/)[0]?.toLowerCase();
    return isSupportedLanguage(base) ? base : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources,
    lng: detectDeviceLanguage(),
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: SUPPORTED_LANGUAGES.map((l) => l.code),
    initAsync: false,
    returnNull: false,
    interpolation: { escapeValue: false }, // React already escapes
    react: { useSuspense: false },
  });
}

/** The active language, narrowed to a supported code. */
export function getLanguage(): LanguageCode {
  const lng = i18n.resolvedLanguage ?? i18n.language;
  return isSupportedLanguage(lng) ? lng : DEFAULT_LANGUAGE;
}

export function getLanguageInfo(code: LanguageCode = getLanguage()): SupportedLanguage {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code) ?? SUPPORTED_LANGUAGES[0];
}

/** date-fns locale for the active language. */
export function getDateLocale(): Locale {
  return getLanguageInfo().dateLocale;
}

/** Switch the UI language now and remember it on this device. */
export async function setLanguage(code: LanguageCode): Promise<void> {
  await i18n.changeLanguage(code);
  try {
    await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, code);
  } catch (error) {
    console.error('[i18n] Failed to persist language:', error);
  }
}

let hydration: Promise<void> | null = null;

/** Apply the saved language, if any. Safe to call repeatedly. */
export function hydrateLanguage(): Promise<void> {
  hydration ??= (async () => {
    try {
      const stored = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (isSupportedLanguage(stored) && stored !== i18n.language) {
        await i18n.changeLanguage(stored);
      }
    } catch (error) {
      console.error('[i18n] Failed to restore language:', error);
    }
  })();
  return hydration;
}

export default i18n;
