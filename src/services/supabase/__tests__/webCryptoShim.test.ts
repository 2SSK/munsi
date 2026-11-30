import { createHash } from 'crypto';
import { installWebCryptoShim } from '../webCryptoShim';

const fill = <T extends ArrayBufferView>(array: T): T => {
  new Uint8Array(array.buffer, array.byteOffset, array.byteLength).fill(7);
  return array;
};

const nodeSha256 = async (_algorithm: unknown, data: BufferSource): Promise<ArrayBuffer> => {
  const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array((data as ArrayBufferView).buffer);
  const out = createHash('sha256').update(bytes).digest();
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
};

describe('installWebCryptoShim', () => {
  it('adds crypto.subtle.digest when the runtime has none (Hermes)', async () => {
    const target: { crypto?: Crypto } = { crypto: { getRandomValues: jest.fn() } as unknown as Crypto };
    installWebCryptoShim(target, nodeSha256, fill);

    const hash = await target.crypto!.subtle.digest('SHA-256', new TextEncoder().encode('abc'));
    expect(Buffer.from(hash).toString('hex')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
  });

  it('creates crypto with secure random values when it is missing entirely', () => {
    // supabase-js falls back to Math.random for the PKCE verifier when
    // `crypto` is undefined, and calls crypto.getRandomValues when it exists.
    const target: { crypto?: Crypto } = {};
    installWebCryptoShim(target, nodeSha256, fill);
    expect(typeof target.crypto?.subtle.digest).toBe('function');
    expect(Array.from(target.crypto!.getRandomValues(new Uint8Array(3)))).toEqual([7, 7, 7]);
  });

  it('keeps an existing getRandomValues', () => {
    const own = jest.fn((a) => a);
    const target = { crypto: { getRandomValues: own } as unknown as Crypto };
    installWebCryptoShim(target, nodeSha256, fill);
    expect(target.crypto.getRandomValues).toBe(own);
  });

  it('leaves a native implementation alone', () => {
    const native = { digest: jest.fn() };
    const target = { crypto: { subtle: native, getRandomValues: jest.fn() } as unknown as Crypto };
    installWebCryptoShim(target, nodeSha256, fill);
    expect(target.crypto.subtle).toBe(native);
  });

  it('only supports SHA-256', async () => {
    const target: { crypto?: Crypto } = {};
    installWebCryptoShim(target, nodeSha256, fill);
    await expect(target.crypto!.subtle.digest('SHA-1', new Uint8Array())).rejects.toThrow(/SHA-256/);
  });
});
