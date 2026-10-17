import { ScrollView, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { SettingsHeader, SettingsSection } from "@/shared/components/settings";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { cn } from "@/shared/utils";

export default function ComponentsScreen() {
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <SettingsHeader title="Components" className={CONTENT_COLUMN_CLASS} />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <SettingsSection title="Coming soon">
          <View className="px-4 py-3.5 gap-1">
            <Text className="text-[15px] font-medium text-foreground">
              Component library preview
            </Text>
            <Text className="text-[13px] text-muted-foreground">
              We&apos;re preparing a catalog of reusable UI components. Check back
              soon to explore previews, usage guidelines, and customization
              options tailored for mobile platforms.
            </Text>
          </View>
        </SettingsSection>
      </ScrollView>
    </SafeAreaView>
  );
}
