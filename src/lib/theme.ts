/**
 * @deprecated Use @/shared/theme instead
 * This file is kept for backward compatibility during migration
 * 
 * Migration guide:
 * - Replace: import { colors, tokens } from '@/lib/theme'
 * - With: import { colors, tokens } from '@/shared/theme'
 */

export { tokens, colors, getColors } from '@/shared/theme';
export type { ThemeTokens, ColorScheme } from '@/shared/theme';

// Re-export ThemeContext and ThemeProvider
export { ThemeProvider, useTheme } from '@/context/ThemeContext';
export type { ThemeMode } from '@/context/ThemeContext';
