import * as React from 'react';
import {
  Pressable,
  Animated,
  ViewStyle,
  Platform,
  type GestureResponderEvent,
  type PressableProps,
} from 'react-native';
import * as Haptics from 'expo-haptics';

const { useRef, useEffect } = React;
import { cva, type VariantProps } from 'class-variance-authority';
import type { LucideIcon } from 'lucide-react-native';

import { cn } from '@/lib/utils';
import { Icon } from '@/components/ui/icon';
import { DURATION, EASE_OUT, PRESS_SCALE, RISE_DISTANCE } from '@/shared/theme/motion';

/**
 * Floating Action Button Variants using CVA
 * Provides consistent styling with type-safe variants
 */
const floatingButtonVariants = cva(
  'items-center justify-center rounded-full',
  {
    variants: {
      variant: {
        primary: 'bg-primary',
        secondary: 'bg-secondary active:bg-secondary/80',
        danger: 'bg-destructive active:bg-destructive/90',
        success: 'bg-success active:bg-success/90',
      },
      size: {
        sm: 'w-12 h-12',      // 48dp
        default: 'w-14 h-14', // 56dp
        lg: 'w-16 h-16',      // 64dp
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'default',
    },
  }
);

/**
 * Icon color variants matching button variants
 */
const iconColorVariants = cva('', {
  variants: {
    variant: {
      primary: 'text-primary-foreground',
      secondary: 'text-secondary-foreground',
      danger: 'text-destructive-foreground',
      success: 'text-success-foreground',
    },
  },
  defaultVariants: {
    variant: 'primary',
  },
});

/**
 * Icon size mapping based on button size
 */
const iconSizeMap = {
  sm: 20,
  default: 24,
  lg: 28,
} as const;

/**
 * Position type for FAB placement
 */
type FABPosition = 'bottom-right' | 'bottom-left' | 'bottom-center';

/**
 * Props interface for FloatingButton component
 */
interface FloatingButtonProps extends Omit<PressableProps, 'onPress'> {
  /** Icon component from lucide-react-native (required) */
  icon: LucideIcon;
  /** Press handler (required) */
  onPress: () => void;
  /** Visual variant (default: 'primary') */
  variant?: 'primary' | 'secondary' | 'danger' | 'success';
  /** Size variant (default: 'default') */
  size?: 'sm' | 'default' | 'lg';
  /** Position on screen (default: 'bottom-right') */
  position?: FABPosition;
  /** Accessibility label (required) */
  accessibilityLabel: string;
  /** Test ID for testing */
  testID?: string;
  /** Distance from bottom in pixels (default: 96) */
  bottomOffset?: number;
  /** Distance from left/right in pixels (default: 20) */
  horizontalOffset?: number;
  /** Shadow opacity for iOS (default: 0.18) */
  shadowOpacity?: number;
  /** Elevation for Android (default: 6) */
  elevation?: number;
  /** Whether to animate entry (default: true) */
  animated?: boolean;
  /** Scale value when pressed (default: 0.95) */
  pressScale?: number;
}

/**
 * Floating Action Button (FAB) Component
 * 
 * A reusable, accessible floating action button with smooth animations,
 * following Material Design guidelines and supporting iOS 18+ / Android 15+.
 * 
 * Features:
 * - Smooth press animations using native driver
 * - Platform-specific shadows (iOS shadow props, Android elevation)
 * - Entry animation with fade and slide
 * - Full accessibility support
 * - Type-safe variants
 * 
 * @example
 * ```tsx
 * // Basic usage - Primary FAB at bottom-right
 * <FloatingButton 
 *   icon={Plus}
 *   onPress={() => setShowSheet(true)}
 *   accessibilityLabel="Add transaction"
 * />
 * 
 * // Secondary variant, small size, bottom-left
 * <FloatingButton 
 *   variant="secondary"
 *   size="sm"
 *   position="bottom-left"
 *   icon={Edit}
 *   onPress={handleEdit}
 *   accessibilityLabel="Edit item"
 * />
 * 
 * // Danger variant with custom offsets
 * <FloatingButton 
 *   variant="danger"
 *   icon={Trash}
 *   onPress={handleDelete}
 *   bottomOffset={120}
 *   horizontalOffset={30}
 *   accessibilityLabel="Delete item"
 * />
 * ```
 */
function FloatingButton({
  icon,
  onPress,
  variant = 'primary',
  size = 'default',
  position = 'bottom-right',
  accessibilityLabel,
  testID,
  bottomOffset = 96,
  horizontalOffset = 20,
  shadowOpacity = 0.18,
  elevation = 6,
  animated = true,
  pressScale = PRESS_SCALE.icon,
  disabled,
  style,
  className,
  onPressIn,
  onPressOut,
  ...props
}: FloatingButtonProps) {
  // Animation values
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const opacityAnim = useRef(new Animated.Value(animated ? 0 : 1)).current;
  const translateYAnim = useRef(new Animated.Value(animated ? RISE_DISTANCE : 0)).current;

  // Entry: rise + fade on the shared curve
  useEffect(() => {
    if (animated) {
      Animated.parallel([
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: DURATION.slow,
          easing: EASE_OUT,
          useNativeDriver: true,
        }),
        Animated.timing(translateYAnim, {
          toValue: 0,
          duration: DURATION.slow,
          easing: EASE_OUT,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [animated, opacityAnim, translateYAnim]);

  const animateScale = (toValue: number) =>
    Animated.timing(scaleAnim, {
      toValue,
      duration: DURATION.quick,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();

  const handlePressIn = (event: GestureResponderEvent) => {
    animateScale(pressScale);
    onPressIn?.(event);
  };

  const handlePressOut = (event: GestureResponderEvent) => {
    animateScale(1);
    onPressOut?.(event);
  };

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress();
  };

  // Get position styles based on position prop
  const getPositionStyles = (): ViewStyle => {
    const basePosition: ViewStyle = {
      position: 'absolute',
      bottom: bottomOffset,
    };

    switch (position) {
      case 'bottom-left':
        return { ...basePosition, left: horizontalOffset };
      case 'bottom-center':
        return { ...basePosition, alignSelf: 'center' };
      case 'bottom-right':
      default:
        return { ...basePosition, right: horizontalOffset };
    }
  };

  // Platform-specific shadow styles
  const getShadowStyles = (): ViewStyle => {
    return Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: disabled ? 0 : shadowOpacity,
        shadowRadius: 16,
      },
      android: {
        elevation: disabled ? 0 : elevation,
      },
      default: {},
    }) as ViewStyle;
  };

  // Combine animated styles
  const animatedStyle: Animated.WithAnimatedValue<ViewStyle> = {
    opacity: opacityAnim,
    transform: [{ scale: scaleAnim }, { translateY: translateYAnim }],
  };

  const resolvedIconSize = iconSizeMap[size];

  // Combine container styles (positioning, shadows, animation)
  const containerStyle: ViewStyle = {
    ...getPositionStyles(),
    ...getShadowStyles(),
  };

  return (
    <Animated.View
      style={[containerStyle, animatedStyle]}
      pointerEvents="box-none"
    >
      <Pressable
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled}
        testID={testID}
        accessible={true}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled: disabled ?? false }}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        android_ripple={
          Platform.OS === 'android'
            ? {
                color: 'rgba(255, 255, 255, 0.2)',
                foreground: true,
                borderless: true,
              }
            : undefined
        }
        style={style}
        className={cn(
          floatingButtonVariants({ variant, size }),
          disabled && 'opacity-50',
          className
        )}
        {...props}
      >
        <Icon
          as={icon}
          size={resolvedIconSize}
          className={cn(iconColorVariants({ variant }))}
        />
      </Pressable>
    </Animated.View>
  );
}

// Export component and types
export { FloatingButton, floatingButtonVariants, iconColorVariants };
export type { FloatingButtonProps, FABPosition };

// Default export for convenience
export default FloatingButton;
