import { Tabs } from "expo-router";
import { colors } from "@/lib/theme";
import {
  BanknoteArrowDown,
  ReceiptText,
  Settings,
  WalletMinimal,
} from "lucide-react-native";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarInactiveTintColor: colors.muted,
        tabBarActiveTintColor: colors.primary,
        headerShown: false,
        tabBarShowLabel: false,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopWidth: 0,
          position: "absolute",
          elevation: 0,
          height: 60,
          paddingBottom: 20,
          paddingTop: 10,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          tabBarIcon: ({ color, size }) => (
            <BanknoteArrowDown color={color} size={size} />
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
