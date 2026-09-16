/**
 * Category Color Palette
 *
 * Hex colors available for categories in the editor. Chosen for good contrast
 * in both light and dark themes.
 *
 * @module features/personal/constants/categoryColors
 */

export const CATEGORY_COLORS: string[] = [
  '#f97316', // orange
  '#ef4444', // red
  '#f43f5e', // rose
  '#ec4899', // pink
  '#a855f7', // purple
  '#8b5cf6', // violet
  '#6366f1', // indigo
  '#3b82f6', // blue
  '#0ea5e9', // sky
  '#06b6d4', // cyan
  '#14b8a6', // teal
  '#10b981', // emerald
  '#22c55e', // green
  '#84cc16', // lime
  '#eab308', // yellow
  '#f59e0b', // amber
  '#6b7280', // gray
];

export const DEFAULT_CATEGORY_COLOR = '#6366f1';

/**
 * Expand a color name (mock shorthand like 'orange') or hex into a hex value.
 * Falls back to the default when unrecognized.
 */
export function normalizeCategoryColor(color?: string | null): string {
  if (!color) return DEFAULT_CATEGORY_COLOR;
  if (color.startsWith('#')) return color;
  const named: Record<string, string> = {
    orange: '#f97316',
    red: '#ef4444',
    rose: '#f43f5e',
    pink: '#ec4899',
    purple: '#a855f7',
    violet: '#8b5cf6',
    indigo: '#6366f1',
    blue: '#3b82f6',
    sky: '#0ea5e9',
    cyan: '#06b6d4',
    teal: '#14b8a6',
    emerald: '#10b981',
    green: '#22c55e',
    lime: '#84cc16',
    yellow: '#eab308',
    amber: '#f59e0b',
    gray: '#6b7280',
    grey: '#6b7280',
  };
  return named[color.toLowerCase()] ?? DEFAULT_CATEGORY_COLOR;
}