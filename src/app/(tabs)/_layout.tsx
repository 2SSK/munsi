import { Tabs } from "expo-router";
import { useAuth, useTheme } from "@/providers";
import { colors as themeColors } from "@/shared/theme";
import { Wallet, Users, BookOpen, Settings } from "lucide-react-native";
import { View, Text, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { TabIcon } from "@/components/layout/TabIcon";

export default function TabsLayout() {
  const { isDark } = useTheme();
  // Android is edge-to-edge (SDK 54): an explicit tabBarStyle.height disables
  // React Navigation's own inset handling, so add the system nav bar back in.
  const insets = useSafeAreaInsets();
  const { isAuthenticated } = useAuth();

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
          fontWeight: "bold",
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
          title: "Personal",
          headerShown: false,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon icon={Wallet} color={color} focused={focused} />
          ),
        }}
      />

      <Tabs.Screen
        name="people"
        options={{
          title: "People",
          headerShown: false,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon icon={Users} color={color} focused={focused} />
          ),
        }}
      />

      <Tabs.Screen
        name="business"
        options={{
          title: "Hisaab",
          headerTitle: () => (
            <View className={`mt-[-4px] ${CONTENT_COLUMN_CLASS}`}>
              <Text className="text-[28px] font-semibold tracking-tight text-foreground">
                Hisaab
              </Text>
              <Text className="text-sm text-muted-foreground">
                Income sources, business & more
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
          title: "Settings",
          headerTitle: () => (
            <View className={`mt-[-4px] ${CONTENT_COLUMN_CLASS}`}>
              <Text className="text-[28px] font-semibold tracking-tight text-foreground">
                Settings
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
