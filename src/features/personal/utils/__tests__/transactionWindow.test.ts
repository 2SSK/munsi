/**
 * Ranged transaction loading: month keys, the head window, the gap to load
 * when the user navigates back, and merging a fetched range into the cache.
 */
import type { Transaction } from '@/types';
import {
  addMonths,
  monthKeyOf,
  monthStartIso,
  headWindowStart,
  rangeToLoadFor,
  mergeRange,
  transactionNetDelta,
  applyNetDelta,
  computeAccountNet,
  accountNetFromRows,
  balanceFromNet,
  upsertTransaction,
  netAfterReplace,
} from '../transactionWindow';

const tx = (id: string, date: string, extra: Partial<Transaction> = {}): Transaction => ({
  id,
  date,
  amount: 10,
  type: 'expense',
  category: 'c',
  description: '',
  accountId: 'a1',
  account: 'Cash',
  ...extra,
});

describe('month keys', () => {
  it('formats a date as YYYY-MM (local calendar)', () => {
    expect(monthKeyOf(new Date(2026, 0, 31))).toBe('2026-01');
  });

  it('adds and subtracts months across year boundaries', () => {
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addMonths('2026-01', -14)).toBe('2024-11');
    expect(addMonths('2025-12', 1)).toBe('2026-01');
  });

  it('starts a month at UTC midnight, matching Transaction.date (occurred_at UTC slice)', () => {
    expect(monthStartIso('2026-03')).toBe(new Date(2026, 2, 1).toISOString());
  });

  it('head window = current month plus the previous two', () => {
    expect(headWindowStart(new Date(2026, 1, 17))).toBe('2025-12');
  });
});

describe('rangeToLoadFor', () => {
  it('returns nothing before the first load (the head window covers it)', () => {
    expect(rangeToLoadFor('2026-02', null)).toBeNull();
  });

  it('returns nothing while the month and the one before it are loaded', () => {
    expect(rangeToLoadFor('2026-01', '2025-12')).toBeNull();
    expect(rangeToLoadFor('2026-02', '2025-12')).toBeNull();
  });

  it('loads the gap back to two months before the selected one', () => {
    expect(rangeToLoadFor('2025-12', '2025-12')).toEqual({ from: '2025-10', to: '2025-12' });
    expect(rangeToLoadFor('2025-06', '2025-12')).toEqual({ from: '2025-04', to: '2025-12' });
  });
});

describe('mergeRange', () => {
  const existing = [
    tx('new', '2026-02-10'),
    tx('mid', '2026-01-05'),
    tx('old', '2025-11-30'),
  ];

  it('replaces exactly the rows inside the fetched range (open-ended head)', () => {
    const fetched = [tx('new2', '2026-02-12'), tx('mid', '2026-01-05', { amount: 99 })];
    const merged = mergeRange(existing, fetched, '2026-01', null);
    expect(merged.map((t) => t.id)).toEqual(['new2', 'mid', 'old']);
    expect(merged.find((t) => t.id === 'mid')?.amount).toBe(99);
  });

  it('drops a row deleted on the server inside the range, keeps rows outside it', () => {
    const merged = mergeRange(existing, [], '2026-01', '2026-02');
    expect(merged.map((t) => t.id)).toEqual(['new', 'old']);
  });

  it('prepends an older page in date order', () => {
    const merged = mergeRange(existing, [tx('older', '2025-10-03')], '2025-10', '2025-11');
    expect(merged.map((t) => t.id)).toEqual(['new', 'mid', 'old', 'older']);
  });

  it('keeps optimistic (temp_) rows the server does not know yet', () => {
    const withTemp = [tx('temp_1', '2026-02-15'), ...existing];
    const merged = mergeRange(withTemp, [tx('new', '2026-02-10')], '2026-01', null);
    expect(merged.map((t) => t.id)).toEqual(['temp_1', 'new', 'old']);
  });

  it('de-duplicates by id when a row moved into the range', () => {
    const merged = mergeRange(existing, [tx('old', '2026-02-01')], '2026-02', null);
    expect(merged.filter((t) => t.id === 'old')).toHaveLength(1);
    expect(merged.map((t) => t.id)).toEqual(['old', 'mid']);
  });
});

