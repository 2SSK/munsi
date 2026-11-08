/**
 * AsyncStorage Abstraction Layer
 * 
 * Provides type-safe storage operations with error handling.
 * Wraps React Native AsyncStorage with a cleaner API.
 * 
 * Usage:
 * import { storage } from '@/services/storage/asyncStorage';
 * await storage.set('key', { data: 'value' });
 * const value = await storage.get<MyType>('key');
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { config } from '@/config';

/**
 * Storage error class
 */
export class StorageError extends Error {
  constructor(message: string, public operation: string, public originalError?: unknown) {
    super(message);
    this.name = 'StorageError';
  }
}

/**
 * Storage options
 */
interface StorageOptions {
  prefix?: string;
}

/**
 * Storage Service Class
 */
class StorageService {
  private prefix: string;

  constructor(options: StorageOptions = {}) {
    this.prefix = options.prefix || config.storage.prefix;
  }

  /**
   * Get prefixed key
   */
  private getKey(key: string): string {
    return `${this.prefix}${key}`;
  }

  /**
   * Set item in storage
   * @param key Storage key
   * @param value Value to store (will be JSON stringified)
   */
  async set<T>(key: string, value: T): Promise<void> {
    try {
      const jsonValue = JSON.stringify(value);
      await AsyncStorage.setItem(this.getKey(key), jsonValue);
    } catch (error) {
      throw new StorageError(
        `Failed to set item "${key}"`,
        'set',
        error
      );
    }
  }

  /**
   * Get item from storage
   * @param key Storage key
   * @returns Parsed value or null if not found
   */
  async get<T>(key: string): Promise<T | null> {
    try {
      const jsonValue = await AsyncStorage.getItem(this.getKey(key));
      return jsonValue ? JSON.parse(jsonValue) : null;
    } catch (error) {
      throw new StorageError(
        `Failed to get item "${key}"`,
        'get',
        error
      );
    }
  }

  /**
   * Get item with default value
   * @param key Storage key
   * @param defaultValue Default value if key doesn't exist
   */
  async getWithDefault<T>(key: string, defaultValue: T): Promise<T> {
    const value = await this.get<T>(key);
    return value ?? defaultValue;
  }

  /**
   * Remove item from storage
   * @param key Storage key
   */
  async remove(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(this.getKey(key));
    } catch (error) {
      throw new StorageError(
        `Failed to remove item "${key}"`,
        'remove',
        error
      );
    }
  }

  /**
   * Clear all items with the configured prefix
   */
  async clear(): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const prefixedKeys = keys.filter(key => key.startsWith(this.prefix));
      await AsyncStorage.multiRemove(prefixedKeys);
    } catch (error) {
      throw new StorageError(
        'Failed to clear storage',
        'clear',
        error
      );
    }
  }

  /**
   * Get all keys with the configured prefix
   */
  async getAllKeys(): Promise<string[]> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      return keys
        .filter(key => key.startsWith(this.prefix))
        .map(key => key.replace(this.prefix, ''));
    } catch (error) {
      throw new StorageError(
        'Failed to get all keys',
        'getAllKeys',
        error
      );
    }
  }

  /**
   * Check if key exists
   */
  async has(key: string): Promise<boolean> {
    try {
      const value = await AsyncStorage.getItem(this.getKey(key));
      return value !== null;
    } catch (error) {
      throw new StorageError(
        `Failed to check if key "${key}" exists`,
        'has',
        error
      );
    }
  }

  /**
   * Get multiple items at once
   */
  async getMultiple<T>(keys: string[]): Promise<Record<string, T | null>> {
    try {
      const prefixedKeys = keys.map(k => this.getKey(k));
      const pairs = await AsyncStorage.multiGet(prefixedKeys);
      
      const result: Record<string, T | null> = {};
      pairs.forEach(([key, value], index) => {
        const originalKey = keys[index];
        result[originalKey] = value ? JSON.parse(value) : null;
      });
      
      return result;
    } catch (error) {
      throw new StorageError(
        'Failed to get multiple items',
        'getMultiple',
        error
      );
    }
  }

  /**
   * Set multiple items at once
   */
  async setMultiple<T>(items: Record<string, T>): Promise<void> {
    try {
      const pairs: [string, string][] = Object.entries(items).map(([key, value]) => [
        this.getKey(key),
        JSON.stringify(value),
      ]);
      await AsyncStorage.multiSet(pairs);
    } catch (error) {
      throw new StorageError(
        'Failed to set multiple items',
        'setMultiple',
        error
      );
    }
  }
}

// Export singleton instance
export const storage = new StorageService();

// Export class for testing
export { StorageService };
