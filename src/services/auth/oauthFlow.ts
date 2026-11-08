/**
 * Google OAuth sign-in flow (Supabase PKCE).
 *
 * This module is a **module-level singleton on purpose**. The previous
 * implementation lived inside `login.tsx`, which meant the deep-link listener
 * and the code exchange were owned by a screen that the router guard unmounts
 * the moment auth looks unresolved — the session was established but the user
 * was already being bounced back to `/login`. Keeping the state machine here
 * means it survives navigation, screen unmounts and cold starts.
 *
 * State machine (`status`):
 *
 *   idle ──signInWithGoogle──▶ opening-browser ──▶ awaiting-callback
 *        │                          │                        │
 *        │                          ▼                        ▼
 *        │                       error ◀──────────────  exchanging
 *        │                          ▲                        │
 *        └──────────────────────────┴────────────────────────┘
 *
 * Only three things end a flow, and all of them are decided here — never by an
 * unrelated `AppState` transition:
 *   - the callback code is exchanged successfully   → `idle`
 *   - the exchange fails                            → `error`
 *   - the user dismisses the browser, or `CALLBACK_TIMEOUT_MS` elapses → `error`
 *
 * Every path out of `opening-browser`/`awaiting-callback` reaches a terminal
 * state, so `isAuthenticating` always comes back down and the button is never
 * left permanently disabled.
 *
 * Security: PKCE only. The authorization code never leaves this module except
 * as the argument to `exchangeCodeForSession`, and neither the code nor any
 * token is ever logged.
 */

import { Platform } from "react-native";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { supabase } from "@/services/supabase/client";
import { extractOAuthCode, getOAuthRedirectUri, getWebRedirectUri } from "./oauthRedirect";

export type AuthFlowStatus =
  | "idle"
  | "opening-browser"
  | "awaiting-callback"
  | "exchanging"
  | "error";

export interface AuthFlowState {
  status: AuthFlowStatus;
  error: string | null;
}

export const IDLE_AUTH_FLOW_STATE: AuthFlowState = { status: "idle", error: null };

/**
 * Hard ceiling on how long a sign-in may stay in flight. A sign-in that is
 * never completed (browser force-closed, no network, an auth session that
 * never resolves) is abandoned after this instead of spinning forever — the
 * `isAuthenticating` flag must always come back down, or the UI is stuck
 * disabled with no way forward.
 */
const CALLBACK_TIMEOUT_MS = 5 * 60 * 1000;

const IN_FLIGHT_STATUSES: ReadonlySet<AuthFlowStatus> = new Set<AuthFlowStatus>([
  "opening-browser",
  "awaiting-callback",
  "exchanging",
]);

/** Thrown (and swallowed) when the user backs out of the browser. */
class AuthFlowCancelledError extends Error {
  readonly cancelled = true;
  constructor() {
    super("Sign-in was cancelled.");
    this.name = "AuthFlowCancelledError";
  }
}

/** Thrown when the auth session neither returned a redirect nor a dismissal. */
class AuthFlowTimeoutError extends Error {
  constructor() {
    super("Sign-in timed out. Please try again.");
    this.name = "AuthFlowTimeoutError";
  }
}

/**
 * Reject with `makeError()` if `promise` has not settled within `timeoutMs`.
 *
 * `openAuthSessionAsync` on Android is `Promise.race([appStateBackToActive,
 * redirectSeen])` (expo-web-browser 15.x, `WebBrowser.js:283-345`). Both sides
 * are driven by OS events, so neither is guaranteed to fire. Racing our own
 * timer is what guarantees the state machine always reaches a terminal state.
 *
 * The losing promise is intentionally not cancelled — it cannot be — so
 * `onTimeout` gets a chance to release the resources it holds (the Custom Tab
 * and expo-web-browser's module-level redirect/AppState listeners).
 */
function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  makeError: () => Error,
  onTimeout?: () => void
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      onTimeout?.();
      reject(makeError());
    }, timeoutMs);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err: unknown) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

let currentState: AuthFlowState = IDLE_AUTH_FLOW_STATE;
const listeners = new Set<(state: AuthFlowState) => void>();

