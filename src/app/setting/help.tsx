import { useCallback } from "react";
import { Alert, Linking, View, ScrollView, Text } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { BookOpen, Heart, Mail, MessageCircle } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { SettingsHeader, SettingsSection, SettingsRow } from "@/shared/components/settings";
import { CONTENT_COLUMN_CLASS } from "@/shared/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { getAppInfo } from "@/shared/utils/appInfo";
import { getColors } from "@/shared/theme";
import { useAuth, useTheme } from "@/providers";
import { buildSupportMailtoUrl, buildSupportWhatsAppUrl, supportConfig } from "@/config/support";

// Each FAQ is `support.faq.<id>.q` / `support.faq.<id>.a`.
const FAQ_IDS = [
  "addTransaction",
  "transfer",
  "peopleBalance",
  "reminders",
  "interest",
  "khata",
  "hisaab",
  "backup",
  "excel",
  "passcode",
  "language",
  "theme",
] as const;

export default function HelpScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isDark } = useTheme();
  const { session } = useAuth();
  // Raw lucide icon: className is ignored on native, so pass the colour.
  const heartColor = getColors(isDark).expense;
  const { t } = useTranslation();
  const appInfo = getAppInfo();
  const platformLabel = [appInfo.platform, appInfo.osVersion].filter(Boolean).join(" ");

  const openUrl = useCallback(
    async (url: string, channel: string, failedBody: string) => {
      try {
        await Linking.openURL(url);
      } catch (err) {
        console.error(`[Help] Opening ${channel} failed:`, err);
        Alert.alert(t("support.openFailedTitle", { channel }), failedBody);
      }
    },
    [t]
  );

  const openWhatsApp = useCallback(() => {
    if (!supportConfig.whatsapp) return;
    const text = t("support.whatsappMessage", { version: appInfo.appVersion, platform: platformLabel });
    void openUrl(buildSupportWhatsAppUrl(supportConfig.whatsapp, text), "WhatsApp", t("support.whatsappFailed"));
  }, [appInfo.appVersion, platformLabel, openUrl, t]);

  const openEmail = useCallback(() => {
    if (!supportConfig.email) return;
    const body = t("support.emailFooter", {
      version: appInfo.appVersion,
      platform: platformLabel,
      userId: session?.user?.id ?? t("support.unknownUser"),
    });
    void openUrl(
      buildSupportMailtoUrl(supportConfig.email, t("support.emailSubject"), body),
      t("support.emailChannel"),
      t("support.emailFailed", { email: supportConfig.email })
    );
  }, [appInfo.appVersion, platformLabel, session, openUrl, t]);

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
            icon={BookOpen}
            title={t("settings.help.userGuide")}
            description={t("support.userGuideDescription")}
            onPress={() => router.push("/setting/guide" as never)}
          />
          <SettingsRow
            icon={MessageCircle}
            title={t("settings.help.liveChat")}
            description={supportConfig.whatsapp ? t("support.liveChatDescription") : t("support.notConfigured")}
            onPress={openWhatsApp}
            disabled={!supportConfig.whatsapp}
          />
          <SettingsRow
            icon={Mail}
            title={t("settings.help.emailSupport")}
            description={supportConfig.email ?? t("support.notConfigured")}
            onPress={openEmail}
            disabled={!supportConfig.email}
            isLast
          />
        </SettingsSection>

        <SettingsSection title={t("settings.help.faq")}>
          {FAQ_IDS.map((id, index) => (
            <View key={id} className={cn("px-4 py-3.5", index > 0 && "border-t border-border")}>
              <Text className="text-[15px] font-sans-medium text-foreground">{t(`support.faq.${id}.q`)}</Text>
              <Text className="font-sans text-[13px] text-muted-foreground mt-1">{t(`support.faq.${id}.a`)}</Text>
            </View>
          ))}
        </SettingsSection>

        <View className="items-center py-4">
          <Text className="font-mono text-[12px] text-muted-foreground">
            {t("common.appVersion", { version: appInfo.appVersion })}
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
