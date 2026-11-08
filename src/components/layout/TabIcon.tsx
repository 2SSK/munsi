import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import type { LucideIcon } from "lucide-react-native";
import { DURATION, EASE_OUT_WORKLET } from "@/shared/theme/motion";

interface TabIconProps {
  icon: LucideIcon;
  color: string;
  focused: boolean;
}

const DOT = 4;
const PILL = 16;

/**
 * Tab icon with a workspace-style indicator: an idle dot under the active tab
 * that stretches into a pill (mirrors the quickshell workspace widget).
 */
export function TabIcon({ icon: IconComponent, color, focused }: TabIconProps) {
  const progress = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(focused ? 1 : 0, {
      duration: DURATION.normal,
      easing: EASE_OUT_WORKLET,
    });
  }, [focused, progress]);

  const indicatorStyle = useAnimatedStyle(() => ({
    width: DOT + (PILL - DOT) * progress.value,
    opacity: progress.value,
  }));

  return (
    <View className="items-center gap-1.5">
      <IconComponent color={color} size={22} strokeWidth={focused ? 2.25 : 1.75} />
      <Animated.View
        style={[{ height: DOT, borderRadius: DOT / 2, backgroundColor: color }, indicatorStyle]}
      />
    </View>
  );
}
