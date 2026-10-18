import { View } from "react-native";
import type { ViewStyle } from "react-native";
import type { ComponentProps } from "react";
import { cn } from "@/shared/utils";

/**
 * Comfortable maximum content width, in points.
 *
 * Deliberately below the 768pt iPad-mini portrait width so a full-screen iPad
 * lands on visibly balanced gutters instead of a column that runs edge to edge.
 */
export const CONTENT_MAX_WIDTH = 680;

/**
 * The cap + centring every screen's content uses, as a class string.
 *
 * Exported separately from the component because `ScrollView` applies it
 * through `className`/`contentContainerClassName` on itself, and because
 * wrapping a scroll container in a plain `View` would take over its layout.
 */
export const CONTENT_COLUMN_CLASS = "w-full max-w-[680px] self-center";

/**
 * The same cap as a style object, for components where `className` has not
 * been proven in this codebase (notably `SectionList`).
 *
 * `width: "100%"` is explicit so the default full-bleed stretch is preserved
 * on phones; below the cap it is a no-op, and above it the clamp centres.
 */
export const contentColumnStyle: ViewStyle = {
  width: "100%",
  maxWidth: CONTENT_MAX_WIDTH,
  alignSelf: "center",
};

/**
 * Caps the readable width of a screen's content and centres it.
 *
 * The app ships locked to portrait (`app.json` -> `orientation: "portrait"`,
 * mirrored by `android:screenOrientation` in AndroidManifest.xml), but the
 * window can still be resized on iPad Split View / Stage Manager and in Android
 * multi-window. Without a cap, list rows stretch across 800pt+ and the amount
 * on the trailing edge drifts unreadably far from its own label.
 *
 * The cap is width-driven rather than breakpoint-driven: it simply does not
 * bind below 680pt, so phones stay full-bleed and a narrow Split View pane
 * still fills its width. That keeps this free of extra media queries, and means
 * callers need no `useWindowDimensions` subscription to stay correct.
 *
 * Horizontal padding stays with the caller (rows own their own `px-5`), so the
 * cap and the gutter are tuned independently and in one place.
 */
export function ContentColumn({ className, ...props }: ComponentProps<typeof View>) {
  return <View className={cn(CONTENT_COLUMN_CLASS, className)} {...props} />;
}
