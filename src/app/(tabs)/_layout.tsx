import { Tabs } from "expo-router";
import { useTheme, colors as themeColors } from "@/lib/theme";
import {
  BanknoteArrowDown,
  ReceiptText,
  Settings,
  WalletMinimal,
} from "lucide-react-native";
import { Platform } from "react-native";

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
          fontFamily: "SpaceMono",
          fontSize: 12,
        },
        headerStyle: {
          backgroundColor: colors["tab-bar"],
          borderBottomWidth: 0,
        },
        headerTitleStyle: {
          fontFamily: "SpaceMono",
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
          title: "Expenses",
          tabBarIcon: ({ color, size }) => (
            <BanknoteArrowDown color={color} size={size} />
          ),
        }}
      />

      <Tabs.Screen
        name="receipt"
        options={{
          title: "Receipts",
          tabBarIcon: ({ color, size }) => (
            <ReceiptText color={color} size={size} />
          ),
        }}
      />

      <Tabs.Screen
        name="account"
        options={{
          title: "Accounts",
          tabBarIcon: ({ color, size }) => (
            <WalletMinimal color={color} size={size} />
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
