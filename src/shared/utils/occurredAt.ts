/**
 * `occurred_at` ↔ calendar date, in the device's local time.
 *
 * `occurred_at` is a timestamptz (an absolute instant). Every list, stat and
 * statement buckets by the *local* calendar day, so the date key must be
 * derived from the instant in local time — never by slicing the UTC string
 * (an IST entry at 01:00 on the 1st is `…-30T19:30Z` in UTC).
 *
 * Writes accept either a full instant or a bare 'YYYY-MM-DD' (date-only
 * pickers); a bare key is stored as local noon so it stays on that day.
 *
 * @module shared/utils/occurredAt
 */

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const pad2 = (n: number): string => String(n).padStart(2, '0');

/** Local calendar date of an instant or date key, as 'YYYY-MM-DD'. */
export function localDateKey(value: string): string {
  if (DATE_KEY.test(value)) return value;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value.slice(0, 10);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** The moment to show/edit: a date key becomes local noon of that day. */
export function occurredDate(value: string): Date {
  if (DATE_KEY.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d, 12);
  }
  return new Date(value);
}

/**
 * Local midnight of the calendar day of an instant or date key. Use this —
 * never `new Date(key)`, which is UTC midnight — when comparing a
 * `Transaction.date` against local month/day boundaries.
 */
export function dayStart(value: string): Date {
  const [y, m, d] = localDateKey(value).split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Value to write to `occurred_at`: a full ISO instant. */
export function toOccurredAt(value: string): string {
  return DATE_KEY.test(value) ? occurredDate(value).toISOString() : value;
}
