/**
 * Statement periods — pure date-range helpers (Hisaab statement, khata PDF, Excel export).
 *
 * Periods are inclusive `YYYY-MM-DD` keys in local time, compared as text
 * against a transaction's date (first 10 chars), the same way the rest of the
 * app buckets entries. Weeks run Monday–Sunday (Indian convention).
 * Labels use date-fns month names in the UI language (`getDateLocale()`),
 * or in the locale passed in.
 *
 * @module shared/utils/periods
 */

import { format, type Locale } from 'date-fns';
import { getDateLocale } from '@/i18n';

export interface StatementPeriod {
  /** 'YYYY-MM-DD', inclusive */
  from: string;
  /** 'YYYY-MM-DD', inclusive */
  to: string;
  /** Human label, e.g. "October 2026", "13–19 Oct 2026". */
  label: string;
}


const pad2 = (n: number): string => String(n).padStart(2, '0');

/** Local calendar date as 'YYYY-MM-DD'. */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function parseKey(key: string): { y: number; m: number; d: number } {
  const [y, m, d] = key.split('-').map(Number);
  return { y, m, d };
}

function daysInMonth(y: number, m: number): number {
  // Day 0 of the next month is the last day of month `m` (1-based).
  return new Date(y, m, 0).getDate();
}

/** True when the range is exactly one whole calendar month. */
export function isCalendarMonth(period: Pick<StatementPeriod, 'from' | 'to'>): boolean {
  const a = parseKey(period.from);
  const b = parseKey(period.to);
  return a.y === b.y && a.m === b.m && a.d === 1 && b.d === daysInMonth(b.y, b.m);
}

/**
 * "October 2026" · "13 Oct 2026" · "13–19 Oct 2026" · "1 Sep – 15 Oct 2026"
 * · "28 Dec 2026 – 3 Jan 2027".
 */
export function periodLabel(from: string, to: string, locale: Locale = getDateLocale()): string {
  const a = parseKey(from);
  const b = parseKey(to);
  const start = new Date(a.y, a.m - 1, a.d);
  const end = new Date(b.y, b.m - 1, b.d);
  const fmt = (date: Date, pattern: string): string => format(date, pattern, { locale });
  if (isCalendarMonth({ from, to })) return fmt(start, 'MMMM yyyy');
  if (from === to) return fmt(start, 'd MMM yyyy');
  if (a.y === b.y && a.m === b.m) return `${fmt(start, 'd')}–${fmt(end, 'd MMM yyyy')}`;
  if (a.y === b.y) return `${fmt(start, 'd MMM')} – ${fmt(end, 'd MMM yyyy')}`;
  return `${fmt(start, 'd MMM yyyy')} – ${fmt(end, 'd MMM yyyy')}`;
}

function makePeriod(from: string, to: string): StatementPeriod {
  return { from, to, label: periodLabel(from, to) };
}

/** Whole calendar month for a 'YYYY-MM' key. */
export function monthPeriod(monthKey: string): StatementPeriod {
  const [y, m] = monthKey.split('-').map(Number);
  return makePeriod(`${y}-${pad2(m)}-01`, `${y}-${pad2(m)}-${pad2(daysInMonth(y, m))}`);
}

export function thisMonth(now: Date): StatementPeriod {
  return monthPeriod(`${now.getFullYear()}-${pad2(now.getMonth() + 1)}`);
}

export function lastMonth(now: Date): StatementPeriod {
  // Day 1 avoids 31 Mar → "31 Feb" → 3 Mar overflow.
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return monthPeriod(`${prev.getFullYear()}-${pad2(prev.getMonth() + 1)}`);
}

/** Monday–Sunday week containing `now`. */
export function thisWeek(now: Date): StatementPeriod {
  const offset = (now.getDay() + 6) % 7; // Mon=0 … Sun=6
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  return makePeriod(toDateKey(monday), toDateKey(sunday));
}

/** Custom inclusive range from two picked dates (time of day ignored). */
export function customPeriod(from: Date, to: Date): StatementPeriod {
  return makePeriod(toDateKey(from), toDateKey(to));
}
