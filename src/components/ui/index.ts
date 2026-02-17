/**
 * DEPRECATED: Backward Compatibility Layer
 * 
 * This file provides backward compatibility for legacy imports.
 * All UI components have been moved to @/shared/ui
 * 
 * @deprecated Use '@/shared/ui' instead of '@/components/ui'
 * 
 * Migration example:
 * - OLD: import { Button } from '@/components/ui';
 * - NEW: import { Button } from '@/shared/ui';
 */

// Re-export everything from new location
export * from '@/shared/ui';

// Log deprecation warning in development
if (__DEV__) {
  console.warn(
    '[Munsi Migration] You are using deprecated import path "@/components/ui". ' +
    'Please migrate to "@/shared/ui" for better organization.'
  );
}
