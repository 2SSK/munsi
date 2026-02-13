import { View, Text, Pressable } from "react-native";
import { LucideIcon } from "lucide-react-native";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

interface SettingsButtonProps {
  title: string;
  icon?: LucideIcon;
  variant?: "default" | "secondary" | "outline" | "destructive" | "dashed";
  onPress?: () => void;
  className?: string;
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
        "w-full py-3.5 px-4 rounded-xl flex-row items-center justify-center gap-2",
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
