/**
 * AuthProvider Tests
 *
 * Covers session restore, profile sync on SIGNED_IN, and signOut. The
 * supabase client is mocked at the module boundary; the provider's real
 * auth wiring (OAuth redirect, deep link) stays untested by unit tests.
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

import { AuthProvider, useAuth } from "../AuthProvider";
import { supabase } from "@/services/supabase/client";

const mockAuth = supabase.auth as any;
const mockFrom = supabase.from as jest.Mock;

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

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <AuthProvider>{children}</AuthProvider>
);

describe("AuthProvider", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuth.getSession.mockResolvedValue({ data: { session: null }, error: null });
  });

  it("restores an existing session on mount", async () => {
    mockAuth.getSession.mockResolvedValue({
      data: { session: makeSession() },
      error: null,
    });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.session?.user?.email).toBe("demo@munsi.app");
  });

  it("starts unauthenticated when no session is stored", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isAuthenticated).toBe(false);
  });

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

  it("signOut clears the session and calls supabase.auth.signOut", async () => {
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
  });
});