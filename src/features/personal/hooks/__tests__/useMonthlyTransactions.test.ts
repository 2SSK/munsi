/**
 * useMonthlyTransactions Hook Tests
 * 
 * Integration tests for the monthly transactions hook.
 */

import { act, renderHook } from '@testing-library/react-native';
import { useMonthlyTransactions } from '../useMonthlyTransactions';
import { usePersonalStore } from '../../stores/personalStore';

// Mock the entire store
jest.mock('../../stores/personalStore', () => {
  const actualStore = jest.requireActual('../../stores/personalStore');
  return {
    ...actualStore,
  };
});

describe('useMonthlyTransactions', () => {
  beforeEach(() => {
    // Mock current date to Feb 17, 2026 BEFORE resetting the store so the
    // store's "current month" is computed against the faked clock.
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-02-17'));

    // Reset store to initial state
    usePersonalStore.getState().reset();
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('should return current month as Date object', () => {
    const { result } = renderHook(() => useMonthlyTransactions());

    const { currentMonth } = result.current;
    expect(currentMonth.getMonth()).toBe(1); // February is 1
    expect(currentMonth.getFullYear()).toBe(2026);
  });

  it('should detect current month correctly', () => {
    const { result } = renderHook(() => useMonthlyTransactions());

    expect(result.current.isCurrentMonth).toBe(true);
  });

  it('should detect non-current month after navigation', () => {
    const { result } = renderHook(() => useMonthlyTransactions());

    act(() => {
      result.current.changeMonth('prev');
    });

    expect(result.current.isCurrentMonth).toBe(false);
  });

  it('should navigate to previous month', () => {
    const { result } = renderHook(() => useMonthlyTransactions());

    act(() => {
      result.current.changeMonth('prev');
    });

    const { currentMonth } = result.current;
    expect(currentMonth.getMonth()).toBe(0); // January is 0
    expect(currentMonth.getFullYear()).toBe(2026);
  });

  it('should not navigate to future months', () => {
    const { result } = renderHook(() => useMonthlyTransactions());

    const initialMonth = result.current.currentMonth;

    act(() => {
      result.current.changeMonth('next');
    });

    // Should stay at current month
    expect(result.current.currentMonth.getTime()).toBe(initialMonth.getTime());
  });

  it('should navigate to next month when not in current month', () => {
    const { result } = renderHook(() => useMonthlyTransactions());

    // Go to January first
    act(() => {
      result.current.changeMonth('prev');
    });
    expect(result.current.currentMonth.getMonth()).toBe(0);

    // Now can go back to February
    act(() => {
      result.current.changeMonth('next');
    });
    expect(result.current.currentMonth.getMonth()).toBe(1);
  });

  it('should return to current month via goToCurrentMonth', () => {
    const { result } = renderHook(() => useMonthlyTransactions());

    // Navigate away
    act(() => {
      result.current.changeMonth('prev');
      result.current.changeMonth('prev');
    });
    expect(result.current.isCurrentMonth).toBe(false);

    // Go back to current
    act(() => {
      result.current.goToCurrentMonth();
    });
    expect(result.current.isCurrentMonth).toBe(true);
  });

  it('should return empty arrays when no transactions', () => {
    const { result } = renderHook(() => useMonthlyTransactions());

    expect(result.current.monthTransactions).toEqual([]);
    expect(result.current.groupedTransactions).toEqual([]);
  });

  it('should handle year boundary when navigating to previous month', () => {
    const { result } = renderHook(() => useMonthlyTransactions());

    // Go back 2 months to December 2025
    act(() => {
      result.current.changeMonth('prev');
    });
    
    // Now at January 2026
    expect(result.current.currentMonth.getMonth()).toBe(0); // January

    act(() => {
      result.current.changeMonth('prev');
    });

    expect(result.current.currentMonth.getMonth()).toBe(11); // December
    expect(result.current.currentMonth.getFullYear()).toBe(2025);
  });
});
