/**
 * DEPRECATED: Backward Compatibility Layer
 * 
 * This file provides backward compatibility for legacy imports.
 * All utilities have been moved to @/shared/utils
 * 
 * @deprecated Use '@/shared/utils' instead of '@/lib/utils'
 * 
 * Migration example:
 * - OLD: import { cn } from '@/lib/utils';
 * - NEW: import { cn } from '@/shared/utils';
 */

// Re-export from new location
export * from '@/shared/utils/cn';

// Log deprecation warning in development
if (__DEV__) {
  console.warn(
    '[Munsi Migration] You are using deprecated import path "@/lib/utils". ' +
    'Please migrate to "@/shared/utils" for better organization.'
  );
}