function emit(next: AuthFlowState): void {
  currentState = next;
  for (const listener of listeners) listener(currentState);
}

/**
 * Turn any thrown value into a message worth showing a user.
 *
 * Exported (and pure) so the wording is unit-testable without running the flow.
 */
export function describeAuthFlowError(err: unknown): string {
  // `exchangeCodeForSession` returns this error — it never throws it — when the
  // PKCE code verifier is missing from storage (`munsi-auth-code-verifier`).
  // gotrue-js checks storage *before* any network call
  // (`@supabase/gotrue-js` `GoTrueClient._exchangeCodeForSession`, line 1131),
  // so it leaves no server-side log at all: the failure is indistinguishable
  // from the historical "flow died silently" bug unless it is named here.
  // Usual cause: AsyncStorage cleared (app data wipe, or a second install)
  // between `/authorize` and the callback.
  if (isAuthError(err) && err.name === "AuthPKCECodeVerifierMissingError") {
    return "Your sign-in expired before it could finish. Please try again.";
  }
  if (err instanceof Error && err.message) return err.message;
  return "Something went wrong. Try again.";
}

function isAuthError(err: unknown): err is { name: string; message: string } {
  return typeof err === "object" && err !== null && "name" in err && "message" in err;
}

export function getAuthFlowState(): AuthFlowState {
  return currentState;
}

/** Subscribe to flow transitions. Returns an unsubscribe function. */
export function subscribeAuthFlow(listener: (state: AuthFlowState) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** True while a sign-in is in flight — the router guard must not redirect. */
export function isAuthFlowInFlight(): boolean {
  return IN_FLIGHT_STATUSES.has(currentState.status);
}

/** Exchange a PKCE code for a session. Never logs the code or the tokens. */
async function exchangeOAuthCode(code: string): Promise<void> {
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) throw error;
}

interface OAuthCodeWatcher {
  /** The first code seen on a deep link, or `null` if none arrived. */
  readonly code: string | null;
  /** Detach the listener and clear the timeout. Safe to call repeatedly. */
  cancel: () => void;
}

/**
 * Latch the first OAuth code delivered over `Linking`.
 *
 * Registered *before* the browser is opened so a warm return can never be
 * missed, and kept alive independently of `openAuthSessionAsync`'s own
 * listener: the two race (the redirect and the browser-close detection are
 * separate events), and losing that race must not lose the session.
 */
function watchForOAuthCode(timeoutMs: number): OAuthCodeWatcher {
  let code: string | null = null;
  const cleanups: Array<() => void> = [];

  const watcher: OAuthCodeWatcher = {
    get code(): string | null {
      return code;
    },
    cancel(): void {
      while (cleanups.length > 0) cleanups.pop()?.();
    },
  };

  const subscription = Linking.addEventListener("url", ({ url }) => {
    if (code) return;
    const found = extractOAuthCode(url);
    if (!found) return;
    code = found;
    watcher.cancel();
  });
  cleanups.push(() => subscription.remove());

  const timer = setTimeout(() => watcher.cancel(), timeoutMs);
  cleanups.push(() => clearTimeout(timer));

  return watcher;
}

async function signInWithGoogleOnWeb(): Promise<void> {
  emit({ status: "opening-browser", error: null });
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: getWebRedirectUri() },
  });
  if (error) throw error;
  // Full-page redirect: the browser navigates away to Google and the app is
  // reloaded with `?code=…`, which the Supabase client consumes on boot
  // (`detectSessionInUrl`). No status is published past `opening-browser`
  // because this JS context does not survive the navigation.
}

