/**
 * In-flight request de-duplication.
 *
 * `run(key, fn)` returns the pending promise when the same key is already in
 * flight, so a preload, a tab mount and a focus effect asking for the same
 * data at once cost one request. The key is released when the call settles.
 *
 * @module shared/utils/inflight
 */
export interface Inflight {
  run<T>(key: string, fn: () => Promise<T>): Promise<T>;
  has(key: string): boolean;
  /** Forget everything in flight (sign-out / reset); settling calls are ignored. */
  clear(): void;
}

export function createInflight(): Inflight {
  const pending = new Map<string, Promise<unknown>>();

  return {
    run<T>(key: string, fn: () => Promise<T>): Promise<T> {
      const existing = pending.get(key);
      if (existing) return existing as Promise<T>;
      // A synchronous throw becomes a rejection like any other failure.
      let started: Promise<T>;
      try {
        started = fn();
      } catch (error) {
        started = Promise.reject(error);
      }
      const promise = started.finally(() => {
        if (pending.get(key) === promise) pending.delete(key);
      });
      pending.set(key, promise);
      return promise;
    },
    has(key) {
      return pending.has(key);
    },
    clear() {
      pending.clear();
    },
  };
}
