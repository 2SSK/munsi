/**
 * Shared Theme System
 * 
 * Centralized theme configuration with design tokens for light and dark modes.
 * Tokyo Night, value-for-value with global.css (keep the two in sync) and the
 * sskbtw.xyz / desktop palette.
 * 
 * Usage:
 * import { tokens, colors, getColors } from '@/shared/theme';
 */

const lightTokens = {
  background: "#f7f7f9",
  "background-secondary": "#eeeff3",
  foreground: "#1a1b26",
  card: "#ffffff",
  "card-foreground": "#1a1b26",
  popover: "#ffffff",
  "popover-foreground": "#1a1b26",
  primary: "#2a6fdb",
  "primary-foreground": "#ffffff",
  secondary: "#eeeff3",
  "secondary-foreground": "#565a6e",
  muted: "#ebecf0",
  "muted-foreground": "#858aa0",
  accent: "#2a6fdb",
  "accent-foreground": "#ffffff",
  success: "#3d7a2f",
  "success-foreground": "#ffffff",
  expense: "#d6335a",
  "expense-foreground": "#ffffff",
  warning: "#b15c00",
  destructive: "#d6335a",
  "destructive-foreground": "#ffffff",
  border: "#e5e6ec",
  input: "#e5e6ec",
  ring: "#2a6fdb",
  "tab-bar": "#ffffff",
  "tab-inactive": "#858aa0",
  "tab-active": "#2a6fdb",
  overlay: "rgba(26, 27, 38, 0.4)",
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
    background: "#1a1b26",
    "background-secondary": "#16161e",
    foreground: "#c0caf5",
    card: "#1f2335",
    "card-foreground": "#c0caf5",
    popover: "#1f2335",
    "popover-foreground": "#c0caf5",
    primary: "#7aa2f7",
    "primary-foreground": "#1a1b26",
    secondary: "#292e42",
    "secondary-foreground": "#a9b1d6",
    muted: "#24283b",
    "muted-foreground": "#737aa2",
    accent: "#7aa2f7",
    "accent-foreground": "#1a1b26",
    success: "#9ece6a",
    "success-foreground": "#1a1b26",
    expense: "#f7768e",
    "expense-foreground": "#1a1b26",
    warning: "#e0af68",
    destructive: "#f7768e",
    "destructive-foreground": "#1a1b26",
    border: "#2c3047",
    input: "#2c3047",
    ring: "#7aa2f7",
    "tab-bar": "#1f2335",
    "tab-inactive": "#737aa2",
    "tab-active": "#7aa2f7",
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

export * from './motion';
export * from './fonts';
