/**
 * useDebounce Hook Tests
 */

import { renderHook, act } from '@testing-library/react-native';
import { useDebounce } from '../useDebounce';

describe('useDebounce', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('Basic Functionality', () => {
    it('should return initial value immediately', () => {
      const { result } = renderHook(() => useDebounce('initial'));

      expect(result.current).toBe('initial');
    });

    it('should debounce value changes', () => {
      const { result, rerender } = renderHook(
        ({ value }) => useDebounce(value),
        { initialProps: { value: 'first' } }
      );

      expect(result.current).toBe('first');

      // Update the value
      rerender({ value: 'second' });

      // Value should still be 'first' before delay
      expect(result.current).toBe('first');

      // Fast-forward 500ms (default delay)
      act(() => {
        jest.advanceTimersByTime(500);
      });

      // Now value should be updated
      expect(result.current).toBe('second');
    });

    it('should use custom delay', () => {
      const { result, rerender } = renderHook(
        ({ value }) => useDebounce(value, 300),
        { initialProps: { value: 'first' } }
      );

      rerender({ value: 'second' });

      // Before 300ms
      act(() => {
        jest.advanceTimersByTime(200);
      });
      expect(result.current).toBe('first');

      // After 300ms
      act(() => {
        jest.advanceTimersByTime(100);
      });
      expect(result.current).toBe('second');
    });
  });

  describe('Multiple Updates', () => {
    it('should only update after debounce period with no changes', () => {
      const { result, rerender } = renderHook(
        ({ value }) => useDebounce(value, 500),
        { initialProps: { value: 'initial' } }
      );

      // Multiple rapid updates
      rerender({ value: 'update1' });
      rerender({ value: 'update2' });
      rerender({ value: 'update3' });

      // Still initial value
      expect(result.current).toBe('initial');

      // Advance 250ms (half the delay)
      act(() => {
        jest.advanceTimersByTime(250);
      });

      // Still initial value
      expect(result.current).toBe('initial');

      // Complete the debounce period
      act(() => {
        jest.advanceTimersByTime(250);
      });

      // Now should be the latest value
      expect(result.current).toBe('update3');
    });

    it('should reset timer on each update', () => {
      const { result, rerender } = renderHook(
        ({ value }) => useDebounce(value, 500),
        { initialProps: { value: 'initial' } }
      );

      // First update
      rerender({ value: 'first' });

      // Advance 400ms
      act(() => {
        jest.advanceTimersByTime(400);
      });

      // Second update (resets timer)
      rerender({ value: 'second' });

      // Advance another 400ms (total 800ms from first update, 400ms from second)
      act(() => {
        jest.advanceTimersByTime(400);
      });

      // Still not updated (timer was reset)
      expect(result.current).toBe('initial');

      // Complete the remaining 100ms
      act(() => {
        jest.advanceTimersByTime(100);
      });

      expect(result.current).toBe('second');
    });
  });

  describe('Different Value Types', () => {
    it('should work with numbers', () => {
      const { result, rerender } = renderHook(
        ({ value }) => useDebounce(value),
        { initialProps: { value: 0 } }
      );

      rerender({ value: 42 });

      act(() => {
        jest.advanceTimersByTime(500);
      });

      expect(result.current).toBe(42);
    });

    it('should work with objects', () => {
      const initialObj = { name: 'initial' };
      const updatedObj = { name: 'updated' };

      const { result, rerender } = renderHook(
        ({ value }) => useDebounce(value),
        { initialProps: { value: initialObj } }
      );

      rerender({ value: updatedObj });

      act(() => {
        jest.advanceTimersByTime(500);
      });

      expect(result.current).toEqual(updatedObj);
    });

    it('should work with arrays', () => {
      const { result, rerender } = renderHook(
        ({ value }) => useDebounce(value),
        { initialProps: { value: [1, 2, 3] } }
      );

      rerender({ value: [4, 5, 6] });

      act(() => {
        jest.advanceTimersByTime(500);
      });

      expect(result.current).toEqual([4, 5, 6]);
    });

    it('should work with null', () => {
      const { result, rerender } = renderHook(
        ({ value }) => useDebounce<string | null>(value),
        { initialProps: { value: 'test' } }
      );

      rerender({ value: null });

      act(() => {
        jest.advanceTimersByTime(500);
      });

      expect(result.current).toBeNull();
    });

    it('should work with undefined', () => {
      const { result, rerender } = renderHook(
        ({ value }) => useDebounce<string | undefined>(value),
        { initialProps: { value: 'test' } }
      );

      rerender({ value: undefined });

      act(() => {
        jest.advanceTimersByTime(500);
      });

      expect(result.current).toBeUndefined();
    });
  });

  describe('Cleanup', () => {
    it('should cleanup timer on unmount', () => {
      const { unmount, rerender } = renderHook(
        ({ value }) => useDebounce(value),
        { initialProps: { value: 'initial' } }
      );

      rerender({ value: 'updated' });

      // Unmount before timer completes
      unmount();

      // Should not throw when timers advance
      act(() => {
        jest.advanceTimersByTime(500);
      });
    });
  });
});
