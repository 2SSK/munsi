/**
 * Minimal WebCrypto for Hermes: `getRandomValues` and SHA-256 `subtle.digest`.
 *
 * supabase-js builds the PKCE verifier with `crypto.getRandomValues` (or
 * `Math.random` when `crypto` is undefined) and the challenge with
 * `crypto.subtle.digest` (or the weaker `plain` method). Hermes has neither,
 * so route both through expo-crypto's native implementations. Only fills
 * gaps: anything the runtime already provides is left untouched.
 *
 * @module services/supabase/webCryptoShim
 */
import {
  CryptoDigestAlgorithm,
  digest as expoDigest,
  getRandomValues as expoGetRandomValues,
} from 'expo-crypto';

type Digest = (algorithm: CryptoDigestAlgorithm, data: BufferSource) => Promise<ArrayBuffer>;
type RandomFill = <T extends ArrayBufferView>(array: T) => T;

export function installWebCryptoShim(
  target: { crypto?: Crypto } = globalThis as { crypto?: Crypto },
  digest: Digest = expoDigest,
  getRandomValues: RandomFill = expoGetRandomValues as unknown as RandomFill
): void {
  const crypto = (target.crypto ??= {} as Crypto);

  if (typeof crypto.getRandomValues !== 'function') {
    Object.defineProperty(crypto, 'getRandomValues', { value: getRandomValues, configurable: true });
  }

  if (!crypto.subtle?.digest) {
    const subtle = {
      digest: async (algorithm: AlgorithmIdentifier, data: BufferSource): Promise<ArrayBuffer> => {
        const name = typeof algorithm === 'string' ? algorithm : algorithm.name;
        if (name.toUpperCase() !== 'SHA-256') {
          throw new Error(`Only SHA-256 is supported, got ${name}`);
        }
        return digest(CryptoDigestAlgorithm.SHA256, data);
      },
    } as unknown as SubtleCrypto;
    Object.defineProperty(crypto, 'subtle', { value: subtle, configurable: true });
  }
}
