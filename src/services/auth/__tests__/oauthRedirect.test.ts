/**
 * OAuth redirect helper tests.
 *
 * The redirect URI is the one value that must be byte-identical between the
 * Supabase allow-list and what the app sends, so it is asserted literally.
 * The code extractor is the piece that has to cope with React Native's partial
 * `URL` polyfill, which only models `http(s)://` hosts and therefore cannot
 * parse `munsi://?code=…` at all.
 */

import {
  FALLBACK_APP_SCHEME,
  extractOAuthCode,
  getAppScheme,
  getOAuthRedirectUri,
  getWebRedirectUri,
} from "../oauthRedirect";

describe("getOAuthRedirectUri", () => {
  it("is exactly the bare scheme, with no path", () => {
    // Supabase compares `redirect_to` against the allow-list as an exact
    // string. The project allow-lists `munsi://`; anything with a path
    // appended is a different string and is rejected as `redirect_to not
    // allowed`. This assertion is the regression guard for that.
    expect(getOAuthRedirectUri()).toBe("munsi://");
  });

  it("never invents a callback path", () => {
    // Two slashes total — the scheme delimiter and nothing else.
    expect(getOAuthRedirectUri().split("/")).toHaveLength(3);
  });

  it("falls back to the app.json scheme when Constants is not populated", () => {
    // jest.setup.js mocks expo-constants without `scheme`, which is exactly the
    // runtime shape when the app config cannot be read.
    expect(getAppScheme()).toBe(FALLBACK_APP_SCHEME);
  });
});

describe("getWebRedirectUri", () => {
  it("is the origin when a location exists", () => {
    // jest-expo exposes a `window` without a `location`, which is the same
    // shape as an SSR/undefined-location environment.
    expect(getWebRedirectUri()).toBe(window.location?.origin ?? "");
  });

  it("is an empty string when there is no window at all", () => {
    const original = globalThis.window;
    // @ts-expect-error -- deliberately removing the global for this assertion
    delete globalThis.window;
    try {
      expect(getWebRedirectUri()).toBe("");
    } finally {
      globalThis.window = original;
    }
  });
});

describe("extractOAuthCode", () => {
  it("reads the code from the native callback deep link", () => {
    expect(extractOAuthCode("munsi://?code=abc-123")).toBe("abc-123");
  });

  it("reads the code from a deep link that still carries a path", () => {
    expect(extractOAuthCode("munsi://auth/callback?code=abc-123")).toBe("abc-123");
  });

  it("reads the code from a fragment", () => {
    expect(extractOAuthCode("munsi://#code=abc-123")).toBe("abc-123");
  });

  it("does not require a preceding path separator", () => {
    // Guards against a regex that only matches the first query parameter.
    expect(extractOAuthCode("munsi://?provider=google&code=abc-123")).toBe("abc-123");
  });

  it("percent-decodes the code", () => {
    expect(extractOAuthCode("munsi://?code=a%2Fb%2Bc")).toBe("a/b+c");
  });

  it("reads the code from a standard web redirect URL", () => {
    expect(extractOAuthCode("https://app.example.com/?code=abc-123")).toBe("abc-123");
  });

  it("returns null for a nullish url", () => {
    // `Linking.getInitialURL()` resolves null on a normal cold start.
    expect(extractOAuthCode(null)).toBeNull();
    expect(extractOAuthCode(undefined)).toBeNull();
    expect(extractOAuthCode("")).toBeNull();
  });

  it("returns null when the url carries no code", () => {
    expect(extractOAuthCode("munsi://")).toBeNull();
    expect(extractOAuthCode("munsi://?error=access_denied")).toBeNull();
  });

  it("returns null for an empty code parameter", () => {
    expect(extractOAuthCode("munsi://?code=")).toBeNull();
  });

  it("does not throw on malformed percent-encoding", () => {
    expect(extractOAuthCode("munsi://?code=%E0%A4%A")).toBe("%E0%A4%A");
  });
});
