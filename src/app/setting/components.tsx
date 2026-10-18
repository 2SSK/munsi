import { ScrollView, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { SettingsHeader, SettingsSection } from "@/shared/components/settings";
import { CONTENT_COLUMN_CLASS } from "@/shared/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { useTranslation } from "react-i18next";

export default function ComponentsScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <SettingsHeader title={t("settings.components.title")} className={CONTENT_COLUMN_CLASS} />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <SettingsSection title={t("settings.components.comingSoon")}>
          <View className="px-4 py-3.5 gap-1">
            <Text className="text-[15px] font-sans-medium text-foreground">
              {t("settings.components.previewTitle")}
            </Text>
            <Text className="font-sans text-[13px] text-muted-foreground">
              {t("settings.components.previewBody")}
            </Text>
          </View>
        </SettingsSection>
      </ScrollView>
    </SafeAreaView>
  );
}
