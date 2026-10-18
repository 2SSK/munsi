import { Text, TouchableOpacity } from "react-native";
import { LucideIcon } from "lucide-react-native";
import { Icon } from "@/shared/ui/icon";
import { cn } from "@/shared/utils";

/**
 * SettingsButton Component
 *
 * A pill button per docs/design-system.md. Primary is the one accent action;
 * destructive is red text on a secondary pill, not a red slab.
 *
 * @example
 * ```tsx
 * <SettingsButton
 *   title="Save Changes"
 *   icon={Save}
 *   variant="default"
 *   onPress={handleSave}
 * />
 * ```
 */

interface SettingsButtonProps {
  /** Button label text */
  title: string;
  /** Optional Lucide icon component */
  icon?: LucideIcon;
  /** Visual style variant */
  variant?: "default" | "secondary" | "outline" | "destructive" | "dashed";
  /** Press handler */
  onPress?: () => void;
  /** Additional Tailwind classes */
  className?: string;
  /** Disabled state */
  disabled?: boolean;
}

export function SettingsButton({
  title,
  icon: IconComponent,
  variant = "default",
  onPress,
  className,
  disabled = false,
}: SettingsButtonProps) {
  const variantStyles = {
    default: "bg-primary",
    secondary: "bg-secondary",
    outline: "border border-border bg-background",
    destructive: "bg-secondary",
    dashed: "border border-dashed border-border",
  };

  const textStyles = {
    default: "text-primary-foreground",
    secondary: "text-foreground",
    outline: "text-foreground",
    destructive: "text-expense",
    dashed: "text-muted-foreground",
  };

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.8}
      accessibilityRole="button"
      className={cn(
        // `h-12` is 48pt everywhere; `md:min-h-11` states the 44pt tablet
        // floor outright so a caller's className can't shrink it below that.
        "w-full h-12 px-5 rounded-full flex-row items-center justify-center gap-2 md:min-h-11",
        variantStyles[variant],
        disabled && "opacity-50",
        className
      )}
    >
      {IconComponent && <Icon as={IconComponent} size={18} className={textStyles[variant]} />}
      <Text className={cn("text-[15px] font-sans-semibold", textStyles[variant])}>{title}</Text>
    </TouchableOpacity>
  );
}
