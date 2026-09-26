/**
 * OAuth redirect helpers.
 *
 * Two things the Google sign-in flow needs to be exactly right on a dev-client
 * / standalone Android build:
 *
 * 1. `extractOAuthCode` — pulling the PKCE `code` out of the deep link. React
 *    Native's `URL` is a *partial* whatwg-url polyfill (it only models
 *    `http(s)://` hosts), and Supabase may also return the code in the
 *    fragment, so the query string is scanned textually first and `URL` is only
 *    a fallback.
 *
 * 2. `getOAuthRedirectUri` — the `redirectTo` sent to Supabase. Supabase
 *    matches redirect URLs *exactly*, so the value has to be deterministic and
 *    identical in both places the app declares it (`app.json` → Android
 *    intent-filter, and the allow-list on the Supabase project). It is built
 *    from the app scheme instead of `makeRedirectUri()`, whose output changes
 *    between Expo Go, dev-client and standalone builds and would therefore
 *    silently point the browser at a URL that is not allow-listed.
 */

import Constants from "expo-constants";

/**
 * Used when the app config is not readable (tests, or a runtime where
 * `Constants.expoConfig` is not populated). Must match `expo.scheme` in
 * `app.json`, which is what generates the `munsi` intent-filter.
 */
export const FALLBACK_APP_SCHEME = "munsi";

/** Matches `?code=`, `#code=` or a bare `&code=` in any deep link or redirect. */
const CODE_PATTERN = /[?&#]code=([^&#]*)/;

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    // Malformed percent-encoding: use the raw value rather than throwing.
    return value;
  }
}

/**
 * Extract the PKCE authorization code from an OAuth callback URL.
 *
 * @param url Deep link (`munsi://?code=…`) or an auth-session
 *   result URL. Accepts `null`/`undefined` so callers can pass
 *   `Linking.getInitialURL()` straight through.
 * @returns The code, or `null` when the URL carries none.
 */
export function extractOAuthCode(url: string | null | undefined): string | null {
  if (!url) return null;

  const match = CODE_PATTERN.exec(url);
  if (match) {
    const code = safeDecode(match[1]);
    if (code.length > 0) return code;
  }

  // Fallback for standard (web) redirect URLs where the code may sit in the
  // query string of an origin we can parse properly.
  try {
    const value = new URL(url).searchParams.get("code");
    return value && value.length > 0 ? value : null;
  } catch {
    return null;
  }
}

/** The app's custom URL scheme, taken from `expo.scheme` in `app.json`. */
export function getAppScheme(): string {
  const scheme = Constants.expoConfig?.scheme;
  return typeof scheme === "string" && scheme.length > 0 ? scheme : FALLBACK_APP_SCHEME;
}

/**
 * The native OAuth redirect target, e.g. `munsi://`.
 *
 * Deliberately the bare scheme with **no path**. Three constraints force this:
 *
 * - Supabase compares `redirect_to` against the project's allow-list as an
 *   exact string. The project allow-lists `munsi://`; adding a path such as
 *   `munsi:///auth/callback` produces a *different* string and is rejected with
 *   `redirect_to not allowed` unless a matching glob is added server-side
 *   first. Staying on the exact allow-listed value cannot break the config
 *   that is already known to work.
 * - Android does not care about the path. The intent-filter that Expo
 *   generates from `expo.scheme` (see `app.json`) matches any URI with that
 *   scheme, so `munsi://?code=…` reaches `MainActivity` regardless.
 * - expo-web-browser's Android `openAuthSessionAsync` polyfill matches the
 *   redirect with a plain `url.startsWith(returnUrl)`, so the bare scheme is
 *   also the right value to hand it as the `returnUrl`.
 *
 * `makeRedirectUri()` is deliberately not used: it returns `exp://…` for
 * dev-client builds and `http://localhost:8081` on web, which would point the
 * browser at a URL that is not on the allow-list.
 */
export function getOAuthRedirectUri(): string {
  return `${getAppScheme()}://`;
}

/**
 * The web redirect target. Supabase returns here with `?code=…` and the
 * Supabase client consumes it via `detectSessionInUrl`, so the origin (not the
 * current pathname/query) is what must be allow-listed.
 *
 * Guarded rather than assumed: a bare `window` object (SSR, a test environment
 * without a location) must not turn a sign-in attempt into a TypeError.
 */
export function getWebRedirectUri(): string {
  if (typeof window === "undefined") return "";
  return window.location?.origin ?? "";
}
