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
import { Icon } from "@/shared/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/shared/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { useTranslation } from "react-i18next";
import { useCurrency } from "@/features/settings";
import { getLanguageInfo } from "@/i18n";
import { useTheme } from "@/providers";

const themeOptions = [
  { id: "light" as const, icon: Sun, labelKey: "settings.configuration.themeLight" as const },
  { id: "dark" as const, icon: Moon, labelKey: "settings.configuration.themeDark" as const },
  { id: "system" as const, icon: Monitor, labelKey: "settings.configuration.themeSystem" as const },
];

export default function ConfigurationScreen() {
  const insets = useSafeAreaInsets();
  const { theme, setTheme } = useTheme();
  const [pushNotifications, setPushNotifications] = useState(true);
  const [reminders, setReminders] = useState(true);
  const { currency } = useCurrency();
  const { t } = useTranslation();
  const language = getLanguageInfo();

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <SettingsHeader title={t("settings.configuration.title")} className={CONTENT_COLUMN_CLASS} />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <SettingsSection title={t("settings.configuration.appearance")}>
          {themeOptions.map(({ id, icon, labelKey }, index) => (
            <SettingsRow
              key={id}
              icon={icon}
              title={t(labelKey)}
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

        <SettingsSection title={t("settings.configuration.language")}>
          <SettingsRow
            icon={Globe}
            title={t("settings.configuration.language")}
            onPress={() => router.push("/setting/language")}
            isLast
            rightElement={
              <View className="flex-row items-center gap-1">
                <Text className="font-sans text-[13px] text-muted-foreground">{language.native}</Text>
                <Icon as={ChevronRight} size={18} className="text-muted-foreground" />
              </View>
            }
          />
        </SettingsSection>

        <SettingsSection title={t("settings.configuration.notifications")}>
          <SettingsToggle
            icon={Bell}
            title={t("settings.configuration.pushNotifications")}
            value={pushNotifications}
            onValueChange={setPushNotifications}
          />
          <SettingsToggle
            icon={BellRing}
            title={t("settings.configuration.reminders")}
            value={reminders}
            onValueChange={setReminders}
            isLast
          />
        </SettingsSection>

        <SettingsSection title={t("settings.configuration.data")}>
          <SettingsRow
            icon={Boxes}
            title={t("settings.configuration.categories")}
            description={t("settings.configuration.categoriesDescription")}
            onPress={() => router.push("/setting/categories")}
          />
          <SettingsRow
            icon={CircleDollarSign}
            title={t("settings.configuration.currency")}
            description={t("settings.configuration.currencyDescription")}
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
