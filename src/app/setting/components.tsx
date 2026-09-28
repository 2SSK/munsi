import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SettingsHeader, SettingsSection } from "@/components/settings";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { cn } from "@/shared/utils";

export default function ComponentsScreen() {
  return (
    <SafeAreaView className="flex-1 bg-card" edges={["top"]}>
      <View className="flex-1 bg-background">
        <SettingsHeader title="Components" className={CONTENT_COLUMN_CLASS} />

        <ScrollView
          className={cn("flex-1", CONTENT_COLUMN_CLASS)}
          contentContainerClassName="p-5 gap-6"
        >
          <SettingsSection title="Coming Soon">
            <View className="px-4 py-4 gap-2">
              <Text className="text-base font-semibold text-card-foreground">
                Component Library Preview
              </Text>
              <Text className="text-sm text-muted-foreground">
                We&apos;re preparing a catalog of reusable UI components. Check back
                soon to explore previews, usage guidelines, and customization
                options tailored for mobile platforms.
              </Text>
            </View>
          </SettingsSection>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
