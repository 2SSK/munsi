import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { Icon } from "@/components/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { cn } from "@/shared/utils";

export default function ComponentsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <View className={cn("px-3 h-14 flex-row items-center gap-1 bg-background", CONTENT_COLUMN_CLASS)}>
        <TouchableOpacity
          onPress={() => router.back()}
          activeOpacity={0.6}
          className="w-10 h-10 md:w-11 md:h-11 rounded-full items-center justify-center"
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Icon as={ChevronLeft} size={22} className="text-foreground" />
        </TouchableOpacity>
        <Text className="flex-1 text-[17px] font-semibold text-foreground" numberOfLines={1}>
          Components
        </Text>
      </View>

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-2"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <Text className="px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          Coming soon
        </Text>
        <View className="bg-card rounded-2xl border border-border px-4 py-3.5 gap-1">
          <Text className="text-[15px] font-medium text-foreground">
            Component library preview
          </Text>
          <Text className="text-[13px] text-muted-foreground">
            We&apos;re preparing a catalog of reusable UI components. Check back
            soon to explore previews, usage guidelines, and customization
            options tailored for mobile platforms.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
