/**
 * Validates the Supabase env vars at runtime. An EAS build made without them
 * used to crash on launch inside createClient; instead the client module
 * builds against a placeholder and exports the error, and the root layout
 * shows it full-screen (see src/app/_layout.tsx).
 *
 * Values are passed in rather than read here: Expo only inlines
 * `process.env.EXPO_PUBLIC_*` on direct, static member access.
 *
 * @module services/supabase/config
 */

export interface SupabaseEnv {
  url?: string;
  anonKey?: string;
  /** Optional MCP/proxy overrides; preferred when set. */
  mcpUrl?: string;
  mcpAnonKey?: string;
}

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  /** User-facing reason the app cannot start, or null when configured. */
  error: string | null;
}

/** Syntactically valid, never resolves (RFC 6761 `.invalid`). */
export const PLACEHOLDER_SUPABASE_URL = 'https://supabase-not-configured.invalid';
export const PLACEHOLDER_SUPABASE_ANON_KEY = 'not-configured';

const present = (value: string | undefined): string | null => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

const isHttpUrl = (value: string): boolean => {
  try {
    const { protocol } = new URL(value);
    return protocol === 'https:' || protocol === 'http:';
  } catch {
    return false;
  }
};

export function resolveSupabaseConfig(env: SupabaseEnv): SupabaseConfig {
  const url = present(env.mcpUrl) ?? present(env.url);
  const anonKey = present(env.mcpAnonKey) ?? present(env.anonKey);

  const missing: string[] = [];
  if (!url) missing.push('EXPO_PUBLIC_SUPABASE_URL');
  if (!anonKey) missing.push('EXPO_PUBLIC_SUPABASE_ANON_KEY');

  let error: string | null = null;
  if (missing.length > 0) {
    error = `App is not configured: missing ${missing.join(', ')}`;
  } else if (url && !isHttpUrl(url)) {
    error = 'App is not configured: EXPO_PUBLIC_SUPABASE_URL is not a valid http(s) URL';
  }

  if (error) {
    return { url: PLACEHOLDER_SUPABASE_URL, anonKey: PLACEHOLDER_SUPABASE_ANON_KEY, error };
  }
  return { url: url as string, anonKey: anonKey as string, error: null };
}
