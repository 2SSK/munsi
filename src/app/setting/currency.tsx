import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Check, ChevronLeft } from "lucide-react-native";

import { Icon } from "@/components/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { CURRENCIES } from "@/features/settings/constants";
import { useSettingsStore } from "@/features/settings/stores/settingsStore";

function ScreenHeader({ title }: { title: string }) {
  const router = useRouter();
  return (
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
        {title}
      </Text>
    </View>
  );
}

export default function CurrencyScreen() {
  const insets = useSafeAreaInsets();
  const currency = useSettingsStore((state) => state.currency);
  const setCurrency = useSettingsStore((state) => state.setCurrency);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader title="Currency" />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-2"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <Text className="px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          Display currency
        </Text>

        <View className="bg-card rounded-2xl border border-border overflow-hidden">
          {CURRENCIES.map((option, index) => {
            const isSelected = option.code === currency;
            return (
              <TouchableOpacity
                key={option.code}
                onPress={() => setCurrency(option.code)}
                activeOpacity={0.6}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                className={cn(
                  "w-full px-4 py-3.5 flex-row items-center gap-3",
                  index > 0 && "border-t border-border",
                )}
              >
                <View className="w-10 h-10 rounded-xl bg-secondary items-center justify-center">
                  <Text className="font-mono text-[15px] text-secondary-foreground">
                    {option.symbol}
                  </Text>
                </View>
                <View className="flex-1">
                  <Text className="text-[15px] font-medium text-foreground" numberOfLines={1}>
                    {option.label}
                  </Text>
                  <Text className="font-mono text-[13px] text-muted-foreground mt-0.5">
                    {option.code}
                  </Text>
                </View>
                {isSelected ? (
                  <Icon as={Check} size={18} className="text-primary" />
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>

        <Text className="px-1 pt-1 text-[13px] text-muted-foreground">
          Amounts across Munsi are shown in this currency. Saved on this device
          and applied immediately.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
