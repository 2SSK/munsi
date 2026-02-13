import InitialLayout from "@/components/InitialLayout";
import { Loader } from "@/components/Loader";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { cssInterop } from "nativewind";
import { Text, View, ActivityIndicator } from "react-native";
import { PortalHost } from "@rn-primitives/portal";
import { ErrorBoundary } from "react-error-boundary";
import React from "react";

import { ThemeProvider, useTheme } from "@/lib/theme";
import "../../global.css";

cssInterop(Text, { className: "style" });
cssInterop(ActivityIndicator, { className: "style" });

const RootLayoutContent = React.memo(() => {
  const { isDark } = useTheme();

  return (
    <>
      <View className={isDark ? "dark flex-1" : "flex-1"}>
        <SafeAreaView className="flex-1 bg-background">
          <InitialLayout />
        </SafeAreaView>
      </View>
      <StatusBar style={isDark ? "light" : "dark"} />
    </>
  );
});

function RootLayoutWithTheme() {
  const [fontsLoaded] = useFonts({
    JetBrainsMono: require("../assets/fonts/JetBrainsMono-Medium.ttf"),
    SpaceMono: require("../assets/fonts/SpaceMono-Regular.ttf"),
  });

  if (!fontsLoaded) {
    return <Loader />;
  }

  return (
    <ErrorBoundary
      fallback={<Text className="text-red-500">Something went wrong.</Text>}
    >
      <RootLayoutContent />
    </ErrorBoundary>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <RootLayoutWithTheme />
        <PortalHost />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
