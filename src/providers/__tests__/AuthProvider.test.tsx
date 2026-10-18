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

jest.mock("@/features/security/passcodeService", () => ({
  clearPasscode: jest.fn(async () => {}),
}));

import { AuthProvider, useAuth } from "../AuthProvider";
import { clearPasscode } from "@/features/security/passcodeService";
import { usePersonalStore } from "@/features/personal/stores/personalStore";
import { usePeopleStore } from "@/features/people/stores/peopleStore";
import { useBusinessStore } from "@/features/business/stores/businessStore";
import useCategoryStore from "@/features/categories/stores/useCategoryStore";
import { supabase } from "@/services/supabase/client";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { personalCache } from "@/features/personal/stores/personalStore";
import { peopleCache } from "@/features/people/stores/peopleStore";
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
 * `fire(event, session)` helper that invokes it.
 *
 * The callback only sets state — profile syncing is driven by an effect keyed
 * on the user id — so firing is synchronous. Wrap it in `act` and let `waitFor`
 * observe the resulting profile write. */
function captureAuthListener() {
  let listener: ((event: string, session: unknown) => unknown) | undefined;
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

    it("does not let a slow getSession() clobber a session that arrived first", async () => {
      // Real race: the mount-time `getSession()` read is issued before the
      // sign-in finishes, so it resolves with the pre-sign-in value (null).
      // Applying it blindly logged the user straight back out.
      let resolveGetSession: (v: unknown) => void = () => {};
      mockAuth.getSession.mockReturnValue(
        new Promise((resolve) => {
          resolveGetSession = resolve;
        })
      );
      const fire = captureAuthListener();
      setupProfilesApi({ existing: { id: "user-123", currency: "INR" } });

      const { result } = renderHook(() => useAuth(), { wrapper });

      // Sign-in lands while the restore read is still in flight.
      await act(async () => {
        fire("SIGNED_IN", makeSession());
      });
      expect(result.current.isAuthenticated).toBe(true);

      // Now the stale read lands, carrying the pre-sign-in `null`.
      await act(async () => {
        resolveGetSession({ data: { session: null }, error: null });
      });

      expect(result.current.session).not.toBeNull();
      expect(result.current.isAuthenticated).toBe(true);
    });

    it("releases the gate even if resolution never settles", async () => {
      // A promise that never resolves is indistinguishable from a slow start
      // until you put a bound on it. Without the timeout the loader is a
      // dead end: the user cannot sign in, sign out, or reach any screen.
      jest.useFakeTimers();
      try {
        mockAuth.getSession.mockReturnValue(new Promise(() => {}));
        mockConsumeCallback.mockReturnValue(new Promise(() => {}) as never);

        const { result } = renderHook(() => useAuth(), { wrapper });

        expect(result.current.isResolvingAuth).toBe(true);

        await act(async () => {
          jest.advanceTimersByTime(8000);
        });

        expect(result.current.isResolvingAuth).toBe(false);
      } finally {
        jest.useRealTimers();
      }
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
    it("returns from the auth event without awaiting the profile write", () => {
      // Regression guard for the deadlock that shipped: supabase-js dispatches
      // `onAuthStateChange` while holding its internal auth lock. Returning a
      // pending promise from this callback (i.e. `await`ing `syncProfile`)
      // holds that lock forever, which blocks the profile insert AND every
      // later `getSession()` — leaving the route guard on the loader with no
      // way forward. The callback must be synchronous.
      let listener: ((event: string, session: unknown) => unknown) | undefined;
      mockAuth.onAuthStateChange.mockImplementation((cb: any) => {
        listener = cb;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });
      setupProfilesApi({ existing: null });
      renderHook(() => useAuth(), { wrapper });

      const returned = listener!("SIGNED_IN", makeSession());

      expect(returned).toBeUndefined();
      expect(typeof (returned as unknown as Promise<unknown>)?.then).toBe(
        "undefined"
      );
    });

    it("syncs the profile from a RESTORED session, not just a fresh sign-in", async () => {
      // The real-world case that stayed broken: once a session is persisted,
      // `SIGNED_IN` never fires again, so keying the sync on that event left
      // these users with no profile row forever.
      mockAuth.getSession.mockResolvedValue({
        data: { session: makeSession() },
        error: null,
      });
      const { insert } = setupProfilesApi({ existing: null });

      renderHook(() => useAuth(), { wrapper });

      await waitFor(() => expect(insert).toHaveBeenCalled());
      expect(insert).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "user-123",
          currency: "INR",
          full_name: "Demo User",
        })
      );
    });

    it("syncs the profile on SIGNED_IN for a brand-new user (seeds INR)", async () => {
      const fire = captureAuthListener();
      const { insert } = setupProfilesApi({ existing: null });

      renderHook(() => useAuth(), { wrapper });

      await act(async () => {
        await fire("SIGNED_IN", makeSession());
      });

      await waitFor(() => expect(insert).toHaveBeenCalled());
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

      await waitFor(() => expect(insert).toHaveBeenCalled());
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

      await waitFor(() => expect(update).toHaveBeenCalled());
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

  describe("user data isolation", () => {
    function seedStores() {
      usePersonalStore.setState({ transactions: [{ id: "t1" } as any], accounts: [{ id: "a1" } as any] });
      usePeopleStore.setState({ people: [{ id: "p1" } as any] });
      useBusinessStore.setState({ businesses: [{ id: "b1" } as any] });
      useCategoryStore.setState({ categories: [{ id: "c1" } as any] });
    }
    function expectStoresEmpty() {
      expect(usePersonalStore.getState().transactions).toEqual([]);
      expect(usePersonalStore.getState().accounts).toEqual([]);
      expect(usePeopleStore.getState().people).toEqual([]);
      expect(useBusinessStore.getState().businesses).toEqual([]);
      expect(useCategoryStore.getState().categories).toEqual([]);
    }

    it("clears every user's in-memory data on sign-out", async () => {
      mockAuth.getSession.mockResolvedValue({ data: { session: makeSession() }, error: null });
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
      seedStores();

      await act(async () => {
        await result.current.signOut();
      });

      expectStoresEmpty();
    });

    it("clears the persisted store caches on sign-out (shared device)", async () => {
      mockAuth.getSession.mockResolvedValue({ data: { session: makeSession() }, error: null });
      await personalCache.writeNow("user-123", {
        transactions: [], accounts: [{ id: "a1" } as any], categories: [], accountNet: {}, loadedFrom: null,
      });
      await peopleCache.writeNow("user-123", { people: [], netByPerson: {}, personTransactions: {}, recentPersonIds: [] });
      await AsyncStorage.setItem("munsi:accounts-cache:v1", "{}");
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isAuthenticated).toBe(true));

      await act(async () => {
        await result.current.signOut();
      });

      await waitFor(async () => {
        const keys = await AsyncStorage.getAllKeys();
        expect(keys.filter((k) => k.startsWith("munsi:cache:"))).toEqual([]);
        expect(keys).not.toContain("munsi:accounts-cache:v1");
      });
    });

    it("on a direct account switch keeps only the incoming user's cache", async () => {
      const fire = captureAuthListener();
      mockAuth.getSession.mockResolvedValue({ data: { session: makeSession() }, error: null });
      await personalCache.writeNow("user-123", {
        transactions: [], accounts: [], categories: [], accountNet: {}, loadedFrom: null,
      });
      await personalCache.writeNow("user-456", {
        transactions: [], accounts: [{ id: "mine" } as any], categories: [], accountNet: {}, loadedFrom: null,
      });
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isAuthenticated).toBe(true));

      const other = makeSession();
      (other.user as any).id = "user-456";
      act(() => {
        fire("SIGNED_IN", other);
      });

      await waitFor(async () => {
        await expect(personalCache.read("user-123")).resolves.toBeNull();
      });
      await expect(personalCache.read("user-456")).resolves.toMatchObject({ accounts: [{ id: "mine" }] });
    });

    it("clears the app passcode so the next user isn't locked out", async () => {
      mockAuth.getSession.mockResolvedValue({ data: { session: makeSession() }, error: null });
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
      (clearPasscode as jest.Mock).mockClear();

      await act(async () => {
        await result.current.signOut();
      });

      expect(clearPasscode).toHaveBeenCalledTimes(1);
    });

    it("clears the previous user's data when a different user signs in", async () => {
      const fire = captureAuthListener();
      mockAuth.getSession.mockResolvedValue({ data: { session: makeSession() }, error: null });
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
      seedStores();

      const other = makeSession();
      (other.user as any).id = "user-456";
      act(() => {
        fire("SIGNED_IN", other);
      });

      await waitFor(() => expectStoresEmpty());
    });

    it("keeps data when the same user's session refreshes", async () => {
      const fire = captureAuthListener();
      mockAuth.getSession.mockResolvedValue({ data: { session: makeSession() }, error: null });
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
      seedStores();

      act(() => {
        fire("TOKEN_REFRESHED", makeSession());
      });

      expect(usePeopleStore.getState().people).toEqual([{ id: "p1" }]);
    });
  });
});
