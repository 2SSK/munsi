/**
 * @deprecated Use @/shared/theme or @/providers instead
 * This file is kept for backward compatibility during migration
 * 
 * Migration guide:
 * - For theme tokens: import { colors, tokens } from '@/shared/theme'
 * - For theme hooks: import { useTheme, ThemeProvider } from '@/providers'
 */

export { tokens, colors, getColors } from '@/shared/theme';
export type { ThemeTokens, ColorScheme } from '@/shared/theme';

// Re-export ThemeContext and ThemeProvider from new location
export { ThemeProvider, useTheme, useToggleTheme } from '@/providers';
export type { ThemeMode } from '@/providers';
