import { View, ScrollView, Text } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { ExternalLink, FileText, Heart, Mail, MessageCircle } from "lucide-react-native";
import { SettingsHeader, SettingsSection, SettingsRow } from "@/shared/components/settings";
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

export default function HelpScreen() {
  const insets = useSafeAreaInsets();
  const { isDark } = useTheme();
  // Raw lucide icon: className is ignored on native, so pass the colour.
  const heartColor = getColors(isDark).expense;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <SettingsHeader title="Help & Support" className={CONTENT_COLUMN_CLASS} />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <SettingsSection title="Get help">
          <SettingsRow
            icon={FileText}
            title="User guide"
            onPress={() => console.log("Open user guide")}
            rightElement={<Icon as={ExternalLink} size={16} className="text-muted-foreground" />}
          />
          <SettingsRow
            icon={MessageCircle}
            title="Live chat"
            onPress={() => console.log("Open live chat")}
          />
          <SettingsRow
            icon={Mail}
            title="Email support"
            onPress={() => console.log("Open email support")}
            isLast
          />
        </SettingsSection>

        <SettingsSection title="Frequently asked">
          {faqs.map((faq, index) => (
            <View
              key={faq.question}
              className={cn("px-4 py-3.5", index > 0 && "border-t border-border")}
            >
              <Text className="text-[15px] font-medium text-foreground">{faq.question}</Text>
              <Text className="text-[13px] text-muted-foreground mt-1">{faq.answer}</Text>
            </View>
          ))}
        </SettingsSection>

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
