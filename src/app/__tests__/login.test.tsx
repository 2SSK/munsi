/**
 * LoginScreen tests — PKCE exchange flow.
 *
 * Covers the critical Phase 2.4 path: tapping "Continue with Google" opens
 * the auth browser, the callback URL's auth code is exchanged for a session,
 * and failures surface a friendly error. The supabase client and expo
 * browser modules are mocked at the module boundary.
 */

import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react-native";

jest.mock("expo-web-browser", () => ({
  maybeCompleteAuthSession: jest.fn(),
  openAuthSessionAsync: jest.fn(),
}));

jest.mock("expo-auth-session", () => ({
  makeRedirectUri: jest.fn(() => "exp://192.168.1.5:8081/--/"),
}));

jest.mock("@/services/supabase/client", () => {
  return {
    supabase: {
      auth: {
        signInWithOAuth: jest.fn(),
        exchangeCodeForSession: jest.fn(),
      },
    },
    setupSupabaseAutoRefresh: jest.fn(() => () => {}),
  };
});

import LoginScreen from "../login";
import { supabase } from "@/services/supabase/client";
import * as WebBrowser from "expo-web-browser";

const mockAuth = supabase.auth as any;
const mockOpenAuth = WebBrowser.openAuthSessionAsync as jest.Mock;

describe("LoginScreen (real auth)", () => {
  beforeEach(() => jest.clearAllMocks());

  it("renders the Google sign-in prompt", () => {
    const { getByText } = render(<LoginScreen />);
    expect(getByText("Continue with Google")).toBeTruthy();
  });

  it("exchanges the PKCE code for a session after the browser returns", async () => {
    mockAuth.signInWithOAuth.mockResolvedValue({
      data: { url: "https://llkyvmrsadrwiawbfcyt.supabase.co/auth/v1/authorize?provider=google&code_challenge=abc" },
      error: null,
    });
    mockAuth.exchangeCodeForSession.mockResolvedValue({
      data: { session: { user: { id: "user-1" } } },
      error: null,
    });
    mockOpenAuth.mockResolvedValue({
      type: "success",
      url: "exp://192.168.1.5:8081/--/?code=auth-code-123",
    });

    const { getByText } = render(<LoginScreen />);
    fireEvent.press(getByText("Continue with Google"));

    await waitFor(() => {
      expect(mockAuth.signInWithOAuth).toHaveBeenCalledWith({
        provider: "google",
        options: {
          redirectTo: "exp://192.168.1.5:8081/--/",
          skipBrowserRedirect: true,
        },
      });
      expect(mockOpenAuth).toHaveBeenCalled();
      expect(mockAuth.exchangeCodeForSession).toHaveBeenCalledWith("auth-code-123");
    });
  });

  it("shows an error when the browser session is dismissed", async () => {
    mockAuth.signInWithOAuth.mockResolvedValue({
      data: { url: "https://llkyvmrsadrwiawbfcyt.supabase.co/auth/v1/authorize?provider=google" },
      error: null,
    });
    mockOpenAuth.mockResolvedValue({ type: "dismiss" });

    const { getByText } = render(<LoginScreen />);
    fireEvent.press(getByText("Continue with Google"));

    await waitFor(() => {
      expect(getByText("Sign-in was cancelled.")).toBeTruthy();
    });
    expect(mockAuth.exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it("shows an error when the callback URL has no auth code", async () => {
    mockAuth.signInWithOAuth.mockResolvedValue({
      data: { url: "https://llkyvmrsadrwiawbfcyt.supabase.co/auth/v1/authorize?provider=google" },
      error: null,
    });
    mockOpenAuth.mockResolvedValue({
      type: "success",
      url: "exp://192.168.1.5:8081/--/",
    });

    const { getByText } = render(<LoginScreen />);
    fireEvent.press(getByText("Continue with Google"));

    await waitFor(() => {
      expect(getByText("Sign-in failed: no auth code in the callback URL.")).toBeTruthy();
    });
    expect(mockAuth.exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it("surfaces the exchange error message", async () => {
    mockAuth.signInWithOAuth.mockResolvedValue({
      data: { url: "https://llkyvmrsadrwiawbfcyt.supabase.co/auth/v1/authorize?provider=google&code_challenge=abc" },
      error: null,
    });
    mockOpenAuth.mockResolvedValue({
      type: "success",
      url: "exp://192.168.1.5:8081/--/?code=auth-code-123",
    });
    mockAuth.exchangeCodeForSession.mockResolvedValue({
      data: { session: null },
      // Real gotrue-js returns an Error subclass (AuthApiError)
      error: Object.assign(new Error("PKCE code verifier mismatch"), {
        status: 400,
        code: "invalid_grant",
      }),
    });

    const { getByText } = render(<LoginScreen />);
    fireEvent.press(getByText("Continue with Google"));

    await waitFor(() => {
      expect(getByText("PKCE code verifier mismatch")).toBeTruthy();
    });
  });
});