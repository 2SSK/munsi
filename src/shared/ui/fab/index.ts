/**
 * Floating Action Button (FAB) Components
 * 
 * A comprehensive set of floating action button components for the Munsi app.
 * All components follow Material Design 3 guidelines with Tokyo Night theming.
 * 
 * @example
 * ```tsx
 * import { FAB, ExtendedFAB } from '@/components/ui/fab';
 * 
 * // Basic FAB
 * <FAB
 *   icon={Plus}
 *   onPress={() => setShowSheet(true)}
 *   accessibilityLabel="Add transaction"
 * />
 * 
 * // Extended FAB with label
 * <ExtendedFAB
 *   icon={Plus}
 *   label="Add Transaction"
 *   onPress={() => setShowSheet(true)}
 * />
 * ```
 */

export { FAB, type FABProps } from './FAB';
export { ExtendedFAB, type ExtendedFABProps } from './ExtendedFAB';
export {
  // Design tokens for custom implementations
  fabColors,
  fabSizes,
  fabSpacing,
  fabShadows,
  fabAnimation,
  fabAccessibility,
  getFABColors,
  getFABSize,
  getFABBottomPosition,
  TAB_BAR_HEIGHT,
  type FABVariant,
  type FABSize,
} from './fab-tokens';
