import { Tabs } from "expo-router";
import { useTheme, colors as themeColors } from "@/lib/theme";
import { Wallet, Users, Briefcase, Settings } from "lucide-react-native";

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
          tabBarIcon: ({ color, size }) => <Wallet color={color} size={size} />,
        }}
      />

      <Tabs.Screen
        name="people"
        options={{
          title: "People",
          tabBarIcon: ({ color, size }) => <Users color={color} size={size} />,
        }}
      />

      <Tabs.Screen
        name="business"
        options={{
          title: "Business",
          tabBarIcon: ({ color, size }) => (
            <Briefcase color={color} size={size} />
          ),
        }}
      />

      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ color, size }) => (
            <Settings color={color} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
