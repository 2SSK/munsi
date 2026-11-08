import { createHash } from 'crypto';
import {
  ATTEMPTS_KEY,
  LEGACY_ATTEMPTS_KEY,
  LEGACY_PASSCODE_KEY,
  PASSCODE_ITERATIONS,
  PASSCODE_KEY,
  createPasscodeService,
  derivePasscodeHash,
  hashPasscodeV1,
  isValidPasscode,
  type KeyValueStorage,
  type PasscodeDeps,
} from '../passcodeService';
import { COOLDOWN_MS, MAX_ATTEMPTS } from '../cooldown';

const sha256 = async (data: Uint8Array): Promise<Uint8Array> =>
  new Uint8Array(createHash('sha256').update(data).digest());

/** Small count keeps the suite fast; the real count is covered separately. */
const TEST_ITERATIONS = 3;

function mapStorage(store: Map<string, string>): KeyValueStorage {
  return {
    getItem: async (k) => store.get(k) ?? null,
    setItem: async (k, v) => void store.set(k, v),
    removeItem: async (k) => void store.delete(k),
  };
}

function setup(start = 1_000_000, options: { withLegacy?: boolean } = {}) {
  const store = new Map<string, string>();
  const legacy = new Map<string, string>();
  let now = start;
  let saltCounter = 0;
  const deps: PasscodeDeps = {
    storage: mapStorage(store),
    legacyStorage: options.withLegacy ? mapStorage(legacy) : undefined,
    sha256,
    iterations: TEST_ITERATIONS,
    randomSalt: () => `salt${++saltCounter}`,
    now: () => now,
  };
  return {
    store,
    legacy,
    service: createPasscodeService(deps),
    advance: (ms: number) => {
      now += ms;
    },
  };
}

/** Reference implementation of the stretched hash, written independently with node:crypto. */
function referenceStretch(code: string, salt: string, iterations: number): string {
  const seed = Buffer.from(`munsi-passcode:v2:${salt}:${code}`, 'utf8');
  let h = createHash('sha256').update(seed).digest();
  for (let i = 1; i < iterations; i++) h = createHash('sha256').update(h).update(seed).digest();
  return h.toString('hex');
}

describe('isValidPasscode', () => {
  it.each(['1234', '12345', '123456'])('accepts %s', (code) => {
    expect(isValidPasscode(code)).toBe(true);
  });
  it.each(['', '123', '1234567', '12a4', ' 1234', '12.4'])('rejects %p', (code) => {
    expect(isValidPasscode(code)).toBe(false);
  });
});

describe('hashPasscodeV1 (legacy)', () => {
  it('is the single salted SHA-256 hex digest the v1 records used', async () => {
    const hash = await hashPasscodeV1('1234', 'abc', sha256);
    expect(hash).toBe(createHash('sha256').update('munsi-passcode:v1:abc:1234').digest('hex'));
  });
});

describe('derivePasscodeHash', () => {
  it('iterates SHA-256 over the previous digest and the salted seed', async () => {
    for (const iterations of [1, 2, 5]) {
      expect(await derivePasscodeHash('1234', 'abc', iterations, sha256)).toBe(
        referenceStretch('1234', 'abc', iterations),
      );
    }
  });

  it('depends on salt, code and iteration count', async () => {
    const base = await derivePasscodeHash('1234', 'abc', 4, sha256);
    expect(base).toMatch(/^[0-9a-f]{64}$/);
    expect(base).not.toBe(await derivePasscodeHash('1234', 'abd', 4, sha256));
    expect(base).not.toBe(await derivePasscodeHash('1235', 'abc', 4, sha256));
    expect(base).not.toBe(await derivePasscodeHash('1234', 'abc', 5, sha256));
  });

  it('uses the documented production iteration count', async () => {
    expect(PASSCODE_ITERATIONS).toBe(4_000);
    expect(await derivePasscodeHash('482913', 'salt', PASSCODE_ITERATIONS, sha256)).toBe(
      referenceStretch('482913', 'salt', PASSCODE_ITERATIONS),
    );
  });

  it('rejects a non-positive iteration count', async () => {
    await expect(derivePasscodeHash('1234', 'abc', 0, sha256)).rejects.toThrow();
  });
});

