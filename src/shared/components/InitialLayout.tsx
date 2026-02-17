import { Stack } from "expo-router";

/**
 * InitialLayout Component
 * 
 * A minimal layout wrapper for Expo Router Stack with no header shown.
 * Used as a default layout for screens that need custom headers.
 */
export default function InitialLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
