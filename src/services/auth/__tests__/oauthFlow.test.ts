/**
 * Google OAuth sign-in flow tests.
 *
 * The flow is a module-level singleton, so these tests drive it through its
 * public API and assert on the state transitions it publishes. The behaviours
 * pinned here are the ones whose absence produces the reported bug — "sign-in
 * completes but the app stays on /login, with no session ever created":
 *
 *   - the deep-link listener is registered *before* the browser is opened
 *   - a code latched from the deep link is used even when the auth session
 *     reports a dismissal first (the AppState race)
 *   - every path reaches a terminal state, so the button is never stuck
 */

import { Platform } from "react-native";

jest.mock("@/services/supabase/client", () => {
  const exchangeCodeForSession = jest.fn();
  const signInWithOAuth = jest.fn();
  return {
    supabase: { auth: { exchangeCodeForSession, signInWithOAuth } },
    setupSupabaseAutoRefresh: jest.fn(() => () => {}),
  };
});

jest.mock("expo-web-browser", () => ({
  openAuthSessionAsync: jest.fn(),
  dismissAuthSession: jest.fn(),
  maybeCompleteAuthSession: jest.fn(),
}));

jest.mock("expo-linking", () => ({
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  getInitialURL: jest.fn(async () => null),
}));

import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { supabase } from "@/services/supabase/client";
import {
  consumePendingOAuthCallback,
  describeAuthFlowError,
  getAuthFlowState,
  isAuthFlowInFlight,
  resetAuthFlow,
  signInWithGoogle,
  subscribeAuthFlow,
} from "../oauthFlow";
import type { AuthFlowState, AuthFlowStatus } from "../oauthFlow";

const AUTHORIZE_URL = "https://llkyvmrsadrwiawbfcyt.supabase.co/auth/v1/authorize?provider=google";
const CALLBACK_URL = "munsi://?code=auth-code-123";

const mockSignInWithOAuth = supabase.auth.signInWithOAuth as jest.Mock;
const mockExchange = supabase.auth.exchangeCodeForSession as jest.Mock;
const mockOpenAuthSession = WebBrowser.openAuthSessionAsync as jest.Mock;
const mockDismiss = WebBrowser.dismissAuthSession as jest.Mock;
const mockAddEventListener = Linking.addEventListener as jest.Mock;
const mockGetInitialURL = Linking.getInitialURL as jest.Mock;

/** Feed a deep link to the listener the flow registered. */
function deliverDeepLink(url: string): void {
  const call = mockAddEventListener.mock.calls.find(([event]) => event === "url");
  expect(call).toBeDefined();
  call?.[1]({ url });
}

/**
 * Let the promise chain inside the flow settle. Every step between
 * `Linking` → `openAuthSessionAsync` → `exchangeCodeForSession` is a
 * microtask, so draining microtasks is deterministic here — unlike a
 * `setTimeout(0)`, which would also drag the 5-minute flow timer in.
 */
async function flushMicrotasks(): Promise<void> {
  for (let i = 0; i < 50; i += 1) await Promise.resolve();
}

/** Start observing transitions, returning the unsubscribe for `afterEach`. */
function recordTransitions(): { statuses: AuthFlowStatus[]; stop: () => void } {
  const statuses: AuthFlowStatus[] = [];
  const stop = subscribeAuthFlow((state: AuthFlowState) => statuses.push(state.status));
  return { statuses, stop };
}

const originalPlatformOS = Platform.OS;
function setPlatform(os: typeof originalPlatformOS): void {
  Object.defineProperty(Platform, "OS", { get: () => os, configurable: true });
}

