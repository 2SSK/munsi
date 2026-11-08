import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Check } from "lucide-react-native";
import { useTranslation } from "react-i18next";

import { SettingsHeader, SettingsSection } from "@/shared/components/settings";
import { Icon } from "@/shared/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/shared/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { SUPPORTED_LANGUAGES, getLanguage, setLanguage } from "@/i18n";

/**
 * Language picker. Same pattern as the currency screen: each row shows the
 * language in its own script with the English name below, and the active one
 * carries a check. Picking a row switches the whole UI immediately.
 */
export default function LanguageScreen() {
  const insets = useSafeAreaInsets();
  // Subscribing via useTranslation re-renders this screen on languageChanged.
  const { t } = useTranslation();
  const current = getLanguage();

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <SettingsHeader title={t("settings.language.title")} className={CONTENT_COLUMN_CLASS} />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-2"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <SettingsSection title={t("settings.language.section")}>
          {SUPPORTED_LANGUAGES.map((option, index) => {
            const isSelected = option.code === current;
            return (
              <TouchableOpacity
                key={option.code}
                onPress={() => {
                  if (!isSelected) void setLanguage(option.code);
                }}
                activeOpacity={0.6}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${option.native}, ${option.label}`}
                className={cn(
                  "w-full px-4 py-3.5 flex-row items-center gap-3",
                  index > 0 && "border-t border-border",
                )}
              >
                <View className="w-10 h-10 rounded-xl bg-secondary items-center justify-center">
                  <Text className="font-mono text-[13px] uppercase text-secondary-foreground">
                    {option.code}
                  </Text>
                </View>
                <View className="flex-1">
                  <Text className="text-[15px] font-sans-medium text-foreground" numberOfLines={1}>
                    {option.native}
                  </Text>
                  <Text className="font-sans text-[13px] text-muted-foreground mt-0.5">
                    {option.label}
                  </Text>
                </View>
                {isSelected ? (
                  <Icon as={Check} size={18} className="text-primary" />
                ) : null}
              </TouchableOpacity>
            );
          })}
        </SettingsSection>

        <Text className="font-sans px-1 pt-1 text-[13px] text-muted-foreground">
          {t("settings.language.footer")}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
