import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { View, Text, Pressable, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeInDown } from "react-native-reanimated";
import { MunsiLogo } from "@/components/brand/MunsiLogo";
import { DURATION, EASE_OUT_WORKLET } from "@/shared/theme/motion";
import { useAuth } from "@/providers/AuthProvider";
import { CONTENT_COLUMN_CLASS } from "@/shared/components/layout/ContentColumn";
import { cn } from "@/shared/utils";

/**
 * Sign-in screen.
 *
 * Presentation plus one handler. The flow itself lives in `@/services/auth` (a
 * module-level singleton) so the deep-link listener and the PKCE code exchange
 * survive this screen being unmounted by the router guard, and so the redirect
 * target stays the bare `munsi://` scheme rather than a path owned by a screen.
 *
 * Note there are deliberately no *flow* hooks here (only `useCallback`, plus
 * `useTranslation` for copy, which holds no flow state): the flow
 * registers its `Linking` listener from module scope, before the browser is
 * opened, which is what makes a warm OAuth return impossible to miss. (That is
 * also why the spinner takes its colour from `className` rather than from
 * `useTheme()`: NativeWind maps `text-*` to ActivityIndicator's `color`.)
 */
export default function LoginScreen() {
  const { signInWithGoogle, isAuthenticating, authError } = useAuth();
  const { t } = useTranslation();

  const handleGoogleLogin = useCallback(() => {
    // The flow reports failures through `authError`; it never rejects here.
    void signInWithGoogle();
  }, [signInWithGoogle]);

  return (
    // Brand fills the space above; the sign-in action sits at the bottom where
    // the thumb is. Both halves are capped (CONTENT_COLUMN_CLASS) so the
    // full-width button doesn't stretch across a tablet.
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      {/* Layout lives on the plain View: NativeWind classes are not applied
          to Reanimated's Animated.View, which only carries the entrance. */}
      <View
        className={cn(
          "flex-1 items-center justify-center px-8",
          CONTENT_COLUMN_CLASS,
        )}
      >
        <Animated.View
          entering={FadeInDown.duration(DURATION.slow).easing(EASE_OUT_WORKLET)}
          style={{ alignItems: "center" }}
        >
          {/* Hairline keeps the navy tile's edge visible on the navy dark theme. */}
          <View className="rounded-[24px] border border-border overflow-hidden">
            <MunsiLogo size={104} />
          </View>
          <Text className="text-[32px] font-sans-semibold tracking-tight text-foreground mt-7">
            Munsi
          </Text>
          <Text className="font-sans text-[15px] text-muted-foreground mt-2 text-center">
            {t("login.tagline")}
          </Text>
        </Animated.View>
      </View>

      <View className={cn("px-6 pb-4", CONTENT_COLUMN_CLASS)}>
        {authError ? (
          <Text className="font-sans text-[13px] text-expense mb-3 text-center">
            {authError}
          </Text>
        ) : null}

        <Pressable
          onPress={handleGoogleLogin}
          disabled={isAuthenticating}
          accessibilityRole="button"
          accessibilityState={{
            disabled: isAuthenticating,
            busy: isAuthenticating,
          }}
          className={cn(
            "flex-row items-center justify-center gap-3 w-full h-14 rounded-full border border-border bg-card active:opacity-60",
            isAuthenticating && "opacity-50",
          )}
        >
          {isAuthenticating ? (
            <ActivityIndicator size="small" className="text-muted-foreground" />
          ) : (
            // Google's brand blue: the one sanctioned exception to tokens.
            <Text className="text-[18px] font-sans-bold text-[#4285F4]">G</Text>
          )}
          <Text className="text-[16px] font-sans-medium text-foreground">
            {isAuthenticating ? t("login.signingIn") : t("login.continueWithGoogle")}
          </Text>
        </Pressable>

        <Text className="font-sans text-[12px] text-muted-foreground mt-4 text-center">
          {t("login.privacyNote")}
        </Text>
      </View>
    </SafeAreaView>
  );
}
