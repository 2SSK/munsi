import { View, Text } from "react-native";
import { LucideIcon } from "lucide-react-native";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

interface SettingsSectionProps {
  title?: string;
  icon?: LucideIcon;
  children: React.ReactNode;
  className?: string;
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
