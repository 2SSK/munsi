import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Check } from "lucide-react-native";

import { SettingsHeader, SettingsSection, SettingsRow } from "@/components/settings";
import { Icon } from "@/components/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { CURRENCIES } from "@/features/settings/constants";
import { useSettingsStore } from "@/features/settings/stores/settingsStore";

export default function CurrencyScreen() {
  const currency = useSettingsStore((state) => state.currency);
  const setCurrency = useSettingsStore((state) => state.setCurrency);

  return (
    <SafeAreaView className="flex-1 bg-card" edges={["top"]}>
      <View className="flex-1 bg-background">
        <SettingsHeader title="Currency" className={CONTENT_COLUMN_CLASS} />

        <ScrollView
          className={cn("flex-1", CONTENT_COLUMN_CLASS)}
          contentContainerClassName="p-5 gap-6"
        >
          <View className="gap-1">
            <Text className="text-xs uppercase tracking-wide text-muted-foreground">
              Display Currency
            </Text>
            <Text className="text-sm text-muted-foreground">
              Amounts across Munsi are shown in the selected currency.
            </Text>
          </View>

          <SettingsSection>
            {CURRENCIES.map((option, index) => {
              const isSelected = option.code === currency;
              return (
                <SettingsRow
                  key={option.code}
                  title={option.label}
                  description={option.code}
                  showChevron={false}
                  isLast={index === CURRENCIES.length - 1}
                  onPress={() => setCurrency(option.code)}
                  rightElement={
                    <View className="flex-row items-center gap-2">
                      <Text className="text-sm font-semibold text-muted-foreground">
                        {option.symbol}
                      </Text>
                      {isSelected && (
                        <View className="rounded-full bg-primary/10 p-1">
                          <Icon as={Check} size={16} className="text-primary" />
                        </View>
                      )}
                    </View>
                  }
                />
              );
            })}
          </SettingsSection>

          <Text className="text-xs leading-5 text-muted-foreground">
            Your selection is saved on this device and applied immediately.
          </Text>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
