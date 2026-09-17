import { Loader } from "@/components/Loader";
import { Stack, useSegments, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { cssInterop } from "nativewind";
import { Text, View, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { cn } from "@/shared/utils";
import { ThemeProvider as NavThemeProvider, DarkTheme, DefaultTheme } from "@react-navigation/native";
import { tokens } from "@/shared/theme";
import { useEffect } from "react";
import { useAuth } from "@/providers/AuthProvider";

import { Providers, useTheme } from "@/providers";
import "../../global.css";

cssInterop(Text, { className: "style" });
cssInterop(ActivityIndicator, { className: "style" });
// Register SafeAreaView from react-native-safe-area-context with NativeWind's CSS Interop.
// Without this, NativeWind cannot apply dark mode CSS variable cascade through SafeAreaView,
// causing screens that use it as root (e.g. Personal, People tabs) to stay in light theme.
cssInterop(SafeAreaView, { className: "style" });

// Real-auth mode is only active when EXPO_PUBLIC_USE_MOCKS is explicitly
// 'false' (see providers/index.tsx). In mock mode, MockDataProvider
// auto-signs-in the demo user and no guard runs.
const REAL_AUTH_MODE = process.env.EXPO_PUBLIC_USE_MOCKS === 'false';

/**
 * Route guard used only in real-auth mode. While the session is being
 * restored from AsyncStorage we show a loader; unauthenticated users are
 * bounced to /login; the login screen itself is always reachable.
 */
function AuthGate({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === 'login';
    if (!isAuthenticated && !inAuthGroup) {
      router.replace('/login');
    } else if (isAuthenticated && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [isAuthenticated, isLoading, segments, router]);

  if (isLoading) {
    return <Loader />;
  }
  return children;
}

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
        {REAL_AUTH_MODE ? (
          <AuthGate>
            <Stack screenOptions={{ headerShown: false }} />
          </AuthGate>
        ) : (
          <Stack screenOptions={{ headerShown: false }} />
        )}
      </View>
      </View>
      <StatusBar style={isDark ? "light" : "dark"} />
    </NavThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <Providers>
      <RootLayoutNav />
    </Providers>
  );
}
