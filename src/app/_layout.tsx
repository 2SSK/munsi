// First import: perfMarks measures launch timings from its own evaluation.
import "@/shared/utils/perfMarks";
import { Loader } from "@/shared/components/Loader";
import { Stack, useSegments, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { cssInterop } from "nativewind";
import { Text, View, ActivityIndicator, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as WebBrowser from "expo-web-browser";
import { useFonts } from "expo-font";
import { cn } from "@/shared/utils";
import { ThemeProvider as NavThemeProvider, DarkTheme, DefaultTheme } from "@react-navigation/native";
import { FONT_FAMILY, tokens } from "@/shared/theme";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { useEffect, useState } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { PasscodeGate } from "@/features/security";
import { DataCacheGate } from "@/providers/DataCacheGate";
import { resolveAuthRedirect } from "@/services/auth";
import { supabaseConfigError } from "@/services/supabase/client";
import { ConfigErrorScreen } from "@/components/ConfigErrorScreen";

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

  // Theme: NativeWind's colour scheme is the single source of truth (see
  // ThemeProvider.tsx); isDark is read from it. With tailwind `darkMode:
  // "class"`, the `.dark` CSS variables only apply below an element carrying
  // the `dark` class — on native too (verified on device: without it the
  // scheme was dark but the variables stayed light) — so set it from isDark.
  const darkClass = isDark ? "dark" : undefined;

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
      <View className={cn("flex-1", darkClass)}
        testID="root-theme-wrapper"
      >
        <View className="flex-1 bg-background">
        <AuthGate>
          {/* Hydrates every store from its per-user cache before the screens
              render, then preloads all tabs (cache-first launch). */}
          <DataCacheGate>
            {/* Inside AuthGate: needs the session; never locks the login screen. */}
            <PasscodeGate>
              <Stack screenOptions={{ headerShown: false }} />
            </PasscodeGate>
          </DataCacheGate>
        </AuthGate>
      </View>
      </View>
      <StatusBar style={isDark ? "light" : "dark"} />
    </NavThemeProvider>
  );
}

export default function RootLayout() {
  // Inter (UI text, one family per weight — see src/shared/theme/fonts.ts) is
  // loaded at runtime from the bundled TTFs, so no native rebuild is needed.
  // Per-weight subpath imports keep the other 14 Inter faces out of the bundle.
  // JetBrains Mono is embedded natively by the expo-font config plugin; web has
  // no such step, so it is registered here too.
  const [fontsLoaded, fontError] = useFonts({
    [FONT_FAMILY.sans]: Inter_400Regular,
    [FONT_FAMILY["sans-medium"]]: Inter_500Medium,
    [FONT_FAMILY["sans-semibold"]]: Inter_600SemiBold,
    [FONT_FAMILY["sans-bold"]]: Inter_700Bold,
    [FONT_FAMILY.mono]: require("../assets/fonts/JetBrainsMono-Medium.ttf"),
  });
  if (fontError) console.error("[RootLayout] Font loading failed:", fontError);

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

  // A build without its Supabase env vars would otherwise fail deep inside
  // the auth/data providers; show the reason instead and mount none of them.
  if (supabaseConfigError) return <ConfigErrorScreen message={supabaseConfigError} />;

  // Fonts load from local assets in a few ms; holding the first paint for them
  // (as for the language) means UI text never flashes the system font. On a
  // load error, render anyway with the platform fallback.
  if (!languageReady || (!fontsLoaded && !fontError)) return null;

  return (
    <Providers>
      <RootLayoutNav />
    </Providers>
  );
}
