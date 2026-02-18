/**
 * useLocalStorage Hook Tests
 */

import { renderHook, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalStorage } from '../useLocalStorage';

describe('useLocalStorage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    AsyncStorage.clear();
  });

  describe('Initial State', () => {
    it('should start with initial value', () => {
      const { result } = renderHook(() => 
        useLocalStorage('test-key', 'initial')
      );

      expect(result.current.value).toBe('initial');
    });

    it('should start with loading state true', () => {
      const { result } = renderHook(() => 
        useLocalStorage('test-key', 'initial')
      );

      expect(result.current.isLoading).toBe(true);
    });

    it('should have setValue function', () => {
      const { result } = renderHook(() => 
        useLocalStorage('test-key', 'initial')
      );

      expect(typeof result.current.setValue).toBe('function');
    });

    it('should have removeValue function', () => {
      const { result } = renderHook(() => 
        useLocalStorage('test-key', 'initial')
      );

      expect(typeof result.current.removeValue).toBe('function');
    });
  });

  describe('setValue', () => {
    it('should update value immediately in state', async () => {
      const { result } = renderHook(() => 
        useLocalStorage('test-key', 'initial')
      );

      await act(async () => {
        await result.current.setValue('updated');
      });

      expect(result.current.value).toBe('updated');
    });

    it('should call AsyncStorage.setItem with JSON stringified value', async () => {
      const setItemSpy = jest.spyOn(AsyncStorage, 'setItem');
      
      const { result } = renderHook(() => 
        useLocalStorage('test-key', 'initial')
      );

      await act(async () => {
        await result.current.setValue('updated');
      });

      expect(setItemSpy).toHaveBeenCalledWith('test-key', JSON.stringify('updated'));
    });

    it('should support function updates', async () => {
      const { result } = renderHook(() => 
        useLocalStorage('test-key', 5)
      );

      await act(async () => {
        await result.current.setValue((prev) => prev + 10);
      });

      expect(result.current.value).toBe(15);
    });

    it('should handle object values', async () => {
      const { result } = renderHook(() => 
        useLocalStorage('test-key', { name: 'initial' })
      );

      await act(async () => {
        await result.current.setValue({ name: 'updated' });
      });

      expect(result.current.value).toEqual({ name: 'updated' });
    });
  });

  describe('removeValue', () => {
    it('should reset value to initial', async () => {
      const { result } = renderHook(() => 
        useLocalStorage('test-key', 'initial')
      );

      await act(async () => {
        await result.current.setValue('updated');
      });

      expect(result.current.value).toBe('updated');

      await act(async () => {
        await result.current.removeValue();
      });

      expect(result.current.value).toBe('initial');
    });

    it('should call AsyncStorage.removeItem', async () => {
      const removeItemSpy = jest.spyOn(AsyncStorage, 'removeItem');
      
      const { result } = renderHook(() => 
        useLocalStorage('test-key', 'initial')
      );

      await act(async () => {
        await result.current.removeValue();
      });

      expect(removeItemSpy).toHaveBeenCalledWith('test-key');
    });
  });

  describe('Error Handling', () => {
    it('should handle AsyncStorage write errors gracefully', async () => {
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('Write error'));

      const { result } = renderHook(() => 
        useLocalStorage('test-key', 'initial')
      );

      // Should not throw
      await act(async () => {
        await result.current.setValue('updated');
      });

      // Value should still be updated locally
      expect(result.current.value).toBe('updated');
      expect(consoleErrorSpy).toHaveBeenCalled();

      consoleErrorSpy.mockRestore();
    });

    it('should handle AsyncStorage remove errors gracefully', async () => {
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      jest.spyOn(AsyncStorage, 'removeItem').mockRejectedValueOnce(new Error('Remove error'));

      const { result } = renderHook(() => 
        useLocalStorage('test-key', 'initial')
      );

      // Should not throw
      await act(async () => {
        await result.current.removeValue();
      });

      expect(consoleErrorSpy).toHaveBeenCalled();

      consoleErrorSpy.mockRestore();
    });
  });

  describe('Type Safety', () => {
    it('should work with string values', () => {
      const { result } = renderHook(() => 
        useLocalStorage<string>('test-key', 'initial')
      );

      expect(typeof result.current.value).toBe('string');
    });

    it('should work with number values', () => {
      const { result } = renderHook(() => 
        useLocalStorage<number>('test-key', 42)
      );

      expect(typeof result.current.value).toBe('number');
    });

    it('should work with object values', () => {
      interface TestObj {
        name: string;
        count: number;
      }
      
      const { result } = renderHook(() => 
        useLocalStorage<TestObj>('test-key', { name: 'test', count: 0 })
      );

      expect(result.current.value.name).toBe('test');
    });
  });
});