describe("Google OAuth sign-in flow (native)", () => {
  let transitions: AuthFlowStatus[];
  let stopRecording: () => void;

  beforeEach(() => {
    resetAuthFlow();
    const recorded = recordTransitions();
    transitions = recorded.statuses;
    stopRecording = recorded.stop;
    mockAddEventListener.mockReturnValue({ remove: jest.fn() });
    mockGetInitialURL.mockResolvedValue(null);
    mockSignInWithOAuth.mockResolvedValue({ data: { url: AUTHORIZE_URL }, error: null });
    mockExchange.mockResolvedValue({ data: { session: {} }, error: null });
    mockOpenAuthSession.mockResolvedValue({ type: "success", url: CALLBACK_URL });
    mockDismiss.mockReturnValue(undefined);
  });

  afterEach(() => {
    stopRecording();
    resetAuthFlow();
    setPlatform(originalPlatformOS);
  });

  it("requests the authorize URL for the bare munsi:// scheme", async () => {
    await signInWithGoogle();

    expect(mockSignInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: { redirectTo: "munsi://", skipBrowserRedirect: true },
    });
  });

  it("registers the deep-link listener before opening the browser", async () => {
    // Otherwise a fast redirect (Google reusing a live session) can land
    // before the listener exists and the code is dropped on the floor.
    await signInWithGoogle();

    const listenerOrder = mockAddEventListener.mock.invocationCallOrder[0];
    const browserOrder = mockOpenAuthSession.mock.invocationCallOrder[0];
    expect(listenerOrder).toBeLessThan(browserOrder);
  });

  it("exchanges the code carried by the deep link for a session", async () => {
    // The auth session reports the dismiss first (AppState beats the redirect),
    // but the code was already latched. This is the reported symptom's race.
    mockOpenAuthSession.mockResolvedValue({ type: "dismiss" });

    const pending = signInWithGoogle();
    deliverDeepLink(CALLBACK_URL);
    await pending;

    expect(mockExchange).toHaveBeenCalledWith("auth-code-123");
    expect(getAuthFlowState()).toEqual({ status: "idle", error: null });
    expect(transitions).toEqual([
      "opening-browser",
      "awaiting-callback",
      "exchanging",
      "idle",
    ]);
  });

  it("prefers the URL reported by the auth session when it carries a code", async () => {
    mockOpenAuthSession.mockResolvedValue({
      type: "success",
      url: "munsi://?code=from-auth-session",
    });

    await signInWithGoogle();

    expect(mockExchange).toHaveBeenCalledWith("from-auth-session");
  });

  it("stays in `exchanging` — not cancelled — while the exchange is in flight", async () => {
    // The AppState return must not end the flow: the user is mid-sign-in, not
    // cancelling. If this regressed, the button un-busies and the screen shows
    // "Sign-in was cancelled." over a sign-in that is about to succeed.
    let releaseExchange: (() => void) | undefined;
    mockExchange.mockImplementation(
      () =>
        new Promise((resolve) => {
          releaseExchange = () => resolve({ data: { session: {} }, error: null });
        })
    );
    mockOpenAuthSession.mockResolvedValue({ type: "dismiss" });

    const pending = signInWithGoogle();
    deliverDeepLink(CALLBACK_URL);
    await flushMicrotasks();

    expect(getAuthFlowState().status).toBe("exchanging");
    expect(isAuthFlowInFlight()).toBe(true);
    expect(getAuthFlowState().error).toBeNull();
    expect(transitions).not.toContain("error");

    releaseExchange?.();
    await pending;

    expect(getAuthFlowState().status).toBe("idle");
  });

  it("reports a cancellation when the browser is dismissed with no code", async () => {
    mockOpenAuthSession.mockResolvedValue({ type: "dismiss" });

    await signInWithGoogle();

    expect(mockExchange).not.toHaveBeenCalled();
    expect(getAuthFlowState()).toEqual({
      status: "error",
      error: "Sign-in was cancelled.",
    });
  });

  it("reports a cancellation for an explicit `cancel` result", async () => {
    mockOpenAuthSession.mockResolvedValue({ type: "cancel" });

    await signInWithGoogle();

    expect(getAuthFlowState().status).toBe("error");
    expect(getAuthFlowState().error).toBe("Sign-in was cancelled.");
  });

  it("errors when the callback URL carries no code at all", async () => {
    mockOpenAuthSession.mockResolvedValue({ type: "success", url: "munsi://" });

    await expect(signInWithGoogle()).rejects.toThrow(
      "Sign-in failed: no auth code in the callback URL."
    );
    expect(mockExchange).not.toHaveBeenCalled();
    expect(getAuthFlowState()).toEqual({
      status: "error",
      error: "Sign-in failed: no auth code in the callback URL.",
    });
  });

  it("surfaces the exchange error and leaves the flow retryable", async () => {
    mockExchange.mockResolvedValue({
      data: { session: null },
      error: Object.assign(new Error("PKCE code verifier mismatch"), { status: 400 }),
    });

    await expect(signInWithGoogle()).rejects.toThrow("PKCE code verifier mismatch");
    expect(getAuthFlowState()).toEqual({
      status: "error",
      error: "PKCE code verifier mismatch",
    });
    // Not in flight -> the button is enabled again -> the user can retry.
    expect(isAuthFlowInFlight()).toBe(false);
  });

  it("names the missing-code-verifier trap instead of leaking its raw text", async () => {
    mockExchange.mockResolvedValue({
      data: { session: null },
      error: Object.assign(new Error("PKCE code verifier not found in storage."), {
        name: "AuthPKCECodeVerifierMissingError",
      }),
    });

    await expect(signInWithGoogle()).rejects.toThrow();

    expect(getAuthFlowState().status).toBe("error");
    expect(getAuthFlowState().error).toBe(
      "Your sign-in expired before it could finish. Please try again."
    );
  });

  it("errors when the authorize call itself fails", async () => {
    mockSignInWithOAuth.mockResolvedValue({ data: null, error: new Error("network down") });

    await expect(signInWithGoogle()).rejects.toThrow("network down");
    expect(getAuthFlowState()).toEqual({ status: "error", error: "network down" });
    expect(mockOpenAuthSession).not.toHaveBeenCalled();
  });

  it("errors when no authorize URL comes back", async () => {
    mockSignInWithOAuth.mockResolvedValue({ data: null, error: null });

    await expect(signInWithGoogle()).rejects.toThrow("No OAuth URL returned");
    expect(getAuthFlowState().status).toBe("error");
  });

  it("ignores a second sign-in while one is already in flight", async () => {
    let release: (() => void) | undefined;
    mockOpenAuthSession.mockImplementation(
      () => new Promise((resolve) => { release = () => resolve({ type: "success", url: CALLBACK_URL }); })
    );

    const first = signInWithGoogle();
    await signInWithGoogle();

    expect(mockSignInWithOAuth).toHaveBeenCalledTimes(1);

    release?.();
    await first;
  });

  describe("timeout", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it("abandons a sign-in whose auth session never settles", async () => {
      // expo-web-browser races two OS-driven events with no timeout of its own
      // (WebBrowser.js:283-345). Without our own timer the button would stay
      // disabled forever.
      mockOpenAuthSession.mockImplementation(() => new Promise(() => {}));

      // Attach the rejection handler *before* advancing, otherwise the reject
      // lands as an unhandled rejection while no handler is attached yet.
      const pending = expect(signInWithGoogle()).rejects.toThrow(
        "Sign-in timed out. Please try again."
      );
      await jest.advanceTimersByTimeAsync(5 * 60 * 1000);
      await pending;

      expect(getAuthFlowState()).toEqual({
        status: "error",
        error: "Sign-in timed out. Please try again.",
      });
      expect(isAuthFlowInFlight()).toBe(false);
      expect(mockDismiss).toHaveBeenCalled();
    });
  });
});

