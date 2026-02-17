import { View, Text, TouchableOpacity } from "react-native";
import { Switch } from "@/shared/ui/switch";
import { cn } from "@/shared/utils";

/**
 * SettingsToggle Component
 * 
 * A toggle row component combining a title/description with a Switch control.
 * Entire row is tappable for better UX.
 * 
 * @example
 * ```tsx
 * <SettingsToggle
 *   title="Enable Notifications"
 *   description="Receive push notifications"
 *   value={notificationsEnabled}
 *   onValueChange={setNotificationsEnabled}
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
}

export function SettingsToggle({
  title,
  description,
  value,
  onValueChange,
  className,
  disabled = false,
}: SettingsToggleProps) {
  return (
    <TouchableOpacity
      onPress={() => !disabled && onValueChange(!value)}
      activeOpacity={0.7}
      className={cn(
        "w-full px-4 py-4 flex-row items-center justify-between",
        disabled && "opacity-50",
        className
      )}
    >
      <View className="flex-1 pr-4">
        <Text className={cn("font-medium text-card-foreground", disabled && "text-muted-foreground")}>
          {title}
        </Text>
        {description && <Text className="text-sm text-muted-foreground mt-0.5">{description}</Text>}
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
