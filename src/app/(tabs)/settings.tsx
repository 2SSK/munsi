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
import { SettingsRow } from "@/shared/components/settings";
import { CONTENT_COLUMN_CLASS } from "@/shared/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { useAuth } from "@/providers";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useTranslation } from "react-i18next";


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
  const { t } = useTranslation();
  return (
    <View className="bg-card rounded-2xl border border-border/50 overflow-hidden">
      <SettingsRow
        icon={LogOut}
        title={t("settings.signOut")}
        description={email ? t("settings.signedInAs", { email }) : t("settings.endSession")}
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

// Settings menu configuration. Labels come from `settings.menu.<id>` and
// `settings.menu.<id>Description` in the locale files.
const menuItems = [
  {
    id: "configuration" as const,
    icon: Settings,
  },
  {
    id: "accounts" as const,
    icon: Wallet,
  },
  {
    id: "passcode" as const,
    icon: Lock,
  },
  {
    id: "backup" as const,
    icon: Cloud,
  },
  {
    id: "feedback" as const,
    icon: MessageSquare,
  },
  {
    id: "help" as const,
    icon: HelpCircle,
  },
];

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // The tab bar floats over content (position: absolute); clear its real
  // (inset-aware) height so the last row is reachable.
  const tabBarHeight = useBottomTabBarHeight();
  const { isDark } = useTheme();
  // Raw lucide icon: className is ignored on native, so pass the colour.
  const heartColor = getColors(isDark).expense;

  const { t } = useTranslation();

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
          paddingBottom: tabBarHeight + 24,
        }}
      >
        {/* Settings Menu */}
        <View className="bg-card rounded-2xl border border-border/50 overflow-hidden">
          {menuItems.map((item, index) => (
            <SettingsRow
              key={item.id}
              icon={item.icon}
              title={t(`settings.menu.${item.id}`)}
              description={t(`settings.menu.${item.id}Description`)}
              onPress={() => handleNavigate(item.id)}
              isLast={index === menuItems.length - 1}
            />
          ))}
        </View>

        {/* Signed-in account + sign out */}
        <AccountSection />

        {/* App Info */}
        <View className="items-center py-4">
          <Text className="font-sans text-sm text-muted-foreground">
            {t("common.appVersion", { version: "1.0.0" })}
          </Text>
          <View className="flex-row items-center mt-1">
            <Text className="font-sans text-xs text-muted-foreground">{t("common.madeWith")} </Text>
            <Heart color={heartColor} fill={heartColor} size={12} style={{ marginHorizontal: 4 }} />
            <Text className="font-sans text-xs text-muted-foreground">
              {" "}
              {t("common.forFinanceTracking")}
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