describe("consumePendingOAuthCallback (cold start)", () => {
  beforeEach(() => {
    resetAuthFlow();
    mockExchange.mockResolvedValue({ data: { session: {} }, error: null });
  });

  afterEach(() => resetAuthFlow());

  it("exchanges the code from the URL that launched the app", async () => {
    mockGetInitialURL.mockResolvedValue(CALLBACK_URL);

    await expect(consumePendingOAuthCallback()).resolves.toBe(true);
    expect(mockExchange).toHaveBeenCalledWith("auth-code-123");
    expect(getAuthFlowState().status).toBe("idle");
  });

  it("does nothing on a normal launch with no code", async () => {
    mockGetInitialURL.mockResolvedValue(null);

    await expect(consumePendingOAuthCallback()).resolves.toBe(false);
    expect(mockExchange).not.toHaveBeenCalled();
    expect(getAuthFlowState().status).toBe("idle");
  });

  it("does nothing when the launch URL is another app's deep link", async () => {
    mockGetInitialURL.mockResolvedValue("munsi://settings");

    await expect(consumePendingOAuthCallback()).resolves.toBe(false);
    expect(mockExchange).not.toHaveBeenCalled();
  });

  it("reports a failed cold-start exchange instead of throwing", async () => {
    // Must not reject: AuthProvider awaits it before auth reports itself
    // resolved, and an unhandled rejection there would wedge the guard.
    mockGetInitialURL.mockResolvedValue(CALLBACK_URL);
    mockExchange.mockResolvedValue({
      data: { session: null },
      error: new Error("invalid_grant"),
    });

    await expect(consumePendingOAuthCallback()).resolves.toBe(false);
    expect(getAuthFlowState()).toEqual({ status: "error", error: "invalid_grant" });
  });

  it("returns false when the initial URL cannot be read", async () => {
    mockGetInitialURL.mockRejectedValue(new Error("no activity"));

    await expect(consumePendingOAuthCallback()).resolves.toBe(false);
    expect(getAuthFlowState().status).toBe("idle");
  });

  it("does not start a second exchange while one is in flight", async () => {
    mockGetInitialURL.mockResolvedValue(CALLBACK_URL);
    mockSignInWithOAuth.mockResolvedValue({ data: { url: AUTHORIZE_URL }, error: null });

    let releaseBrowser: ((result: unknown) => void) | undefined;
    mockOpenAuthSession.mockImplementation(
      () =>
        new Promise((resolve) => {
          releaseBrowser = resolve;
        })
    );

    const pending = signInWithGoogle();
    await flushMicrotasks();

    // A launch URL arriving mid-flow must not trigger a competing exchange —
    // two `exchangeCodeForSession` calls would burn the single-use code.
    await expect(consumePendingOAuthCallback()).resolves.toBe(false);
    expect(mockExchange).not.toHaveBeenCalled();

    releaseBrowser?.({ type: "dismiss" });
    await pending;
    expect(mockExchange).not.toHaveBeenCalled();
  });
});

