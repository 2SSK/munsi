import { useCallback, useState } from "react";
import { View, ScrollView, Text, TouchableOpacity, ActivityIndicator, Alert } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import {
  Plus,
  Building2,
  CreditCard,
  Wallet,
  TrendingUp,
  CircleEllipsis,
  Banknote,
} from "lucide-react-native";
import { Switch } from "@/shared/ui/switch";
import { SettingsHeader } from "@/shared/components/settings";
import { Icon } from "@/shared/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/shared/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { getColors } from "@/shared/theme";
import { useTheme } from "@/providers";
import { Account, AccountType } from "@/types";
import {
  usePersonalStore,
  useComputedBalance,
  isPendingAccount,
} from "@/features/personal/stores/personalStore";
import { computeAvailableCredit } from "@/features/personal/utils";
import { useCurrency } from "@/features/settings";
import AccountEditorModal from "@/features/settings/components/AccountEditorModal";
import { useTranslation } from "react-i18next";

const accountTypeIcons: Record<AccountType, typeof Building2> = {
  bank: Building2,
  credit: CreditCard,
  wallet: Wallet,
  cash: Banknote,
  investment: TrendingUp,
  other: CircleEllipsis,
};

interface AccountRowProps {
  account: Account;
  isFirst: boolean;
  onEdit: (account: Account) => void;
  onDelete: (account: Account) => void;
  onToggleActive: (account: Account, next: boolean) => void;
}

/**
 * Single account row.
 *
 * Owns its balance subscription so `useComputedBalance` runs at the top level
 * of a component (not inside a `.map()` lambda), keeping Rules of Hooks happy.
 */
