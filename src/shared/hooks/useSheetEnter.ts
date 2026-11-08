import { useEffect } from 'react';
import { useWindowDimensions } from 'react-native';
import {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type AnimatedStyle,
} from 'react-native-reanimated';
import type { ViewStyle } from 'react-native';

import { DURATION, EASE_OUT_WORKLET } from '@/shared/theme/motion';

/**
 * Slide-up for a bottom panel inside a `Modal`, driven by a shared value.
 *
 * Reanimated layout animations (`entering={SlideInDown}`) inside a Modal on
 * Android with the new architecture leave the panel laid out off-screen
 * (seen on RN 0.81 / Reanimated 4.1), so sheets animate a plain transform.
 */
export function useSheetEnter(visible: boolean): AnimatedStyle<ViewStyle> {
  const { height } = useWindowDimensions();
  const offset = useSharedValue(height);

  useEffect(() => {
    if (!visible) return;
    offset.value = height;
    offset.value = withTiming(0, { duration: DURATION.normal, easing: EASE_OUT_WORKLET });
  }, [visible, height, offset]);

  return useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));
}
