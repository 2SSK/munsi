import { AppState, Platform } from 'react-native';
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import type { Database } from '@/types/database.types';
import { resolveSupabaseConfig } from './config';
import { installWebCryptoShim } from './webCryptoShim';

// Before the client exists: PKCE needs secure random values and SHA-256,
// which Hermes lacks (otherwise supabase-js falls back to Math.random/plain).
installWebCryptoShim();

// Each var is read by direct member access so Expo inlines it at build time.
// MCP vars, when present, route through the MCP proxy in staging/production.
const config = resolveSupabaseConfig({
  url: process.env.EXPO_PUBLIC_SUPABASE_URL,
  anonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  mcpUrl: process.env.EXPO_PUBLIC_SUPABASE_MCP_URL,
  mcpAnonKey: process.env.EXPO_PUBLIC_SUPABASE_MCP_ANON_KEY,
});

/**
 * Why the app cannot talk to Supabase (missing/invalid env), or null.
 * When set, `supabase` points at a placeholder host and must not be used:
 * the root layout renders a full-screen error instead of the app.
 */
export const supabaseConfigError: string | null = config.error;
if (supabaseConfigError) console.error(`[Supabase] ${supabaseConfigError}`);

export const supabase = createClient<Database>(
  config.url,
  config.anonKey,
  {
    auth: {
      storage: Platform.OS !== 'web' ? AsyncStorage : undefined,
      // No background refresh against the placeholder host.
      autoRefreshToken: supabaseConfigError === null,
      persistSession: true,
      // Web uses the full-page redirect flow: Supabase returns the user to the
      // app with `?code=...` in the URL and supabase-js auto-detects and
      // exchanges it. Native has no window.location to watch (the login screen
      // exchanges the code manually via exchangeCodeForSession).
      detectSessionInUrl: Platform.OS === 'web',
      // Native apps must use the PKCE flow: the auth code is exchanged with
      // exchangeCodeForSession in the login screen (never exposes tokens in
      // the deep link).
      flowType: 'pkce',
      // Unchanged since 2.26 so stored sessions survive the upgrade.
      storageKey: 'munsi-auth',
    },
  }
);

// Auto-refresh on app state change (call once in _layout.tsx or provider)
export function setupSupabaseAutoRefresh(): () => void {
  if (Platform.OS === 'web' || supabaseConfigError) return () => {};
  return AppState.addEventListener('change', (state) => {
    state === 'active' ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh();
  }).remove;
}
