import { useCallback, useState } from "react";
import { View, Text, Pressable, ActivityIndicator } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { makeRedirectUri } from "expo-auth-session";
import { supabase } from "@/services/supabase/client";

WebBrowser.maybeCompleteAuthSession();

/**
 * Extract the `code` query param from the OAuth callback URL.
 * Handles both `?code=` (query) forms the redirect may take.
 */
function extractOAuthCode(url: string): string | null {
  try {
    const { searchParams } = new URL(url);
    return searchParams.get("code");
  } catch {
    // Some RN runtimes lack a full URL implementation; fall back to regex.
    const match = url.match(/[?&]code=([^&]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  }
}

export default function LoginScreen() {
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleLogin = useCallback(async () => {
    try {
      setError(null);
      setIsSigningIn(true);

      const redirectTo = makeRedirectUri();
      const { data, error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo, skipBrowserRedirect: true },
      });

      if (oauthError) throw oauthError;
      if (!data?.url) throw new Error("No OAuth URL returned");

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);

      if (result.type !== "success" || !result.url) {
        setError("Sign-in was cancelled.");
        return;
      }

      // PKCE flow: swap the auth code from the callback URL for a session.
      // The URL looks like: <redirectTo>?code=<auth_code>
      // exchangeCodeForSession persists the session in AsyncStorage and
      // fires SIGNED_IN, which AuthProvider uses to sync the profile and the
      // route guard in _layout.tsx to redirect to the tabs.
      const code = extractOAuthCode(result.url);
      if (!code) {
        setError("Sign-in failed: no auth code in the callback URL.");
        return;
      }
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      if (exchangeError) throw exchangeError;
    } catch (err) {
      console.error("[Login] Google sign-in failed:", err);
      setError(
        err instanceof Error ? err.message : "Something went wrong. Try again."
      );
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const busy = isSigningIn;

  return (
    <View className="flex-1 bg-background items-center justify-center px-8">
      {/* Branding */}
      <View className="items-center mb-12">
        <View className="h-20 w-20 rounded-2xl bg-primary items-center justify-center mb-6 shadow-lg shadow-primary/30">
          <Text className="text-4xl font-bold text-primary-foreground">
            M
          </Text>
        </View>
        <Text className="text-3xl font-bold text-foreground">Munsi</Text>
        <Text className="text-sm text-muted-foreground mt-2 text-center">
          Personal finance, business income and people-lending — in one place.
        </Text>
      </View>

      {/* Google sign-in */}
      <Pressable
        onPress={handleGoogleLogin}
        disabled={busy}
        className="flex-row items-center justify-center gap-3 w-full h-12 rounded-xl border border-border bg-card active:bg-accent disabled:opacity-50"
      >
        {busy ? (
          <ActivityIndicator size="small" color="#4285F4" />
        ) : (
          <Text className="text-lg font-medium text-foreground">
            G<Text className="text-[#4285F4]">o</Text>
            <Text className="text-[#EA4335]">o</Text>
            <Text className="text-[#FBBC05]">g</Text>
            <Text className="text-[#4285F4]">l</Text>
            <Text className="text-[#34A853]">e</Text>
          </Text>
        )}
        <Text className="text-sm font-medium text-foreground">
          {busy ? "Signing in…" : "Continue with Google"}
        </Text>
      </Pressable>

      {error ? (
        <Text className="text-sm text-destructive mt-4 text-center">
          {error}
        </Text>
      ) : null}

      <Text className="text-xs text-muted-foreground mt-8 text-center">
        Your data stays private and is only stored on your device.
      </Text>
    </View>
  );
}