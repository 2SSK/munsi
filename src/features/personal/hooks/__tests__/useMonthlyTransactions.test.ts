import { renderHook, act } from '@testing-library/react-native';
import { useMonthlyTransactions } from '../useMonthlyTransactions';
import { Transaction } from '@/types';

describe('useMonthlyTransactions', () => {
  const mockTransactions: Transaction[] = [
    {
      id: '1',
      description: 'January Transaction',
      amount: 100,
      type: 'expense',
      category: 'food',
      account: 'Cash',
      date: '2026-01-15',
    },
    {
      id: '2',
      description: 'February Transaction 1',
      amount: 200,
      type: 'expense',
      category: 'food',
      account: 'Cash',
      date: '2026-02-10',
    },
    {
      id: '3',
      description: 'February Transaction 2',
      amount: 50,
      type: 'income',
      category: 'salary',
      account: 'Bank',
      date: '2026-02-15',
    },
    {
      id: '4',
      description: 'February Transaction 3',
      amount: 75,
      type: 'expense',
      category: 'transport',
      account: 'Card',
      date: '2026-02-20',
    },
  ];

  beforeEach(() => {
    // Mock current date to Feb 17, 2026
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-02-17'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('should filter transactions for current month', () => {
    const { result } = renderHook(() => useMonthlyTransactions(mockTransactions));

    // Should only include February transactions
    expect(result.current.monthTransactions).toHaveLength(3);
    expect(result.current.monthTransactions.map(t => t.id)).toEqual(['2', '3', '4']);
  });

  it('should detect current month correctly', () => {
    const { result } = renderHook(() => useMonthlyTransactions(mockTransactions));

    expect(result.current.isCurrentMonth).toBe(true);
  });

  it('should navigate to previous month', () => {
    const { result } = renderHook(() => useMonthlyTransactions(mockTransactions));

    act(() => {
      result.current.changeMonth('prev');
    });

    // Should now be January 2026
    expect(result.current.currentMonth.getMonth()).toBe(0); // January is 0
    expect(result.current.currentMonth.getFullYear()).toBe(2026);
    expect(result.current.isCurrentMonth).toBe(false);

    // Should only show January transaction
    expect(result.current.monthTransactions).toHaveLength(1);
    expect(result.current.monthTransactions[0].id).toBe('1');
  });

  it('should navigate to next month when not in current month', () => {
    const { result } = renderHook(() => useMonthlyTransactions(mockTransactions));

    // Go to previous month first
    act(() => {
      result.current.changeMonth('prev');
    });

    expect(result.current.currentMonth.getMonth()).toBe(0); // January

    // Now go to next month
    act(() => {
      result.current.changeMonth('next');
    });

    expect(result.current.currentMonth.getMonth()).toBe(1); // February
    expect(result.current.isCurrentMonth).toBe(true);
  });

  it('should not navigate to future months', () => {
    const { result } = renderHook(() => useMonthlyTransactions(mockTransactions));

    const currentMonth = result.current.currentMonth;

    // Try to go to next month (March) - should be blocked
    act(() => {
      result.current.changeMonth('next');
    });

    // Month should not change
    expect(result.current.currentMonth).toEqual(currentMonth);
    expect(result.current.isCurrentMonth).toBe(true);
  });

  it('should return to current month', () => {
    const { result } = renderHook(() => useMonthlyTransactions(mockTransactions));

    // Go back 2 months
    act(() => {
      result.current.changeMonth('prev');
      result.current.changeMonth('prev');
    });

    expect(result.current.currentMonth.getMonth()).toBe(11); // December 2025
    expect(result.current.isCurrentMonth).toBe(false);

    // Go to current month
    act(() => {
      result.current.goToCurrentMonth();
    });

    expect(result.current.currentMonth.getMonth()).toBe(1); // February 2026
    expect(result.current.isCurrentMonth).toBe(true);
  });

  it('should group transactions by date', () => {
    const { result } = renderHook(() => useMonthlyTransactions(mockTransactions));

    // February has 3 transactions on 3 different dates
    expect(result.current.groupedTransactions).toHaveLength(3);
    
    // Each group should have a 'data' property with transactions
    result.current.groupedTransactions.forEach(group => {
      expect(group).toHaveProperty('data');
      expect(Array.isArray(group.data)).toBe(true);
    });
  });

  it('should handle empty transactions', () => {
    const { result } = renderHook(() => useMonthlyTransactions([]));

    expect(result.current.monthTransactions).toEqual([]);
    expect(result.current.groupedTransactions).toEqual([]);
  });

  it('should filter correctly at month boundaries', () => {
    const boundaryTransactions: Transaction[] = [
      {
        id: '1',
        description: 'Last day of January',
        amount: 100,
        type: 'expense',
        category: 'food',
        account: 'Cash',
        date: '2026-01-31',
      },
      {
        id: '2',
        description: 'First day of February',
        amount: 200,
        type: 'expense',
        category: 'food',
        account: 'Cash',
        date: '2026-02-01',
      },
      {
        id: '3',
        description: 'Last day of February',
        amount: 300,
        type: 'expense',
        category: 'food',
        account: 'Cash',
        date: '2026-02-28',
      },
    ];

    const { result } = renderHook(() => useMonthlyTransactions(boundaryTransactions));

    // Should include Feb 1 and Feb 28, not Jan 31
    expect(result.current.monthTransactions).toHaveLength(2);
    expect(result.current.monthTransactions.map(t => t.id)).toEqual(['2', '3']);
  });

  it('should update when transactions prop changes', () => {
    const { result, rerender } = renderHook(
      ({ transactions }) => useMonthlyTransactions(transactions),
      { initialProps: { transactions: mockTransactions } }
    );

    expect(result.current.monthTransactions).toHaveLength(3);

    // Update with new transactions
    const newTransactions: Transaction[] = [
      {
        id: '5',
        description: 'New February Transaction',
        amount: 500,
        type: 'income',
        category: 'salary',
        account: 'Bank',
        date: '2026-02-25',
      },
    ];

    rerender({ transactions: newTransactions });

    expect(result.current.monthTransactions).toHaveLength(1);
    expect(result.current.monthTransactions[0].id).toBe('5');
  });

  it('should handle leap year correctly', () => {
    // Set to Feb 29, 2024 (leap year)
    jest.setSystemTime(new Date('2024-02-29'));

    const leapYearTransactions: Transaction[] = [
      {
        id: '1',
        description: 'Leap day transaction',
        amount: 100,
        type: 'expense',
        category: 'food',
        account: 'Cash',
        date: '2024-02-29',
      },
    ];

    const { result } = renderHook(() => useMonthlyTransactions(leapYearTransactions));

    expect(result.current.monthTransactions).toHaveLength(1);
    expect(result.current.isCurrentMonth).toBe(true);
  });
});
