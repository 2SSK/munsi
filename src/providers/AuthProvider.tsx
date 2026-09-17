import React, { createContext, useContext, useEffect, useState, PropsWithChildren } from 'react';
import { supabase, setupSupabaseAutoRefresh } from '@/services/supabase/client';
import type { Session } from '@supabase/supabase-js';

interface AuthContextType {
  session: Session | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Ensure the user's `profiles` row exists after sign-in.
 *
 * The DB trigger `handle_new_user()` already creates a row on auth user
 * creation, so this is a safety net for pre-existing/edge-case users, and it
 * syncs `full_name`/`avatar_path` from the Google metadata. Currency is left
 * untouched unless the row is brand new (created with INR here) — the schema
 * default is USD but Munsi's product default is INR (Settings → Currency is
 * the user-facing source of truth).
 */
async function syncProfile(user: Session['user']): Promise<void> {
  if (!user) return;
  try {
    const fullName =
      typeof user.user_metadata?.full_name === 'string'
        ? user.user_metadata.full_name
        : user.user_metadata?.name ?? null;
    const avatarPath =
      typeof user.user_metadata?.avatar_url === 'string'
        ? user.user_metadata.avatar_url.replace(/^https?:\/\/[^/]+\//, '')
        : null;

    const { data: existing } = await supabase
      .from('profiles')
      .select('id, currency')
      .eq('id', user.id)
      .maybeSingle();

    if (existing) {
      // Existing row — refresh only metadata columns; never clobber currency.
      await supabase
        .from('profiles')
        .update({ full_name: fullName, avatar_path: avatarPath })
        .eq('id', user.id);
    } else {
      // Brand-new row (trigger may have missed it) — seed INR default.
      await supabase.from('profiles').insert({
        id: user.id,
        full_name: fullName,
        avatar_path: avatarPath,
        currency: 'INR',
      });
    }
  } catch (err) {
    // Non-fatal: the session is valid; profile sync can retry next launch.
    console.error('[AuthProvider] Profile sync failed:', err);
  }
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const cleanup = setupSupabaseAutoRefresh();

    supabase.auth.getSession()
      .then((res) => {
        setSession((res as any).data?.session ?? null);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        console.error('[AuthProvider] getSession error', err);
        setIsLoading(false);
      });

    const { data } = supabase.auth.onAuthStateChange(async (event, newSession) => {
      setSession(newSession ?? null);
      if (event === 'SIGNED_IN' && newSession?.user) {
        await syncProfile(newSession.user);
      }
    });

    return () => {
      try { (data?.subscription as any)?.unsubscribe?.(); } catch (_) { /* ignore */ }
      try { cleanup?.(); } catch (_) { /* ignore */ }
    };
  }, []);

  const signOut = React.useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } finally {
      setSession(null);
    }
  }, []);

  const value: AuthContextType = {
    session,
    isLoading,
    isAuthenticated: !!session,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export default AuthProvider;