import React, { useCallback } from 'react';
import {
  Pressable,
  ViewStyle,
  ActivityIndicator,
  Platform,
  Text,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cn } from '@/lib/utils';
import { useTheme } from '@/lib/theme';

import {
  FABVariant,
  getFABColors,
  fabSizes,
  fabShadows,
  fabAnimation,
  fabAccessibility,
  getFABBottomPosition,
} from './fab-tokens';

// Lucide icon type
interface LucideIcon {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export interface ExtendedFABProps {
  /** Icon component from lucide-react-native */
  icon: React.ComponentType<LucideIcon>;
  /** Text label */
  label: string;
  /** Press handler */
  onPress: () => void;
  /** Visual variant */
  variant?: FABVariant;
  /** Disabled state */
  disabled?: boolean;
  /** Loading state */
  loading?: boolean;
  /** Custom styles */
  style?: ViewStyle;
  /** Custom className */
  className?: string;
  /** Accessibility label (defaults to label text) */
  accessibilityLabel?: string;
  /** Accessibility hint */
  accessibilityHint?: string;
  /** Whether the screen has a TabBar */
  hasTabBar?: boolean;
  /** Custom position (overrides default positioning) */
  position?: 'bottom-right' | 'bottom-left' | 'bottom-center' | 'custom';
  /** Custom bottom position (when position is 'custom') */
  bottom?: number;
  /** Custom right position (when position is 'custom') */
  right?: number;
  /** Haptic feedback on press (requires expo-haptics) */
  hapticFeedback?: boolean;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Extended FAB Component
 * 
 * A Floating Action Button with a text label alongside the icon.
 * Best used when the action needs more context than just an icon.
 * 
 * @example
 * ```tsx
 * <ExtendedFAB
 *   icon={Plus}
 *   label="Add Transaction"
 *   onPress={() => setShowSheet(true)}
 * />
 * ```
 */
export function ExtendedFAB({
  icon: Icon,
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  style,
  className,
  accessibilityLabel = label,
  accessibilityHint,
  hasTabBar = true,
  position = 'bottom-right',
  bottom,
  right,
  hapticFeedback = true,
}: ExtendedFABProps) {
  const { isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const colors = getFABColors(variant, isDark);
  const isDisabled = disabled || loading;

  // Animation values
  const scale = useSharedValue(1);

  // Calculate position
  const getPositionStyles = (): ViewStyle => {
    if (position === 'custom') {
      return {
        position: 'absolute',
        right: right ?? 20,
        bottom: bottom ?? getFABBottomPosition(hasTabBar, insets.bottom),
      };
    }

    const basePosition: ViewStyle = {
      position: 'absolute',
      bottom: getFABBottomPosition(hasTabBar, insets.bottom),
    };

    switch (position) {
      case 'bottom-left':
        return { ...basePosition, left: 20 };
      case 'bottom-center':
        return { ...basePosition, alignSelf: 'center' };
      case 'bottom-right':
      default:
        return { ...basePosition, right: 20 };
    }
  };

  // Get shadow styles based on platform and state
  const getShadowStyles = (): ViewStyle => {
    if (isDisabled) {
      return Platform.select({
        ios: { shadowOpacity: 0 },
        android: { elevation: 0 },
        default: {},
      }) as ViewStyle;
    }

    if (isDark) {
      return Platform.select({
        ios: fabShadows.ios.dark,
        android: { elevation: fabShadows.android.default + 4 },
        default: {},
      }) as ViewStyle;
    }

    return Platform.select({
      ios: fabShadows.ios.default,
      android: { elevation: fabShadows.android.default },
      default: {},
    }) as ViewStyle;
  };

  // Animated styles
  const animatedStyles = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  // Press handlers
  const handlePressIn = useCallback(() => {
    if (isDisabled) return;
    
    scale.value = withTiming(fabAnimation.scale.pressed, {
      duration: fabAnimation.duration.fast,
    });
  }, [isDisabled, scale]);

  const handlePressOut = useCallback(() => {
    if (isDisabled) return;
    
    scale.value = withSpring(fabAnimation.scale.default, {
      damping: fabAnimation.easing.spring.friction,
      stiffness: fabAnimation.easing.spring.tension,
    });
  }, [isDisabled, scale]);

  const handlePress = useCallback(() => {
    if (isDisabled) return;

    // Haptic feedback placeholder
    if (hapticFeedback) {
      // Haptics logic would go here
    }

    onPress();
  }, [isDisabled, hapticFeedback, onPress]);

  // Android ripple config
  const androidRipple = Platform.OS === 'android' ? {
    color: 'rgba(255, 255, 255, 0.2)',
    foreground: true,
    borderless: false,
    radius: fabSizes.extended.height / 2,
  } : undefined;

  return (
    <AnimatedPressable
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={isDisabled}
      accessible={true}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{
        disabled: isDisabled,
        busy: loading,
      }}
      hitSlop={fabAccessibility.hitSlop}
      android_ripple={androidRipple}
      style={[
        {
          height: fabSizes.extended.height,
          paddingHorizontal: fabSizes.extended.paddingHorizontal,
          borderRadius: fabSizes.extended.borderRadius,
          backgroundColor: colors.background,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          ...getShadowStyles(),
        },
        getPositionStyles(),
        animatedStyles,
        style,
      ]}
      className={cn(
        // Opacity for disabled state
        isDisabled && 'opacity-50',
        className
      )}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={colors.foreground}
        />
      ) : (
        <Icon
          size={20}
          color={colors.foreground}
          strokeWidth={2.5}
        />
      )}
      <Text
        className={cn(
          'text-sm font-semibold',
          isDisabled && 'opacity-70'
        )}
        style={{ color: colors.foreground }}
      >
        {label}
      </Text>
    </AnimatedPressable>
  );
}
