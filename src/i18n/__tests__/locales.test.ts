/**
 * Locale files must mirror en.json (the source of truth): same keys, same
 * interpolation variables. Plural keys (`_one`, `_other`, …) are compared by
 * their base key, since languages differ in which plural forms they need.
 */
import en from '../locales/en.json';
import hi from '../locales/hi.json';
import i18n, {
  SUPPORTED_LANGUAGES,
  detectDeviceLanguage,
  getDateLocale,
  setLanguage,
} from '..';

type Tree = { [key: string]: string | Tree };

const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;

function flatten(tree: Tree, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') out.set(path, value);
    else for (const [k, v] of flatten(value, path)) out.set(k, v);
  }
  return out;
}

function baseKeys(map: Map<string, string>): Set<string> {
  return new Set([...map.keys()].map((k) => k.replace(PLURAL_SUFFIX, '')));
}

function vars(text: string): string[] {
  return [...text.matchAll(/{{\s*(\w+)\s*}}/g)].map((m) => m[1]).sort();
}

const LOCALES: Record<string, Tree> = { hi };

describe('locale files', () => {
  const enFlat = flatten(en);

  it('registers a locale file for every supported language', () => {
    for (const { code } of SUPPORTED_LANGUAGES) {
      expect(code === 'en' || code in LOCALES).toBe(true);
    }
  });

  describe.each(Object.entries(LOCALES))('%s', (_code, tree) => {
    const flat = flatten(tree);

    it('has exactly the keys of en.json', () => {
      expect([...baseKeys(flat)].sort()).toEqual([...baseKeys(enFlat)].sort());
    });

    it('uses the same interpolation variables', () => {
      for (const [key, text] of flat) {
        const enText = enFlat.get(key) ?? enFlat.get(key.replace(PLURAL_SUFFIX, '_other'));
        expect({ key, vars: vars(text) }).toEqual({ key, vars: vars(enText ?? '') });
      }
    });

    it('has no empty strings', () => {
      for (const [key, text] of flat) expect({ key, empty: text.trim() === '' }).toEqual({ key, empty: false });
    });
  });
});

describe('i18n runtime', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en');
  });

  it('starts in English under Jest', () => {
    expect(i18n.t('tabs.personal')).toBe('Personal');
  });

  it('switches language and pluralises', async () => {
    await setLanguage('hi');
    expect(i18n.t('tabs.personal')).toBe('व्यक्तिगत');
    expect(getDateLocale().code).toBe('hi');
    await setLanguage('en');
    expect(i18n.t('settings.categories.subcategoryNoun', { count: 2 })).toBe('subcategories');
    expect(i18n.t('settings.categories.subcategoryNoun', { count: 1 })).toBe('subcategory');
  });

  it('detects a supported device language, else English', () => {
    const spy = jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(
      () => ({ resolvedOptions: () => ({ locale: 'hi-IN' }) }) as unknown as Intl.DateTimeFormat,
    );
    expect(detectDeviceLanguage()).toBe('hi');
    spy.mockImplementation(
      () => ({ resolvedOptions: () => ({ locale: 'fr-FR' }) }) as unknown as Intl.DateTimeFormat,
    );
    expect(detectDeviceLanguage()).toBe('en');
    spy.mockRestore();
  });
});
