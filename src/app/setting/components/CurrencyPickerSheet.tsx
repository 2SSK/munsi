import { useEffect, useMemo, useRef, useState, type ElementRef } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Check, Globe, Search, X } from "lucide-react-native";

import { Icon } from "@/components/ui/icon";

export type CurrencyOption = {
  code: string;
  symbol: string;
  name: string;
  region: string;
};

const POPULAR_CURRENCIES: CurrencyOption[] = [
  { code: "USD", symbol: "$", name: "US Dollar", region: "United States" },
  { code: "EUR", symbol: "€", name: "Euro", region: "Eurozone" },
  { code: "GBP", symbol: "£", name: "British Pound", region: "United Kingdom" },
  { code: "JPY", symbol: "¥", name: "Japanese Yen", region: "Japan" },
  { code: "CAD", symbol: "$", name: "Canadian Dollar", region: "Canada" },
  { code: "AUD", symbol: "$", name: "Australian Dollar", region: "Australia" },
  { code: "INR", symbol: "₹", name: "Indian Rupee", region: "India" },
  { code: "NGN", symbol: "₦", name: "Nigerian Naira", region: "Nigeria" },
];

const EXTENDED_CURRENCIES: CurrencyOption[] = [
  { code: "CHF", symbol: "Fr", name: "Swiss Franc", region: "Switzerland" },
  { code: "BRL", symbol: "R$", name: "Brazilian Real", region: "Brazil" },
  { code: "ZAR", symbol: "R", name: "South African Rand", region: "South Africa" },
  { code: "MXN", symbol: "$", name: "Mexican Peso", region: "Mexico" },
  { code: "SGD", symbol: "$", name: "Singapore Dollar", region: "Singapore" },
  { code: "AED", symbol: "د.إ", name: "UAE Dirham", region: "United Arab Emirates" },
  { code: "CNY", symbol: "¥", name: "Chinese Yuan", region: "China" },
  { code: "SEK", symbol: "kr", name: "Swedish Krona", region: "Sweden" },
  { code: "HKD", symbol: "$", name: "Hong Kong Dollar", region: "Hong Kong" },
  { code: "NZD", symbol: "$", name: "New Zealand Dollar", region: "New Zealand" },
];

const currencyData = [...POPULAR_CURRENCIES, ...EXTENDED_CURRENCIES];

type CurrencyPickerSheetProps = {
  visible: boolean;
  selectedCode: string;
  onClose: () => void;
  onSelect: (currency: CurrencyOption) => void;
};

function CurrencyPickerSheet({
  visible,
  selectedCode,
  onClose,
  onSelect,
}: CurrencyPickerSheetProps) {
  const [query, setQuery] = useState("");
  const searchInputRef = useRef<ElementRef<typeof TextInput>>(null);

  useEffect(() => {
    if (visible) {
      const timeout = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 100);

      return () => clearTimeout(timeout);
    }
  }, [visible]);

  const filteredCurrencies = useMemo(() => {
    if (!query.trim()) return currencyData;
    const lowered = query.toLowerCase();
    return currencyData.filter((currency) =>
      [currency.code, currency.name, currency.region]
        .join(" ")
        .toLowerCase()
        .includes(lowered),
    );
  }, [query]);

  const handleSelect = (currency: CurrencyOption) => {
    onSelect(currency);
    setQuery("");
  };

  const renderItem = ({ item }: { item: CurrencyOption }) => {
    const isSelected = selectedCode === item.code;

    return (
      <TouchableOpacity
        onPress={() => handleSelect(item)}
        className="flex-row items-center justify-between rounded-2xl bg-card px-4 py-3"
        accessibilityRole="button"
        accessibilityState={{ selected: isSelected }}
      >
        <View className="flex-1">
          <Text className="text-base font-semibold text-card-foreground">
            {item.symbol} {item.name}
          </Text>
          <Text className="text-xs text-muted-foreground">{item.region}</Text>
        </View>

        <Text className="text-sm font-semibold text-muted-foreground">{item.code}</Text>

        {isSelected && (
          <View className="ml-3 rounded-full bg-primary/10 p-1">
            <Icon as={Check} size={18} className="text-primary" />
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <Modal
      animationType="slide"
      visible={visible}
      statusBarTranslucent
      transparent
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black/30">
        <SafeAreaView className="flex-1 mt-auto rounded-t-3xl bg-background">
          <View className="p-4">
            <View className="mb-4 flex-row items-center justify-between">
              <Text className="text-lg font-semibold text-card-foreground">
                Select Currency
              </Text>
              <Pressable onPress={onClose} className="rounded-full bg-muted/60 p-2">
                <Icon as={X} size={18} className="text-muted-foreground" />
              </Pressable>
            </View>

            <View className="mb-3 flex-row items-center rounded-2xl bg-muted/40 px-4">
              <Icon as={Search} size={18} className="text-muted-foreground" />
              <TextInput
                ref={searchInputRef}
                value={query}
                onChangeText={setQuery}
                placeholder="Search currency or region"
                placeholderTextColor="#94a3b8"
                className="ml-3 flex-1 py-3 text-base text-card-foreground"
                autoFocus
                accessibilityLabel="Search currencies"
                returnKeyType="search"
                autoCorrect={false}
              />
            </View>

            <View className="mb-4 flex-row items-center gap-2">
              <View className="rounded-full bg-secondary/70 p-2">
                <Icon as={Globe} size={16} className="text-secondary-foreground" />
              </View>
              <Text className="text-sm text-muted-foreground">
                Showing {filteredCurrencies.length} of {currencyData.length} supported currencies
              </Text>
            </View>
          </View>

          <View className="max-h-[65vh] flex-1 rounded-t-3xl bg-card px-4">
            <FlatList
              data={filteredCurrencies}
              keyExtractor={(item) => item.code}
              renderItem={renderItem}
              ItemSeparatorComponent={() => <View className="h-3" />}
              ListEmptyComponent={() => (
                <View className="py-20 items-center gap-2">
                  <Text className="text-base font-semibold text-card-foreground">
                    No matches
                  </Text>
                  <Text className="text-sm text-muted-foreground text-center">
                    Try another currency code, name, or region.
                  </Text>
                </View>
              )}
              contentContainerStyle={{ paddingBottom: 32 }}
              keyboardShouldPersistTaps="handled"
            />
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

export { CurrencyPickerSheet };
export default CurrencyPickerSheet;
