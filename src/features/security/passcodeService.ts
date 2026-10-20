/**
 * App passcode: set / verify / clear, with a persisted wrong-attempt cooldown.
 *
 * Only a stretched, salted hash is stored, never the code itself.
 *
 * STORAGE: native builds keep the record and the attempt counter in
 * expo-secure-store (iOS Keychain / Android Keystore-encrypted prefs,
 * `WHEN_UNLOCKED_THIS_DEVICE_ONLY`, so it is not in backups). Web has no
 * secure store and falls back to AsyncStorage (localStorage).
 *
 * HASH (record v2, kdf `sha256-iter`): h1 = SHA-256(seed),
 * hN = SHA-256(h(N-1) || seed) with seed = UTF-8 `munsi-passcode:v2:{salt}:{code}`,
 * PASSCODE_ITERATIONS (10,000) rounds through expo-crypto's native digest.
 * A 4-6 digit code has at most ~1.1M values, so stretching only raises the
 * offline brute-force cost (~10,000x vs. the old single hash); the secure
 * store is what keeps the hash out of reach. The iteration count is stored
 * per record, so it can be retuned: a record made with fewer rounds than
 * the current setting is re-hashed on the next successful unlock.
 * Budget: < ~300 ms per verify on a mid-range phone (each round is one
 * synchronous JSI call into the platform SHA-256; ~10-25 us per round).
 * `__DEV__` builds log the measured time.
 *
 * MIGRATION: v1 records (single salted SHA-256, in AsyncStorage under
 * `@munsi_passcode`) are moved into the secure store on first read and
 * rewritten as v2 after the next successful verify.
 *
 * @module features/security/passcodeService
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import {
  MAX_ATTEMPTS,
  cooldownRemaining,
  parseAttemptState,
  registerFailure,
  type AttemptState,
} from './cooldown';

/** Secure-store keys may only contain alphanumerics, ".", "-" and "_". */
export const PASSCODE_KEY = 'munsi.passcode';
export const ATTEMPTS_KEY = 'munsi.passcode_attempts';
/** Pre-secure-store AsyncStorage keys, migrated on first read. */
export const LEGACY_PASSCODE_KEY = '@munsi_passcode';
export const LEGACY_ATTEMPTS_KEY = '@munsi_passcode_attempts';

export const PASSCODE_MIN_LENGTH = 4;
export const PASSCODE_MAX_LENGTH = 6;

/** SHA-256 rounds for new records. See the module doc for the time budget. */
export const PASSCODE_ITERATIONS = 10_000;

/** Yield to the event loop every this many rounds so the UI can paint. */
const YIELD_EVERY = 2_000;

interface PasscodeRecordV1 {
  v: 1;
  salt: string;
  /** hex SHA-256 of `munsi-passcode:v1:{salt}:{code}` */
  hash: string;
  length: number;
}

interface PasscodeRecordV2 {
  v: 2;
  kdf: 'sha256-iter';
  iterations: number;
  salt: string;
  /** hex output of derivePasscodeHash */
  hash: string;
  /** Digits in the code, so the lock screen can submit on the last digit. */
  length: number;
}

type PasscodeRecord = PasscodeRecordV1 | PasscodeRecordV2;

export type VerifyResult =
  | { ok: true }
  | { ok: false; reason: 'wrong'; attemptsLeft: number }
  | { ok: false; reason: 'cooldown'; retryInMs: number }
  | { ok: false; reason: 'not-set' };

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface PasscodeDeps {
  /** Where the record and attempt counter live (secure store on native). */
  storage: KeyValueStorage;
  /** Where pre-v2 builds kept them (AsyncStorage); omitted = no migration. */
  legacyStorage?: KeyValueStorage;
  /** SHA-256 of raw bytes. */
  sha256: (data: Uint8Array<ArrayBuffer>) => Promise<Uint8Array<ArrayBuffer>>;
  /** Rounds for new records; defaults to PASSCODE_ITERATIONS. */
  iterations?: number;
  randomSalt: () => string;
  now: () => number;
}

export interface PasscodeService {
  setPasscode(code: string): Promise<void>;
  verifyPasscode(code: string): Promise<VerifyResult>;
  clearPasscode(): Promise<void>;
  isPasscodeEnabled(): Promise<boolean>;
  /** Digits in the stored code, or null when none is set. */
  getPasscodeLength(): Promise<number | null>;
  /** ms left in the wrong-attempt cooldown (0 when none). */
  getCooldownRemaining(): Promise<number>;
  /** Called with the new enabled state after set/clear. Returns unsubscribe. */
  subscribe(listener: (enabled: boolean) => void): () => void;
}

