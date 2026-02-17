import { Loader } from "@/components/Loader";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { cssInterop } from "nativewind";
import { Text, View, ActivityIndicator } from "react-native";

import { Providers, useTheme } from "@/providers";
import "../../global.css";

cssInterop(Text, { className: "style" });
cssInterop(ActivityIndicator, { className: "style" });

function RootLayoutNav() {
  const { isDark } = useTheme();

  return (
    <>
      <View className={isDark ? "dark flex-1" : "flex-1"}>
        <View className="flex-1 bg-background">
          <Stack screenOptions={{ headerShown: false }} />
        </View>
      </View>
      <StatusBar style={isDark ? "light" : "dark"} />
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    JetBrainsMono: require("../assets/fonts/JetBrainsMono-Medium.ttf"),
    SpaceMono: require("../assets/fonts/SpaceMono-Regular.ttf"),
  });

  if (!fontsLoaded) {
    return <Loader />;
  }

  return (
    <Providers>
      <RootLayoutNav />
    </Providers>
  );
}

