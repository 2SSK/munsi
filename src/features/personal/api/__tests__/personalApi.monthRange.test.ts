/**
 * Tests for the month-range fix in personalApi.
 *
 * `getMonthRange` guards the inclusive `occurred_at >= start AND occurred_at <= end`
 * filter the transaction service issues. The previous upper bound
 * (`new Date(y, m + 1, 0)` = last day at 00:00 local) dropped every
 * transaction on the final day of the month, so the bound is asserted against
 * the first instant of the following month.
 */
import { getMonthRange, personalApi } from '../personalApi';

jest.mock('@/config', () => ({
  useApi: true,
}));

jest.mock('@/services/api', () => ({
  apiTransactionService: { list: jest.fn() },
  apiAccountService: {},
  apiCategoryService: {},
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { apiTransactionService } = require('@/services/api');

describe('getMonthRange', () => {
  it('starts at local midnight on the first of the month', () => {
    const { startDate } = getMonthRange(new Date(2026, 0, 15, 13, 45));
    expect(new Date(startDate).getTime()).toBe(new Date(2026, 0, 1).getTime());
  });

  it('ends on the final millisecond of the month, after the last day begins', () => {
    // Regression guard: the old bound was exactly Jan 31 00:00 local, which
    // excluded every transaction later that day.
    const { endDate } = getMonthRange(new Date(2026, 0, 15));
    expect(new Date(endDate).getTime()).toBe(new Date(2026, 1, 1).getTime() - 1);
    expect(new Date(endDate).getTime()).toBeGreaterThan(new Date(2026, 0, 31).getTime());
  });

  it('covers a 30-day month', () => {
    const { endDate } = getMonthRange(new Date(2026, 3, 10));
    expect(new Date(endDate).getTime()).toBe(new Date(2026, 4, 1).getTime() - 1);
  });

  it('covers a leap February', () => {
    const { startDate, endDate } = getMonthRange(new Date(2028, 1, 5));
    expect(new Date(startDate).getTime()).toBe(new Date(2028, 1, 1).getTime());
    expect(new Date(endDate).getTime()).toBe(new Date(2028, 2, 1).getTime() - 1);
    // Last instant is Feb 29, not Feb 28.
    expect(new Date(endDate).getDate()).toBe(29);
  });

  it('rolls December over into the next year', () => {
    const { endDate } = getMonthRange(new Date(2026, 11, 31));
    expect(new Date(endDate).getFullYear()).toBe(2026);
    expect(new Date(endDate).getTime()).toBe(new Date(2027, 0, 1).getTime() - 1);
  });
});

describe('personalApi.transactions.getByMonth', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    apiTransactionService.list.mockResolvedValue([]);
  });

  it('forwards a month-complete range to the transaction service', async () => {
    const month = new Date(2026, 0, 15);
    await personalApi.transactions.getByMonth(month);

    expect(apiTransactionService.list).toHaveBeenCalledWith(
      expect.objectContaining(getMonthRange(month))
    );
  });

  it('forwards no other filters', async () => {
    await personalApi.transactions.getByMonth(new Date(2026, 0, 15));

    const call = apiTransactionService.list.mock.calls[0][0];
    expect(call.accountId).toBeUndefined();
    expect(call.category).toBeUndefined();
    expect(call.type).toBeUndefined();
  });
});
