import { Tabs } from "expo-router";
import { useAuth, useTheme } from "@/providers";
import { FONT_FAMILY, colors as themeColors } from "@/shared/theme";
import { Wallet, Users, BookOpen, Settings } from "lucide-react-native";
import { View, Text, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CONTENT_COLUMN_CLASS } from "@/shared/components/layout/ContentColumn";
import { TabIcon } from "@/components/layout/TabIcon";
import { useTranslation } from "react-i18next";

export default function TabsLayout() {
  const { isDark } = useTheme();
  // Android is edge-to-edge (SDK 54): an explicit tabBarStyle.height disables
  // React Navigation's own inset handling, so add the system nav bar back in.
  const insets = useSafeAreaInsets();
  const { isAuthenticated } = useAuth();
  // Re-renders the navigator (titles, a11y labels) when the language changes.
  const { t } = useTranslation();

  // Get colors based on current theme from our single source of truth
  const colors = isDark ? themeColors.dark : themeColors.light;

  // AuthGate redirects in an effect, after the first render; without this
  // the tab screens mount signed-out and fire unauthenticated fetches.
  if (!isAuthenticated) return null;

  return (
    <Tabs
      screenOptions={{
        tabBarInactiveTintColor: colors["tab-inactive"],
        tabBarActiveTintColor: colors["tab-active"],
        headerShown: true,
        // Icons over words: the active tab is carried by the indicator pill.
        tabBarShowLabel: false,
        headerShadowVisible: false,
        headerStyle: {
          backgroundColor: colors.background,
        },
        headerTitleStyle: {
          fontSize: 18,
          fontFamily: FONT_FAMILY["sans-bold"],
          color: colors.foreground,
        },
        tabBarStyle: {
          backgroundColor: colors["tab-bar"],
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.border,
          position: "absolute",
          elevation: 0,
          height: 64 + insets.bottom,
          paddingBottom: 8 + insets.bottom,
          paddingTop: 12,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("tabs.personal"),
          tabBarAccessibilityLabel: t("tabs.personal"),
          headerShown: false,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon icon={Wallet} color={color} focused={focused} />
          ),
        }}
      />

      <Tabs.Screen
        name="people"
        options={{
          title: t("tabs.people"),
          tabBarAccessibilityLabel: t("tabs.people"),
          headerShown: false,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon icon={Users} color={color} focused={focused} />
          ),
        }}
      />

      <Tabs.Screen
        name="business"
        options={{
          title: t("tabs.hisaab"),
          tabBarAccessibilityLabel: t("tabs.hisaab"),
          headerTitle: () => (
            <View className={`mt-[-4px] ${CONTENT_COLUMN_CLASS}`}>
              <Text className="text-[28px] font-sans-semibold tracking-tight text-foreground">
                {t("tabs.hisaab")}
              </Text>
              <Text className="font-sans text-sm text-muted-foreground">
                {t("tabs.hisaabSubtitle")}
              </Text>
            </View>
          ),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon icon={BookOpen} color={color} focused={focused} />
          ),
        }}
      />

      <Tabs.Screen
        name="settings"
        options={{
          title: t("tabs.settings"),
          tabBarAccessibilityLabel: t("tabs.settings"),
          headerTitle: () => (
            <View className={`mt-[-4px] ${CONTENT_COLUMN_CLASS}`}>
              <Text className="text-[28px] font-sans-semibold tracking-tight text-foreground">
                {t("tabs.settings")}
              </Text>
            </View>
          ),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon icon={Settings} color={color} focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}
