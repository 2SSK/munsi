import { canShiftPeriod, groupByParty, inPeriod, partyOf, periodBuckets, shiftPeriod, type Period } from '../period';

const m = (month: string): Period => ({ mode: 'month', month });

describe('period', () => {
  it('matches dates by month, year or all', () => {
    expect(inPeriod('2025-07-24', m('2025-07'))).toBe(true);
    expect(inPeriod('2025-08-01', m('2025-07'))).toBe(false);
    expect(inPeriod('2025-12-31', { mode: 'year', month: '2025-07' })).toBe(true);
    expect(inPeriod('2026-01-01', { mode: 'year', month: '2025-07' })).toBe(false);
    expect(inPeriod('1999-01-01', { mode: 'all', month: '2025-07' })).toBe(true);
  });

  it('shifts by a month or a year and never in all', () => {
    expect(shiftPeriod(m('2025-01'), -1)).toEqual(m('2024-12'));
    expect(shiftPeriod({ mode: 'year', month: '2025-03' }, 1)).toEqual({ mode: 'year', month: '2026-03' });
    expect(shiftPeriod({ mode: 'all', month: '2025-03' }, 1)).toEqual({ mode: 'all', month: '2025-03' });
  });

  it('blocks moving past max', () => {
    expect(canShiftPeriod(m('2026-12'), 1, '2026-12')).toBe(false);
    expect(canShiftPeriod(m('2026-11'), 1, '2026-12')).toBe(true);
    expect(canShiftPeriod({ mode: 'year', month: '2026-01' }, 1, '2026-12')).toBe(false);
    expect(canShiftPeriod({ mode: 'year', month: '2025-01' }, 1, '2026-12')).toBe(true);
    expect(canShiftPeriod(m('2026-12'), -1, '2026-12')).toBe(true);
    expect(canShiftPeriod({ mode: 'all', month: '2026-12' }, -1)).toBe(false);
    expect(canShiftPeriod(m('2030-01'), 1)).toBe(true);
  });

  it('buckets by month in a year and by year in all, newest first', () => {
    const items = [
      { date: '2025-07-24', in: 0, out: 20000 },
      { date: '2025-07-23', in: 50000, out: 0 },
      { date: '2025-06-30', in: 70000, out: 0 },
      { date: '2024-01-02', in: 0, out: 100 },
    ];
    const year = periodBuckets(items, 'year', (x) => x.date, (x) => [x.in, x.out]);
    expect(year).toEqual([
      { key: '2025-07', count: 2, in: 50000, out: 20000 },
      { key: '2025-06', count: 1, in: 70000, out: 0 },
      { key: '2024-01', count: 1, in: 0, out: 100 },
    ]);
    expect(periodBuckets(items, 'all', (x) => x.date, (x) => [x.in, x.out]).map((b) => b.key)).toEqual(['2025', '2024']);
  });
});

describe('parties from notes', () => {
  it('reads to/from names and tidies them', () => {
    expect(partyOf('to Sandeep Orano ')).toBe('Sandeep Orano');
    expect(partyOf('from shaniranjan singh')).toBe('Shaniranjan Singh');
    expect(partyOf('paid to bechu')).toBe('Bechu');
    expect(partyOf('to harendra Singh (LIC agent)')).toBe('Harendra Singh');
    expect(partyOf('To papaji (majhualia acc)')).toBe('Papaji');
    expect(partyOf('From scanner, Guddu Kumar')).toBe('Scanner, Guddu Kumar');
    expect(partyOf('LIC')).toBeNull();
    expect(partyOf('')).toBeNull();
    expect(partyOf('3rd sem fee')).toBeNull();
    expect(partyOf('total')).toBeNull();
  });

  it('groups with totals, sorted by money moved, Other last', () => {
    const rows = [
      { note: 'to bechu', given: 25000, received: 0 },
      { note: 'from Bechu', given: 0, received: 6000 },
      { note: 'from shaniranjan singh', given: 0, received: 50000 },
      { note: 'LIC', given: 0, received: 70000 },
      { note: 'to Sandeep Orano', given: 20000, received: 0 },
    ];
    const g = groupByParty(rows, (r) => r.note, (r) => [r.given, r.received]);
    expect(g.map((p) => [p.name, p.count, p.given, p.received])).toEqual([
      ['Shaniranjan Singh', 1, 0, 50000],
      ['Bechu', 2, 25000, 6000],
      ['Sandeep Orano', 1, 20000, 0],
      [null, 1, 0, 70000],
    ]);
  });
});
