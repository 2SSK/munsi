import { View, Text, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import {
  Settings,
  Wallet,
  Lock,
  Cloud,
  MessageSquare,
  HelpCircle,
  Heart,
} from "lucide-react-native";
import { SettingsRow } from "@/components/settings";

// Settings menu configuration
const menuItems = [
  {
    id: "configuration" as const,
    icon: Settings,
    label: "Configuration",
    description: "Theme, language, notifications",
  },
  {
    id: "accounts" as const,
    icon: Wallet,
    label: "Accounts",
    description: "Manage your accounts",
  },
  {
    id: "passcode" as const,
    icon: Lock,
    label: "Passcode",
    description: "Security & authentication",
  },
  {
    id: "backup" as const,
    icon: Cloud,
    label: "Backup",
    description: "Backup & restore data",
  },
  {
    id: "feedback" as const,
    icon: MessageSquare,
    label: "Feedback",
    description: "Rate and review",
  },
  {
    id: "help" as const,
    icon: HelpCircle,
    label: "Help",
    description: "Support & FAQs",
  },
];

export default function SettingsScreen() {
  const router = useRouter();

  const handleNavigate = (screen: (typeof menuItems)[number]["id"]) => {
    console.log(`Navigating to: /setting/${screen}`);
    router.push(`/setting/${screen}` as any);
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 py-6 gap-6"
      >
        {/* Settings Menu */}
        <View className="bg-card rounded-2xl border border-border/50 overflow-hidden">
          {menuItems.map((item, index) => (
            <SettingsRow
              key={item.id}
              icon={item.icon}
              title={item.label}
              description={item.description}
              onPress={() => handleNavigate(item.id)}
              isLast={index === menuItems.length - 1}
            />
          ))}
        </View>

        {/* App Info */}
        <View className="items-center py-4">
          <Text className="text-sm text-muted-foreground">Munsi v1.0.0</Text>
          <View className="flex-row items-center mt-1">
            <Text className="text-xs text-muted-foreground">Made with </Text>
            <Heart
              className="text-destructive mx-1"
              size={12}
              fill="currentColor"
            />
            <Text className="text-xs text-muted-foreground">
              {" "}
              for finance tracking
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
