import { View, Text, Pressable } from "react-native";
import { ChevronRight, LucideIcon } from "lucide-react-native";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

interface SettingsRowProps {
  icon?: LucideIcon;
  iconColor?: string;
  iconBgColor?: string;
  title: string;
  description?: string;
  value?: string;
  showChevron?: boolean;
  onPress?: () => void;
  rightElement?: React.ReactNode;
  className?: string;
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
  const Content = (
    <View
      className={cn(
        "w-full px-4 py-3.5 flex-row items-center gap-3",
        !isLast && "border-b border-border/50",
        onPress && "active:bg-muted/50",
        className
      )}
    >
      {IconComponent && (
        <View
          className={cn("w-10 h-10 rounded-xl flex items-center justify-center", iconBgColor)}
        >
          <Icon as={IconComponent} size={18} className={iconColor} />
        </View>
      )}

      <View className="flex-1">
        <Text className="font-medium text-card-foreground">{title}</Text>
        {description && (
          <Text className="text-xs text-muted-foreground mt-0.5">{description}</Text>
        )}
      </View>

      {value && <Text className="text-sm text-muted-foreground">{value}</Text>}

      {rightElement}

      {showChevron && !rightElement && (
        <Icon as={ChevronRight} size={18} className="text-muted-foreground" />
      )}
    </View>
  );

  if (onPress) {
    return (
      <Pressable onPress={onPress} className="w-full">
        {Content}
      </Pressable>
    );
  }

  return Content;
}
