/**
 * Typed translation keys: `t('settings.title')` is checked against en.json,
 * the source of truth. Other locales must mirror its keys (enforced by
 * src/i18n/__tests__/locales.test.ts).
 */
import 'i18next';
import type en from './locales/en.json';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: {
      translation: typeof en;
    };
  }
}
