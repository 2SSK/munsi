import { View, Text } from "react-native";
import { LucideIcon } from "lucide-react-native";
import { Icon } from "@/shared/ui/icon";
import { cn } from "@/shared/utils";

/**
 * SettingsSection Component
 * 
 * A card-style container for grouping related settings rows with optional
 * title and icon header.
 * 
 * @example
 * ```tsx
 * <SettingsSection title="Account" icon={User}>
 *   <SettingsRow title="Email" value="user@example.com" />
 *   <SettingsRow title="Password" onPress={changePassword} />
 * </SettingsSection>
 * ```
 */

interface SettingsSectionProps {
  /** Optional section title */
  title?: string;
  /** Optional Lucide icon for section header */
  icon?: LucideIcon;
  /** Section content (typically SettingsRow components) */
  children: React.ReactNode;
  /** Additional Tailwind classes for container */
  className?: string;
  /** Additional Tailwind classes for header */
  headerClassName?: string;
}

export function SettingsSection({
  title,
  icon: IconComponent,
  children,
  className,
  headerClassName,
}: SettingsSectionProps) {
  return (
    <View className={cn("bg-card rounded-2xl border border-border/50 overflow-hidden", className)}>
      {title && (
        <View
          className={cn(
            "px-4 py-3 border-b border-border/50 flex-row items-center gap-3",
            headerClassName
          )}
        >
          {IconComponent && (
            <Icon as={IconComponent} size={18} className="text-muted-foreground" />
          )}
          <Text className="font-semibold text-card-foreground">{title}</Text>
        </View>
      )}
      {children}
    </View>
  );
}
