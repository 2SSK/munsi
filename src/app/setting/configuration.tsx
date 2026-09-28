import { useState } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import {
  Bell,
  Boxes,
  CircleDollarSign,
  Globe,
  Monitor,
  Moon,
  Palette,
  Sun,
} from "lucide-react-native";
import {
  SettingsHeader,
  SettingsSection,
  SettingsToggle,
  SettingsRow,
} from "@/components/settings";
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
  const { theme, setTheme } = useTheme();
  const [pushNotifications, setPushNotifications] = useState(true);
  const [reminders, setReminders] = useState(true);
  const { currency } = useCurrency();

  return (
    <SafeAreaView className="flex-1 bg-card" edges={["top"]}>
      <View className="flex-1 bg-background">
        <SettingsHeader title="Configuration" className={CONTENT_COLUMN_CLASS} />

        <ScrollView
          className={cn("flex-1", CONTENT_COLUMN_CLASS)}
          contentContainerClassName="p-5 gap-6"
        >
          {/* Theme Section */}
          <SettingsSection title="Theme" icon={Palette}>
            <View className="p-4">
              <View className="flex-row gap-2">
                {themeOptions.map(({ id, icon: IconComponent, label }) => {
                  const isActive = theme === id;
                  return (
                    <TouchableOpacity
                      key={id}
                      onPress={() => setTheme(id)}
                      activeOpacity={0.7}
                      className={cn(
                        "flex-1 items-center gap-2 p-3 rounded-xl",
                        isActive ? "bg-primary" : "bg-secondary",
                      )}
                    >
                      <Icon
                        as={IconComponent}
                        size={20}
                        className={
                          isActive
                            ? "text-primary-foreground"
                            : "text-foreground"
                        }
                      />
                      <Text
                        className={cn(
                          "text-xs font-medium",
                          isActive
                            ? "text-primary-foreground"
                            : "text-foreground",
                        )}
                      >
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </SettingsSection>

          {/* Language Section */}
          <SettingsSection title="Language" icon={Globe}>
            <View className="px-4 py-3 flex-row items-center justify-between">
              <Text className="text-sm text-muted-foreground">
                Current Language
              </Text>
              <Text className="font-medium text-card-foreground">English</Text>
            </View>
          </SettingsSection>

          {/* Notifications Section */}
          <SettingsSection title="Notifications" icon={Bell}>
            <SettingsToggle
              title="Push Notifications"
              value={pushNotifications}
              onValueChange={setPushNotifications}
            />
            <SettingsToggle
              title="Reminders"
              value={reminders}
              onValueChange={setReminders}
            />
          </SettingsSection>

          {/* Categories Section */}
          <SettingsSection title="Categories" icon={Boxes}>
            <SettingsRow
              title="Manage Categories"
              description="Create and edit expense categories"
              onPress={() => router.push("/setting/categories")}
              isLast
            />
          </SettingsSection>

          {/* Currency Section */}
          <SettingsSection title="Currency" icon={CircleDollarSign}>
            <SettingsRow
              title="Manage Currency"
              description="Choose default display currency"
              onPress={() => router.push("/setting/currency")}
              rightElement={
                <View className="px-2 py-1 rounded-full bg-secondary">
                  <Text className="text-xs font-semibold text-secondary-foreground">
                    {currency}
                  </Text>
                </View>
              }
              isLast
            />
          </SettingsSection>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
