import { View, Text, TouchableOpacity } from "react-native";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

interface SettingsToggleProps {
  title: string;
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  className?: string;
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