/** 4–6 ASCII digits. */
export function isValidPasscode(code: string): boolean {
  return /^\d{4,6}$/.test(code);
}

const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

const utf8 = (text: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(text);

const yieldToEventLoop = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** Legacy v1 hash: one salted SHA-256. Only used to verify old records. */
export async function hashPasscodeV1(
  code: string,
  salt: string,
  sha256: PasscodeDeps['sha256'],
): Promise<string> {
  return toHex(await sha256(utf8(`munsi-passcode:v1:${salt}:${code}`)));
}

/**
 * v2 stretched hash: h1 = SHA-256(seed), hN = SHA-256(h(N-1) || seed).
 * Re-feeding the seed every round keeps each round dependent on the code.
 */
export async function derivePasscodeHash(
  code: string,
  salt: string,
  iterations: number,
  sha256: PasscodeDeps['sha256'],
): Promise<string> {
  if (!Number.isInteger(iterations) || iterations < 1) {
    throw new Error(`Invalid passcode iteration count: ${iterations}`);
  }
  const seed = utf8(`munsi-passcode:v2:${salt}:${code}`);
  const block = new Uint8Array(32 + seed.length);
  block.set(seed, 32);
  let hash = await sha256(seed);
  for (let i = 1; i < iterations; i++) {
    block.set(hash, 0);
    hash = await sha256(block);
    if (i % YIELD_EVERY === 0) await yieldToEventLoop();
  }
  return toHex(hash);
}

/** Compare without an early exit on the first differing character. */
function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function parseRecord(raw: string | null): PasscodeRecord | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const r = value as Record<string, unknown>;
    const common = typeof r.salt === 'string' && typeof r.hash === 'string' && typeof r.length === 'number';
    if (!common) return null;
    if (r.v === 1) return value as PasscodeRecordV1;
    if (
      r.v === 2 &&
      r.kdf === 'sha256-iter' &&
      typeof r.iterations === 'number' &&
      Number.isInteger(r.iterations) &&
      r.iterations >= 1
    ) {
      return value as PasscodeRecordV2;
    }
  } catch {
    // fall through: a corrupt record counts as no passcode
  }
  return null;
}

