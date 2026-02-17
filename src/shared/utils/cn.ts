/**
 * Class Name Utility (cn)
 * 
 * Combines class names with Tailwind CSS merge support.
 * Prevents style conflicts by intelligently merging Tailwind classes.
 * 
 * Usage:
 * import { cn } from '@/shared/utils';
 * 
 * <View className={cn('p-4 bg-red-500', isActive && 'bg-blue-500')} />
 * // Result: 'p-4 bg-blue-500' (bg-blue-500 overrides bg-red-500)
 */

import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Merges class names using clsx and tailwind-merge
 * 
 * @param inputs - Class names to merge (strings, objects, arrays)
 * @returns Merged class name string
 * 
 * @example
 * cn('px-4 py-2', 'text-white') // 'px-4 py-2 text-white'
 * cn('bg-red-500', 'bg-blue-500') // 'bg-blue-500'
 * cn('p-4', condition && 'p-6') // 'p-6' if condition is true
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
