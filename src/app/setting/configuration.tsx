import { useState } from "react";
import type { ReactNode } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import {
  Bell,
  BellRing,
  Boxes,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Globe,
  Monitor,
  Moon,
  Sun,
} from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import { Switch } from "@/components/ui/switch";
import { Icon } from "@/components/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { useCurrency } from "@/features/settings";
import { useTheme } from "@/providers";

const themeOptions = [
  { id: "light" as const, icon: Sun, label: "Light" },
  { id: "dark" as const, icon: Moon, label: "Dark" },
  { id: "system" as const, icon: Monitor, label: "System" },
];

function ScreenHeader({ title }: { title: string }) {
  return (
    <View className={cn("px-3 h-14 flex-row items-center gap-1 bg-background", CONTENT_COLUMN_CLASS)}>
      <TouchableOpacity
        onPress={() => router.back()}
        activeOpacity={0.6}
        className="w-10 h-10 md:w-11 md:h-11 rounded-full items-center justify-center"
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <Icon as={ChevronLeft} size={22} className="text-foreground" />
      </TouchableOpacity>
      <Text className="flex-1 text-[17px] font-semibold text-foreground" numberOfLines={1}>
        {title}
      </Text>
    </View>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text className="px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </Text>
      <View className="bg-card rounded-2xl border border-border overflow-hidden">
        {children}
      </View>
    </View>
  );
}

interface RowProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  isFirst?: boolean;
  onPress?: () => void;
  trailing?: ReactNode;
}

function Row({ icon, title, description, isFirst, onPress, trailing }: RowProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.6}
      className={cn(
        "w-full px-4 py-3.5 flex-row items-center gap-3",
        !isFirst && "border-t border-border",
      )}
    >
      <View className="w-10 h-10 rounded-xl bg-secondary items-center justify-center">
        <Icon as={icon} size={18} className="text-secondary-foreground" />
      </View>
      <View className="flex-1">
        <Text className="text-[15px] font-medium text-foreground" numberOfLines={1}>
          {title}
        </Text>
        {description ? (
          <Text className="text-[13px] text-muted-foreground mt-0.5" numberOfLines={1}>
            {description}
          </Text>
        ) : null}
      </View>
      {trailing}
    </TouchableOpacity>
  );
}

export default function ConfigurationScreen() {
  const insets = useSafeAreaInsets();
  const { theme, setTheme } = useTheme();
  const [pushNotifications, setPushNotifications] = useState(true);
  const [reminders, setReminders] = useState(true);
  const { currency } = useCurrency();

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader title="Configuration" />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <Group label="Appearance">
          {themeOptions.map(({ id, icon, label }, index) => (
            <Row
              key={id}
              icon={icon}
              title={label}
              isFirst={index === 0}
              onPress={() => setTheme(id)}
              trailing={
                theme === id ? (
                  <Icon as={Check} size={18} className="text-primary" />
                ) : null
              }
            />
          ))}
        </Group>

        <Group label="Language">
          <Row
            icon={Globe}
            title="Language"
            isFirst
            trailing={<Text className="text-[13px] text-muted-foreground">English</Text>}
          />
        </Group>

        <Group label="Notifications">
          <Row
            icon={Bell}
            title="Push notifications"
            isFirst
            onPress={() => setPushNotifications(!pushNotifications)}
            trailing={
              <Switch
                checked={pushNotifications}
                onCheckedChange={setPushNotifications}
                nativeID="toggle-push-notifications"
              />
            }
          />
          <Row
            icon={BellRing}
            title="Reminders"
            onPress={() => setReminders(!reminders)}
            trailing={
              <Switch
                checked={reminders}
                onCheckedChange={setReminders}
                nativeID="toggle-reminders"
              />
            }
          />
        </Group>

        <Group label="Data">
          <Row
            icon={Boxes}
            title="Categories"
            description="Create and edit categories"
            isFirst
            onPress={() => router.push("/setting/categories")}
            trailing={<Icon as={ChevronRight} size={18} className="text-muted-foreground" />}
          />
          <Row
            icon={CircleDollarSign}
            title="Currency"
            description="Default display currency"
            onPress={() => router.push("/setting/currency")}
            trailing={
              <View className="flex-row items-center gap-1">
                <Text className="font-mono text-[13px] text-muted-foreground">{currency}</Text>
                <Icon as={ChevronRight} size={18} className="text-muted-foreground" />
              </View>
            }
          />
        </Group>
      </ScrollView>
    </SafeAreaView>
  );
}
