import { PLACEHOLDER_SUPABASE_URL, resolveSupabaseConfig } from '../config';

describe('resolveSupabaseConfig', () => {
  const valid = { url: 'https://abc.supabase.co', anonKey: 'anon' };

  it('accepts a URL and anon key', () => {
    expect(resolveSupabaseConfig(valid)).toEqual({ url: valid.url, anonKey: 'anon', error: null });
  });

  it('prefers the MCP proxy URL and key when present', () => {
    expect(
      resolveSupabaseConfig({ ...valid, mcpUrl: 'https://proxy.example.com', mcpAnonKey: 'proxy-key' }),
    ).toEqual({ url: 'https://proxy.example.com', anonKey: 'proxy-key', error: null });
  });

  it('treats blank values as missing', () => {
    expect(resolveSupabaseConfig({ url: '  ', anonKey: 'anon', mcpUrl: '' }).error).toBe(
      'App is not configured: missing EXPO_PUBLIC_SUPABASE_URL',
    );
  });

  it('names every missing variable', () => {
    const config = resolveSupabaseConfig({});
    expect(config.error).toBe(
      'App is not configured: missing EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY',
    );
  });

  it('falls back to placeholders so createClient never throws at import', () => {
    const config = resolveSupabaseConfig({});
    expect(config.url).toBe(PLACEHOLDER_SUPABASE_URL);
    expect(() => new URL(config.url)).not.toThrow();
    expect(config.anonKey.length).toBeGreaterThan(0);
  });

  it('rejects a URL that is not http(s)', () => {
    expect(resolveSupabaseConfig({ url: 'abc.supabase.co', anonKey: 'anon' }).error).toBe(
      'App is not configured: EXPO_PUBLIC_SUPABASE_URL is not a valid http(s) URL',
    );
  });
});

describe('supabase client module', () => {
  it('reports no config error when the env vars are set (jest-setup.ts)', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { supabaseConfigError } = require('../client') as typeof import('../client');
    expect(supabaseConfigError).toBeNull();
  });

  it('exports a usable client and an error instead of crashing when env is missing', () => {
    const saved = { ...process.env };
    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.EXPO_PUBLIC_SUPABASE_MCP_URL;
    delete process.env.EXPO_PUBLIC_SUPABASE_MCP_ANON_KEY;
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      jest.isolateModules(() => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const mod = require('../client') as typeof import('../client');
        expect(mod.supabaseConfigError).toMatch(/missing EXPO_PUBLIC_SUPABASE_URL/);
        expect(typeof mod.supabase.from).toBe('function');
      });
      expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('missing EXPO_PUBLIC_SUPABASE_URL'));
    } finally {
      process.env = saved;
    }
  });
});
