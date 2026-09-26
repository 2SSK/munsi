/**
 * AuthProvider tests.
 *
 * The provider is what introduces the third auth state — "still resolving" —
 * that the router guard depends on. These tests pin the two conditions that
 * must hold before it clears: the stored session has been read, *and* any
 * launch deep link has been consumed. Redirecting before that is what unmounted
 * the screen owning the PKCE exchange and stranded a successful sign-in on
 * `/login`.
 *
 * The supabase client and the OAuth flow module are mocked at the module
 * boundary; the flow's own behaviour is covered in services/auth/__tests__.
 */

import React from "react";
import { renderHook, act, waitFor } from "@testing-library/react-native";

jest.mock("@/services/supabase/client", () => {
  const mocks = {
    getSession: jest.fn(),
    onAuthStateChange: jest.fn(() => ({
      data: { subscription: { unsubscribe: jest.fn() } },
    })),
    signOut: jest.fn().mockResolvedValue({ error: null }),
  };
  return {
    supabase: {
      auth: mocks,
      from: jest.fn(),
    },
    setupSupabaseAutoRefresh: jest.fn(() => () => {}),
  };
});

jest.mock("@/services/auth", () => {
  const subscribeAuthFlow = jest.fn(() => () => {});
  return {
    IDLE_AUTH_FLOW_STATE: { status: "idle", error: null },
    consumePendingOAuthCallback: jest.fn(async () => false),
    resetAuthFlow: jest.fn(),
    signInWithGoogle: jest.fn(async () => {}),
    subscribeAuthFlow,
  };
});

import { AuthProvider, useAuth } from "../AuthProvider";
import { supabase } from "@/services/supabase/client";
import { consumePendingOAuthCallback, subscribeAuthFlow } from "@/services/auth";

const mockAuth = supabase.auth as any;
const mockFrom = supabase.from as jest.Mock;
const mockConsumeCallback = consumePendingOAuthCallback as jest.Mock;
const mockSubscribeAuthFlow = subscribeAuthFlow as jest.Mock;

function makeSession(overrides: Record<string, unknown> = {}) {
  return {
    user: {
      id: "user-123",
      email: "demo@munsi.app",
      user_metadata: { full_name: "Demo User", avatar_url: "https://cdn.example.com/avatars/x.png" },
      ...overrides,
    },
    ...overrides,
  };
}

/**
 * Build a stable profiles API whose insert/update/select mocks are
 * long-lived (same jest.fn instances across calls to from()).
 */
function setupProfilesApi(options: { existing?: { id: string; currency: string } | null }) {
  const maybeSingle = jest
    .fn()
    .mockResolvedValue({ data: options.existing ?? null, error: null });
  const update = jest.fn().mockResolvedValue({ data: null, error: null });
  const insert = jest.fn().mockResolvedValue({ data: null, error: null });

  const profilesApi = {
    select: jest.fn(() => ({ eq: jest.fn(() => ({ maybeSingle })) })),
    update,
    insert,
  };

  mockFrom.mockImplementation((table: string) => {
    if (table === "profiles") return profilesApi;
    return {};
  });

  return { maybeSingle, update, insert };
}

/** Capture the onAuthStateChange callback the provider registers and return a
 * `fire(event, session)` helper that invokes it. */
function captureAuthListener() {
  let listener: ((event: string, session: unknown) => Promise<void> | void) | undefined;
  mockAuth.onAuthStateChange.mockImplementation((cb: any) => {
    listener = cb;
    return { data: { subscription: { unsubscribe: jest.fn() } } };
  });
  return (event: string, session: unknown) => listener!(event, session);
}

/** Capture the flow-transition callback and return a `publish(state)` helper. */
function captureFlowListener() {
  let listener: ((state: { status: string; error: string | null }) => void) | undefined;
  mockSubscribeAuthFlow.mockImplementation((cb: (s: any) => void) => {
    listener = cb;
    return () => {};
  });
  return (state: { status: string; error: string | null }) => listener!(state);
}

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <AuthProvider>{children}</AuthProvider>
);

