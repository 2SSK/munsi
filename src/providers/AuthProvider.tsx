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
import { usePersonalStore } from '@/features/personal/stores/personalStore';
import { usePeopleStore } from '@/features/people/stores/peopleStore';
import { useBusinessStore } from '@/features/business/stores/businessStore';
import useCategoryStore from '@/features/categories/stores/useCategoryStore';
// Direct module import (not the security barrel): the barrel's PasscodeGate
// imports useAuth from here, which would make the two modules circular.
import { clearPasscode } from '@/features/security/passcodeService';
import { clearAllStoreCaches } from './data/clearCaches';
import { resetPerfMarks } from '@/shared/utils/perfMarks';

/**
 * Drop every per-user dataset held in memory AND the persisted store caches
 * (`munsi:cache:*`, see DataCacheGate). The provider is the composition root
 * that knows when the user changes; device preferences (theme, currency,
 * language) are kept. `nextUserId` (a direct account switch) keeps only the
 * incoming user's own cache.
 */
function clearUserData(nextUserId: string | null = null) {
  usePersonalStore.getState().reset();
  usePeopleStore.getState().reset();
  useBusinessStore.getState().reset();
  useCategoryStore.getState().set([]);
  resetPerfMarks();
  clearAllStoreCaches(nextUserId ?? undefined).catch((err) =>
    console.error('[AuthProvider] clearAllStoreCaches failed', err)
  );
  // The next user must not inherit the previous user's app passcode.
  clearPasscode().catch((err) => console.error('[AuthProvider] clearPasscode failed', err));
}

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
 * Upper bound on how long the app may sit behind the loader waiting for auth
 * to settle. Generous enough that a slow cold start never trips it, but finite
 * so that a resolution that never completes (a wedged client call, a dropped
 * deep link) degrades into a usable app instead of a permanent loader.
 */
const AUTH_RESOLUTION_TIMEOUT_MS = 8000;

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
  const [isResolutionTimedOut, setIsResolutionTimedOut] = useState(false);
  // Tracks whether an auth event has landed, so the mount-time `getSession()`
  // read knows it is stale and must not overwrite a newer session.
  const authEventSeenRef = React.useRef(false);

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
        // A session event that landed while this read was in flight is newer
        // than the read, so it wins. Without this guard the restore clobbers a
        // fresh sign-in with the value it was issued before it — i.e. `null` —
        // which silently logs the user straight back out.
        if (authEventSeenRef.current) return;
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
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      // Deliberately does nothing but set state. supabase-js dispatches auth
      // events while holding its internal auth lock, so ANY Supabase call
      // awaited from in here deadlocks it — the profile write never lands and
      // every later `getSession()` blocks, which strands the route guard on
      // the loader forever. Profile syncing is driven from an effect keyed on
      // the user id instead (see below), which covers both fresh sign-ins and
      // restored sessions and cannot deadlock.
      authEventSeenRef.current = true;
      setSession(newSession ?? null);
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

  // When the signed-in user changes (sign-out, or a different account signing
  // in), the previous user's data must not linger in the stores. Keyed on the
  // user id so token refreshes for the same user keep everything.
  const userId = session?.user?.id ?? null;
  const previousUserIdRef = React.useRef<string | null>(null);
  useEffect(() => {
    const previous = previousUserIdRef.current;
    previousUserIdRef.current = userId;
    if (previous !== null && previous !== userId) {
      clearUserData(userId);
    }
  }, [userId]);

  // Single place that guarantees a `profiles` row exists, keyed on the user id
  // so it runs once per signed-in user. Keying on `SIGNED_IN` alone was not
  // enough: that event only fires for a fresh sign-in, so a user whose row went
  // missing (deleted by hand, or a trigger that never fired) stayed broken
  // forever once their session was persisted — every account/transaction/people
  // query foreign-keys to this row. Driving it off the restored session heals
  // those users on the next launch, and it lives outside the auth event, so it
  // cannot deadlock supabase-js's auth lock.
  useEffect(() => {
    const user = session?.user;
    if (!user) return;
    void syncProfile(user);
  }, [session?.user?.id]);

  // Safety net: never let a resolution that never settles trap the user on the
  // loader. Both flags above clear independently, and a failure in either
  // client call is already caught — this only covers the case where a promise
  // never settles at all, which would otherwise be indistinguishable from a
  // slow start. Re-runs as the flags change, so a healthy resolve cancels it.
  useEffect(() => {
    if (isSessionRestored && isLaunchDeepLinkChecked) return;
    const timer = setTimeout(() => {
      console.warn(
        '[AuthProvider] Auth did not settle within ' +
          `${AUTH_RESOLUTION_TIMEOUT_MS}ms; releasing the route guard.`
      );
      setIsResolutionTimedOut(true);
    }, AUTH_RESOLUTION_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [isSessionRestored, isLaunchDeepLinkChecked]);

  const isResolvingAuth =
    !(isSessionRestored && isLaunchDeepLinkChecked) && !isResolutionTimedOut;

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

/** Signed-in user's id (`auth.uid()`), or null while signed out. */
export function useUserId(): string | null {
  return useAuth().session?.user?.id ?? null;
}

export default AuthProvider;
