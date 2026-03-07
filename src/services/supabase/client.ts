import { AppState, Platform } from 'react-native';
import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, processLock } from "@supabase/supabase-js";
// If you generate Supabase types, place them at src/types/database.types.ts
// import type { Database } from '@/types/database.types';

// If you have generated DB types, replace "any" with Database
export const supabase = createClient<any>(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
  {
    auth: {
      storage: Platform.OS !== 'web' ? AsyncStorage : undefined,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      // processLock is an advanced option on newer supabase-js versions; if your
      // installed version accepts it, re-add it. Keeping config minimal to avoid
      // type issues in projects without the generated types present.
      storageKey: 'munsi-auth',
    },
  }
);

// Auto-refresh on app state change (call once in _layout.tsx or provider)
export function setupSupabaseAutoRefresh() {
  if (Platform.OS === 'web') return () => {};
  return AppState.addEventListener('change', (state) => {
    state === 'active' ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh();
  }).remove;
}
