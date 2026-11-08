import { Pressable, ScrollView, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Check, Wallet } from "lucide-react-native";

import { Icon } from "@/shared/ui/icon";
import { cn } from "@/shared/utils/cn";
import type { Account } from "@/types";
import { useTranslation } from "react-i18next";
import { Sheet } from "@/shared/ui/sheet";

interface AccountSheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  accounts: Account[];
  value: string | null;
  /** Account to grey out (the other side of a transfer). */
  disabledId?: string | null;
  formatAmount: (value: number) => string;
  onChange: (id: string) => void;
}

/** Grouped account list; picking one closes the sheet. */
export function AccountSheet({
  visible,
  title,
  onClose,
  accounts,
  value,
  disabledId,
  formatAmount,
  onChange,
}: AccountSheetProps) {
  const { t } = useTranslation();
  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      <ScrollView className="max-h-[420px]" contentContainerClassName="px-4 pb-2">
        <View className="bg-background rounded-2xl border border-border overflow-hidden">
          {accounts.map((account, index) => {
            const selected = account.id === value;
            const disabled = account.id === disabledId;
            return (
              <Pressable
                key={account.id}
                disabled={disabled}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  onChange(account.id);
                  onClose();
                }}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled }}
                className={cn(
                  "flex-row items-center gap-3 px-4 py-3.5",
                  index > 0 && "border-t border-border",
                  disabled && "opacity-40",
                )}
              >
                <View className="w-10 h-10 rounded-xl bg-secondary items-center justify-center">
                  <Icon as={Wallet} size={18} className="text-secondary-foreground" />
                </View>
                <View className="flex-1">
                  <Text className="text-[15px] font-sans-medium text-foreground" numberOfLines={1}>
                    {account.name}
                  </Text>
                  <Text className="font-sans text-[13px] text-muted-foreground">
                    {t(`accountTypes.${account.type}`, { defaultValue: account.type })}
                  </Text>
                </View>
                <Text
                  className={cn(
                    "font-mono text-[14px] tabular-nums",
                    account.balance < 0 ? "text-expense" : "text-foreground",
                  )}
                >
                  {formatAmount(account.balance)}
                </Text>
                {selected ? (
                  <Icon as={Check} size={16} className="text-primary" />
                ) : (
                  <View className="w-4" />
                )}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </Sheet>
  );
}
