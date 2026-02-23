import { useCallback, useEffect, useMemo, useRef, useState, type ElementRef } from "react";
import { Animated, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  SettingsButton,
  SettingsHeader,
  SettingsRow,
  SettingsSection,
  SettingsToggle,
} from "@/components/settings";
import { useCurrencyPreferences } from "@/features/settings";
import { CurrencyPickerSheet, type CurrencyOption } from "./components/CurrencyPickerSheet";

const SUCCESS_MESSAGE_DURATION = 2500;

const appliedTargets = [
  "Everyday Wallet",
  "Peoples Transactions",
  "Business",
];

export default function CurrencyScreen() {
  const {
    baseCurrency,
    autoUpdateFx,
    showSecondaryTotals,
    setBaseCurrency,
    setAutoUpdateFx,
    setShowSecondaryTotals,
  } = useCurrencyPreferences();

  const [isPickerVisible, setPickerVisible] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const successOpacity = useRef(new Animated.Value(0)).current;
  const changeCurrencyButtonRef = useRef<ElementRef<typeof Pressable>>(null);
  const successTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleChangeCurrency = useCallback(() => {
    setPickerVisible(true);
  }, []);

  const handleClosePicker = useCallback(() => {
    setPickerVisible(false);
    changeCurrencyButtonRef.current?.focus?.();
  }, []);

  const handleSelectCurrency = useCallback(
    (currency: CurrencyOption) => {
      setBaseCurrency({
        code: currency.code,
        symbol: currency.symbol,
        locale: `${currency.name} (${currency.region})`,
      });
      setPickerVisible(false);
      changeCurrencyButtonRef.current?.focus?.();
      setSuccessMessage(`Base currency updated to ${currency.code}`);
      if (successTimeoutRef.current) {
        clearTimeout(successTimeoutRef.current);
      }
      Animated.timing(successOpacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start(() => {
        successTimeoutRef.current = setTimeout(() => {
          Animated.timing(successOpacity, {
            toValue: 0,
            duration: 200,
            useNativeDriver: true,
          }).start(() => setSuccessMessage(null));
        }, SUCCESS_MESSAGE_DURATION);
      });
    },
    [setBaseCurrency, successOpacity],
  );

  useEffect(() => {
    return () => {
      if (successTimeoutRef.current) {
        clearTimeout(successTimeoutRef.current);
      }
    };
  }, []);

  const appliedTargetsData = useMemo(
    () =>
      appliedTargets.map((label) => ({
        label,
        code: baseCurrency.code,
      })),
    [baseCurrency.code],
  );

  return (
    <SafeAreaView className="flex-1 bg-card" edges={["top"]}>
      <View className="flex-1 bg-background">
        <SettingsHeader title="Currency" />

        <ScrollView className="flex-1" contentContainerClassName="p-5 gap-6">
          <View className="gap-4 rounded-3xl border border-border/50 bg-secondary/30 p-5">
            <View className="gap-1">
              <Text className="text-xs uppercase tracking-wide text-muted-foreground">
                Base Currency
              </Text>
              <View className="flex-row items-baseline gap-2">
                <Text className="text-3xl font-semibold text-card-foreground">
                  {baseCurrency.symbol}
                </Text>
                <Text className="text-lg font-semibold text-card-foreground">
                  {baseCurrency.code}
                </Text>
              </View>
              <Text className="text-sm text-muted-foreground">
                {baseCurrency.locale}
              </Text>
            </View>

            <SettingsButton
              title="Change Currency"
              variant="secondary"
              onPress={handleChangeCurrency}
              buttonRef={changeCurrencyButtonRef}
            />
          </View>

          {successMessage && (
            <Animated.View style={{ opacity: successOpacity }}>
              <View className="rounded-2xl bg-primary/10 px-4 py-3">
                <Text className="text-sm font-medium text-primary">
                  {successMessage}
                </Text>
              </View>
            </Animated.View>
          )}

          <SettingsSection title="Conversion">
            <SettingsToggle
              title="Auto-update FX rates"
              description="Refresh exchange data in the background"
              value={autoUpdateFx}
              onValueChange={setAutoUpdateFx}
              className="border-b border-border/50"
            />
            <SettingsToggle
              title="Show secondary totals"
              description="Display conversions alongside base totals"
              value={showSecondaryTotals}
              onValueChange={setShowSecondaryTotals}
            />
            <View className="px-4 py-3 border-t border-border/50">
              <Text className="text-xs text-muted-foreground">
                Last refresh 2h ago via ECB
              </Text>
            </View>
          </SettingsSection>

          <SettingsSection title="Applied To">
            {appliedTargetsData.map(({ label, code }, index) => (
              <SettingsRow
                key={label}
                title={label}
                description="Inherits base currency"
                value={code}
                showChevron={false}
                isLast={index === appliedTargetsData.length - 1}
              />
            ))}
          </SettingsSection>

          <Text className="text-xs leading-5 text-muted-foreground">
            FX rates are indicative only. Totals sync whenever you refresh your
            data or the app reconnects, ensuring offline entries reconcile once
            back online.
          </Text>
        </ScrollView>

        <CurrencyPickerSheet
          visible={isPickerVisible}
          selectedCode={baseCurrency.code}
          onClose={handleClosePicker}
          onSelect={handleSelectCurrency}
        />
      </View>
    </SafeAreaView>
  );
}
