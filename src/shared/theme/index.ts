/**
 * Shared Theme System
 * 
 * Centralized theme configuration with design tokens for light and dark modes.
 * Based on Tokyo Night color scheme for consistent, accessible UI.
 * 
 * Usage:
 * import { tokens, colors, getColors } from '@/shared/theme';
 */

const lightTokens = {
  background: "#f6f7f9",
  "background-secondary": "#edeff2",
  foreground: "#0f1729",
  card: "#ffffff",
  "card-foreground": "#0f1729",
  popover: "#ffffff",
  "popover-foreground": "#0f1729",
  primary: "#3173dd",
  "primary-foreground": "#ffffff",
  secondary: "#e2e4e9",
  "secondary-foreground": "#1b294b",
  muted: "#e8eaed",
  "muted-foreground": "#6b7280",
  accent: "#3173dd",
  "accent-foreground": "#ffffff",
  success: "#25a777",
  "success-foreground": "#ffffff",
  expense: "#d74242",
  "expense-foreground": "#ffffff",
  destructive: "#d74242",
  "destructive-foreground": "#ffffff",
  border: "#dcdfe4",
  input: "#dcdfe4",
  ring: "#3173dd",
  "tab-bar": "#ffffff",
  "tab-inactive": "#858b99",
  "tab-active": "#3173dd",
  overlay: "rgba(30, 41, 59, 0.4)",
} as const;

/**
 * Type definitions for theme tokens
 */
export type ThemeTokens = Record<keyof typeof lightTokens, string>;
export type ColorScheme = ThemeTokens;

/**
 * Tokyo Night Light/Dark Color Theme
 * Design tokens aligned with shadcn/ui conventions
 */
export const tokens: Record<'light' | 'dark', ColorScheme> = {
  light: lightTokens,
  dark: {
    background: "#161927",
    "background-secondary": "#1c1f31",
    foreground: "#f0f1f5",
    card: "#1e2134",
    "card-foreground": "#f0f1f5",
    popover: "#1a1d2d",
    "popover-foreground": "#f0f1f5",
    primary: "#65c8f6",
    "primary-foreground": "#161927",
    secondary: "#2d3043",
    "secondary-foreground": "#dadee7",
    muted: "#292c3d",
    "muted-foreground": "#7c879c",
    accent: "#65c8f6",
    "accent-foreground": "#161927",
    success: "#36d399",
    "success-foreground": "#161927",
    expense: "#e55d5d",
    "expense-foreground": "#ffffff",
    destructive: "#e55d5d",
    "destructive-foreground": "#ffffff",
    border: "#2d3043",
    input: "#313449",
    ring: "#65c8f6",
    "tab-bar": "#1a1d2d",
    "tab-inactive": "#6e7a91",
    "tab-active": "#65c8f6",
    overlay: "rgba(0, 0, 0, 0.6)",
  },
};

// Alias for backward compatibility
export const colors = tokens;

/**
 * Utility function to get colors based on theme mode
 * 
 * @param isDark - Whether dark mode is active
 * @returns Color tokens for the specified mode
 * 
 * @example
 * const themeColors = getColors(isDark);
 * const backgroundColor = themeColors.background;
 */
export const getColors = (isDark: boolean): ColorScheme => 
  isDark ? tokens.dark : tokens.light;
