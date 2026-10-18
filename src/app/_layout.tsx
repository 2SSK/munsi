import { Loader } from "@/components/Loader";
import { Stack, useSegments, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { cssInterop } from "nativewind";
import { Text, View, ActivityIndicator, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as WebBrowser from "expo-web-browser";
import { useFonts } from "expo-font";
import { cn } from "@/shared/utils";
import { ThemeProvider as NavThemeProvider, DarkTheme, DefaultTheme } from "@react-navigation/native";
import { tokens } from "@/shared/theme";
import { useEffect, useState } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { PasscodeGate } from "@/features/security";
import { resolveAuthRedirect } from "@/services/auth";

import { Providers, useTheme } from "@/providers";
import { hydrateLanguage } from "@/i18n";
import "../../global.css";

cssInterop(Text, { className: "style" });
cssInterop(ActivityIndicator, { className: "style" });
// Register SafeAreaView from react-native-safe-area-context with NativeWind's CSS Interop.
// Without this, NativeWind cannot apply dark mode CSS variable cascade through SafeAreaView,
// causing screens that use it as root (e.g. Personal, People tabs) to stay in light theme.
cssInterop(SafeAreaView, { className: "style" });

/**
 * Route guard. It holds a loader until auth has
 * *resolved* — the stored session has been read and any OAuth callback deep
 * link has been consumed — and never redirects while a sign-in is in flight.
 * Redirecting before that point is what used to unmount the screen owning the
 * PKCE code exchange and strand a successful sign-in on `/login`.
 *
 * The loader is also held while `isAuthenticating`. The OAuth redirect target
 * is the bare `munsi://` scheme, so the callback deep link carries an empty
 * path and expo-router matches no route for it; without this the user would
 * see its "Unmatched Route" screen flash while the code is being exchanged.
 *
 * The decision itself is a pure function (`resolveAuthRedirect`) so it can be
 * unit-tested without rendering NativeWind components.
 */
function AuthGate({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isResolvingAuth, isAuthenticating } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    const target = resolveAuthRedirect({
      isResolvingAuth,
      isAuthenticating,
      isAuthenticated,
      segments,
    });
    if (target) router.replace(target);
  }, [isAuthenticated, isResolvingAuth, isAuthenticating, segments, router]);

  if (isResolvingAuth || isAuthenticating) {
    return <Loader />;
  }
  return children;
}

function RootLayoutNav() {
  const { isDark, isLoading: isThemeLoading } = useTheme();

  // Theme: NativeWind's colour scheme is the single source of truth (see the
  // comment block in ThemeProvider.tsx). On native, `.dark` CSS variables and
  // `dark:` classes are selected by that scheme, not by a className, so no
  // `dark` class is needed. On web, css-interop only toggles `dark` on <html>
  // for an explicit 'dark' choice, so system-dark needs it on this wrapper.
  const webDarkClass = Platform.OS === "web" && isDark ? "dark" : undefined;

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

  // Hold the first paint until the saved theme is applied, so a saved choice
  // never flashes the OS scheme (bounded by a timeout inside ThemeProvider).
  if (isThemeLoading) return null;

  return (
    <NavThemeProvider value={isDark ? customDarkTheme : customLightTheme}>
      <View className={cn("flex-1", webDarkClass)}
        testID="root-theme-wrapper"
      >
        <View className="flex-1 bg-background">
        <AuthGate>
          {/* Inside AuthGate: needs the session; never locks the login screen. */}
          <PasscodeGate>
            <Stack screenOptions={{ headerShown: false }} />
          </PasscodeGate>
        </AuthGate>
      </View>
      </View>
      <StatusBar style={isDark ? "light" : "dark"} />
    </NavThemeProvider>
  );
}

export default function RootLayout() {
  // Native builds embed this via the expo-font config plugin; web has no such
  // step, so register it at runtime too (font-mono would fall back to serif).
  // Non-blocking: text renders in the fallback until the face arrives.
  useFonts({
    "JetBrainsMono-Medium": require("../assets/fonts/JetBrainsMono-Medium.ttf"),
  });

  useEffect(() => {
    // Web only: closes the auth popup once it navigates back with the OAuth
    // callback. Must run on the page that opened it (same origin), and
    // `maybeCompleteAuthSession` is unavailable on native, hence the guard.
    if (Platform.OS !== 'web') return;
    try {
      WebBrowser.maybeCompleteAuthSession();
    } catch (err) {
      console.error('[RootLayout] maybeCompleteAuthSession failed:', err);
    }
  }, []);

  // i18n initialises synchronously (device language) on import; this applies
  // the language saved in Settings before the first screen paints, so a saved
  // choice never flashes the device language. AsyncStorage answers in a few
  // ms; until then the native splash/background shows.
  const [languageReady, setLanguageReady] = useState(false);
  useEffect(() => {
    void hydrateLanguage().finally(() => setLanguageReady(true));
  }, []);

  if (!languageReady) return null;

  return (
    <Providers>
      <RootLayoutNav />
    </Providers>
  );
}
