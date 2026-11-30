/**
 * Ranged transaction loading + all-time account aggregates.
 *
 * Lists only need the months on screen, so the store keeps a contiguous
 * window of months `[loadedFrom, ∞)` instead of the whole history:
 *
 * - first load / revalidation: the head window (current month + previous 2);
 * - navigating back: the gap down to two months before the selected one;
 * - every fetched range replaces exactly the cached rows inside it
 *   (`mergeRange`), so server-side deletes/edits converge.
 *
 * Range boundaries are local midnights because `Transaction.date` is the
 * local calendar day of `occurred_at` (shared/utils/occurredAt): a row's
 * `date >= 'YYYY-MM-01'` exactly when `occurred_at >= monthStartIso`.
 *
 * Account balances need all-time data, which the window doesn't hold. They
 * come from `accountNet` — Σ signed amounts per account, served by the
 * `account_balance_deltas()` RPC (migration 018) — and are kept current by
 * applying each write's delta.
 *
 * @module features/personal/utils/transactionWindow
 */
import type { Account, Transaction } from '@/types';
import { occurredDate } from '@/shared/utils/occurredAt';

/** Months before the current one included in the head window. */
export const HEAD_WINDOW_EXTRA_MONTHS = 2;

/** `YYYY-MM` for a date in the local calendar. */
export function monthKeyOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/** Shift a `YYYY-MM` key by `delta` months. */
export function addMonths(key: string, delta: number): string {
  const [year, month] = key.split('-').map(Number);
  const index = year * 12 + (month - 1) + delta;
  const y = Math.floor(index / 12);
  const m = index - y * 12 + 1;
  return `${y}-${String(m).padStart(2, '0')}`;
}

/** First instant of a month in local time (see module note on boundaries). */
export function monthStartIso(key: string): string {
  const [year, month] = key.split('-').map(Number);
  return new Date(year, month - 1, 1).toISOString();
}

/** Oldest month of the head window for `now`. */
export function headWindowStart(now: Date = new Date()): string {
  return addMonths(monthKeyOf(now), -HEAD_WINDOW_EXTRA_MONTHS);
}

/**
 * The older range to fetch so `selected` and the month before it are loaded
 * (stats compare against the previous month), or null when already covered.
 * `to` is exclusive (= the current `loadedFrom`).
 */
export function rangeToLoadFor(
  selected: string,
  loadedFrom: string | null
): { from: string; to: string } | null {
  if (loadedFrom === null) return null;
  if (addMonths(selected, -1) >= loadedFrom) return null;
  return { from: addMonths(selected, -HEAD_WINDOW_EXTRA_MONTHS), to: loadedFrom };
}

const isOptimistic = (t: Transaction) => t.id.startsWith('temp_');

/** When it happened: the stored instant, or local noon of the day key. */
const momentOf = (t: Transaction): number =>
  (t.occurredAt ? Date.parse(t.occurredAt) : NaN) || occurredDate(t.date).getTime();

const byDateDesc = (a: Transaction, b: Transaction) => momentOf(b) - momentOf(a);

/**
 * Replace the cached rows inside `[from, to)` (to = null → open-ended) with
 * the fetched rows. Rows outside the range and optimistic rows are kept; a
 * fetched id always wins over a cached copy elsewhere. Result is newest first
 * by time (stable for equal instants).
 */
export function mergeRange(
  existing: ReadonlyArray<Transaction>,
  fetched: ReadonlyArray<Transaction>,
  from: string,
  to: string | null
): Transaction[] {
  const fromDay = `${from}-01`;
  const toDay = to ? `${to}-01` : null;
  const fetchedIds = new Set(fetched.map((t) => t.id));
  const inRange = (t: Transaction) => t.date >= fromDay && (toDay === null || t.date < toDay);

  const kept = existing.filter(
    (t) => !fetchedIds.has(t.id) && (isOptimistic(t) || !inRange(t))
  );
  const pending = kept.filter(isOptimistic);
  const settled = [...kept.filter((t) => !isOptimistic(t)), ...fetched].sort(byDateDesc);
  return [...pending, ...settled];
}

/**
 * Insert or replace one row (by id, or by `replaceId` for a temp → server
 * swap) at its newest-first position by time. Used by writes so they patch
 * the list instead of refetching it.
 */
export function upsertTransaction(
  list: ReadonlyArray<Transaction>,
  row: Transaction,
  replaceId: string = row.id
): Transaction[] {
  const rest = list.filter((t) => t.id !== replaceId && t.id !== row.id);
  const index = rest.findIndex((t) => !isOptimistic(t) && momentOf(t) <= momentOf(row));
  if (index === -1) return [...rest, row];
  return [...rest.slice(0, index), row, ...rest.slice(index)];
}

function roundMoney(value: number): number {
  return 0 + Math.round(value * 100) / 100;
}

/** Signed effect of one transaction on its account's balance. */
export function transactionNetDelta(
  t: Pick<Transaction, 'type' | 'amount' | 'transferDirection'>
): number {
  const incoming = t.type === 'income' || (t.type === 'transfer' && t.transferDirection === 'in');
  return incoming ? t.amount : -t.amount;
}

/** `net` with `delta` added to one account. */
export function applyNetDelta(
  net: Readonly<Record<string, number>>,
  accountId: string,
  delta: number
): Record<string, number> {
  if (!accountId || delta === 0) return { ...net };
  return { ...net, [accountId]: roundMoney((net[accountId] ?? 0) + delta) };
}

/**
 * `net` after a row changed from `before` to `after` (null = absent): the
 * single place writes and rollbacks adjust the all-time account aggregate.
 */
export function netAfterReplace(
  net: Readonly<Record<string, number>>,
  before: Transaction | null,
  after: Transaction | null
): Record<string, number> {
  let next: Record<string, number> = { ...net };
  if (before) next = applyNetDelta(next, before.accountId, -transactionNetDelta(before));
  if (after) next = applyNetDelta(next, after.accountId, transactionNetDelta(after));
  return next;
}

/** Row returned by `account_balance_deltas()` (numeric may arrive as string). */
export interface AccountNetRow {
  account_id: string;
  net: number | string;
}

export function accountNetFromRows(rows: ReadonlyArray<AccountNetRow>): Record<string, number> {
  const net: Record<string, number> = {};
  for (const row of rows) net[row.account_id] = roundMoney(Number(row.net));
  return net;
}

/** Light row for the client-side fallback when migration 018 isn't applied. */
export interface AccountLightRow {
  account_id: string;
  type: string;
  amount: number | string;
  metadata: { transfer_direction?: 'in' | 'out' } | null;
}

/** Same arithmetic as the RPC, computed on the client. */
export function computeAccountNet(rows: ReadonlyArray<AccountLightRow>): Record<string, number> {
  const net: Record<string, number> = {};
  for (const row of rows) {
    const delta = transactionNetDelta({
      type: row.type === 'income' || row.type === 'transfer' ? row.type : 'expense',
      amount: Number(row.amount),
      transferDirection: row.metadata?.transfer_direction ?? 'out',
    });
    net[row.account_id] = (net[row.account_id] ?? 0) + delta;
  }
  for (const id of Object.keys(net)) net[id] = roundMoney(net[id]);
  return net;
}

/** Live balance: opening balance + all-time net of the account's transactions. */
export function balanceFromNet(
  account: Pick<Account, 'id' | 'balance'>,
  net: Readonly<Record<string, number>>
): number {
  return roundMoney(account.balance + (net[account.id] ?? 0));
}
