import { View, ScrollView, Text } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { ExternalLink, FileText, Heart, Mail, MessageCircle } from "lucide-react-native";
import { SettingsHeader, SettingsSection, SettingsRow } from "@/shared/components/settings";
import { Icon } from "@/shared/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/shared/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { getColors } from "@/shared/theme";
import { useTheme } from "@/providers";
import { useTranslation } from "react-i18next";

// Each FAQ is `settings.help.faq<Id>Q` / `settings.help.faq<Id>A`.
const FAQ_IDS = ["AddTransaction", "People", "Export", "Theme"] as const;

export default function HelpScreen() {
  const insets = useSafeAreaInsets();
  const { isDark } = useTheme();
  // Raw lucide icon: className is ignored on native, so pass the colour.
  const heartColor = getColors(isDark).expense;
  const { t } = useTranslation();

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <SettingsHeader title={t("settings.help.title")} className={CONTENT_COLUMN_CLASS} />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <SettingsSection title={t("settings.help.getHelp")}>
          <SettingsRow
            icon={FileText}
            title={t("settings.help.userGuide")}
            onPress={() => console.log("Open user guide")}
            rightElement={<Icon as={ExternalLink} size={16} className="text-muted-foreground" />}
          />
          <SettingsRow
            icon={MessageCircle}
            title={t("settings.help.liveChat")}
            onPress={() => console.log("Open live chat")}
          />
          <SettingsRow
            icon={Mail}
            title={t("settings.help.emailSupport")}
            onPress={() => console.log("Open email support")}
            isLast
          />
        </SettingsSection>

        <SettingsSection title={t("settings.help.faq")}>
          {FAQ_IDS.map((id, index) => (
            <View
              key={id}
              className={cn("px-4 py-3.5", index > 0 && "border-t border-border")}
            >
              <Text className="text-[15px] font-sans-medium text-foreground">
                {t(`settings.help.faq${id}Q`)}
              </Text>
              <Text className="font-sans text-[13px] text-muted-foreground mt-1">
                {t(`settings.help.faq${id}A`)}
              </Text>
            </View>
          ))}
        </SettingsSection>

        <View className="items-center py-4">
          <Text className="font-mono text-[12px] text-muted-foreground">
            {t("common.appVersion", { version: "1.0.0" })}
          </Text>
          <View className="flex-row items-center mt-1">
            <Text className="font-sans text-xs text-muted-foreground">{t("common.madeWith")} </Text>
            <Heart color={heartColor} fill={heartColor} size={12} style={{ marginHorizontal: 4 }} />
            <Text className="font-sans text-xs text-muted-foreground"> {t("common.forFinanceTracking")}</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
