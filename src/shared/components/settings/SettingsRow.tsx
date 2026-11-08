import { View, Text, TouchableOpacity } from "react-native";
import { ChevronRight, LucideIcon } from "lucide-react-native";
import { Icon } from "@/shared/ui/icon";
import { cn } from "@/shared/utils";

/**
 * SettingsRow Component
 *
 * A grouped-list row per docs/design-system.md: optional 40pt icon tile,
 * 15px title, 13px meta, optional value, then a chevron or custom element.
 * Rows sit inside a `SettingsSection` card; every row but the last draws the
 * hairline below itself.
 *
 * @example
 * ```tsx
 * <SettingsRow
 *   icon={User}
 *   title="Profile"
 *   description="Manage your account"
 *   onPress={() => navigate('/profile')}
 * />
 * ```
 */

interface SettingsRowProps {
  /** Optional Lucide icon component */
  icon?: LucideIcon;
  /** Icon color (Tailwind class) */
  iconColor?: string;
  /** Icon background color (Tailwind class) */
  iconBgColor?: string;
  /** Row title */
  title: string;
  /** Optional description text */
  description?: string;
  /** Optional value to display on the right */
  value?: string;
  /** Show chevron right icon */
  showChevron?: boolean;
  /** Press handler */
  onPress?: () => void;
  /** Custom element to show on the right */
  rightElement?: React.ReactNode;
  /** Additional Tailwind classes */
  className?: string;
  /** Whether this is the last row (no border) */
  isLast?: boolean;
  /** Dim the row and ignore presses */
  disabled?: boolean;
}

export function SettingsRow({
  icon: IconComponent,
  iconColor = "text-secondary-foreground",
  iconBgColor = "bg-secondary",
  title,
  description,
  value,
  showChevron = true,
  onPress,
  rightElement,
  className,
  isLast = false,
  disabled = false,
}: SettingsRowProps) {
  const content = (
    <>
      {IconComponent && (
        <View
          className={cn(
            "w-10 h-10 rounded-xl items-center justify-center",
            iconBgColor
          )}
        >
          <Icon as={IconComponent} size={18} className={iconColor} />
        </View>
      )}

      <View className="flex-1">
        <Text className="text-[15px] font-sans-medium text-foreground" numberOfLines={1}>
          {title}
        </Text>
        {description ? (
          <Text className="font-sans text-[13px] text-muted-foreground mt-0.5" numberOfLines={2}>
            {description}
          </Text>
        ) : null}
      </View>

      {value ? (
        <Text className="font-sans text-[13px] text-muted-foreground">{value}</Text>
      ) : null}

      {rightElement}

      {onPress && showChevron && !rightElement ? (
        <Icon as={ChevronRight} size={18} className="text-muted-foreground" />
      ) : null}
    </>
  );

  const rowClass = cn(
    "w-full px-4 py-3.5 flex-row items-center gap-3",
    !isLast && "border-b border-border",
    disabled && "opacity-50",
    className
  );

  if (onPress) {
    return (
      <TouchableOpacity
        onPress={onPress}
        disabled={disabled}
        activeOpacity={0.6}
        accessibilityRole="button"
        className={rowClass}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return <View className={rowClass}>{content}</View>;
}
