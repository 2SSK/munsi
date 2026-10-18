/**
 * App passcode: set / verify / clear, with a persisted wrong-attempt cooldown.
 *
 * Only a salted SHA-256 hash is stored, never the code itself.
 *
 * STORAGE — NOT SECURITY-GRADE: expo-secure-store is not installed, so the
 * record lives in AsyncStorage (plain app storage). A 4–6 digit code has at
 * most 1.1M values, so anyone who can read app storage could brute-force the
 * hash offline. This lock keeps casual eyes out of an unlocked phone; it is
 * not encryption. Move to expo-secure-store (Keychain/Keystore) in ROADMAP
 * Phase 5.7 — only `defaultDeps.storage` needs to change.
 *
 * @module features/security/passcodeService
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import {
  MAX_ATTEMPTS,
  cooldownRemaining,
  parseAttemptState,
  registerFailure,
  type AttemptState,
} from './cooldown';

export const PASSCODE_KEY = '@munsi_passcode';
export const ATTEMPTS_KEY = '@munsi_passcode_attempts';

export const PASSCODE_MIN_LENGTH = 4;
export const PASSCODE_MAX_LENGTH = 6;

interface PasscodeRecord {
  v: 1;
  salt: string;
  /** hex SHA-256 of `munsi-passcode:v1:{salt}:{code}` */
  hash: string;
  /** Digits in the code, so the lock screen can submit on the last digit. */
  length: number;
}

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
  storage: KeyValueStorage;
  /** hex SHA-256 of a UTF-8 string */
  digest: (text: string) => Promise<string>;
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

export function hashPasscode(
  code: string,
  salt: string,
  digest: PasscodeDeps['digest'],
): Promise<string> {
  return digest(`munsi-passcode:v1:${salt}:${code}`);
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
    const value = JSON.parse(raw) as Partial<PasscodeRecord>;
    if (
      value.v === 1 &&
      typeof value.salt === 'string' &&
      typeof value.hash === 'string' &&
      typeof value.length === 'number'
    ) {
      return value as PasscodeRecord;
    }
  } catch {
    // fall through: a corrupt record counts as no passcode
  }
  return null;
}

export function createPasscodeService(deps: PasscodeDeps): PasscodeService {
  const listeners = new Set<(enabled: boolean) => void>();
  const notify = (enabled: boolean): void => {
    for (const listener of listeners) listener(enabled);
  };

  const readRecord = async (): Promise<PasscodeRecord | null> =>
    parseRecord(await deps.storage.getItem(PASSCODE_KEY));
  const readAttempts = async (): Promise<AttemptState> =>
    parseAttemptState(await deps.storage.getItem(ATTEMPTS_KEY));
  const writeAttempts = (state: AttemptState): Promise<void> =>
    deps.storage.setItem(ATTEMPTS_KEY, JSON.stringify(state));

  return {
    async setPasscode(code) {
      if (!isValidPasscode(code)) {
        throw new Error(`Passcode must be ${PASSCODE_MIN_LENGTH}-${PASSCODE_MAX_LENGTH} digits`);
      }
      const salt = deps.randomSalt();
      const record: PasscodeRecord = {
        v: 1,
        salt,
        hash: await hashPasscode(code, salt, deps.digest),
        length: code.length,
      };
      await deps.storage.setItem(PASSCODE_KEY, JSON.stringify(record));
      await deps.storage.removeItem(ATTEMPTS_KEY);
      notify(true);
    },

    async verifyPasscode(code) {
      const record = await readRecord();
      if (!record) return { ok: false, reason: 'not-set' };

      const attempts = await readAttempts();
      const waiting = cooldownRemaining(attempts, deps.now());
      if (waiting > 0) return { ok: false, reason: 'cooldown', retryInMs: waiting };

      const hash = await hashPasscode(code, record.salt, deps.digest);
      if (constantTimeEqual(hash, record.hash)) {
        if (attempts.failed > 0 || attempts.lockedUntil !== null) {
          await deps.storage.removeItem(ATTEMPTS_KEY);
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

const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

const defaultDeps: PasscodeDeps = {
  storage: AsyncStorage,
  digest: (text) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text),
  randomSalt: () => toHex(Crypto.getRandomBytes(16)),
  now: () => Date.now(),
};

/** App-wide instance (AsyncStorage + expo-crypto). */
export const passcodeService: PasscodeService = createPasscodeService(defaultDeps);

export const setPasscode = (code: string): Promise<void> => passcodeService.setPasscode(code);
export const verifyPasscode = (code: string): Promise<VerifyResult> => passcodeService.verifyPasscode(code);
export const clearPasscode = (): Promise<void> => passcodeService.clearPasscode();
export const isPasscodeEnabled = (): Promise<boolean> => passcodeService.isPasscodeEnabled();
