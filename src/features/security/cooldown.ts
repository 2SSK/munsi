/**
 * Wrong-passcode rate limit (pure): after MAX_ATTEMPTS wrong codes in a row,
 * further attempts are refused for COOLDOWN_MS. The state is persisted by
 * passcodeService so killing the app does not reset it.
 *
 * @module features/security/cooldown
 */

export const MAX_ATTEMPTS = 5;
export const COOLDOWN_MS = 30_000;

export interface AttemptState {
  /** Wrong attempts since the last success / cooldown. */
  failed: number;
  /** Epoch ms when the current cooldown ends, or null. */
  lockedUntil: number | null;
}

export const NO_ATTEMPTS: AttemptState = { failed: 0, lockedUntil: null };

/**
 * Milliseconds left in the cooldown (0 when none). Capped at COOLDOWN_MS so a
 * clock moved backwards cannot lock the user out for longer than one cooldown.
 */
export function cooldownRemaining(state: AttemptState, now: number): number {
  if (state.lockedUntil === null) return 0;
  return Math.min(Math.max(state.lockedUntil - now, 0), COOLDOWN_MS);
}

/** State after one more wrong attempt (unchanged while a cooldown runs). */
export function registerFailure(state: AttemptState, now: number): AttemptState {
  if (cooldownRemaining(state, now) > 0) return state;
  const failed = state.failed + 1;
  if (failed >= MAX_ATTEMPTS) return { failed: 0, lockedUntil: now + COOLDOWN_MS };
  return { failed, lockedUntil: null };
}

/** Parse a persisted value; anything malformed counts as no attempts. */
export function parseAttemptState(raw: string | null): AttemptState {
  if (!raw) return NO_ATTEMPTS;
  try {
    const value = JSON.parse(raw) as Partial<AttemptState>;
    const failed = typeof value.failed === 'number' && value.failed >= 0 ? value.failed : 0;
    const lockedUntil = typeof value.lockedUntil === 'number' ? value.lockedUntil : null;
    return { failed, lockedUntil };
  } catch {
    return NO_ATTEMPTS;
  }
}
