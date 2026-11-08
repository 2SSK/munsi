import { Stack } from "expo-router";

export default function SettingsLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: {
          backgroundColor: "transparent",
        },
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen name="configuration" />
      <Stack.Screen name="accounts" />
      <Stack.Screen name="passcode" />
      <Stack.Screen name="backup" />
      <Stack.Screen name="feedback" />
      <Stack.Screen name="help" />
      <Stack.Screen name="guide" />
      <Stack.Screen name="components" />
      <Stack.Screen name="currency" />
      <Stack.Screen name="language" />
      <Stack.Screen name="categories" />
    </Stack>
  );
}
