import { useState } from "react";
import { View, ScrollView, Text, TouchableOpacity } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import {
  ChevronDown,
  ChevronUp,
  Cloud,
  LifeBuoy,
  Lock,
  Rocket,
  Store,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { SettingsHeader } from "@/shared/components/settings";
import { Icon } from "@/shared/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/shared/components/layout/ContentColumn";
import { cn } from "@/shared/utils";

/**
 * User guide (Settings → Help → User guide, and Settings).
 *
 * Task-based topics, each a collapsible card. Copy is `guide.*` in the locale
 * files; docs/user-guide.md is the English source text. Open a topic directly
 * with `/setting/guide?topic=people`.
 */

interface GuideTopic {
  id:
    | "gettingStarted"
    | "recording"
    | "people"
    | "hisaab"
    | "backup"
    | "security"
    | "troubleshooting";
  icon: LucideIcon;
  /** `guide.<topic>.<task>` prefixes; each has `.title` and `.body`. */
  tasks: readonly string[];
}

const TOPICS = [
  {
    id: "gettingStarted",
    icon: Rocket,
    tasks: [
      "guide.gettingStarted.signIn",
      "guide.gettingStarted.accounts",
      "guide.gettingStarted.currency",
      "guide.gettingStarted.language",
    ],
  },
  {
    id: "recording",
    icon: Wallet,
    tasks: [
      "guide.recording.add",
      "guide.recording.transfer",
      "guide.recording.categories",
      "guide.recording.receipts",
      "guide.recording.editing",
      "guide.recording.finding",
    ],
  },
  {
    id: "people",
    icon: Users,
    tasks: [
      "guide.people.add",
      "guide.people.lendBorrow",
      "guide.people.interest",
      "guide.people.reminders",
      "guide.people.khata",
    ],
  },
  {
    id: "hisaab",
    icon: Store,
    tasks: ["guide.hisaab.sources", "guide.hisaab.entries", "guide.hisaab.statements"],
  },
  {
    id: "backup",
    icon: Cloud,
    tasks: ["guide.backup.backup", "guide.backup.restore", "guide.backup.excel"],
  },
  {
    id: "security",
    icon: Lock,
    tasks: ["guide.security.passcode", "guide.security.forgot"],
  },
  {
    id: "troubleshooting",
    icon: LifeBuoy,
    tasks: [
      "guide.troubleshooting.loading",
      "guide.troubleshooting.receipts",
      "guide.troubleshooting.whatsapp",
      "guide.troubleshooting.import",
      "guide.troubleshooting.contact",
    ],
  },
] as const satisfies readonly GuideTopic[];

type TopicId = (typeof TOPICS)[number]["id"];

function isTopicId(value: unknown): value is TopicId {
  return TOPICS.some((topic) => topic.id === value);
}

export default function GuideScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { topic } = useLocalSearchParams<{ topic?: string }>();
  const [open, setOpen] = useState<ReadonlySet<TopicId>>(
    () => new Set(isTopicId(topic) ? [topic] : ["gettingStarted"])
  );

  const toggle = (id: TopicId) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <SettingsHeader title={t("guide.title")} className={CONTENT_COLUMN_CLASS} />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-3"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <Text className="font-sans text-[15px] leading-[22px] text-muted-foreground px-1 pb-3">
          {t("guide.intro")}
        </Text>

        <Text className="px-1 text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground">
          {t("guide.topicsLabel")}
        </Text>

        {TOPICS.map(({ id, icon, tasks }) => {
          const expanded = open.has(id);
          const title = t(`guide.topics.${id}.title`);
          return (
            <View key={id} className="bg-card rounded-2xl border border-border overflow-hidden">
              <TouchableOpacity
                onPress={() => toggle(id)}
                activeOpacity={0.6}
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                accessibilityLabel={t(expanded ? "guide.collapseA11y" : "guide.expandA11y", { topic: title })}
                className="w-full px-4 py-3.5 flex-row items-center gap-3"
              >
                <View className="w-10 h-10 rounded-xl bg-secondary items-center justify-center">
                  <Icon as={icon} size={18} className="text-secondary-foreground" />
                </View>
                <View className="flex-1">
                  <Text className="text-[15px] font-sans-medium text-foreground">{title}</Text>
                  <Text className="font-sans text-[13px] text-muted-foreground mt-0.5">
                    {t(`guide.topics.${id}.summary`)}
                  </Text>
                </View>
                <Icon as={expanded ? ChevronUp : ChevronDown} size={18} className="text-muted-foreground" />
              </TouchableOpacity>

              {expanded
                ? tasks.map((task) => (
                    <View key={task} className="px-4 py-3.5 border-t border-border">
                      <Text className="text-[15px] font-sans-medium text-foreground">{t(`${task}.title`)}</Text>
                      <Text className="font-sans text-[13px] leading-[19px] text-muted-foreground mt-1">
                        {t(`${task}.body`)}
                      </Text>
                    </View>
                  ))
                : null}
            </View>
          );
        })}

        <Text className="font-sans text-[12px] text-muted-foreground px-1 pt-3">{t("guide.footer")}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