async function signInWithGoogleOnNative(): Promise<void> {
  const watcher = watchForOAuthCode(CALLBACK_TIMEOUT_MS);
  try {
    emit({ status: "opening-browser", error: null });

    const redirectTo = getOAuthRedirectUri();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo, skipBrowserRedirect: true },
    });
    if (error) throw error;
    if (!data?.url) throw new Error("No OAuth URL returned");

    emit({ status: "awaiting-callback", error: null });

    // `openAuthSessionAsync` has a working Android implementation in
    // expo-web-browser 15.x (`WebBrowser.js:283-345`): a Chrome Custom Tab,
    // raced against an `AppState`-back-to-`active` dismissal *and* a
    // `Linking` redirect listener. The two sides are separate OS events and
    // either can win — which is exactly why the code was latched by
    // `watchForOAuthCode` before the browser was opened.
    //
    // The extra timer is ours: expo-web-browser has no timeout of its own, so
    // without it a sign-in could sit in `awaiting-callback` forever and leave
    // the button permanently disabled.
    const result = await withTimeout(
      WebBrowser.openAuthSessionAsync(data.url, redirectTo),
      CALLBACK_TIMEOUT_MS,
      () => new AuthFlowTimeoutError(),
      () => {
        // Best-effort: close the Custom Tab so the user is not left staring at
        // a browser with no way back. Not awaited — the flow must not hang on
        // the dismissal either.
        try {
          WebBrowser.dismissAuthSession();
        } catch (err) {
          console.warn("[AuthFlow] Could not dismiss the auth browser:", err);
        }
      }
    );

    // Prefer the URL the auth session reported; fall back to the latched deep
    // link. `result.type === "success"` is the common case, but the redirect
    // and the browser-close detection race and either side may win.
    const code =
      (result.type === "success" ? extractOAuthCode(result.url) : null) ?? watcher.code;

    if (!code) {
      if (result.type === "dismiss" || result.type === "cancel") {
        throw new AuthFlowCancelledError();
      }
      throw new Error("Sign-in failed: no auth code in the callback URL.");
    }

    // From here the flow is owned by the exchange: neither an AppState
    // transition back to `active` nor the timer above can end it early.
    emit({ status: "exchanging", error: null });
    await exchangeOAuthCode(code);
    emit(IDLE_AUTH_FLOW_STATE);
  } finally {
    watcher.cancel();
  }
}

/**
 * Start a Google sign-in. Resolves once a session exists (native) or once the
 * browser has been handed the OAuth URL (web); rejects on any failure, having
 * already published a user-facing message through `subscribeAuthFlow`.
 */
export async function signInWithGoogle(): Promise<void> {
  if (isAuthFlowInFlight()) {
    console.warn("[AuthFlow] Sign-in already in progress; ignoring the request.");
    return;
  }

  try {
    if (Platform.OS === "web") {
      await signInWithGoogleOnWeb();
      return;
    }
    await signInWithGoogleOnNative();
  } catch (err) {
    if (err instanceof AuthFlowCancelledError) {
      // Expected user action, not a failure worth an error log.
      emit({ status: "error", error: err.message });
      return;
    }
    console.error("[AuthFlow] Google sign-in failed:", err);
    emit({ status: "error", error: describeAuthFlowError(err) });
    throw err;
  }
}

/**
 * Consume a deep link that cold-started the app.
 *
 * When the OS launches the app straight from the OAuth redirect, the JS that
 * opened the browser is gone and nothing is listening for the code — without
 * this the code is dropped, no session is ever created, and no `auth.users` row
 * is written by GoTrue. Called once on mount, before auth reports itself
 * resolved, so the router guard waits for it.
 *
 * @returns `true` when a code was found and exchanged.
 */
export async function consumePendingOAuthCallback(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  if (isAuthFlowInFlight()) return false;

  let code: string | null = null;
  try {
    code = extractOAuthCode(await Linking.getInitialURL());
  } catch (err) {
    console.error("[AuthFlow] Failed to read the launch deep link:", err);
    return false;
  }
  if (!code) return false;

  try {
    emit({ status: "exchanging", error: null });
    await exchangeOAuthCode(code);
    emit(IDLE_AUTH_FLOW_STATE);
    return true;
  } catch (err) {
    console.error("[AuthFlow] Failed to exchange the launch OAuth code:", err);
    emit({ status: "error", error: describeAuthFlowError(err) });
    return false;
  }
}

/** Reset the flow back to idle (used by tests and by sign-out). */
export function resetAuthFlow(): void {
  emit(IDLE_AUTH_FLOW_STATE);
}
