import { ActivityIndicator, View } from "react-native";

/**
 * Loader Component
 * 
 * A full-screen loading indicator with centered activity spinner.
 * Uses theme-aware colors from NativeWind.
 * 
 * @example
 * ```tsx
 * if (isLoading) return <Loader />;
 * ```
 */
export function Loader() {
  return (
    <View className="flex-1 justify-center items-center bg-background">
      <ActivityIndicator size="large" className="text-primary" />
    </View>
  );
}