describe('passcodeService', () => {
  it('is disabled until a passcode is set', async () => {
    const { service } = setup();
    expect(await service.isPasscodeEnabled()).toBe(false);
    expect(await service.getPasscodeLength()).toBeNull();
  });

  it('uses secure-store-safe keys (alphanumerics, ".", "-", "_")', () => {
    expect(PASSCODE_KEY).toMatch(/^[\w.-]+$/);
    expect(ATTEMPTS_KEY).toMatch(/^[\w.-]+$/);
  });

  it('stores a stretched salted hash, never the raw code', async () => {
    const { service, store } = setup();
    await service.setPasscode('482913');
    const raw = store.get(PASSCODE_KEY)!;
    expect(raw).not.toContain('482913');
    const record = JSON.parse(raw);
    expect(record).toEqual({
      v: 2,
      kdf: 'sha256-iter',
      iterations: TEST_ITERATIONS,
      salt: 'salt1',
      hash: referenceStretch('482913', 'salt1', TEST_ITERATIONS),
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

describe('passcodeService legacy migration', () => {
  async function v1Record(code: string, salt: string): Promise<string> {
    return JSON.stringify({ v: 1, salt, hash: await hashPasscodeV1(code, salt, sha256), length: code.length });
  }

  it('moves a v1 record and attempt state out of legacy storage on first read', async () => {
    const { service, store, legacy } = setup(1_000_000, { withLegacy: true });
    legacy.set(LEGACY_PASSCODE_KEY, await v1Record('1234', 'old'));
    legacy.set(LEGACY_ATTEMPTS_KEY, JSON.stringify({ failed: 2, lockedUntil: null }));

    expect(await service.isPasscodeEnabled()).toBe(true);
    expect(await service.getPasscodeLength()).toBe(4);
    expect(legacy.size).toBe(0);
    expect(JSON.parse(store.get(PASSCODE_KEY)!).v).toBe(1);
    expect(JSON.parse(store.get(ATTEMPTS_KEY)!).failed).toBe(2);
    // the carried-over counter still counts
    expect(await service.verifyPasscode('0000')).toMatchObject({ reason: 'wrong', attemptsLeft: MAX_ATTEMPTS - 3 });
  });

  it('verifies a v1 hash, then rewrites it in the stretched format with a new salt', async () => {
    const { service, store, legacy } = setup(1_000_000, { withLegacy: true });
    legacy.set(LEGACY_PASSCODE_KEY, await v1Record('1234', 'old'));

    expect(await service.verifyPasscode('1234')).toEqual({ ok: true });
    const record = JSON.parse(store.get(PASSCODE_KEY)!);
    expect(record).toEqual({
      v: 2,
      kdf: 'sha256-iter',
      iterations: TEST_ITERATIONS,
      salt: 'salt1',
      hash: referenceStretch('1234', 'salt1', TEST_ITERATIONS),
      length: 4,
    });
    expect(legacy.size).toBe(0);
    expect(await service.verifyPasscode('1234')).toEqual({ ok: true });
  });

  it('does not upgrade a v1 record on a wrong code', async () => {
    const { service, store, legacy } = setup(1_000_000, { withLegacy: true });
    legacy.set(LEGACY_PASSCODE_KEY, await v1Record('1234', 'old'));
    expect(await service.verifyPasscode('9999')).toMatchObject({ ok: false, reason: 'wrong' });
    expect(JSON.parse(store.get(PASSCODE_KEY)!).v).toBe(1);
  });

  it('re-hashes a record made with fewer iterations than the current setting', async () => {
    const { service, store } = setup();
    store.set(
      PASSCODE_KEY,
      JSON.stringify({ v: 2, kdf: 'sha256-iter', iterations: 1, salt: 'x', hash: referenceStretch('1234', 'x', 1), length: 4 }),
    );
    expect(await service.verifyPasscode('1234')).toEqual({ ok: true });
    expect(JSON.parse(store.get(PASSCODE_KEY)!).iterations).toBe(TEST_ITERATIONS);
  });

  it('re-hashes a record made with more iterations than the current setting', async () => {
    const { service, store } = setup();
    store.set(
      PASSCODE_KEY,
      JSON.stringify({ v: 2, kdf: 'sha256-iter', iterations: 7, salt: 'x', hash: referenceStretch('1234', 'x', 7), length: 4 }),
    );
    expect(await service.verifyPasscode('1234')).toEqual({ ok: true });
    expect(JSON.parse(store.get(PASSCODE_KEY)!).iterations).toBe(TEST_ITERATIONS);
  });

  it('keeps an existing secure record over a stale legacy one', async () => {
    const { service, store, legacy } = setup(1_000_000, { withLegacy: true });
    await service.setPasscode('5555');
    const current = store.get(PASSCODE_KEY);
    legacy.set(LEGACY_PASSCODE_KEY, await v1Record('1234', 'old'));
    const fresh = createPasscodeService({
      storage: mapStorage(store),
      legacyStorage: mapStorage(legacy),
      sha256,
      iterations: TEST_ITERATIONS,
      randomSalt: () => 'z',
      now: () => 0,
    });
    expect(await fresh.verifyPasscode('5555')).toEqual({ ok: true });
    expect(store.get(PASSCODE_KEY)).toBe(current);
    expect(legacy.size).toBe(0);
  });

  it('migrates within the same storage when keys differ (web)', async () => {
    const store = new Map<string, string>();
    store.set(LEGACY_PASSCODE_KEY, await v1Record('1234', 'old'));
    const storage = mapStorage(store);
    const service = createPasscodeService({
      storage,
      legacyStorage: storage,
      sha256,
      iterations: TEST_ITERATIONS,
      randomSalt: () => 'n',
      now: () => 0,
    });
    expect(await service.verifyPasscode('1234')).toEqual({ ok: true });
    expect(store.has(LEGACY_PASSCODE_KEY)).toBe(false);
    expect(JSON.parse(store.get(PASSCODE_KEY)!).v).toBe(2);
  });

  it('clearPasscode also removes any legacy copies', async () => {
    const { service, store, legacy } = setup(1_000_000, { withLegacy: true });
    await service.isPasscodeEnabled();
    legacy.set(LEGACY_PASSCODE_KEY, 'late write');
    await service.clearPasscode();
    expect(store.size).toBe(0);
    expect(legacy.size).toBe(0);
  });

  it('retries the migration after a storage failure', async () => {
    const store = new Map<string, string>();
    const legacy = new Map<string, string>([[LEGACY_PASSCODE_KEY, await v1Record('1234', 'old')]]);
    let fail = true;
    const secure = mapStorage(store);
    const service = createPasscodeService({
      storage: {
        ...secure,
        setItem: async (k, v) => {
          if (fail) throw new Error('keystore unavailable');
          await secure.setItem(k, v);
        },
      },
      legacyStorage: mapStorage(legacy),
      sha256,
      iterations: TEST_ITERATIONS,
      randomSalt: () => 'r',
      now: () => 0,
    });
    await expect(service.isPasscodeEnabled()).rejects.toThrow('keystore unavailable');
    expect(legacy.has(LEGACY_PASSCODE_KEY)).toBe(true);
    fail = false;
    expect(await service.isPasscodeEnabled()).toBe(true);
    expect(legacy.size).toBe(0);
  });
});
