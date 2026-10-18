import type { Business, BusinessTransaction } from '../../types';
import { withLiveStats } from '../index';

const makeBusiness = (overrides: Partial<Business> = {}): Business => ({
  id: 'biz_1',
  name: 'Kiln',
  type: 'business',
  // Stored (denormalized) values — deliberately stale to prove they are ignored
  monthlyIncome: 99999,
  totalIncome: 99999,
  transactionCount: 99,
  lastActivity: '2020-01-01',
  createdAt: '2020-01-01',
  isActive: true,
  ...overrides,
});

const makeTxn = (
  overrides: Partial<BusinessTransaction> & Pick<BusinessTransaction, 'type' | 'amount' | 'date'>,
): BusinessTransaction => ({
  id: `t_${overrides.date}_${overrides.amount}`,
  businessId: 'biz_1',
  description: 'test',
  createdAt: '2026-01-01T00:00:00Z',
  ...overrides,
});

describe('withLiveStats', () => {
  it('derives monthly income from the given month only', () => {
    const [b] = withLiveStats(
      [makeBusiness()],
      [
        makeTxn({ type: 'income', amount: 500, date: '2026-10-03' }),
        makeTxn({ type: 'income', amount: 200, date: '2026-10-31' }),
        makeTxn({ type: 'income', amount: 1000, date: '2026-09-30' }),
        makeTxn({ type: 'expense', amount: 50, date: '2026-10-05' }),
      ],
      '2026-10',
    );
    expect(b.monthlyIncome).toBe(700);
  });

  it('derives monthly expense and net from the given month only', () => {
    const [b] = withLiveStats(
      [makeBusiness()],
      [
        makeTxn({ type: 'income', amount: 500, date: '2026-10-03' }),
        makeTxn({ type: 'expense', amount: 120, date: '2026-10-05' }),
        makeTxn({ type: 'expense', amount: 30.5, date: '2026-10-28' }),
        makeTxn({ type: 'expense', amount: 999, date: '2026-09-30' }),
      ],
      '2026-10',
    );
    expect(b.monthlyExpense).toBe(150.5);
    expect(b.monthlyNet).toBe(349.5);
  });

  it('reports a negative net when the month spent more than it earned', () => {
    const [b] = withLiveStats(
      [makeBusiness()],
      [
        makeTxn({ type: 'income', amount: 100, date: '2026-10-03' }),
        makeTxn({ type: 'expense', amount: 400, date: '2026-10-05' }),
      ],
      '2026-10',
    );
    expect(b.monthlyNet).toBe(-300);
  });

  it('matches the DB trigger: total = all-time income, count = all rows, last = max date', () => {
    const [b] = withLiveStats(
      [makeBusiness()],
      [
        makeTxn({ type: 'income', amount: 1000, date: '2026-09-30' }),
        makeTxn({ type: 'expense', amount: 50, date: '2026-10-05' }),
        makeTxn({ type: 'income', amount: 200, date: '2026-08-01' }),
      ],
      '2026-10',
    );
    expect(b.totalIncome).toBe(1200);
    expect(b.transactionCount).toBe(3);
    expect(b.lastActivity).toBe('2026-10-05');
  });

  it('only counts transactions of that business', () => {
    const [a, c] = withLiveStats(
      [makeBusiness({ id: 'biz_1' }), makeBusiness({ id: 'biz_2' })],
      [
        makeTxn({ type: 'income', amount: 100, date: '2026-10-01', businessId: 'biz_1' }),
        makeTxn({ type: 'income', amount: 300, date: '2026-10-02', businessId: 'biz_2' }),
      ],
      '2026-10',
    );
    expect(a.monthlyIncome).toBe(100);
    expect(c.monthlyIncome).toBe(300);
  });

  it('zeroes stats and keeps the stored lastActivity when there are no transactions', () => {
    const [b] = withLiveStats([makeBusiness({ lastActivity: '2026-02-01' })], [], '2026-10');
    expect(b.monthlyIncome).toBe(0);
    expect(b.totalIncome).toBe(0);
    expect(b.transactionCount).toBe(0);
    expect(b.monthlyExpense).toBe(0);
    expect(b.monthlyNet).toBe(0);
    expect(b.lastActivity).toBe('2026-02-01');
  });

  it('rounds sums to 2 decimal places', () => {
    const [b] = withLiveStats(
      [makeBusiness()],
      [
        makeTxn({ type: 'income', amount: 0.1, date: '2026-10-01' }),
        makeTxn({ type: 'income', amount: 0.2, date: '2026-10-02' }),
      ],
      '2026-10',
    );
    expect(b.monthlyIncome).toBe(0.3);
  });
});
