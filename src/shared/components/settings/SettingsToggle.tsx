import { View, Text, TouchableOpacity } from "react-native";
import { LucideIcon } from "lucide-react-native";
import { Icon } from "@/shared/ui/icon";
import { Switch } from "@/shared/ui/switch";
import { cn } from "@/shared/utils";

/**
 * SettingsToggle Component
 *
 * A grouped-list row with a Switch, matching SettingsRow's geometry. The
 * whole row is tappable.
 *
 * @example
 * ```tsx
 * <SettingsToggle
 *   title="Enable Notifications"
 *   description="Receive push notifications"
 *   value={notificationsEnabled}
 *   onValueChange={setNotificationsEnabled}
 *   isLast
 * />
 * ```
 */

interface SettingsToggleProps {
  /** Toggle label */
  title: string;
  /** Optional description text */
  description?: string;
  /** Current toggle state */
  value: boolean;
  /** Handler for value changes */
  onValueChange: (value: boolean) => void;
  /** Additional Tailwind classes */
  className?: string;
  /** Disabled state */
  disabled?: boolean;
  /** Optional Lucide icon, drawn in the standard tile */
  icon?: LucideIcon;
  /** Whether this is the last row (no border) */
  isLast?: boolean;
}

export function SettingsToggle({
  title,
  description,
  value,
  onValueChange,
  className,
  disabled = false,
  icon: IconComponent,
  isLast = false,
}: SettingsToggleProps) {
  return (
    <TouchableOpacity
      onPress={() => !disabled && onValueChange(!value)}
      activeOpacity={0.6}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      className={cn(
        "w-full px-4 py-3.5 flex-row items-center gap-3",
        !isLast && "border-b border-border",
        disabled && "opacity-50",
        className
      )}
    >
      {IconComponent && (
        <View className="w-10 h-10 rounded-xl bg-secondary items-center justify-center">
          <Icon as={IconComponent} size={18} className="text-secondary-foreground" />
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

      <Switch
        checked={value}
        onCheckedChange={onValueChange}
        disabled={disabled}
        nativeID={`toggle-${title}`}
      />
    </TouchableOpacity>
  );
}
