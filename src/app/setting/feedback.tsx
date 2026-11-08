import { useCallback, useRef, useState } from "react";
import { Alert, View, ScrollView, Text, TextInput, TouchableOpacity } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Star, Bug, Lightbulb, Heart, MessageSquare, Check, CircleCheck } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { SettingsHeader, SettingsSection, SettingsRow } from "@/shared/components/settings";
import { Icon } from "@/shared/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/shared/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { getAppInfo } from "@/shared/utils/appInfo";
import { getColors } from "@/shared/theme";
import { useAuth, useTheme } from "@/providers";
import { apiFeedbackService, FEEDBACK_MESSAGE_MAX, validateFeedback } from "@/services/api/feedbackService";
import type { FeedbackContext, FeedbackType } from "@/services/types";
import i18n from "@/i18n";

const feedbackTypes = [
  { id: "bug", icon: Bug },
  { id: "idea", icon: Lightbulb },
  { id: "praise", icon: Heart },
  { id: "other", icon: MessageSquare },
] as const satisfies readonly { id: FeedbackType; icon: typeof Bug }[];

type Phase = "form" | "sent";

export default function FeedbackScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isDark } = useTheme();
  const { session } = useAuth();
  // Star fill is an SVG prop, not a className, so it takes the raw token.
  const starColor = getColors(isDark).warning;
  const [rating, setRating] = useState<number | null>(null);
  const [feedbackType, setFeedbackType] = useState<FeedbackType>("idea");
  const [message, setMessage] = useState("");
  const [phase, setPhase] = useState<Phase>("form");
  const inFlight = useRef(false);
  const { t } = useTranslation();

  const handleSubmit = useCallback(() => {
    if (inFlight.current) return;
    const input = { rating, type: feedbackType, message };
    const problem = validateFeedback(input);
    if (problem) {
      Alert.alert(t("feedback.invalidTitle"), t(`feedback.errors.${problem}`, { max: FEEDBACK_MESSAGE_MAX }));
      return;
    }

    const info = getAppInfo();
    const context: FeedbackContext = {
      email: session?.user?.email ?? null,
      appVersion: info.appVersion,
      platform: info.platform,
      osVersion: info.osVersion,
      device: info.device,
      locale: i18n.language,
    };

    // Optimistic: thank the user now; on failure go back with the text intact.
    inFlight.current = true;
    setPhase("sent");
    apiFeedbackService
      .submit(input, context)
      .then(({ id }) => {
        // Only clear what was sent: the user may already be writing more.
        setMessage((current) => (current === message ? "" : current));
        // Fire-and-forget: email is best-effort and never throws.
        void apiFeedbackService.notify(id);
      })
      .catch((err: unknown) => {
        console.error("[Feedback] Submit failed:", err);
        setPhase("form");
        Alert.alert(t("feedback.failedTitle"), t("feedback.failedBody"));
      })
      .finally(() => {
        inFlight.current = false;
      });
  }, [rating, feedbackType, message, session, t]);

  if (phase === "sent") {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
        <SettingsHeader title={t("settings.feedback.title")} className={CONTENT_COLUMN_CLASS} />
        <View
          className={cn("flex-1 px-5 items-center justify-center gap-3", CONTENT_COLUMN_CLASS)}
          style={{ paddingBottom: insets.bottom + 24 }}
        >
          <View className="w-16 h-16 rounded-full bg-secondary items-center justify-center">
            <Icon as={CircleCheck} size={28} className="text-success" />
          </View>
          <Text className="text-[22px] font-sans-semibold tracking-tight text-foreground text-center">
            {t("feedback.thanksTitle")}
          </Text>
          <Text className="font-sans text-[15px] text-muted-foreground text-center">
            {t("feedback.thanksBody")}
          </Text>
          <View className="self-stretch gap-3 mt-4">
            <TouchableOpacity
              onPress={() => router.back()}
              activeOpacity={0.8}
              accessibilityRole="button"
              className="bg-primary rounded-full h-12 items-center justify-center"
            >
              <Text className="text-[15px] font-sans-semibold text-primary-foreground">{t("common.done")}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setPhase("form")}
              activeOpacity={0.8}
              accessibilityRole="button"
              className="bg-secondary rounded-full h-12 items-center justify-center"
            >
              <Text className="text-[15px] font-sans-medium text-foreground">{t("feedback.sendAnother")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const length = message.trim().length;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <SettingsHeader title={t("settings.feedback.title")} className={CONTENT_COLUMN_CLASS} />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
      >
        <SettingsSection title={t("settings.feedback.rating")}>
          <View className="px-4 py-5 items-center gap-3">
            <Text className="text-[15px] font-sans-medium text-foreground">
              {t("settings.feedback.ratingPrompt")}
            </Text>
            <View className="flex-row gap-1">
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = rating !== null && star <= rating;
                return (
                  <TouchableOpacity
                    key={star}
                    onPress={() => setRating((current) => (current === star ? null : star))}
                    activeOpacity={0.6}
                    className="w-11 h-11 items-center justify-center"
                    accessibilityRole="button"
                    accessibilityState={{ selected: rating === star }}
                    accessibilityLabel={t("settings.feedback.stars", { count: star })}
                  >
                    <Icon
                      as={Star}
                      size={28}
                      className={filled ? "text-warning" : "text-muted-foreground"}
                      fill={filled ? starColor : "transparent"}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text className="font-sans text-[12px] text-muted-foreground">{t("feedback.ratingOptional")}</Text>
          </View>
        </SettingsSection>

        <SettingsSection title={t("settings.feedback.type")}>
          {feedbackTypes.map(({ id, icon }, index) => (
            <SettingsRow
              key={id}
              icon={icon}
              title={t(`feedback.types.${id}`)}
              onPress={() => setFeedbackType(id)}
              showChevron={false}
              isLast={index === feedbackTypes.length - 1}
              rightElement={
                feedbackType === id ? <Icon as={Check} size={18} className="text-primary" /> : null
              }
            />
          ))}
        </SettingsSection>

        <View className="gap-2">
          <Text className="px-1 text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground">
            {t("settings.feedback.message")}
          </Text>
          <TextInput
            value={message}
            onChangeText={setMessage}
            placeholder={t("settings.feedback.messagePlaceholder")}
            placeholderClassName="text-muted-foreground"
            multiline
            maxLength={FEEDBACK_MESSAGE_MAX}
            numberOfLines={4}
            textAlignVertical="top"
            className="font-sans w-full h-32 px-4 py-3 rounded-xl bg-secondary text-[15px] text-foreground"
          />
          <Text className="px-1 self-end font-mono text-[12px] tabular-nums text-muted-foreground">
            {t("feedback.charCount", { count: length, max: FEEDBACK_MESSAGE_MAX })}
          </Text>
        </View>

        <TouchableOpacity
          onPress={handleSubmit}
          activeOpacity={0.8}
          accessibilityRole="button"
          className={cn(
            "bg-primary rounded-full h-12 items-center justify-center",
            length === 0 && "opacity-50"
          )}
        >
          <Text className="text-[15px] font-sans-semibold text-primary-foreground">
            {t("settings.feedback.submit")}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
