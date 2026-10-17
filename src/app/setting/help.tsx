import type { ReactNode } from "react";
import { View, ScrollView, Text, TouchableOpacity } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Heart,
  Mail,
  MessageCircle,
} from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import { Icon } from "@/components/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { getColors } from "@/shared/theme";
import { useTheme } from "@/providers";

const faqs = [
  {
    question: "How do I add a new transaction?",
    answer: "Navigate to the relevant section and tap the + button.",
  },
  {
    question: "How do I track payments with people?",
    answer: "Go to People tab and add a person to track transactions.",
  },
  {
    question: "Can I export my data?",
    answer: "Yes, go to Settings > Backup > Export Data.",
  },
  {
    question: "How do I change the theme?",
    answer: "Go to Settings > Configuration to change the app theme.",
  },
];

function ScreenHeader({ title }: { title: string }) {
  const router = useRouter();
  return (
    <View className={cn("px-3 h-14 flex-row items-center gap-1 bg-background", CONTENT_COLUMN_CLASS)}>
      <TouchableOpacity
        onPress={() => router.back()}
        activeOpacity={0.6}
        className="w-10 h-10 md:w-11 md:h-11 rounded-full items-center justify-center"
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <Icon as={ChevronLeft} size={22} className="text-foreground" />
      </TouchableOpacity>
      <Text className="flex-1 text-[17px] font-semibold text-foreground" numberOfLines={1}>
        {title}
      </Text>
    </View>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text className="px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </Text>
      <View className="bg-card rounded-2xl border border-border overflow-hidden">
        {children}
      </View>
    </View>
  );
}

interface LinkRowProps {
  icon: LucideIcon;
  title: string;
  isFirst?: boolean;
  external?: boolean;
  onPress: () => void;
}

function LinkRow({ icon, title, isFirst, external, onPress }: LinkRowProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.6}
      className={cn(
        "w-full px-4 py-3.5 flex-row items-center gap-3",
        !isFirst && "border-t border-border",
      )}
    >
      <View className="w-10 h-10 rounded-xl bg-secondary items-center justify-center">
        <Icon as={icon} size={18} className="text-secondary-foreground" />
      </View>
      <Text className="flex-1 text-[15px] font-medium text-foreground">{title}</Text>
      <Icon
        as={external ? ExternalLink : ChevronRight}
        size={external ? 16 : 18}
        className="text-muted-foreground"
      />
    </TouchableOpacity>
  );
}

export default function HelpScreen() {
  const insets = useSafeAreaInsets();
  const { isDark } = useTheme();
  // Raw lucide icon: className is ignored on native, so pass the colour.
  const heartColor = getColors(isDark).expense;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader title="Help & Support" />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <Group label="Get help">
          <LinkRow
            icon={FileText}
            title="User guide"
            isFirst
            external
            onPress={() => console.log("Open user guide")}
          />
          <LinkRow
            icon={MessageCircle}
            title="Live chat"
            onPress={() => console.log("Open live chat")}
          />
          <LinkRow
            icon={Mail}
            title="Email support"
            onPress={() => console.log("Open email support")}
          />
        </Group>

        <Group label="Frequently asked">
          {faqs.map((faq, index) => (
            <View
              key={faq.question}
              className={cn("px-4 py-3.5", index > 0 && "border-t border-border")}
            >
              <Text className="text-[15px] font-medium text-foreground">{faq.question}</Text>
              <Text className="text-[13px] text-muted-foreground mt-1">{faq.answer}</Text>
            </View>
          ))}
        </Group>

        <View className="items-center py-4">
          <Text className="font-mono text-[12px] text-muted-foreground">Munsi v1.0.0</Text>
          <View className="flex-row items-center mt-1">
            <Text className="text-xs text-muted-foreground">Made with </Text>
            <Heart color={heartColor} fill={heartColor} size={12} style={{ marginHorizontal: 4 }} />
            <Text className="text-xs text-muted-foreground"> for finance tracking</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
