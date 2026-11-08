import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Check } from "lucide-react-native";

import { SettingsHeader, SettingsSection } from "@/shared/components/settings";
import { Icon } from "@/shared/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/shared/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { useTranslation } from "react-i18next";
import { CURRENCIES } from "@/features/settings/constants";
import { useSettingsStore } from "@/features/settings/stores/settingsStore";

export default function CurrencyScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const currency = useSettingsStore((state) => state.currency);
  const setCurrency = useSettingsStore((state) => state.setCurrency);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <SettingsHeader title={t("settings.currency.title")} className={CONTENT_COLUMN_CLASS} />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-2"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <SettingsSection title={t("settings.currency.section")}>
          {CURRENCIES.map((option, index) => {
            const isSelected = option.code === currency;
            return (
              <TouchableOpacity
                key={option.code}
                onPress={() => setCurrency(option.code)}
                activeOpacity={0.6}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                className={cn(
                  "w-full px-4 py-3.5 flex-row items-center gap-3",
                  index > 0 && "border-t border-border",
                )}
              >
                <View className="w-10 h-10 rounded-xl bg-secondary items-center justify-center">
                  <Text className="font-mono text-[15px] text-secondary-foreground">
                    {option.symbol}
                  </Text>
                </View>
                <View className="flex-1">
                  <Text className="text-[15px] font-sans-medium text-foreground" numberOfLines={1}>
                    {option.label}
                  </Text>
                  <Text className="font-mono text-[13px] text-muted-foreground mt-0.5">
                    {option.code}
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
          {t("settings.currency.footer")}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
