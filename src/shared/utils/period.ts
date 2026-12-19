/**
 * Month / Year / All periods, and parties read from entry notes.
 *
 * A period keeps a month key ("YYYY-MM") in every mode, so switching between
 * Month and Year keeps your place. Date keys ("YYYY-MM-DD") compare as strings.
 *
 * @module shared/utils/period
 */

import { shiftMonthKey } from './monthPicker';

export type PeriodMode = 'month' | 'year' | 'all';

export interface Period {
  mode: PeriodMode;
  /** "YYYY-MM"; in Year mode only the year part matters. */
  month: string;
}

export function inPeriod(dateKey: string, { mode, month }: Period): boolean {
  if (mode === 'all') return true;
  return dateKey.startsWith(mode === 'year' ? month.slice(0, 4) : month);
}

export function shiftPeriod(period: Period, delta: number): Period {
  if (period.mode === 'all') return period;
  return { ...period, month: shiftMonthKey(period.month, period.mode === 'year' ? delta * 12 : delta) };
}

/** Whether stepping by `delta` is allowed; `max` is the last month that may be shown. */
export function canShiftPeriod(period: Period, delta: number, max?: string): boolean {
  if (period.mode === 'all') return false;
  if (delta < 0 || max === undefined) return true;
  return period.mode === 'year' ? period.month.slice(0, 4) < max.slice(0, 4) : period.month < max;
}

export interface PeriodBucket {
  /** "YYYY-MM" in Year mode, "YYYY" in All mode. */
  key: string;
  count: number;
  in: number;
  out: number;
}

/** Totals per month (Year mode) or per year (All mode), newest first. */
export function periodBuckets<T>(
  items: readonly T[],
  mode: 'year' | 'all',
  dateOf: (item: T) => string,
  amountsOf: (item: T) => [incoming: number, outgoing: number]
): PeriodBucket[] {
  const width = mode === 'year' ? 7 : 4;
  const buckets = new Map<string, PeriodBucket>();
  for (const item of items) {
    const key = dateOf(item).slice(0, width);
    const [incoming, outgoing] = amountsOf(item);
    const bucket = buckets.get(key) ?? { key, count: 0, in: 0, out: 0 };
    bucket.count += 1;
    bucket.in += incoming;
    bucket.out += outgoing;
    buckets.set(key, bucket);
  }
  return [...buckets.values()].sort((a, b) => b.key.localeCompare(a.key));
}

const PARTY_NOTE = /^\s*(?:paid\s+)?(?:to|from)\s+(.+?)\s*(?:\(.*)?$/i;

const titleCase = (text: string): string =>
  text
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/(^|[\s,.-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());

/** "to Sandeep Orano" → "Sandeep Orano". Notes not naming anyone return null. */
export function partyOf(note: string): string | null {
  const match = PARTY_NOTE.exec(note ?? '');
  if (!match) return null;
  const name = match[1].trim();
  return name ? titleCase(name) : null;
}

export interface PartyGroup<T> {
  /** null collects the notes that name nobody ("Other"). */
  name: string | null;
  count: number;
  given: number;
  received: number;
  items: T[];
}

/** Groups entries by the party named in their note, biggest money moved first, "Other" last. */
export function groupByParty<T>(
  items: readonly T[],
  noteOf: (item: T) => string,
  amountsOf: (item: T) => [given: number, received: number]
): PartyGroup<T>[] {
  const groups = new Map<string, PartyGroup<T>>();
  for (const item of items) {
    const name = partyOf(noteOf(item));
    const key = name ? name.toLowerCase() : '';
    const group = groups.get(key) ?? { name, count: 0, given: 0, received: 0, items: [] };
    const [given, received] = amountsOf(item);
    group.count += 1;
    group.given += given;
    group.received += received;
    group.items.push(item);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => {
    if ((a.name === null) !== (b.name === null)) return a.name === null ? 1 : -1;
    return b.given + b.received - (a.given + a.received);
  });
}
