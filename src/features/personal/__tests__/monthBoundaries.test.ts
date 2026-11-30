/**
 * Month bucketing must use the local calendar day of `Transaction.date`.
 *
 * Regression: `new Date('2026-11-30')` is UTC midnight (05:30 in IST), which
 * is after a "last day of the month at local 00:00" bound, so every entry on
 * the last day of a month vanished from that month's list and totals. In
 * zones west of UTC the first day of the month went missing instead.
 */
import { execFileSync } from 'child_process';
import { renderHook } from '@testing-library/react-native';
import type { Transaction } from '@/types';
import { dayStart } from '@/shared/utils/occurredAt';
import { calculateMonthlyStats, groupTransactionsByMonth, filterByDateRange } from '../utils';
import { calculateMonthlyPnL } from '@/features/business/utils';
import type { BusinessTransaction } from '@/features/business/types';
import {
  usePersonalStore,
  useMonthlyTransactions,
  useMonthlyStats,
  useFilteredTransactions,
  useCategoryBreakdown,
} from '../stores/personalStore';

const txn = (id: string, date: string, amount = 10): Transaction => ({
  id,
  description: id,
  amount,
  type: 'expense',
  category: 'food',
  accountId: 'cash',
  account: 'Cash',
  date,
});

const firstDay = txn('first', '2026-11-01', 1);
const lastDay = txn('last', '2026-11-30', 2);
const nextMonth = txn('next', '2026-12-01', 4);
const all = [firstDay, lastDay, nextMonth];

describe('dayStart', () => {
  it('is local midnight of a date key', () => {
    const d = dayStart('2026-11-30');
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 10, 30, 0]);
  });

  it('is local midnight of the day an instant falls on', () => {
    const d = dayStart(new Date(2026, 10, 30, 23, 45).toISOString());
    expect([d.getMonth(), d.getDate(), d.getHours()]).toEqual([10, 30, 0]);
  });
});

describe('personal utils', () => {
  it('counts the first and last day of the month', () => {
    const stats = calculateMonthlyStats(all, new Date(2026, 10, 15));
    expect(stats.expenses).toBe(3);
  });

  it('groups the last day into its own month', () => {
    const groups = groupTransactionsByMonth(all);
    expect(groups.get('2026-11')?.map((t) => t.id)).toEqual(['first', 'last']);
  });

  it('filters an inclusive date-key range', () => {
    expect(filterByDateRange(all, '2026-11-01', '2026-11-30').map((t) => t.id)).toEqual(['first', 'last']);
  });
});

describe('personal store month views', () => {
  beforeEach(() => {
    usePersonalStore.getState().reset();
    usePersonalStore.setState({ transactions: all, selectedMonth: '2026-11' });
  });

  it('lists the last day of the selected month', () => {
    const { result } = renderHook(() => useMonthlyTransactions());
    expect(result.current.map((t) => t.id)).toEqual(['first', 'last']);
  });

  it('totals the last day of the selected month', () => {
    const { result } = renderHook(() => useMonthlyStats());
    expect(result.current.expenses).toBe(3);
  });

  it('keeps the last day in the filtered list', () => {
    const { result } = renderHook(() => useFilteredTransactions());
    expect(result.current.map((t) => t.id)).toEqual(['first', 'last']);
  });

  it('includes the last day in the category breakdown', () => {
    const { result } = renderHook(() => useCategoryBreakdown());
    expect(Object.values(result.current).reduce((a, b) => a + b, 0)).toBe(3);
  });
});

describe('hisaab monthly P&L', () => {
  const biz = (id: string, date: string, amount: number): BusinessTransaction => ({
    id,
    businessId: 'b1',
    description: id,
    amount,
    type: 'income',
    date,
    createdAt: date,
  });

  it('counts the first and last day of the month', () => {
    const pnl = calculateMonthlyPnL('b1', [biz('a', '2026-11-01', 1), biz('b', '2026-11-30', 2), biz('c', '2026-12-01', 4)], '2026-11');
    expect(pnl.income).toBe(3);
  });
});

describe('west of UTC', () => {
  // Jest pins TZ to Asia/Kolkata (east of UTC); run the same checks in a
  // negative offset, where the first day of a month used to drop out.
  it('keeps the first day of the month', () => {
    const script = `
      const { dayStart } = require('./src/shared/utils/occurredAt.ts');
      const d = dayStart('2026-11-01');
      process.stdout.write([d.getMonth(), d.getDate(), d.getHours()].join(','));
    `;
    const out = execFileSync(process.execPath, ['-r', 'sucrase/register/ts', '-e', script], {
      env: { ...process.env, TZ: 'America/Los_Angeles' },
      cwd: process.cwd(),
    }).toString();
    expect(out).toBe('10,1,0');
  });
});