function AccountRow({ account, isFirst, onEdit, onDelete, onToggleActive }: AccountRowProps) {
  const { t } = useTranslation();
  const { format: formatCurrency } = useCurrency();
  const balance = useComputedBalance(account.id);

  const isCredit = account.type === "credit";
  const available = isCredit ? computeAvailableCredit(account, balance) : null;
  const isActive = account.isActive !== false;
  // Optimistically-created row: no server id yet, so edits/toggles/deletes
  // would target a row that doesn't exist. Disabled until the server confirms.
  const isPending = isPendingAccount(account);

  return (
    <View className={cn("w-full", !isFirst && "border-t border-border")}>
      <TouchableOpacity
        onPress={() => onEdit(account)}
        disabled={isPending}
        activeOpacity={0.6}
        accessibilityRole="button"
        accessibilityLabel={t("common.editItemA11y", { name: account.name })}
        accessibilityState={{ disabled: isPending }}
        // Inactive (or still-saving) accounts are dimmed but stay listed so
        // they can be re-enabled.
        className={cn(
          "w-full px-4 pt-3.5 pb-2 flex-row items-center gap-3",
          (!isActive || isPending) && "opacity-50",
        )}
      >
        <View className="w-10 h-10 rounded-xl bg-secondary items-center justify-center">
          <Icon as={accountTypeIcons[account.type]} size={18} className="text-secondary-foreground" />
        </View>

        <View className="flex-1">
          <Text className="text-[15px] font-sans-medium text-foreground" numberOfLines={1}>
            {account.name}
          </Text>
          <Text className="font-sans text-[13px] text-muted-foreground mt-0.5" numberOfLines={1}>
            {t(`accountTypes.${account.type}`)}
            {isCredit && available !== null ? (
              <Text className="font-mono tabular-nums">
                {` · ${t("accounts.available", { amount: formatCurrency(available) })}`}
              </Text>
            ) : null}
          </Text>
        </View>

        <Text
          className={cn(
            "font-mono text-[14px] tabular-nums",
            balance < 0 ? "text-expense" : "text-foreground",
          )}
          numberOfLines={1}
        >
          {formatCurrency(balance)}
        </Text>
      </TouchableOpacity>

      {/* Secondary controls, aligned under the title (past the 40px tile + gap). */}
      <View className="flex-row items-center pl-[68px] pr-2 pb-2">
        <View className="flex-1 flex-row items-center gap-2">
          <Switch
            checked={isActive}
            disabled={isPending}
            onCheckedChange={(next) => onToggleActive(account, next)}
            nativeID={`account-active-${account.id}`}
          />
          <Text className="font-sans text-[13px] text-muted-foreground">{t("common.active")}</Text>
        </View>
        <TouchableOpacity
          onPress={() => onEdit(account)}
          disabled={isPending}
          activeOpacity={0.6}
          className={cn("h-11 px-3 items-center justify-center", isPending && "opacity-50")}
        >
          <Text className="text-[13px] font-sans-medium text-foreground">{t("common.edit")}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => onDelete(account)}
          disabled={isPending}
          activeOpacity={0.6}
          className={cn("h-11 px-3 items-center justify-center", isPending && "opacity-50")}
        >
          <Text className="text-[13px] font-sans-medium text-expense">{t("common.delete")}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function AccountsScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { isDark } = useTheme();
  const colors = getColors(isDark);

  const accounts = usePersonalStore((state) => state.accounts);
  const isLoadingAccounts = usePersonalStore((state) => state.isLoadingAccounts);
  const isLoadingAll = usePersonalStore((state) => state.isLoading);
  const fetchAccounts = usePersonalStore((state) => state.fetchAccounts);
  const fetchBalances = usePersonalStore((state) => state.fetchBalances);
  const updateAccount = usePersonalStore((state) => state.updateAccount);
  const deleteAccount = usePersonalStore((state) => state.deleteAccount);

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);

  // Render straight from the store (already filled by the Personal tab's
  // fetchAll, or by the cold-start accounts cache) and refresh in the
  // background on every focus. Neither fetch blanks the list while in flight.
  // Balances come from the all-time aggregate (one small query), not from
  // re-downloading the transaction history.
  useFocusEffect(
    useCallback(() => {
      void fetchAccounts();
      void fetchBalances();
    }, [fetchAccounts, fetchBalances]),
  );

  const openAdd = useCallback(() => {
    setEditing(null);
    setModalVisible(true);
  }, []);

  const openEdit = useCallback((account: Account) => {
    setEditing(account);
    setModalVisible(true);
  }, []);

  const handleToggleActive = useCallback(
    async (account: Account, next: boolean) => {
      // The store flips the switch synchronously and rolls back on failure.
      try {
        await updateAccount(account.id, { isActive: next });
      } catch (error) {
        console.error('[Accounts] Toggle active failed:', error);
        Alert.alert(
          t("accounts.toggleFailedTitle"),
          next
            ? t("accounts.activateFailed", { name: account.name })
            : t("accounts.deactivateFailed", { name: account.name }),
        );
      }
    },
    [updateAccount, t]
  );

  const handleDelete = useCallback(
    (account: Account) => {
      Alert.alert(
        t("accounts.deleteTitle", { name: account.name }),
        t("accounts.deleteBody"),
        [
          { text: t("common.cancel"), style: "cancel" },
          {
            text: t("common.delete"),
            style: "destructive",
            onPress: async () => {
              // Removed optimistically; restored by the store on failure.
              try {
                await deleteAccount(account.id);
              } catch (error) {
                console.error('[Accounts] Delete failed:', error);
                Alert.alert(
                  t("accounts.deleteFailedTitle"),
                  t("accounts.deleteFailedBody", { name: account.name }),
                );
              }
            },
          },
        ]
      );
    },
    [deleteAccount, t]
  );

  // Settings lists ALL accounts (inactive ones dimmed) so they can be
  // re-enabled. Only block on a spinner when there is nothing to show yet.
  const showLoader = accounts.length === 0 && (isLoadingAccounts || isLoadingAll);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <SettingsHeader
        title={t("accounts.title")}
        className={CONTENT_COLUMN_CLASS}
        rightElement={
          <TouchableOpacity
            onPress={openAdd}
            activeOpacity={0.6}
            className="w-10 h-10 md:w-11 md:h-11 rounded-full items-center justify-center"
            accessibilityRole="button"
            accessibilityLabel={t("accounts.addAccount")}
          >
            <Icon as={Plus} size={22} className="text-foreground" />
          </TouchableOpacity>
        }
      />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-2"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        {showLoader ? (
          <View className="py-10 items-center">
            <ActivityIndicator color={colors["muted-foreground"]} />
          </View>
        ) : accounts.length === 0 ? (
          <View className="py-16 items-center px-5">
            <View className="w-16 h-16 bg-muted rounded-full items-center justify-center mb-4">
              <Icon as={Wallet} size={28} className="text-muted-foreground" />
            </View>
            <Text className="text-[15px] font-sans-medium text-foreground mb-1">
              {t("accounts.emptyTitle")}
            </Text>
            <Text className="font-sans text-[13px] text-muted-foreground text-center">
              {t("accounts.emptyBody")}
            </Text>
          </View>
        ) : (
          <>
            <Text className="px-1 text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t("accounts.yourAccounts")}
            </Text>
            <View className="bg-card rounded-2xl border border-border overflow-hidden">
              {accounts.map((account, index) => (
                <AccountRow
                  key={account.id}
                  account={account}
                  isFirst={index === 0}
                  onEdit={openEdit}
                  onDelete={handleDelete}
                  onToggleActive={handleToggleActive}
                />
              ))}
            </View>
          </>
        )}

        <Text className="font-sans px-1 pt-1 text-[13px] text-muted-foreground">
          {t("accounts.footer")}
        </Text>

        <TouchableOpacity
          onPress={openAdd}
          activeOpacity={0.8}
          accessibilityRole="button"
          className="mt-4 bg-secondary rounded-full h-12 flex-row items-center justify-center gap-2"
        >
          <Icon as={Plus} size={18} className="text-foreground" />
          <Text className="text-[15px] font-sans-semibold text-foreground">{t("accounts.addAccount")}</Text>
        </TouchableOpacity>
      </ScrollView>

      <AccountEditorModal
        visible={modalVisible}
        editing={editing}
        onClose={() => setModalVisible(false)}
      />
    </SafeAreaView>
  );
}
