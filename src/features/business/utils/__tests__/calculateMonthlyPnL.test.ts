import { BusinessTransaction } from '../../types';
import { calculateMonthlyPnL } from '../index';

const makeTxn = (overrides: Partial<BusinessTransaction> & { date: string; type: 'income' | 'expense'; amount: number }): BusinessTransaction => ({
  id: 'txn_1',
  businessId: 'biz_1',
  description: 'test',
  categoryId: undefined,
  createdAt: '2024-01-01T00:00:00Z',
  notes: undefined,
  ...overrides,
});

describe('calculateMonthlyPnL', () => {
  it('returns zero P&L when no transactions match the month', () => {
    const txns = [
      makeTxn({ businessId: 'biz_1', date: '2024-03-05', type: 'income', amount: 500 }),
    ];
    const result = calculateMonthlyPnL('biz_1', txns, '2024-01');
    expect(result).toEqual({
      businessId: 'biz_1',
      month: '2024-01',
      income: 0,
      expenses: 0,
      net: 0,
      byCategory: {},
    });
  });

  it('filters by businessId', () => {
    const txns = [
      makeTxn({ id: 'a', businessId: 'biz_1', date: '2024-06-10', type: 'income', amount: 200 }),
      makeTxn({ id: 'b', businessId: 'biz_2', date: '2024-06-12', type: 'income', amount: 999 }),
    ];
    const result = calculateMonthlyPnL('biz_1', txns, '2024-06');
    expect(result.income).toBe(200);
    expect(result.month).toBe('2024-06');
  });

  it('groups expenses by category and omits the uncategorized bucket when absent', () => {
    const txns = [
      makeTxn({ id: 'i1', businessId: 'biz_1', date: '2024-02-01', type: 'income', amount: 1000 }),
      makeTxn({ id: 'e1', businessId: 'biz_1', date: '2024-02-03', type: 'expense', amount: 100, categoryId: 'coal' }),
      makeTxn({ id: 'e2', businessId: 'biz_1', date: '2024-02-05', type: 'expense', amount: 200, categoryId: 'labour' }),
      makeTxn({ id: 'e3', businessId: 'biz_1', date: '2024-02-07', type: 'expense', amount: 50, categoryId: 'coal' }),
    ];
    const result = calculateMonthlyPnL('biz_1', txns, '2024-02');
    expect(result.income).toBe(1000);
    expect(result.expenses).toBe(350);
    expect(result.net).toBe(650);
    expect(result.byCategory).toEqual({ coal: 150, labour: 200 });
  });

  it('rounds fractional amounts to 2 decimal places', () => {
    const txns = [
      makeTxn({ id: 'i', businessId: 'biz_1', date: '2024-05-01', type: 'income', amount: 100 }),
      makeTxn({ id: 'e', businessId: 'biz_1', date: '2024-05-02', type: 'expense', amount: 33.33, categoryId: 'misc' }),
    ];
    const result = calculateMonthlyPnL('biz_1', txns, '2024-05');
    expect(result.income).toBe(100);
    expect(result.expenses).toBe(33.33);
    expect(result.net).toBe(66.67);
  });

  it('excludes transactions on the first day of the next month', () => {
    const txns = [
      makeTxn({ id: 'e1', businessId: 'biz_1', date: '2024-04-30T23:59:59.999', type: 'expense', amount: 50, categoryId: 'rent' }),
      makeTxn({ id: 'e2', businessId: 'biz_1', date: '2024-05-01', type: 'expense', amount: 999, categoryId: 'rent' }),
    ];
    const result = calculateMonthlyPnL('biz_1', txns, '2024-04');
    expect(result.expenses).toBe(50);
  });

  it('defaults to current month when month param is omitted', () => {
    const now = new Date();
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const result = calculateMonthlyPnL('biz_1', [], undefined);
    expect(result.month).toBe(key);
    expect(result.businessId).toBe('biz_1');
  });

  it('expenses without categoryId fall back to the uncategorized bucket', () => {
    const txns = [
      makeTxn({ id: 'e', businessId: 'biz_1', date: '2024-07-05', type: 'expense', amount: 80, categoryId: undefined }),
    ];
    const result = calculateMonthlyPnL('biz_1', txns, '2024-07');
    expect(result.byCategory).toEqual({ uncategorized: 80 });
  });
});
