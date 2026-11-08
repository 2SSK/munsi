import { View, Text, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { Icon } from "@/shared/ui/icon";
import { cn } from "@/shared/utils";
import { useTranslation } from "react-i18next";

/**
 * SettingsHeader Component
 *
 * Sub-screen header per docs/design-system.md: a 40pt round back button
 * (44pt on tablet), a 17px semibold title, on the screen background with no
 * bottom border.
 *
 * @example
 * ```tsx
 * <SettingsHeader
 *   title="Account Settings"
 *   rightElement={<SaveButton />}
 * />
 * ```
 */

interface SettingsHeaderProps {
  /** Header title text */
  title: string;
  /** Show back navigation button */
  showBack?: boolean;
  /** Optional element to show on the right side */
  rightElement?: React.ReactNode;
  /** Additional Tailwind classes */
  className?: string;
}

export function SettingsHeader({
  title,
  showBack = true,
  rightElement,
  className,
}: SettingsHeaderProps) {
  const router = useRouter();
  const { t } = useTranslation();

  return (
    <View
      className={cn(
        "px-3 h-14 flex-row items-center gap-1 bg-background",
        className
      )}
    >
      {showBack ? (
        <TouchableOpacity
          onPress={() => router.back()}
          activeOpacity={0.6}
          className="w-10 h-10 md:w-11 md:h-11 rounded-full items-center justify-center"
          accessibilityRole="button"
          accessibilityLabel={t("common.back")}
        >
          <Icon as={ChevronLeft} size={22} className="text-foreground" />
        </TouchableOpacity>
      ) : (
        <View className="w-2" />
      )}

      <Text className="flex-1 text-[17px] font-sans-semibold text-foreground" numberOfLines={1}>
        {title}
      </Text>

      {rightElement ? <View>{rightElement}</View> : null}
    </View>
  );
}
