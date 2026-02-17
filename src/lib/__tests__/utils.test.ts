/**
 * @jest-environment jsdom
 */
import { cn } from '../utils';

describe('utils', () => {
  describe('cn (className utility)', () => {
    it('should merge class names correctly', () => {
      const result = cn('text-red-500', 'bg-blue-500');
      expect(result).toContain('text-red-500');
      expect(result).toContain('bg-blue-500');
    });

    it('should handle conditional classes', () => {
      const result = cn('base-class', true && 'conditional-class', false && 'hidden');
      expect(result).toContain('base-class');
      expect(result).toContain('conditional-class');
      expect(result).not.toContain('hidden');
    });

    it('should handle undefined and null values', () => {
      const result = cn('base-class', undefined, null, 'other-class');
      expect(result).toContain('base-class');
      expect(result).toContain('other-class');
    });

    it('should merge conflicting Tailwind classes correctly', () => {
      // tailwind-merge should keep the last one
      const result = cn('p-4', 'p-8');
      expect(result).toBe('p-8');
    });

    it('should handle array of classes', () => {
      const result = cn(['class-1', 'class-2'], 'class-3');
      expect(result).toContain('class-1');
      expect(result).toContain('class-2');
      expect(result).toContain('class-3');
    });

    it('should handle empty input', () => {
      const result = cn();
      expect(result).toBe('');
    });

    it('should handle object notation', () => {
      const result = cn({
        'text-red-500': true,
        'text-blue-500': false,
      });
      expect(result).toContain('text-red-500');
      expect(result).not.toContain('text-blue-500');
    });
  });
});
