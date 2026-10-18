import { createHash } from 'crypto';
import {
  ATTEMPTS_KEY,
  PASSCODE_KEY,
  createPasscodeService,
  hashPasscode,
  isValidPasscode,
  type PasscodeDeps,
} from '../passcodeService';
import { COOLDOWN_MS, MAX_ATTEMPTS } from '../cooldown';

const sha256 = async (text: string): Promise<string> =>
  createHash('sha256').update(text).digest('hex');

function setup(start = 1_000_000) {
  const store = new Map<string, string>();
  let now = start;
  let saltCounter = 0;
  const deps: PasscodeDeps = {
    storage: {
      getItem: async (k) => store.get(k) ?? null,
      setItem: async (k, v) => void store.set(k, v),
      removeItem: async (k) => void store.delete(k),
    },
    digest: sha256,
    randomSalt: () => `salt${++saltCounter}`,
    now: () => now,
  };
  return {
    store,
    service: createPasscodeService(deps),
    advance: (ms: number) => {
      now += ms;
    },
  };
}

describe('isValidPasscode', () => {
  it.each(['1234', '12345', '123456'])('accepts %s', (code) => {
    expect(isValidPasscode(code)).toBe(true);
  });
  it.each(['', '123', '1234567', '12a4', ' 1234', '12.4'])('rejects %p', (code) => {
    expect(isValidPasscode(code)).toBe(false);
  });
});

describe('hashPasscode', () => {
  it('is a salted SHA-256 hex digest', async () => {
    const hash = await hashPasscode('1234', 'abc', sha256);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toBe(await hashPasscode('1234', 'abd', sha256));
    expect(hash).toBe(await hashPasscode('1234', 'abc', sha256));
  });
});

describe('passcodeService', () => {
  it('is disabled until a passcode is set', async () => {
    const { service } = setup();
    expect(await service.isPasscodeEnabled()).toBe(false);
    expect(await service.getPasscodeLength()).toBeNull();
  });

  it('stores a salted hash, never the raw code', async () => {
    const { service, store } = setup();
    await service.setPasscode('482913');
    const raw = store.get(PASSCODE_KEY)!;
    expect(raw).not.toContain('482913');
    const record = JSON.parse(raw);
    expect(record).toEqual({
      v: 1,
      salt: 'salt1',
      hash: await hashPasscode('482913', 'salt1', sha256),
      length: 6,
    });
    expect(await service.isPasscodeEnabled()).toBe(true);
    expect(await service.getPasscodeLength()).toBe(6);
  });

  it('rejects malformed codes', async () => {
    const { service } = setup();
    await expect(service.setPasscode('12')).rejects.toThrow();
    expect(await service.isPasscodeEnabled()).toBe(false);
  });

  it('verifies the right code and rejects a wrong one', async () => {
    const { service } = setup();
    await service.setPasscode('1234');
    expect(await service.verifyPasscode('1234')).toEqual({ ok: true });
    expect(await service.verifyPasscode('4321')).toEqual({
      ok: false,
      reason: 'wrong',
      attemptsLeft: MAX_ATTEMPTS - 1,
    });
  });

  it('reports not-set when there is no passcode', async () => {
    const { service } = setup();
    expect(await service.verifyPasscode('1234')).toEqual({ ok: false, reason: 'not-set' });
  });

  it('locks for 30 s after 5 wrong codes, even for the right code, and persists it', async () => {
    const { service, store, advance } = setup();
    await service.setPasscode('1234');
    for (let i = 1; i < MAX_ATTEMPTS; i++) {
      expect(await service.verifyPasscode('0000')).toMatchObject({ reason: 'wrong', attemptsLeft: MAX_ATTEMPTS - i });
    }
    expect(await service.verifyPasscode('0000')).toEqual({ ok: false, reason: 'cooldown', retryInMs: COOLDOWN_MS });
    expect(JSON.parse(store.get(ATTEMPTS_KEY)!).lockedUntil).toBeGreaterThan(0);

    advance(10_000);
    expect(await service.verifyPasscode('1234')).toEqual({ ok: false, reason: 'cooldown', retryInMs: 20_000 });
    expect(await service.getCooldownRemaining()).toBe(20_000);

    advance(20_000);
    expect(await service.verifyPasscode('1234')).toEqual({ ok: true });
    expect(await service.getCooldownRemaining()).toBe(0);
  });

  it('a correct code resets the wrong-attempt counter', async () => {
    const { service } = setup();
    await service.setPasscode('1234');
    await service.verifyPasscode('0000');
    await service.verifyPasscode('0000');
    await service.verifyPasscode('1234');
    expect(await service.verifyPasscode('0000')).toMatchObject({ attemptsLeft: MAX_ATTEMPTS - 1 });
  });

  it('changing the passcode uses a new salt and invalidates the old code', async () => {
    const { service, store } = setup();
    await service.setPasscode('1234');
    await service.setPasscode('987654');
    expect(JSON.parse(store.get(PASSCODE_KEY)!).salt).toBe('salt2');
    expect(await service.verifyPasscode('1234')).toMatchObject({ ok: false, reason: 'wrong' });
    expect(await service.verifyPasscode('987654')).toEqual({ ok: true });
  });

  it('clearPasscode removes the hash and attempt state', async () => {
    const { service, store } = setup();
    await service.setPasscode('1234');
    await service.verifyPasscode('0000');
    await service.clearPasscode();
    expect(store.size).toBe(0);
    expect(await service.isPasscodeEnabled()).toBe(false);
  });

  it('treats a corrupt record as no passcode', async () => {
    const { service, store } = setup();
    store.set(PASSCODE_KEY, '{not json');
    expect(await service.isPasscodeEnabled()).toBe(false);
  });

  it('notifies subscribers on set and clear', async () => {
    const { service } = setup();
    const listener = jest.fn();
    const unsubscribe = service.subscribe(listener);
    await service.setPasscode('1234');
    await service.clearPasscode();
    unsubscribe();
    await service.setPasscode('1234');
    expect(listener.mock.calls).toEqual([[true], [false]]);
  });
});
