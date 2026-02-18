/**
 * @deprecated Import from '@/providers' instead
 * This file is kept for backward compatibility during migration.
 * 
 * Migration guide:
 * ```
 * // Old:
 * import { ThemeProvider, useTheme } from '@/context/ThemeContext';
 * 
 * // New:
 * import { ThemeProvider, useTheme } from '@/providers';
 * ```
 */

export { ThemeProvider, useTheme } from '@/providers';
export type { ThemeMode } from '@/providers';
