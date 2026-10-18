import {
  COOLDOWN_MS,
  MAX_ATTEMPTS,
  NO_ATTEMPTS,
  cooldownRemaining,
  registerFailure,
} from '../cooldown';

describe('passcode cooldown', () => {
  it('counts failures below the limit without locking', () => {
    let state = NO_ATTEMPTS;
    for (let i = 1; i < MAX_ATTEMPTS; i++) {
      state = registerFailure(state, 1_000);
      expect(state).toEqual({ failed: i, lockedUntil: null });
      expect(cooldownRemaining(state, 1_000)).toBe(0);
    }
  });

  it('locks for 30 s on the 5th wrong attempt and resets the counter', () => {
    let state = NO_ATTEMPTS;
    for (let i = 0; i < MAX_ATTEMPTS; i++) state = registerFailure(state, 10_000);
    expect(state).toEqual({ failed: 0, lockedUntil: 10_000 + COOLDOWN_MS });
    expect(cooldownRemaining(state, 10_000)).toBe(COOLDOWN_MS);
    expect(cooldownRemaining(state, 25_000)).toBe(15_000);
    expect(cooldownRemaining(state, 40_000)).toBe(0);
  });

  it('ignores failures during the cooldown', () => {
    const locked = { failed: 0, lockedUntil: 40_000 };
    expect(registerFailure(locked, 20_000)).toBe(locked);
  });

  it('allows a fresh set of attempts after the cooldown ends', () => {
    const expired = { failed: 0, lockedUntil: 40_000 };
    expect(registerFailure(expired, 41_000)).toEqual({ failed: 1, lockedUntil: null });
  });

  it('never reports more than one cooldown, even if the clock moved back', () => {
    const state = { failed: 0, lockedUntil: 1_000_000 };
    expect(cooldownRemaining(state, 0)).toBe(COOLDOWN_MS);
  });
});