describe("signInWithGoogle (web)", () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    resetAuthFlow();
    setPlatform("web");
    // jest-expo's `window` has no `location`; give the web branch a real one.
    Object.defineProperty(globalThis, "window", {
      value: { location: { origin: "https://app.example.com" } },
      configurable: true,
      writable: true,
    });
    mockSignInWithOAuth.mockResolvedValue({ data: { url: AUTHORIZE_URL }, error: null });
  });

  afterEach(() => {
    resetAuthFlow();
    setPlatform(originalPlatformOS);
    Object.defineProperty(globalThis, "window", {
      value: originalWindow,
      configurable: true,
      writable: true,
    });
  });

  it("hands the origin to Supabase for a full-page redirect", async () => {
    // No `skipBrowserRedirect` and no auth session: the browser navigates away
    // and the Supabase client consumes `?code=…` itself via
    // `detectSessionInUrl` (see services/supabase/client.ts).
    await signInWithGoogle();

    expect(mockSignInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: { redirectTo: "https://app.example.com" },
    });
    expect(mockOpenAuthSession).not.toHaveBeenCalled();
  });

  it("does not try to consume a deep link on web", async () => {
    mockGetInitialURL.mockResolvedValue(CALLBACK_URL);

    await expect(consumePendingOAuthCallback()).resolves.toBe(false);
    expect(mockExchange).not.toHaveBeenCalled();
  });
});

describe("describeAuthFlowError", () => {
  it("names the missing PKCE code verifier, which leaves no server-side log", () => {
    expect(
      describeAuthFlowError(
        Object.assign(new Error("PKCE code verifier not found in storage."), {
          name: "AuthPKCECodeVerifierMissingError",
        })
      )
    ).toBe("Your sign-in expired before it could finish. Please try again.");
  });

  it("passes through a real error message", () => {
    expect(describeAuthFlowError(new Error("Invalid login credentials"))).toBe(
      "Invalid login credentials"
    );
  });

  it("falls back for a non-Error throw", () => {
    expect(describeAuthFlowError("boom")).toBe("Something went wrong. Try again.");
    expect(describeAuthFlowError(null)).toBe("Something went wrong. Try again.");
  });
});
