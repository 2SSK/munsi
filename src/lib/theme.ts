/**
 * Tokyo Night Light/Dark Color Theme
 * Supports both light and dark mode color schemes
 */

export const colors = {
  light: {
    // Base colors
    background: "#f0f2f5",
    "background-secondary": "#e8eaed",
    foreground: "#1e293b",
    
    // Card & Surface
    card: "#ffffff",
    "card-foreground": "#1e293b",
    surface: "#ffffff",
    
    // Popover
    popover: "#ffffff",
    "popover-foreground": "#1e293b",
    
    // Primary (muted cyan/indigo)
    primary: "#4c8fe0",
    "primary-foreground": "#ffffff",
    
    // Secondary
    secondary: "#e2e4e8",
    "secondary-foreground": "#334155",
    
    // Muted
    muted: "#e6e8eb",
    "muted-foreground": "#737a8c",
    
    // Accent
    accent: "#4c8fe0",
    "accent-foreground": "#ffffff",
    
    // Success (income)
    success: "#2d9e6c",
    "success-foreground": "#ffffff",
    
    // Expense (muted red)
    expense: "#d94f4f",
    "expense-foreground": "#ffffff",
    
    // Danger/Destructive
    destructive: "#d94f4f",
    "destructive-foreground": "#ffffff",
    danger: "#d94f4f",
    
    // Warning
    warning: "#e0af68",
    
    // Info
    info: "#4c8fe0",
    
    // Border & Input
    border: "#cfd2d6",
    input: "#cfd2d6",
    ring: "#4c8fe0",
    
    // Tab bar
    "tab-bar": "#ffffff",
    "tab-inactive": "#8a919c",
    "tab-active": "#4c8fe0",
    
    // Overlay
    overlay: "rgba(30, 41, 59, 0.4)",
  },
  
  dark: {
    // Base colors (deep navy - Tokyo Night Dark)
    background: "#14161f",
    "background-secondary": "#1a1d28",
    foreground: "#e2e5ed",
    
    // Card & Surface
    card: "#1b1e29",
    "card-foreground": "#e2e5ed",
    surface: "#1b1e29",
    
    // Popover
    popover: "#161921",
    "popover-foreground": "#e2e5ed",
    
    // Primary (muted cyan)
    primary: "#5cb8e6",
    "primary-foreground": "#14161f",
    
    // Secondary
    secondary: "#262a3a",
    "secondary-foreground": "#d5d9e6",
    
    // Muted
    muted: "#262a38",
    "muted-foreground": "#8a919c",
    
    // Accent
    accent: "#5cb8e6",
    "accent-foreground": "#14161f",
    
    // Success (income - soft green)
    success: "#3ab07e",
    "success-foreground": "#14161f",
    
    // Expense (muted red)
    expense: "#e05555",
    "expense-foreground": "#ffffff",
    
    // Danger/Destructive
    destructive: "#e05555",
    "destructive-foreground": "#ffffff",
    danger: "#e05555",
    
    // Warning
    warning: "#e0af68",
    
    // Info
    info: "#5cb8e6",
    
    // Border & Input
    border: "#262a3a",
    input: "#2a2e3d",
    ring: "#5cb8e6",
    
    // Tab bar
    "tab-bar": "#1a1d28",
    "tab-inactive": "#8a919c",
    "tab-active": "#5cb8e6",
    
    // Overlay
    overlay: "rgba(0, 0, 0, 0.6)",
  },
};

// Type exports for TypeScript
export type ColorScheme = typeof colors.light;

// Utility to get colors based on color scheme
export const getColors = (isDark: boolean) => isDark ? colors.dark : colors.light;
