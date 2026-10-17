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
 * opened, which is what makes a warm OAuth return impossible to miss. (That is
 * also why the spinner takes its colour from `className` rather than from
 * `useTheme()`: NativeWind maps `text-*` to ActivityIndicator's `color`.)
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
        <View className="h-16 w-16 rounded-2xl bg-primary items-center justify-center mb-5">
          <Text className="text-[28px] font-semibold text-primary-foreground">
            M
          </Text>
        </View>
        <Text className="text-[28px] font-semibold tracking-tight text-foreground">
          Munsi
        </Text>
        <Text className="text-[15px] text-muted-foreground mt-1.5 text-center">
          Money, business and people — in one place.
        </Text>
      </View>

      {/* Google sign-in */}
      <Pressable
        onPress={handleGoogleLogin}
        disabled={isAuthenticating}
        accessibilityRole="button"
        accessibilityState={{ disabled: isAuthenticating, busy: isAuthenticating }}
        className={cn(
          "flex-row items-center justify-center gap-3 w-full h-12 rounded-full border border-border bg-card active:opacity-60",
          isAuthenticating && "opacity-50"
        )}
      >
        {isAuthenticating ? (
          <ActivityIndicator size="small" className="text-muted-foreground" />
        ) : (
          // Google's brand blue: the one sanctioned exception to tokens.
          <Text className="text-[17px] font-bold text-[#4285F4]">G</Text>
        )}
        <Text className="text-[15px] font-medium text-foreground">
          {isAuthenticating ? "Signing in…" : "Continue with Google"}
        </Text>
      </Pressable>

      {authError ? (
        <Text className="text-[13px] text-expense mt-4 text-center">
          {authError}
        </Text>
      ) : null}

      <Text className="text-[12px] text-muted-foreground mt-8 text-center">
        Private to your Google account. Synced securely to the cloud.
      </Text>
    </View>
  );
}
