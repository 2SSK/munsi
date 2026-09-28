import { View, Text, Pressable } from "react-native";
import { LucideIcon } from "lucide-react-native";
import { Icon } from "@/shared/ui/icon";
import { cn } from "@/shared/utils";

/**
 * SettingsButton Component
 * 
 * A stylized button designed for settings screens with icon support and multiple variants.
 * Provides haptic feedback through native Pressable component.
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
    default: "bg-primary active:bg-primary/90",
    secondary: "bg-secondary active:bg-secondary/80",
    outline: "border border-border bg-background active:bg-muted",
    destructive: "bg-destructive active:bg-destructive/90",
    dashed: "border-2 border-dashed border-border active:border-primary active:bg-muted",
  };

  const textStyles = {
    default: "text-primary-foreground",
    secondary: "text-secondary-foreground",
    outline: "text-foreground",
    destructive: "text-destructive-foreground",
    dashed: "text-muted-foreground active:text-primary",
  };

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      className={cn(
        // Height here is `py-3.5` + the label's own line box, so it lands right
        // on the 44pt floor and can slip under it depending on the platform font
        // metrics. `md:min-h-11` states the floor outright on tablet instead of
        // inferring it from padding; the phone padding is unchanged.
        "w-full py-3.5 px-4 rounded-xl flex-row items-center justify-center gap-2 md:min-h-11",
        variantStyles[variant],
        disabled && "opacity-50",
        className
      )}
    >
      {IconComponent && <Icon as={IconComponent} size={18} className={textStyles[variant]} />}
      <Text className={cn("font-medium", textStyles[variant])}>{title}</Text>
    </Pressable>
  );
}
