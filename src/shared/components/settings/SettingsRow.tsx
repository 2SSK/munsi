import { View, Text, TouchableOpacity } from "react-native";
import { ChevronRight, LucideIcon } from "lucide-react-native";
import { Icon } from "@/shared/ui/icon";
import { cn } from "@/shared/utils";

/**
 * SettingsRow Component
 * 
 * A flexible row component for settings lists with icon, title, description,
 * value display, and optional chevron or custom right element.
 * 
 * @example
 * ```tsx
 * <SettingsRow
 *   icon={User}
 *   title="Profile"
 *   description="Manage your account"
 *   onPress={() => navigate('/profile')}
 *   showChevron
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
}

export function SettingsRow({
  icon: IconComponent,
  iconColor = "text-muted-foreground",
  iconBgColor = "bg-secondary",
  title,
  description,
  value,
  showChevron = true,
  onPress,
  rightElement,
  className,
  isLast = false,
}: SettingsRowProps) {
  if (onPress) {
    return (
      <TouchableOpacity 
        onPress={onPress} 
        activeOpacity={0.7}
        className={cn("w-full", className)}
      >
        <View
          className={cn(
            "w-full px-4 py-3.5 flex-row items-center gap-3",
            !isLast && "border-b border-border/50"
          )}
        >
          {IconComponent && (
            <View
              className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center",
                iconBgColor
              )}
            >
              <Icon as={IconComponent} size={18} className={iconColor} />
            </View>
          )}

          <View className="flex-1">
            <Text className="font-medium text-card-foreground">{title}</Text>
            {description && (
              <Text className="text-xs text-muted-foreground mt-0.5">
                {description}
              </Text>
            )}
          </View>

          {value && (
            <Text className="text-sm text-muted-foreground">{value}</Text>
          )}

          {rightElement}

          {showChevron && !rightElement && (
            <Icon
              as={ChevronRight}
              size={18}
              className="text-muted-foreground"
            />
          )}
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <View
      className={cn(
        "w-full px-4 py-3.5 flex-row items-center gap-3",
        !isLast && "border-b border-border/50",
        className
      )}
    >
      {IconComponent && (
        <View
          className={cn(
            "w-10 h-10 rounded-xl flex items-center justify-center",
            iconBgColor
          )}
        >
          <Icon as={IconComponent} size={18} className={iconColor} />
        </View>
      )}

      <View className="flex-1">
        <Text className="font-medium text-card-foreground">{title}</Text>
        {description && (
          <Text className="text-xs text-muted-foreground mt-0.5">
            {description}
          </Text>
        )}
      </View>

      {value && <Text className="text-sm text-muted-foreground">{value}</Text>}

      {rightElement}

      {showChevron && !rightElement && (
        <Icon as={ChevronRight} size={18} className="text-muted-foreground" />
      )}
    </View>
  );
}
