/**
 * Dev-only launch timing.
 *
 * Logs one line per mark, e.g.
 *   [perf] personal:first-data +38ms (source=cache, rows=212)
 * where `+38ms` is measured from when this module was first evaluated (it is
 * imported at the top of the root layout, so ≈ JS bundle start) — the number
 * to compare between a cached launch and a network-only one. `rt=` is the raw
 * `performance.now()` (on React Native: ms since the JS runtime started).
 *
 * No-ops in production builds (`__DEV__` false). Each label logs once per JS
 * context; `resetPerfMarks()` re-arms them (tests / sign-out).
 *
 * @module shared/utils/perfMarks
 */

export type DataSource = 'cache' | 'network';

const now = (): number =>
  typeof globalThis.performance?.now === 'function' ? globalThis.performance.now() : Date.now();

const origin = now();
const marks = new Map<string, number>();
const sources = new Map<string, DataSource>();

const isDev = (): boolean => typeof __DEV__ !== 'undefined' && __DEV__;

/** ms since this module loaded (≈ app JS start). */
export function sinceStart(): number {
  return Math.round(now() - origin);
}

/** Record (and in dev, log) a mark once. Returns the elapsed ms. */
export function markPerf(label: string, meta: Record<string, string | number> = {}): number {
  const existing = marks.get(label);
  if (existing !== undefined) return existing;
  const elapsed = sinceStart();
  marks.set(label, elapsed);
  if (isDev()) {
    const details = Object.entries({ ...meta, rt: Math.round(now()) })
      .map(([k, v]) => `${k}=${v}`)
      .join(', ');
    console.log(`[perf] ${label} +${elapsed}ms (${details})`);
  }
  return elapsed;
}

/** Remember where a store's first data came from (set by the cache gate). */
export function notePerfSource(store: string, source: DataSource): void {
  if (!sources.has(store)) sources.set(store, source);
}

export function perfSource(store: string): DataSource {
  return sources.get(store) ?? 'network';
}

/** Snapshot of recorded marks (tests). */
export function getPerfMarks(): Record<string, number> {
  return Object.fromEntries(marks);
}

export function resetPerfMarks(): void {
  marks.clear();
  sources.clear();
}
