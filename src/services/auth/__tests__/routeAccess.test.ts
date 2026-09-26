/**
 * Router-guard decision tests.
 *
 * These are the rules that decide whether the user gets bounced to `/login`.
 * The regression this file exists for: the guard used to redirect on the first
 * frame, which unmounted whatever owned the PKCE code exchange and left a
 * successful sign-in stranded on the login screen.
 */

import { isAuthAreaSegment, resolveAuthRedirect } from "../routeAccess";

const RESOLVED = { isResolvingAuth: false, isAuthenticating: false } as const;

describe("isAuthAreaSegment", () => {
  it("recognises the sign-in route", () => {
    expect(isAuthAreaSegment("login")).toBe(true);
  });

  it("does not treat ordinary app routes as the auth area", () => {
    expect(isAuthAreaSegment("(tabs)")).toBe(false);
    expect(isAuthAreaSegment("stats")).toBe(false);
    expect(isAuthAreaSegment(undefined)).toBe(false);
  });
});

describe("resolveAuthRedirect", () => {
  describe("while auth is still resolving", () => {
    it("does not redirect an unauthenticated user on the first frame", () => {
      // The exact bug: getSession() has resolved "no session" but a cold-start
      // OAuth callback may still be waiting to be exchanged.
      expect(
        resolveAuthRedirect({
          ...RESOLVED,
          isResolvingAuth: true,
          isAuthenticated: false,
          segments: ["(tabs)"],
        })
      ).toBeNull();
    });

    it("does not redirect even when not on a route at all", () => {
      expect(
        resolveAuthRedirect({
          ...RESOLVED,
          isResolvingAuth: true,
          isAuthenticated: false,
          segments: [],
        })
      ).toBeNull();
    });
  });

  describe("while a sign-in is in flight", () => {
    it("does not redirect away from the exchange", () => {
      expect(
        resolveAuthRedirect({
          ...RESOLVED,
          isAuthenticating: true,
          isAuthenticated: false,
          segments: ["(tabs)"],
        })
      ).toBeNull();
    });
  });

  describe("once auth has resolved", () => {
    it("sends an unauthenticated user away from the app to /login", () => {
      expect(
        resolveAuthRedirect({
          ...RESOLVED,
          isAuthenticated: false,
          segments: ["(tabs)"],
        })
      ).toBe("/login");
    });

    it("leaves an unauthenticated user on /login", () => {
      expect(
        resolveAuthRedirect({
          ...RESOLVED,
          isAuthenticated: false,
          segments: ["login"],
        })
      ).toBeNull();
    });

    it("sends an authenticated user away from /login", () => {
      expect(
        resolveAuthRedirect({
          ...RESOLVED,
          isAuthenticated: true,
          segments: ["login"],
        })
      ).toBe("/(tabs)");
    });

    it("leaves an authenticated user on an app route", () => {
      expect(
        resolveAuthRedirect({
          ...RESOLVED,
          isAuthenticated: true,
          segments: ["(tabs)"],
        })
      ).toBeNull();
    });
  });

  describe("on the OAuth deep link (no path, so no route matches)", () => {
    // The redirect target is the bare `munsi://` scheme, so the callback URL
    // carries an empty path and expo-router reports no segments. Without a
    // decision here the user sits on the "Unmatched Route" screen.
    it("lands an authenticated user on the tabs", () => {
      expect(
        resolveAuthRedirect({
          ...RESOLVED,
          isAuthenticated: true,
          segments: [],
        })
      ).toBe("/(tabs)");
    });

    it("lands an unauthenticated user on /login", () => {
      expect(
        resolveAuthRedirect({
          ...RESOLVED,
          isAuthenticated: false,
          segments: [],
        })
      ).toBe("/login");
    });
  });
});
