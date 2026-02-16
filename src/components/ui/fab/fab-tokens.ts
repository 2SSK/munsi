/**
 * Floating Action Button (FAB) Design Tokens
 * Single source of truth for FAB styling across the app
 */

import { ViewStyle } from 'react-native';

// ============================================
// Color Tokens
// ============================================

export const fabColors = {
  light: {
    primary: {
      background: '#3173dd',
      foreground: '#ffffff',
      shadow: 'rgba(0, 0, 0, 0.3)',
    },
    secondary: {
      background: '#e2e4e9',
      foreground: '#1b294b',
      shadow: 'rgba(0, 0, 0, 0.15)',
    },
    danger: {
      background: '#d74242',
      foreground: '#ffffff',
      shadow: 'rgba(215, 66, 66, 0.4)',
    },
    success: {
      background: '#25a777',
      foreground: '#ffffff',
      shadow: 'rgba(37, 167, 119, 0.4)',
    },
    neutral: {
      background: '#ffffff',
      foreground: '#0f1729',
      border: '#dcdfe4',
      shadow: 'rgba(0, 0, 0, 0.1)',
    },
  },
  dark: {
    primary: {
      background: '#65c8f6',
      foreground: '#161927',
      shadow: 'rgba(0, 0, 0, 0.5)',
    },
    secondary: {
      background: '#2d3043',
      foreground: '#dadee7',
      shadow: 'rgba(0, 0, 0, 0.4)',
    },
    danger: {
      background: '#e55d5d',
      foreground: '#ffffff',
      shadow: 'rgba(229, 93, 93, 0.4)',
    },
    success: {
      background: '#36d399',
      foreground: '#161927',
      shadow: 'rgba(54, 211, 153, 0.4)',
    },
    neutral: {
      background: '#1e2134',
      foreground: '#f0f1f5',
      border: '#2d3043',
      shadow: 'rgba(0, 0, 0, 0.3)',
    },
  },
};

export type FABVariant = 'primary' | 'secondary' | 'danger' | 'success' | 'neutral';

export const getFABColors = (variant: FABVariant, isDark: boolean) => {
  return fabColors[isDark ? 'dark' : 'light'][variant];
};

// ============================================
// Size Tokens
// ============================================

export const fabSizes = {
  sm: 48,
  default: 56,
  lg: 64,
  extended: {
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 16,
  },
};

export type FABSize = 'sm' | 'default' | 'lg';

export const getFABSize = (size: FABSize) => fabSizes[size];

// ============================================
// Spacing Tokens
// ============================================

export const fabSpacing = {
  position: {
    right: 20,
    bottom: {
      default: 24,
      withTabBar: 104, // 80 tabBar + 24 spacing
    },
  },
  gap: {
    stacked: 16,
    horizontal: 12,
  },
  icon: {
    sm: 20,
    default: 24,
    lg: 28,
  },
};

// ============================================
// Shadow/Elevation Tokens
// ============================================

export const fabShadows = {
  ios: {
    default: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 4.65,
    } as ViewStyle,
    elevated: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.4,
      shadowRadius: 6,
    } as ViewStyle,
    pressed: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.2,
      shadowRadius: 3,
    } as ViewStyle,
    dark: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.5,
      shadowRadius: 6,
    } as ViewStyle,
  },
  android: {
    default: 8,
    elevated: 12,
    pressed: 4,
  },
};

// ============================================
// Animation Tokens
// ============================================

export const fabAnimation = {
  duration: {
    fast: 100,
    normal: 200,
    slow: 300,
    entry: 300,
  },
  easing: {
    easeOut: [0.4, 0, 0.2, 1] as const,
    easeOutExpo: [0.16, 1, 0.3, 1] as const,
    easeIn: [0.4, 0, 1, 1] as const,
    spring: {
      tension: 300,
      friction: 10,
    },
  },
  scale: {
    default: 1,
    pressed: 0.92,
    hover: 1.05,
  },
};

// ============================================
// Accessibility Constants
// ============================================

export const fabAccessibility = {
  minContrastRatio: 4.5, // WCAG AA
  hitSlop: { top: 8, bottom: 8, left: 8, right: 8 },
  focusRing: {
    light: {
      borderWidth: 2,
      borderColor: '#3173dd',
    },
    dark: {
      borderWidth: 2,
      borderColor: '#65c8f6',
    },
  },
};

// ============================================
// TabBar Constants
// ============================================

export const TAB_BAR_HEIGHT = 80;

/**
 * Calculate FAB bottom position based on context
 */
export const getFABBottomPosition = (
  hasTabBar: boolean,
  safeAreaBottom: number = 0
): number => {
  if (hasTabBar) {
    return safeAreaBottom + TAB_BAR_HEIGHT + 24;
  }
  return safeAreaBottom + 24;
};
