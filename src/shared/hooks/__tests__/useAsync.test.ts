/**
 * useAsync Hook Tests
 */

import { renderHook, act } from '@testing-library/react-native';
import { useAsync } from '../useAsync';

describe('useAsync', () => {
  describe('Initial State', () => {
    it('should start with null data', () => {
      const asyncFn = jest.fn().mockResolvedValue('result');
      const { result } = renderHook(() => useAsync(asyncFn));

      expect(result.current.data).toBeNull();
      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBeNull();
    });

    it('should have execute function', () => {
      const asyncFn = jest.fn().mockResolvedValue('result');
      const { result } = renderHook(() => useAsync(asyncFn));

      expect(typeof result.current.execute).toBe('function');
    });

    it('should have reset function', () => {
      const asyncFn = jest.fn().mockResolvedValue('result');
      const { result } = renderHook(() => useAsync(asyncFn));

      expect(typeof result.current.reset).toBe('function');
    });
  });

  describe('Execute Function', () => {
    it('should set loading when execute is called', () => {
      const asyncFn = jest.fn().mockImplementation(() => new Promise(() => {})); // Never resolves
      const { result } = renderHook(() => useAsync(asyncFn));

      act(() => {
        result.current.execute();
      });

      expect(result.current.isLoading).toBe(true);
    });

    it('should call async function with arguments', () => {
      const asyncFn = jest.fn().mockResolvedValue('result');
      const { result } = renderHook(() => useAsync(asyncFn));

      act(() => {
        result.current.execute('arg1', 'arg2');
      });

      expect(asyncFn).toHaveBeenCalledWith('arg1', 'arg2');
    });
  });

  describe('Reset Function', () => {
    it('should reset state to initial values', () => {
      const asyncFn = jest.fn().mockResolvedValue('result');
      const { result } = renderHook(() => useAsync(asyncFn));

      act(() => {
        result.current.reset();
      });

      expect(result.current.data).toBeNull();
      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBeNull();
    });
  });

  describe('Type Safety', () => {
    it('should work with typed values', () => {
      interface UserData {
        id: string;
        name: string;
      }
      
      const fetchUser = jest.fn().mockResolvedValue({ id: '1', name: 'Test' });
      const { result } = renderHook(() => useAsync<UserData>(fetchUser));

      expect(result.current.data).toBeNull();
    });
  });
});
