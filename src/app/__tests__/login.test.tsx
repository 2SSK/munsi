/**
 * LoginScreen tests — the screen's contract with the auth flow.
 *
 * Deliberately *not* a test of the OAuth exchange itself. The flow is a
 * module-level singleton in `@/services/auth` and is covered directly in
 * `src/services/auth/__tests__/oauthFlow.test.ts`; this file only pins what
 * the screen promises the user:
 *
 *   - the button is disabled and says "Signing in…" while a flow is in flight
 *   - a flow failure becomes a visible message and leaves the button usable,
 *     so the user can retry
 *   - the screen owns no flow state of its own (no hooks beyond `useCallback`),
 *     which is what lets the exchange survive this screen being unmounted
 */

import React from "react";
import { render, fireEvent, waitFor, act } from "@testing-library/react-native";

jest.mock("@/services/supabase/client", () => {
  const getSession = jest.fn(async () => ({ data: { session: null }, error: null }));
  return {
    supabase: {
      auth: {
        getSession,
        onAuthStateChange: jest.fn(() => ({
          data: { subscription: { unsubscribe: jest.fn() } },
        })),
        signOut: jest.fn(async () => ({ error: null })),
      },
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

import LoginScreen from "../login";
import { AuthProvider } from "@/providers/AuthProvider";
import { signInWithGoogle, subscribeAuthFlow } from "@/services/auth";

const mockSignInWithGoogle = signInWithGoogle as jest.Mock;
const mockSubscribeAuthFlow = subscribeAuthFlow as jest.Mock;

/**
 * Render the screen inside the real AuthProvider, and expose a `publish` hook
 * for driving the flow state the way the singleton would.
 */
function renderScreen(): {
  publish: (state: { status: string; error: string | null }) => Promise<void>;
  view: ReturnType<typeof render>;
} {
  let listener: ((state: { status: string; error: string | null }) => void) | undefined;
  mockSubscribeAuthFlow.mockImplementation((cb: (s: unknown) => void) => {
    listener = cb as typeof listener;
    return () => {};
  });

  const view = render(
    <AuthProvider>
      <LoginScreen />
    </AuthProvider>
  );

  return {
    view,
    publish: async (state) => {
      await act(async () => {
        listener!(state);
      });
    },
  };
}

describe("LoginScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSignInWithGoogle.mockResolvedValue(undefined);
    mockSubscribeAuthFlow.mockImplementation(() => () => {});
  });

  it("renders the Google sign-in prompt", () => {
    const { view } = renderScreen();
    expect(view.getByText("Continue with Google")).toBeTruthy();
  });

  it("starts the flow when the button is pressed", async () => {
    const { view } = renderScreen();

    fireEvent.press(view.getByText("Continue with Google"));

    await waitFor(() => expect(mockSignInWithGoogle).toHaveBeenCalledTimes(1));
  });

  it("disables the button and shows progress while a flow is in flight", async () => {
    const { view, publish } = renderScreen();

    const button = view.getByRole("button");
    await publish({ status: "opening-browser", error: null });

    expect(view.getByText("Signing in…")).toBeTruthy();
    expect(button.props.accessibilityState).toMatchObject({ disabled: true, busy: true });
  });

  it("keeps the button disabled for every in-flight status, including `exchanging`", async () => {
    // The whole point of the AppState race fix: returning to the foreground
    // while the exchange runs must not look like a cancellation.
    const { view, publish } = renderScreen();

    await publish({ status: "awaiting-callback", error: null });
    expect(view.getByRole("button").props.accessibilityState).toMatchObject({ disabled: true });

    await publish({ status: "exchanging", error: null });
    expect(view.getByRole("button").props.accessibilityState).toMatchObject({ disabled: true });
    expect(view.getByText("Signing in…")).toBeTruthy();
  });

  it("shows a flow error and re-enables the button so the user can retry", async () => {
    const { view, publish } = renderScreen();

    await publish({ status: "exchanging", error: null });
    await publish({ status: "error", error: "Your sign-in expired. Please try again." });

    expect(view.getByText("Your sign-in expired. Please try again.")).toBeTruthy();
    expect(view.getByText("Continue with Google")).toBeTruthy();
    expect(view.getByRole("button").props.accessibilityState).toMatchObject({ disabled: false });

    fireEvent.press(view.getByText("Continue with Google"));
    await waitFor(() => expect(mockSignInWithGoogle).toHaveBeenCalledTimes(1));
  });

  it("clears a stale error when a new flow starts", async () => {
    const { view, publish } = renderScreen();

    await publish({ status: "error", error: "Sign-in was cancelled." });
    expect(view.getByText("Sign-in was cancelled.")).toBeTruthy();

    await publish({ status: "opening-browser", error: null });
    expect(view.queryByText("Sign-in was cancelled.")).toBeNull();
  });

  it("never surfaces a raw rejection from the flow", async () => {
    // The screen must not blow up if the flow rejects despite publishing state.
    mockSignInWithGoogle.mockRejectedValue(new Error("boom"));
    const { view } = renderScreen();

    fireEvent.press(view.getByText("Continue with Google"));

    await waitFor(() => expect(mockSignInWithGoogle).toHaveBeenCalled());
    expect(view.getByText("Continue with Google")).toBeTruthy();
  });
});