describe("AuthProvider", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    mockConsumeCallback.mockResolvedValue(false);
    mockSubscribeAuthFlow.mockImplementation(() => () => {});
  });

  describe("the `isResolvingAuth` third state", () => {
    it("is true on the very first frame, before anything has resolved", () => {
      // The bug in one assertion: with `isResolvingAuth` starting false, the
      // guard redirects on frame 1 and unmounts the OAuth flow.
      const { result } = renderHook(() => useAuth(), { wrapper });

      expect(result.current.isResolvingAuth).toBe(true);
      expect(result.current.isAuthenticated).toBe(false);
    });

    it("stays true while the launch deep link is still being consumed", async () => {
      let releaseCallback: ((consumed: boolean) => void) | undefined;
      mockConsumeCallback.mockImplementation(
        () =>
          new Promise<boolean>((resolve) => {
            releaseCallback = resolve;
          })
      );

      const { result } = renderHook(() => useAuth(), { wrapper });

      // Session restore finishes first, but the guard must still wait: a
      // cold-start OAuth callback still has a code to exchange.
      await waitFor(() => expect(mockAuth.getSession).toHaveBeenCalled());
      expect(result.current.isResolvingAuth).toBe(true);

      await act(async () => {
        releaseCallback?.(true);
      });
      await waitFor(() => expect(result.current.isResolvingAuth).toBe(false));
    });

    it("clears once both the session is read and the deep link is consumed", async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => expect(result.current.isResolvingAuth).toBe(false));
      expect(mockConsumeCallback).toHaveBeenCalled();
    });

    it("clears even when consuming the launch deep link throws", async () => {
      // The provider calls it in a `finally`, so a failure can never wedge the
      // guard on the loader forever.
      mockConsumeCallback.mockRejectedValue(new Error("boom"));

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => expect(result.current.isResolvingAuth).toBe(false));
    });

    it("clears even when getSession throws", async () => {
      mockAuth.getSession.mockRejectedValue(new Error("storage unavailable"));

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => expect(result.current.isResolvingAuth).toBe(false));
      expect(result.current.isAuthenticated).toBe(false);
    });
  });

  describe("session restore", () => {
    it("restores an existing session on mount", async () => {
      mockAuth.getSession.mockResolvedValue({
        data: { session: makeSession() },
        error: null,
      });

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => expect(result.current.isResolvingAuth).toBe(false));
      expect(result.current.isAuthenticated).toBe(true);
      expect(result.current.session?.user?.email).toBe("demo@munsi.app");
    });

    it("starts unauthenticated when no session is stored", async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => expect(result.current.isResolvingAuth).toBe(false));
      expect(result.current.isAuthenticated).toBe(false);
    });
  });

  describe("auth flow state", () => {
    it("is not authenticating at rest", async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => expect(result.current.isResolvingAuth).toBe(false));
      expect(result.current.isAuthenticating).toBe(false);
      expect(result.current.authError).toBeNull();
    });

    it.each(["opening-browser", "awaiting-callback", "exchanging"])(
      "reports isAuthenticating while the flow is %s",
      async (status) => {
        const publish = captureFlowListener();
        const { result } = renderHook(() => useAuth(), { wrapper });

        await act(async () => {
          publish({ status, error: null });
        });

        expect(result.current.isAuthenticating).toBe(true);
      }
    );

    it("stops reporting isAuthenticating once the flow errors", async () => {
      const publish = captureFlowListener();
      const { result } = renderHook(() => useAuth(), { wrapper });

      await act(async () => {
        publish({ status: "error", error: "Sign-in was cancelled." });
      });

      // Terminal, so the sign-in button is enabled again and retry is possible.
      expect(result.current.isAuthenticating).toBe(false);
      expect(result.current.authError).toBe("Sign-in was cancelled.");
    });

    it("clears the error when a new flow starts", async () => {
      const publish = captureFlowListener();
      const { result } = renderHook(() => useAuth(), { wrapper });

      await act(async () => {
        publish({ status: "error", error: "boom" });
      });
      expect(result.current.authError).toBe("boom");

      await act(async () => {
        publish({ status: "opening-browser", error: null });
      });
      expect(result.current.authError).toBeNull();
    });
  });

  describe("profile sync", () => {
    it("syncs the profile on SIGNED_IN for a brand-new user (seeds INR)", async () => {
      const fire = captureAuthListener();
      const { insert } = setupProfilesApi({ existing: null });

      renderHook(() => useAuth(), { wrapper });

      await act(async () => {
        await fire("SIGNED_IN", makeSession());
      });

      expect(insert).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "user-123",
          currency: "INR",
          full_name: "Demo User",
        })
      );
    });

    it("strips the avatar_url host into avatar_path for new profiles", async () => {
      const fire = captureAuthListener();
      const { insert } = setupProfilesApi({ existing: null });

      renderHook(() => useAuth(), { wrapper });

      await act(async () => {
        await fire("SIGNED_IN", makeSession());
      });

      expect(insert).toHaveBeenCalledWith(
        expect.objectContaining({
          avatar_path: "avatars/x.png",
        })
      );
    });

    it("does NOT clobber currency when the profile already exists", async () => {
      const fire = captureAuthListener();
      const { update, insert } = setupProfilesApi({
        existing: { id: "user-123", currency: "EUR" },
      });

      renderHook(() => useAuth(), { wrapper });

      await act(async () => {
        await fire("SIGNED_IN", makeSession());
      });

      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({ full_name: "Demo User" })
      );
      // currency must not be part of the update
      expect(update.mock.calls[0][0].currency).toBeUndefined();
      expect(insert).not.toHaveBeenCalled();
    });
  });

  it("signOut clears the session, calls supabase.auth.signOut and resets the flow", async () => {
    mockAuth.getSession.mockResolvedValue({
      data: { session: makeSession() },
      error: null,
    });

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));

    await act(async () => {
      await result.current.signOut();
    });

    expect(mockAuth.signOut).toHaveBeenCalled();
    expect(result.current.isAuthenticated).toBe(false);
    // A sign-out must never leave the sign-in button stuck disabled.
    expect(result.current.isAuthenticating).toBe(false);
  });
});
