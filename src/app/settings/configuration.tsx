import { View, ScrollView, Text, Pressable } from "react-native";
import { useState } from "react";
import { Sun, Moon, Monitor, Globe, Bell, Palette } from "lucide-react-native";
import {
  SettingsHeader,
  SettingsSection,
  SettingsToggle,
} from "@/components/settings";
import { Icon } from "@/components/ui/icon";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const themeOptions = [
  { id: "light" as const, icon: Sun, label: "Light" },
  { id: "dark" as const, icon: Moon, label: "Dark" },
  { id: "system" as const, icon: Monitor, label: "System" },
];

export default function ConfigurationScreen() {
  const { isDark, themeMode, setThemeMode } = useTheme();
  const [pushNotifications, setPushNotifications] = useState(true);
  const [reminders, setReminders] = useState(true);

  return (
    <View className="flex-1 bg-background">
      <SettingsHeader title="Configuration" />

      <ScrollView className="flex-1" contentContainerClassName="p-5 gap-6">
        {/* Theme Section */}
        <SettingsSection title="Theme" icon={Palette}>
          <View className="p-4">
            <View className="flex-row gap-2">
              {themeOptions.map(({ id, icon: IconComponent, label }) => {
                const isActive = themeMode === id;
                return (
                  <Pressable
                    key={id}
                    onPress={() => setThemeMode(id)}
                    className={cn(
                      "flex-1 items-center gap-2 p-3 rounded-xl transition-colors",
                      isActive
                        ? "bg-primary"
                        : "bg-secondary active:bg-muted"
                    )}
                  >
                    <Icon
                      as={IconComponent}
                      size={20}
                      className={isActive ? "text-primary-foreground" : "text-foreground"}
                    />
                    <Text
                      className={cn(
                        "text-xs font-medium",
                        isActive ? "text-primary-foreground" : "text-foreground"
                      )}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Color Preview */}
            <View className="mt-4 pt-4 border-t border-border/50">
              <Text className="text-sm text-muted-foreground mb-3">
                Theme Preview
              </Text>
              <View className="flex-row gap-2">
                <View
                  className="flex-1 h-8 rounded-lg bg-background border border-border"
                  accessibilityLabel="Background color"
                />
                <View
                  className="flex-1 h-8 rounded-lg bg-card border border-border"
                  accessibilityLabel="Card color"
                />
                <View
                  className="flex-1 h-8 rounded-lg bg-primary"
                  accessibilityLabel="Primary color"
                />
                <View
                  className="flex-1 h-8 rounded-lg bg-success"
                  accessibilityLabel="Success color"
                />
              </View>
            </View>
          </View>
        </SettingsSection>

        {/* Language Section */}
        <SettingsSection title="Language" icon={Globe}>
          <View className="px-4 py-3 flex-row items-center justify-between">
            <Text className="text-sm text-muted-foreground">Current Language</Text>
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
      </ScrollView>
    </View>
  );
}
