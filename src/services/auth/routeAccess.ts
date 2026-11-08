/**
 * Auth-aware redirect decisions for the router guard.
 *
 * Kept as a pure function (rather than inline in `_layout.tsx`) so the "never
 * redirect while auth is still resolving" rule is unit-testable without
 * rendering NativeWind components — see AGENTS.md on the NativeWind v4 + Jest
 * `cssInterop` limitation.
 */

export type AuthRedirectTarget = "/login" | "/(tabs)" | null;

export interface AuthRedirectInput {
  /** The stored session has not been read, or a launch deep link is unconsumed. */
  isResolvingAuth: boolean;
  /** A sign-in is in flight (browser open, or code being exchanged). */
  isAuthenticating: boolean;
  isAuthenticated: boolean;
  /** expo-router `useSegments()` output. */
  segments: readonly string[];
}

/**
 * Route segments the user may sit on while unauthenticated: the sign-in
 * screen. Deliberately only `/login` — the OAuth callback has no dedicated
 * route (the redirect target is the bare `munsi://` scheme, see
 * `oauthRedirect.ts`), so nothing else belongs in the auth area.
 */
export const AUTH_AREA_SEGMENTS: ReadonlySet<string> = new Set(["login"]);

export function isAuthAreaSegment(segment: string | undefined): boolean {
  return segment !== undefined && AUTH_AREA_SEGMENTS.has(segment);
}

/**
 * Decide where (if anywhere) the router should send the user.
 *
 * The first two early returns are the bug fix: the guard used to redirect as
 * soon as `getSession()` resolved, which on the very first frames is "no
 * session" even when an OAuth callback is still being exchanged. That unmounted
 * the screen owning the deep-link listener and stranded the user on `/login`
 * with a sign-in that had visibly succeeded.
 *
 * The `segments.length === 0` branch handles the OAuth deep link itself. The
 * redirect target is the bare `munsi://` scheme, so the callback URL
 * (`munsi://?code=…`) carries an empty path: expo-router matches no route and
 * reports no segments, which would otherwise leave the user staring at its
 * "Unmatched Route" screen. Landing them on a real route also covers a cold
 * start straight from the callback.
 *
 * @returns The target route, or `null` to stay put.
 */
export function resolveAuthRedirect({
  isResolvingAuth,
  isAuthenticating,
  isAuthenticated,
  segments,
}: AuthRedirectInput): AuthRedirectTarget {
  // Never redirect before auth has resolved, and never while a sign-in is in
  // flight: either would unmount whatever still owns the code exchange.
  if (isResolvingAuth) return null;
  if (isAuthenticating) return null;

  // No segments == "not on a real route" (OAuth deep link / unmatched path).
  if (segments.length === 0) return isAuthenticated ? "/(tabs)" : "/login";

  const inAuthArea = isAuthAreaSegment(segments[0]);
  if (!isAuthenticated && !inAuthArea) return "/login";
  if (isAuthenticated && inAuthArea) return "/(tabs)";
  return null;
}