describe('account net aggregates', () => {
  it('signs a transaction for its account', () => {
    expect(transactionNetDelta(tx('i', '2026-01-01', { type: 'income', amount: 5 }))).toBe(5);
    expect(transactionNetDelta(tx('e', '2026-01-01', { amount: 5 }))).toBe(-5);
    expect(
      transactionNetDelta(tx('ti', '2026-01-01', { type: 'transfer', transferDirection: 'in', amount: 7 }))
    ).toBe(7);
    expect(
      transactionNetDelta(tx('to', '2026-01-01', { type: 'transfer', transferDirection: 'out', amount: 7 }))
    ).toBe(-7);
  });

  it('applies a delta to one account, rounding money', () => {
    expect(applyNetDelta({ a1: 0.1 }, 'a1', 0.2)).toEqual({ a1: 0.3 });
    expect(applyNetDelta({}, 'a2', -3)).toEqual({ a2: -3 });
  });

  it('maps RPC rows (numeric arrives as string or number) onto a net map', () => {
    expect(
      accountNetFromRows([
        { account_id: 'a1', net: '125.50' },
        { account_id: 'a2', net: -20 },
      ])
    ).toEqual({ a1: 125.5, a2: -20 });
  });

  it('computes the net client-side from light rows (RPC fallback)', () => {
    expect(
      computeAccountNet([
        { account_id: 'a1', type: 'income', amount: 100, metadata: null },
        { account_id: 'a1', type: 'expense', amount: '30.25', metadata: {} },
        { account_id: 'a1', type: 'transfer', amount: 10, metadata: { transfer_direction: 'out' } },
        { account_id: 'a2', type: 'transfer', amount: 10, metadata: { transfer_direction: 'in' } },
        { account_id: 'a2', type: 'transfer', amount: 4, metadata: null }, // legacy: no direction = out
      ])
    ).toEqual({ a1: 59.75, a2: 6 });
  });

  it('balance = opening balance + all-time net', () => {
    expect(balanceFromNet({ id: 'a1', balance: 500 }, { a1: -120.4 })).toBe(379.6);
    expect(balanceFromNet({ id: 'a3', balance: 50 }, { a1: 1 })).toBe(50);
  });
});

describe('upsertTransaction (write patches instead of list refetches)', () => {
  const list = [tx('a', '2026-02-10'), tx('b', '2026-02-01'), tx('c', '2026-01-20')];

  it('inserts a new row at the top of its day, keeping newest-first order', () => {
    expect(upsertTransaction(list, tx('n', '2026-02-01')).map((t) => t.id)).toEqual(['a', 'n', 'b', 'c']);
    expect(upsertTransaction(list, tx('old', '2025-12-31')).map((t) => t.id)).toEqual(['a', 'b', 'c', 'old']);
  });

  it('replaces an existing row (by id) and re-positions it when its date moved', () => {
    const moved = upsertTransaction(list, tx('c', '2026-02-11', { amount: 1 }));
    expect(moved.map((t) => t.id)).toEqual(['c', 'a', 'b']);
    expect(moved[0].amount).toBe(1);
  });

  it('can swap a temp row for the server row', () => {
    const withTemp = [tx('temp_1', '2026-02-05'), ...list];
    const next = upsertTransaction(withTemp, tx('real', '2026-02-05'), 'temp_1');
    expect(next.map((t) => t.id)).toEqual(['a', 'real', 'b', 'c']);
  });
});

describe('netAfterReplace', () => {
  const before = tx('x', '2026-02-01', { amount: 40, accountId: 'a1' }); // expense: -40 on a1
  const after = tx('x', '2026-02-01', { amount: 25, type: 'income', accountId: 'a2' }); // +25 on a2

  it('applies a create (null → row)', () => {
    expect(netAfterReplace({ a1: 100 }, null, before)).toEqual({ a1: 60 });
  });

  it('applies a delete (row → null)', () => {
    expect(netAfterReplace({ a1: 60 }, before, null)).toEqual({ a1: 100 });
  });

  it('applies an edit that moves the row to another account and flips its type', () => {
    expect(netAfterReplace({ a1: 60, a2: 0 }, before, after)).toEqual({ a1: 100, a2: 25 });
  });

  it('is a no-op for identical rows', () => {
    expect(netAfterReplace({ a1: 60 }, before, before)).toEqual({ a1: 60 });
  });
});

describe('ordering within a day (by time, not by last write)', () => {
  const at = (id: string, hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return tx(id, '2026-11-30', { occurredAt: new Date(2026, 10, 30, h, m).toISOString() });
  };

  it('places an edited earlier entry below a later one', () => {
    const list = [at('late', '09:49'), at('early', '09:47')];
    const edited = { ...at('early', '09:47'), description: 'note' };
    expect(upsertTransaction(list, edited).map((t) => t.id)).toEqual(['late', 'early']);
  });

  it('sorts a fetched range newest first by time', () => {
    const merged = mergeRange([], [at('a', '08:00'), at('c', '21:15'), at('b', '12:30')], '2026-11', null);
    expect(merged.map((t) => t.id)).toEqual(['c', 'b', 'a']);
  });

  it('compares server offsets and Z instants by value', () => {
    const z = tx('z', '2026-11-30', { occurredAt: '2026-11-30T04:20:00.000Z' });
    const plus = tx('plus', '2026-11-30', { occurredAt: '2026-11-30T04:10:00+00:00' });
    expect(mergeRange([], [plus, z], '2026-11', null).map((t) => t.id)).toEqual(['z', 'plus']);
  });
});