export function createPasscodeService(deps: PasscodeDeps): PasscodeService {
  const iterations = deps.iterations ?? PASSCODE_ITERATIONS;
  const listeners = new Set<(enabled: boolean) => void>();
  const notify = (enabled: boolean): void => {
    for (const listener of listeners) listener(enabled);
  };

  /**
   * One-time move of the v1 AsyncStorage keys into `deps.storage`. An
   * existing secure record wins over a stale legacy one. Legacy keys are
   * deleted only after the copy succeeded; a failure is retried next call.
   */
  let migration: Promise<void> | null = null;
  const migrateLegacy = async (): Promise<void> => {
    const legacy = deps.legacyStorage;
    if (!legacy) return;
    const moves: [string, string][] = [
      [LEGACY_PASSCODE_KEY, PASSCODE_KEY],
      [LEGACY_ATTEMPTS_KEY, ATTEMPTS_KEY],
    ];
    for (const [from, to] of moves) {
      const value = await legacy.getItem(from);
      if (value === null) continue;
      if ((await deps.storage.getItem(to)) === null) await deps.storage.setItem(to, value);
      await legacy.removeItem(from);
    }
  };
  const ensureMigrated = (): Promise<void> => {
    migration ??= migrateLegacy().catch((err: unknown) => {
      migration = null;
      throw err;
    });
    return migration;
  };

  const readRecord = async (): Promise<PasscodeRecord | null> => {
    await ensureMigrated();
    return parseRecord(await deps.storage.getItem(PASSCODE_KEY));
  };
  const readAttempts = async (): Promise<AttemptState> => {
    await ensureMigrated();
    return parseAttemptState(await deps.storage.getItem(ATTEMPTS_KEY));
  };
  const writeAttempts = (state: AttemptState): Promise<void> =>
    deps.storage.setItem(ATTEMPTS_KEY, JSON.stringify(state));

  const writeRecord = async (code: string): Promise<void> => {
    const salt = deps.randomSalt();
    const record: PasscodeRecordV2 = {
      v: 2,
      kdf: 'sha256-iter',
      iterations,
      salt,
      hash: await derivePasscodeHash(code, salt, iterations, deps.sha256),
      length: code.length,
    };
    await deps.storage.setItem(PASSCODE_KEY, JSON.stringify(record));
  };

  const hashFor = async (record: PasscodeRecord, code: string): Promise<string> => {
    if (record.v === 1) return hashPasscodeV1(code, record.salt, deps.sha256);
    const started = Date.now();
    const hash = await derivePasscodeHash(code, record.salt, record.iterations, deps.sha256);
    if (typeof __DEV__ !== 'undefined' && __DEV__ && process.env.NODE_ENV !== 'test') {
      console.info(`[Security] Passcode hash: ${record.iterations} rounds in ${Date.now() - started} ms`);
    }
    return hash;
  };

  const needsRehash = (record: PasscodeRecord): boolean =>
    record.v === 1 || record.iterations < iterations;

  return {
    async setPasscode(code) {
      if (!isValidPasscode(code)) {
        throw new Error(`Passcode must be ${PASSCODE_MIN_LENGTH}-${PASSCODE_MAX_LENGTH} digits`);
      }
      await ensureMigrated();
      await writeRecord(code);
      await deps.storage.removeItem(ATTEMPTS_KEY);
      notify(true);
    },

    async verifyPasscode(code) {
      const record = await readRecord();
      if (!record) return { ok: false, reason: 'not-set' };

      const attempts = await readAttempts();
      const waiting = cooldownRemaining(attempts, deps.now());
      if (waiting > 0) return { ok: false, reason: 'cooldown', retryInMs: waiting };

      const hash = await hashFor(record, code);
      if (constantTimeEqual(hash, record.hash)) {
        if (attempts.failed > 0 || attempts.lockedUntil !== null) {
          await deps.storage.removeItem(ATTEMPTS_KEY);
        }
        if (needsRehash(record)) {
          // Best effort: the old record still verifies if this fails.
          await writeRecord(code).catch((err: unknown) =>
            console.error('[Security] Passcode re-hash failed:', err),
          );
        }
        return { ok: true };
      }

      const now = deps.now();
      const next = registerFailure(attempts, now);
      await writeAttempts(next);
      const retryInMs = cooldownRemaining(next, now);
      if (retryInMs > 0) return { ok: false, reason: 'cooldown', retryInMs };
      return { ok: false, reason: 'wrong', attemptsLeft: MAX_ATTEMPTS - next.failed };
    },

    async clearPasscode() {
      await deps.storage.removeItem(PASSCODE_KEY);
      await deps.storage.removeItem(ATTEMPTS_KEY);
      if (deps.legacyStorage) {
        await deps.legacyStorage.removeItem(LEGACY_PASSCODE_KEY);
        await deps.legacyStorage.removeItem(LEGACY_ATTEMPTS_KEY);
      }
      notify(false);
    },

    async isPasscodeEnabled() {
      return (await readRecord()) !== null;
    },

    async getPasscodeLength() {
      return (await readRecord())?.length ?? null;
    },

    async getCooldownRemaining() {
      return cooldownRemaining(await readAttempts(), deps.now());
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/**
 * Keychain / Keystore-backed storage. `THIS_DEVICE_ONLY` keeps the record out
 * of iCloud backups and device-to-device transfers.
 */
const SECURE_STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};
const secureStorage: KeyValueStorage = {
  getItem: (key) => SecureStore.getItemAsync(key, SECURE_STORE_OPTIONS),
  setItem: (key, value) => SecureStore.setItemAsync(key, value, SECURE_STORE_OPTIONS),
  removeItem: (key) => SecureStore.deleteItemAsync(key, SECURE_STORE_OPTIONS),
};

const defaultDeps: PasscodeDeps = {
  // expo-secure-store is native-only; web keeps using AsyncStorage (the new
  // keys differ from the legacy ones, so the migration still runs there).
  storage: Platform.OS === 'web' ? AsyncStorage : secureStorage,
  legacyStorage: AsyncStorage,
  // On native, Crypto.digest runs the platform SHA-256 synchronously over JSI
  // and returns an already-resolved promise; on web it uses SubtleCrypto.
  sha256: async (data) => new Uint8Array(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, data)),
  iterations: PASSCODE_ITERATIONS,
  randomSalt: () => toHex(Crypto.getRandomBytes(16)),
  now: () => Date.now(),
};

/** App-wide instance (secure store + expo-crypto). */
export const passcodeService: PasscodeService = createPasscodeService(defaultDeps);

export const setPasscode = (code: string): Promise<void> => passcodeService.setPasscode(code);
export const verifyPasscode = (code: string): Promise<VerifyResult> => passcodeService.verifyPasscode(code);
export const clearPasscode = (): Promise<void> => passcodeService.clearPasscode();
export const isPasscodeEnabled = (): Promise<boolean> => passcodeService.isPasscodeEnabled();
