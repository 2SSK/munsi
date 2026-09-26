import { AppState, Platform } from 'react-native';
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import type { Database } from '@/types/database.types';

// Prefer MCP env vars when present so we can route through the MCP proxy in staging/production
const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_MCP_URL ??
  process.env.EXPO_PUBLIC_SUPABASE_URL!;

const SUPABASE_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_MCP_ANON_KEY ??
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient<Database>(
  SUPABASE_URL,
  SUPABASE_KEY,
  {
    auth: {
      storage: Platform.OS !== 'web' ? AsyncStorage : undefined,
      autoRefreshToken: true,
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
      storageKey: 'munsi-auth',
    },
  }
);

// Auto-refresh on app state change (call once in _layout.tsx or provider)
export function setupSupabaseAutoRefresh(): () => void {
  if (Platform.OS === 'web') return () => {};
  return AppState.addEventListener('change', (state) => {
    state === 'active' ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh();
  }).remove;
}
