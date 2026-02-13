import { View, Text, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

interface SettingsHeaderProps {
  title: string;
  showBack?: boolean;
  rightElement?: React.ReactNode;
  className?: string;
}

export function SettingsHeader({
  title,
  showBack = true,
  rightElement,
  className,
}: SettingsHeaderProps) {
  const router = useRouter();

  return (
    <View
      className={cn(
        "px-4 py-3 flex-row items-center gap-3 border-b border-border/50 bg-card",
        className
      )}
    >
      {showBack && (
        <Pressable
          onPress={() => router.back()}
          className="p-2 -ml-2 rounded-full active:bg-muted"
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Icon as={ArrowLeft} size={22} className="text-foreground" />
        </Pressable>
      )}

      <Text className="flex-1 text-lg font-semibold text-foreground" numberOfLines={1}>
        {title}
      </Text>

      {rightElement && <View>{rightElement}</View>}
    </View>
  );
}
