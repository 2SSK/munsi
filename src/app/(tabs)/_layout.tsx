import { Tabs } from "expo-router";
import { useTheme } from "@/providers";
import { colors as themeColors } from "@/shared/theme";
import { Wallet, Users, Briefcase, Settings } from "lucide-react-native";
import { View, Text } from "react-native";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";

export default function TabsLayout() {
  const { isDark } = useTheme();

  // Get colors based on current theme from our single source of truth
  const colors = isDark ? themeColors.dark : themeColors.light;

  return (
    <Tabs
      screenOptions={{
        tabBarInactiveTintColor: colors["tab-inactive"],
        tabBarActiveTintColor: colors["tab-active"],
        headerShown: true,
        tabBarShowLabel: true,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "500",
        },
        headerStyle: {
          backgroundColor: colors["tab-bar"],
          borderBottomWidth: 0,
        },
        headerTitleStyle: {
          fontSize: 18,
          fontWeight: "bold",
          color: colors.foreground,
        },
        tabBarStyle: {
          backgroundColor: colors["tab-bar"],
          borderTopWidth: 0,
          position: "absolute",
          elevation: 0,
          height: 80,
          paddingBottom: 10,
          paddingTop: 8,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Personal",
          headerShown: false,
          tabBarIcon: ({ color, size }) => <Wallet color={color} size={size} />,
        }}
      />

      <Tabs.Screen
        name="people"
        options={{
          title: "People",
          headerShown: false,
          tabBarIcon: ({ color, size }) => <Users color={color} size={size} />,
        }}
      />

      <Tabs.Screen
        name="business"
        options={{
          title: "Business",
          headerTitle: () => (
            <View className={`mt-[-4px] ${CONTENT_COLUMN_CLASS}`}>
              <Text className="text-2xl font-bold text-foreground">
                Business
              </Text>
              <Text className="text-sm text-muted-foreground">
                Track your income sources
              </Text>
            </View>
          ),
          tabBarIcon: ({ color, size }) => (
            <Briefcase color={color} size={size} />
          ),
        }}
      />

      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          headerTitle: () => (
            <View className={`mt-[-4px] ${CONTENT_COLUMN_CLASS}`}>
              <Text className="text-2xl font-bold text-foreground">
                Settings
              </Text>
            </View>
          ),
          tabBarIcon: ({ color, size }) => (
            <Settings color={color} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
