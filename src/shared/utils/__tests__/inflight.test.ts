import { createInflight } from '../inflight';

describe('createInflight', () => {
  it('shares one promise between concurrent callers of the same key', async () => {
    const inflight = createInflight();
    const fn = jest.fn(async () => 42);
    const [a, b] = await Promise.all([inflight.run('k', fn), inflight.run('k', fn)]);
    expect(a).toBe(42);
    expect(b).toBe(42);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('runs again once the previous call settled', async () => {
    const inflight = createInflight();
    const fn = jest.fn(async () => 1);
    await inflight.run('k', fn);
    await inflight.run('k', fn);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('keeps keys independent', async () => {
    const inflight = createInflight();
    const fn = jest.fn(async () => 1);
    await Promise.all([inflight.run('a', fn), inflight.run('b', fn)]);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('releases the key after a rejection and propagates it to every caller', async () => {
    const inflight = createInflight();
    const failing = jest.fn(async () => {
      throw new Error('boom');
    });
    const results = await Promise.allSettled([inflight.run('k', failing), inflight.run('k', failing)]);
    expect(results.every((r) => r.status === 'rejected')).toBe(true);
    expect(failing).toHaveBeenCalledTimes(1);
    await expect(inflight.run('k', async () => 'ok')).resolves.toBe('ok');
  });

  it('clear() forgets in-flight work so the next call starts fresh', async () => {
    const inflight = createInflight();
    let release!: () => void;
    const slow = () => new Promise<string>((r) => (release = () => r('slow')));
    const first = inflight.run('k', slow);
    inflight.clear();
    const fresh = jest.fn(async () => 'fresh');
    await expect(inflight.run('k', fresh)).resolves.toBe('fresh');
    release();
    await expect(first).resolves.toBe('slow');
  });
});
