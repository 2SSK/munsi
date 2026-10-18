import type { ReactNode } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import Animated, { SlideInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X } from "lucide-react-native";

import { Icon } from "@/shared/ui/icon";
import { contentColumnStyle } from "@/shared/components/layout/ContentColumn";
import { DURATION, EASE_OUT_WORKLET } from "@/shared/theme/motion";
import { useTranslation } from "react-i18next";

interface SheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  /** Optional trailing header action (e.g. "Manage"). */
  action?: ReactNode;
  /** Panel height as a fraction of the screen; content scrolls inside. */
  heightClassName?: string;
  children: ReactNode;
}

/**
 * Shared bottom sheet (shared/ui): dimmed backdrop (tap to close),
 * panel slides up on the shared curve and respects the bottom inset.
 * Capped to the content column; at `md+` it becomes a fully bordered,
 * fully rounded panel (same rule as AddTransactionSheet).
 */
export function Sheet({
  visible,
  title,
  onClose,
  action,
  heightClassName,
  children,
}: SheetProps) {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end">
        <Pressable
          className="absolute inset-0 bg-black/50"
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t("common.close")}
        />
        <Animated.View
          entering={SlideInDown.duration(DURATION.normal).easing(EASE_OUT_WORKLET)}
          className={`bg-card rounded-t-3xl md:rounded-3xl border-t border-border md:border ${heightClassName ?? ""}`}
          style={[contentColumnStyle, { paddingBottom: Math.max(insets.bottom, 12) }]}
        >
          <View className="items-center pt-2.5 pb-1">
            <View className="w-9 h-1 rounded-full bg-border" />
          </View>
          <View className="flex-row items-center px-5 pt-1 pb-3">
            <Text className="flex-1 text-[17px] font-sans-semibold text-foreground">
              {title}
            </Text>
            {action}
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={t("common.close")}
              className="ml-3 w-8 h-8 rounded-full bg-secondary items-center justify-center"
            >
              <Icon as={X} size={16} className="text-muted-foreground" />
            </Pressable>
          </View>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}
