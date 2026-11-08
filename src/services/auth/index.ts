/**
 * Client-side auth services.
 *
 * `oauthRedirect` — deterministic OAuth redirect URI + deep-link code parsing.
 * `oauthFlow`      — the module-level Google sign-in state machine (survives
 *                    navigation and screen unmounts).
 * `routeAccess`    — pure auth-aware redirect decisions for the router guard.
 */

export {
  FALLBACK_APP_SCHEME,
  extractOAuthCode,
  getAppScheme,
  getOAuthRedirectUri,
  getWebRedirectUri,
} from "./oauthRedirect";

export {
  IDLE_AUTH_FLOW_STATE,
  consumePendingOAuthCallback,
  describeAuthFlowError,
  getAuthFlowState,
  isAuthFlowInFlight,
  resetAuthFlow,
  signInWithGoogle,
  subscribeAuthFlow,
} from "./oauthFlow";
export type { AuthFlowState, AuthFlowStatus } from "./oauthFlow";

export { AUTH_AREA_SEGMENTS, isAuthAreaSegment, resolveAuthRedirect } from "./routeAccess";
export type { AuthRedirectInput, AuthRedirectTarget } from "./routeAccess";
