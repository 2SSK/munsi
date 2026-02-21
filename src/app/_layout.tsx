import { Loader } from "@/components/Loader";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { cssInterop } from "nativewind";
import { Text, View, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { cn } from "@/shared/utils";
import { ThemeProvider as NavThemeProvider, DarkTheme, DefaultTheme } from "@react-navigation/native";
import { tokens } from "@/shared/theme";

import { Providers, useTheme } from "@/providers";
import "../../global.css";

cssInterop(Text, { className: "style" });
cssInterop(ActivityIndicator, { className: "style" });
// Register SafeAreaView from react-native-safe-area-context with NativeWind's CSS Interop.
// Without this, NativeWind cannot apply dark mode CSS variable cascade through SafeAreaView,
// causing screens that use it as root (e.g. Personal, People tabs) to stay in light theme.
cssInterop(SafeAreaView, { className: "style" });

function RootLayoutNav() {
  const { isDark } = useTheme();

  // Note: We don't need to manually toggle the "dark" class here.
  // NativeWind's colorScheme.set() (called in ThemeProvider) handles
  // the dark mode CSS variable application automatically.
  // This avoids the CSS Interop race condition that was causing
  // the "Couldn't find a navigation context" error.
  //
  // @see https://github.com/nativewind/nativewind/issues/1432

  const customDarkTheme = {
    ...DarkTheme,
    colors: {
      ...DarkTheme.colors,
      primary: tokens.dark.primary,
      background: tokens.dark.background,
      card: tokens.dark.card,
      text: tokens.dark.foreground,
      border: tokens.dark.border,
      notification: tokens.dark.destructive,
    },
  };

  const customLightTheme = {
    ...DefaultTheme,
    colors: {
      ...DefaultTheme.colors,
      primary: tokens.light.primary,
      background: tokens.light.background,
      card: tokens.light.card,
      text: tokens.light.foreground,
      border: tokens.light.border,
      notification: tokens.light.destructive,
    },
  };

  return (
    <NavThemeProvider value={isDark ? customDarkTheme : customLightTheme}>
      <View className={cn("flex-1", isDark && "dark")}
        testID="root-theme-wrapper"
      >
        <View className="flex-1 bg-background">
          <Stack screenOptions={{ headerShown: false }} />
        </View>
      </View>
      <StatusBar style={isDark ? "light" : "dark"} />
    </NavThemeProvider>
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
