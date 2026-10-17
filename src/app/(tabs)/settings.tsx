import { View, Text, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useTheme } from "@/providers";
import { getColors } from "@/shared/theme";
import {
  Settings,
  Wallet,
  Lock,
  Cloud,
  MessageSquare,
  HelpCircle,
  Heart,
  LogOut,
} from "lucide-react-native";
import { SettingsRow } from "@/components/settings";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { useMockUser, useAuth } from "@/providers";

// Real-auth mode matches providers/index.tsx. In mock mode the demo user is
// auto signed-in and there is no Supabase session to end.
const REAL_AUTH_MODE = process.env.EXPO_PUBLIC_USE_MOCKS === "false";

// The tab bar is `position: absolute` with a fixed height (see (tabs)/_layout),
// so it floats over the scroll content instead of pushing it. Without matching
// bottom padding the last row is unreachable — it sits underneath the bar.
const TAB_BAR_HEIGHT = 80;

// Account section shown in the Settings screen after the menu.
// Only one auth provider is mounted per mode (matching providers/index.tsx),
// so the hook is chosen at the component boundary, never conditionally.
function SignOutRow({
  email,
  onPress,
}: {
  email?: string;
  onPress: () => Promise<void>;
}) {
  return (
    <View className="bg-card rounded-2xl border border-border/50 overflow-hidden">
      <SettingsRow
        icon={LogOut}
        title="Sign out"
        description={email ? `Signed in as ${email}` : "End your session"}
        onPress={onPress}
        isLast
      />
    </View>
  );
}

function AccountSection() {
  const { session, signOut } = useAuth();
  return (
    <SignOutRow
      email={session?.user?.email}
      onPress={async () => {
        try {
          await signOut();
          // AuthGate in _layout.tsx redirects to /login on session change.
        } catch (err) {
          console.error("[Settings] Sign out failed:", err);
        }
      }}
    />
  );
}

function MockAccountSection() {
  const { user, signOut } = useMockUser();
  return (
    <SignOutRow
      email={user?.email}
      onPress={async () => {
        try {
          await signOut();
        } catch (err) {
          console.error("[Settings] Sign out failed:", err);
        }
      }}
    />
  );
}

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
  const insets = useSafeAreaInsets();
  const { isDark } = useTheme();
  // Raw lucide icon: className is ignored on native, so pass the colour.
  const heartColor = getColors(isDark).expense;

  const handleNavigate = (screen: (typeof menuItems)[number]["id"]) => {
    console.log(`Navigating to: /setting/${screen}`);
    router.push(`/setting/${screen}` as any);
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 py-6 gap-6"
        contentContainerStyle={{
          // Keep the watermark clear of the floating tab bar so it can actually
          // be scrolled into view.
          paddingBottom: TAB_BAR_HEIGHT + insets.bottom,
        }}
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

        {/* Signed-in account + sign out */}
        {REAL_AUTH_MODE ? <AccountSection /> : <MockAccountSection />}

        {/* App Info */}
        <View className="items-center py-4">
          <Text className="text-sm text-muted-foreground">Munsi v1.0.0</Text>
          <View className="flex-row items-center mt-1">
            <Text className="text-xs text-muted-foreground">Made with </Text>
            <Heart color={heartColor} fill={heartColor} size={12} style={{ marginHorizontal: 4 }} />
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
