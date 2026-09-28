import { useCallback } from "react";
import { View, Text, Pressable, ActivityIndicator } from "react-native";
import { useAuth } from "@/providers/AuthProvider";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { cn } from "@/shared/utils";

/**
 * Sign-in screen.
 *
 * Presentation plus one handler. The flow itself lives in `@/services/auth` (a
 * module-level singleton) so the deep-link listener and the PKCE code exchange
 * survive this screen being unmounted by the router guard, and so the redirect
 * target stays the bare `munsi://` scheme rather than a path owned by a screen.
 *
 * Note there are deliberately no hooks here beyond `useCallback`: the flow
 * registers its `Linking` listener from module scope, before the browser is
 * opened, which is what makes a warm OAuth return impossible to miss.
 */
export default function LoginScreen() {
  const { signInWithGoogle, isAuthenticating, authError } = useAuth();

  const handleGoogleLogin = useCallback(() => {
    // The flow reports failures through `authError`; it never rejects here.
    void signInWithGoogle();
  }, [signInWithGoogle]);

  return (
    // Capped, but for one concrete reason rather than for consistency: the CTA
    // below is `w-full`, so uncapped it stretches to the full window minus
    // `px-8` — a ~704pt-wide button on a 10.5" iPad, with a short centred
    // label marooned in the middle of it. The hero itself is `items-center`, so
    // the logo and wordmark stay optically centred either way.
    <View
      className={cn(
        "flex-1 bg-background items-center justify-center px-8",
        CONTENT_COLUMN_CLASS
      )}
    >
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
        disabled={isAuthenticating}
        accessibilityRole="button"
        accessibilityState={{ disabled: isAuthenticating, busy: isAuthenticating }}
        className="flex-row items-center justify-center gap-3 w-full h-12 rounded-xl border border-border bg-card active:bg-accent disabled:opacity-50"
      >
        {isAuthenticating ? (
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
          {isAuthenticating ? "Signing in…" : "Continue with Google"}
        </Text>
      </Pressable>

      {authError ? (
        <Text className="text-sm text-destructive mt-4 text-center">
          {authError}
        </Text>
      ) : null}

      <Text className="text-xs text-muted-foreground mt-8 text-center">
        Your data stays private and is only stored on your device.
      </Text>
    </View>
  );
}
