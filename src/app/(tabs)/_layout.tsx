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
        headerShown: false,
        tabBarShowLabel: false,
        tabBarStyle: {
          backgroundColor: colors["tab-bar"],
          borderTopWidth: 0,
          position: "absolute",
          elevation: 0,
          height: 60,
          // Add appropriate padding for different platforms
          paddingBottom: Platform.OS === 'ios' ? 20 : 10,
          paddingTop: 10,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          tabBarIcon: ({ color, size }) => (
            <BanknoteArrowDown color={color} size={size} /> // Use the passed color prop which will be active/inactive tint color
          ),
          headerShown: false,
        }}
      />

      <Tabs.Screen
        name="receipt"
        options={{
          tabBarIcon: ({ color, size }) => (
            <ReceiptText color={color} size={size} />
          ),
          headerShown: false,
        }}
      />

      <Tabs.Screen
        name="account"
        options={{
          tabBarIcon: ({ color, size }) => (
            <WalletMinimal color={color} size={size} />
          ),
          headerShown: false,
        }}
      />

      <Tabs.Screen
        name="settings"
        options={{
          tabBarIcon: ({ color, size }) => (
            <Settings color={color} size={size} />
          ),
          headerShown: false,
        }}
      />
    </Tabs>
  );
}
