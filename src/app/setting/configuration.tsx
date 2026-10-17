import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import {
  Bell,
  BellRing,
  Boxes,
  Check,
  ChevronRight,
  CircleDollarSign,
  Globe,
  Monitor,
  Moon,
  Sun,
} from "lucide-react-native";
import {
  SettingsHeader,
  SettingsSection,
  SettingsRow,
  SettingsToggle,
} from "@/shared/components/settings";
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

export default function ConfigurationScreen() {
  const insets = useSafeAreaInsets();
  const { theme, setTheme } = useTheme();
  const [pushNotifications, setPushNotifications] = useState(true);
  const [reminders, setReminders] = useState(true);
  const { currency } = useCurrency();

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <SettingsHeader title="Configuration" className={CONTENT_COLUMN_CLASS} />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <SettingsSection title="Appearance">
          {themeOptions.map(({ id, icon, label }, index) => (
            <SettingsRow
              key={id}
              icon={icon}
              title={label}
              isLast={index === themeOptions.length - 1}
              onPress={() => setTheme(id)}
              showChevron={false}
              rightElement={
                theme === id ? (
                  <Icon as={Check} size={18} className="text-primary" />
                ) : null
              }
            />
          ))}
        </SettingsSection>

        <SettingsSection title="Language">
          <SettingsRow icon={Globe} title="Language" value="English" isLast />
        </SettingsSection>

        <SettingsSection title="Notifications">
          <SettingsToggle
            icon={Bell}
            title="Push notifications"
            value={pushNotifications}
            onValueChange={setPushNotifications}
          />
          <SettingsToggle
            icon={BellRing}
            title="Reminders"
            value={reminders}
            onValueChange={setReminders}
            isLast
          />
        </SettingsSection>

        <SettingsSection title="Data">
          <SettingsRow
            icon={Boxes}
            title="Categories"
            description="Create and edit categories"
            onPress={() => router.push("/setting/categories")}
          />
          <SettingsRow
            icon={CircleDollarSign}
            title="Currency"
            description="Default display currency"
            onPress={() => router.push("/setting/currency")}
            isLast
            rightElement={
              <View className="flex-row items-center gap-1">
                <Text className="font-mono text-[13px] text-muted-foreground">{currency}</Text>
                <Icon as={ChevronRight} size={18} className="text-muted-foreground" />
              </View>
            }
          />
        </SettingsSection>
      </ScrollView>
    </SafeAreaView>
  );
}
