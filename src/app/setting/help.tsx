import { View, ScrollView, Text, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  HelpCircle,
  FileText,
  MessageCircle,
  Mail,
  ExternalLink,
  ChevronRight,
  Heart,
} from "lucide-react-native";
import { SettingsHeader, SettingsSection } from "@/components/settings";
import { Icon } from "@/components/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { SettingsRow } from "@/components/settings/SettingsRow";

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
  return (
    <SafeAreaView className="flex-1 bg-card" edges={["top"]}>
      <View className="flex-1 bg-background">
        <SettingsHeader title="Help & Support" className={CONTENT_COLUMN_CLASS} />

        <ScrollView
          className={cn("flex-1", CONTENT_COLUMN_CLASS)}
          contentContainerClassName="p-5 gap-6"
        >
        {/* Quick Links */}
        <View className="bg-card rounded-2xl border border-border/50 overflow-hidden">
          <SettingsRow
            icon={FileText}
            title="User Guide"
            showChevron={false}
            rightElement={
              <Icon as={ExternalLink} size={18} className="text-muted-foreground" />
            }
            onPress={() => console.log("Open user guide")}
          />
          <SettingsRow
            icon={MessageCircle}
            title="Live Chat"
            onPress={() => console.log("Open live chat")}
          />
          <SettingsRow
            icon={Mail}
            title="Email Support"
            isLast
            onPress={() => console.log("Open email support")}
          />
        </View>

        {/* FAQs */}
        <SettingsSection title="Frequently Asked Questions" icon={HelpCircle}>
          {faqs.map((faq, index) => (
            <View
              key={index}
              className={`px-4 py-3 ${
                index !== faqs.length - 1 ? "border-b border-border/50" : ""
              }`}
            >
              <Text className="font-medium text-sm text-card-foreground">
                {faq.question}
              </Text>
              <Text className="text-sm text-muted-foreground mt-1">{faq.answer}</Text>
            </View>
          ))}
        </SettingsSection>

        {/* App Info */}
        <View className="items-center py-4">
          <Text className="text-sm text-muted-foreground">Munsi v1.0.0</Text>
          <View className="flex-row items-center mt-1">
            <Text className="text-xs text-muted-foreground">Made with </Text>
            <Heart className="text-destructive mx-1" size={12} fill="currentColor" />
            <Text className="text-xs text-muted-foreground"> for finance tracking</Text>
          </View>
        </View>
      </ScrollView>
      </View>
    </SafeAreaView>
  );
}
