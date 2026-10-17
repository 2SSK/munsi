/**
 * Business Store Selector Tests
 *
 * Tests for selector hooks: useBusinessMonthlyPnL.
 */

import { renderHook } from '@testing-library/react-native';
import { useBusinessMonthlyPnL } from '../businessStore';
import { useBusinessStore } from '../businessStore';
import type { Business, BusinessTransaction } from '../../types';

const mockBusinesses: Business[] = [
  {
    id: 'biz_1',
    name: 'Shah Brick Kiln',
    type: 'business',
    description: 'Brick manufacturing',
    monthlyIncome: 45000,
    totalIncome: 45000,
    transactionCount: 4,
    lastActivity: '2024-01-28',
    createdAt: '2022-01-01',
    isActive: true,
  },
];

const mockTransactions: BusinessTransaction[] = [
  {
    id: 'bt_1',
    businessId: 'biz_1',
    description: 'Brick sales',
    amount: 45000,
    type: 'income',
    date: '2024-01-20',
    categoryId: 'sales',
    createdAt: '2024-01-20T10:00:00Z',
  },
  {
    id: 'bt_2',
    businessId: 'biz_1',
    description: 'Coal',
    amount: 8500,
    type: 'expense',
    date: '2024-01-05',
    categoryId: 'coal',
    createdAt: '2024-01-05T10:00:00Z',
  },
  {
    id: 'bt_3',
    businessId: 'biz_1',
    description: 'Clay',
    amount: 3200,
    type: 'expense',
    date: '2024-01-06',
    categoryId: 'clay',
    createdAt: '2024-01-06T10:00:00Z',
  },
  {
    id: 'bt_4',
    businessId: 'biz_1',
    description: 'Labour',
    amount: 12000,
    type: 'expense',
    date: '2024-01-28',
    categoryId: 'labour',
    createdAt: '2024-01-28T10:00:00Z',
  },
];

describe('useBusinessMonthlyPnL', () => {
  beforeEach(() => {
    useBusinessStore.setState({
      businesses: mockBusinesses,
      transactions: mockTransactions,
      selectedBusinessId: null,
    });
  });

  it('returns zero P&L when no business is selected and none is passed', () => {
    const { result } = renderHook(() => useBusinessMonthlyPnL(undefined, '2024-01'));
    expect(result.current.income).toBe(0);
    expect(result.current.expenses).toBe(0);
    expect(result.current.net).toBe(0);
    expect(result.current.businessId).toBe('');
  });

  it('returns P&L for the passed businessId', () => {
    const { result } = renderHook(() => useBusinessMonthlyPnL('biz_1', '2024-01'));
    expect(result.current.income).toBe(45000);
    expect(result.current.expenses).toBe(23700);
    expect(result.current.net).toBe(21300);
    expect(result.current.businessId).toBe('biz_1');
    expect(result.current.month).toBe('2024-01');
    expect(result.current.byCategory).toEqual({ coal: 8500, clay: 3200, labour: 12000 });
  });

  it('uses selectedBusinessId when businessId is omitted', () => {
    useBusinessStore.setState({ selectedBusinessId: 'biz_1' });
    const { result } = renderHook(() => useBusinessMonthlyPnL(undefined, '2024-01'));
    expect(result.current.income).toBe(45000);
    expect(result.current.businessId).toBe('biz_1');
  });

  it('returns empty P&L for a month with no transactions', () => {
    const { result } = renderHook(() => useBusinessMonthlyPnL('biz_1', '2024-06'));
    expect(result.current.income).toBe(0);
    expect(result.current.expenses).toBe(0);
    expect(result.current.net).toBe(0);
    expect(result.current.byCategory).toEqual({});
  });
});
