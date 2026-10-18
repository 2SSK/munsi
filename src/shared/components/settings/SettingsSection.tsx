import { View, Text } from "react-native";
import { LucideIcon } from "lucide-react-native";
import { cn } from "@/shared/utils";

/**
 * SettingsSection Component
 *
 * A grouped card per docs/design-system.md, with its title as a micro-label
 * above the card rather than a header row inside it.
 *
 * @example
 * ```tsx
 * <SettingsSection title="Account">
 *   <SettingsRow title="Email" value="user@example.com" />
 *   <SettingsRow title="Password" onPress={changePassword} isLast />
 * </SettingsSection>
 * ```
 */

interface SettingsSectionProps {
  /** Optional section title, shown as a micro-label above the card */
  title?: string;
  /**
   * Accepted for backward compatibility; the calm micro-label has no icon,
   * so this is not rendered.
   */
  icon?: LucideIcon;
  /** Section content (typically SettingsRow components) */
  children: React.ReactNode;
  /** Additional Tailwind classes for the card */
  className?: string;
  /** Additional Tailwind classes for the micro-label */
  headerClassName?: string;
}

export function SettingsSection({
  title,
  children,
  className,
  headerClassName,
}: SettingsSectionProps) {
  const card = (
    <View className={cn("bg-card rounded-2xl border border-border overflow-hidden", className)}>
      {children}
    </View>
  );

  if (!title) return card;

  return (
    <View className="gap-2">
      <Text
        className={cn(
          "px-1 text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground",
          headerClassName
        )}
      >
        {title}
      </Text>
      {card}
    </View>
  );
}
