import React, { createContext, useContext, useEffect, useState, PropsWithChildren } from 'react';
import { supabase, setupSupabaseAutoRefresh } from '@/services/supabase/client';
import {
  IDLE_AUTH_FLOW_STATE,
  consumePendingOAuthCallback,
  resetAuthFlow,
  signInWithGoogle as startGoogleSignIn,
  subscribeAuthFlow,
} from '@/services/auth';
import type { AuthFlowState } from '@/services/auth';
import type { Session, Subscription } from '@supabase/supabase-js';

interface AuthContextType {
  session: Session | null;
  /**
   * True until the stored session has been read AND any launch deep link has
   * been consumed. The router guard must not redirect while this is true: on
   * the first frames there is no session yet, and a cold-started OAuth
   * callback still has a code to exchange.
   */
  isResolvingAuth: boolean;
  isAuthenticated: boolean;
  /** True while a Google sign-in is in flight (browser open / code exchange). */
  isAuthenticating: boolean;
  /** User-facing message from the last failed sign-in, or `null`. */
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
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
  const [isSessionRestored, setIsSessionRestored] = useState(false);
  const [isLaunchDeepLinkChecked, setIsLaunchDeepLinkChecked] = useState(false);
  const [authFlow, setAuthFlow] = useState<AuthFlowState>(IDLE_AUTH_FLOW_STATE);

  useEffect(() => {
    const cleanupAutoRefresh = setupSupabaseAutoRefresh();
    const unsubscribeAuthFlow = subscribeAuthFlow(setAuthFlow);

    // A cold start from `munsi://?code=…` has no JS flow behind it any more
    // (the browser was launched by a process that is gone), so the pending code
    // is consumed here — before auth reports itself resolved, so the guard
    // waits instead of redirecting to /login.
    //
    // `finally` (not `then`) so a failure can never wedge the guard on the
    // loader, and an explicit `catch` so a rejection is never unhandled.
    void consumePendingOAuthCallback()
      .catch((err: unknown) => {
        console.error('[AuthProvider] Launch OAuth callback failed:', err);
      })
      .finally(() => {
        setIsLaunchDeepLinkChecked(true);
      });

    supabase.auth
      .getSession()
      .then(({ data }) => {
        setSession(data.session ?? null);
      })
      .catch((err: unknown) => {
        console.error('[AuthProvider] getSession error', err);
      })
      .finally(() => {
        setIsSessionRestored(true);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, newSession) => {
      setSession(newSession ?? null);
      if (event === 'SIGNED_IN' && newSession?.user) {
        await syncProfile(newSession.user);
      }
    });

    return () => {
      try {
        (subscription as Subscription | undefined)?.unsubscribe?.();
      } catch (_) {
        /* ignore */
      }
      try {
        unsubscribeAuthFlow();
      } catch (_) {
        /* ignore */
      }
      try {
        cleanupAutoRefresh?.();
      } catch (_) {
        /* ignore */
      }
    };
  }, []);

  const signInWithGoogle = React.useCallback(async () => {
    try {
      await startGoogleSignIn();
    } catch {
      // The flow already logged the cause and published the message through
      // `authError`; swallow so the Pressable handler never sees a rejection.
    }
  }, []);

  const signOut = React.useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } finally {
      // Clear any in-flight OAuth state too: a sign-out must not leave the
      // sign-in button stuck disabled if a flow happened to be in progress.
      resetAuthFlow();
      setSession(null);
    }
  }, []);

  const isResolvingAuth = !(isSessionRestored && isLaunchDeepLinkChecked);

  // Derived from the subscribed state (not the module singleton) so the guard
  // always re-renders on a transition.
  const isAuthenticating =
    authFlow.status === 'opening-browser' ||
    authFlow.status === 'awaiting-callback' ||
    authFlow.status === 'exchanging';

  const value: AuthContextType = {
    session,
    isResolvingAuth,
    isAuthenticated: !!session,
    isAuthenticating,
    authError: authFlow.status === 'error' ? authFlow.error : null,
    signInWithGoogle,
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
