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
import { Switch } from "@/components/ui/switch";
import { SettingsHeader } from "@/shared/components/settings";
import { Icon } from "@/components/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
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
import AccountEditorModal, { ACCOUNT_TYPE_LABELS } from "@/features/settings/components/AccountEditorModal";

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
        accessibilityLabel={`Edit ${account.name}`}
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
          <Text className="text-[15px] font-medium text-foreground" numberOfLines={1}>
            {account.name}
          </Text>
          <Text className="text-[13px] text-muted-foreground mt-0.5" numberOfLines={1}>
            {ACCOUNT_TYPE_LABELS[account.type]}
            {isCredit && available !== null ? (
              <Text className="font-mono tabular-nums">{` · ${formatCurrency(available)} available`}</Text>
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
          <Text className="text-[13px] text-muted-foreground">Active</Text>
        </View>
        <TouchableOpacity
          onPress={() => onEdit(account)}
          disabled={isPending}
          activeOpacity={0.6}
          className={cn("h-11 px-3 items-center justify-center", isPending && "opacity-50")}
        >
          <Text className="text-[13px] font-medium text-foreground">Edit</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => onDelete(account)}
          disabled={isPending}
          activeOpacity={0.6}
          className={cn("h-11 px-3 items-center justify-center", isPending && "opacity-50")}
        >
          <Text className="text-[13px] font-medium text-expense">Delete</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function AccountsScreen() {
  const insets = useSafeAreaInsets();
  const { isDark } = useTheme();
  const colors = getColors(isDark);

  const accounts = usePersonalStore((state) => state.accounts);
  const isLoadingAccounts = usePersonalStore((state) => state.isLoadingAccounts);
  const isLoadingAll = usePersonalStore((state) => state.isLoading);
  const fetchAccounts = usePersonalStore((state) => state.fetchAccounts);
  const fetchTransactions = usePersonalStore((state) => state.fetchTransactions);
  const updateAccount = usePersonalStore((state) => state.updateAccount);
  const deleteAccount = usePersonalStore((state) => state.deleteAccount);

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);

  // Render straight from the store (already filled by the Personal tab's
  // fetchAll, or by the cold-start accounts cache) and refresh in the
  // background on every focus. Neither fetch blanks the list while in flight.
  // Transactions are refreshed too: balances are recomputed from them.
  useFocusEffect(
    useCallback(() => {
      void fetchAccounts();
      void fetchTransactions();
    }, [fetchAccounts, fetchTransactions]),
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
          "Couldn't update account",
          `${account.name} could not be ${next ? "activated" : "deactivated"}. Please try again.`,
        );
      }
    },
    [updateAccount]
  );

  const handleDelete = useCallback(
    (account: Account) => {
      Alert.alert(
        `Delete "${account.name}"?`,
        "Transactions linked to this account will keep their account label.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete",
            style: "destructive",
            onPress: async () => {
              // Removed optimistically; restored by the store on failure.
              try {
                await deleteAccount(account.id);
              } catch (error) {
                console.error('[Accounts] Delete failed:', error);
                Alert.alert("Couldn't delete account", `${account.name} was restored. Please try again.`);
              }
            },
          },
        ]
      );
    },
    [deleteAccount]
  );

  // Settings lists ALL accounts (inactive ones dimmed) so they can be
  // re-enabled. Only block on a spinner when there is nothing to show yet.
  const showLoader = accounts.length === 0 && (isLoadingAccounts || isLoadingAll);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <SettingsHeader
        title="Accounts"
        className={CONTENT_COLUMN_CLASS}
        rightElement={
          <TouchableOpacity
            onPress={openAdd}
            activeOpacity={0.6}
            className="w-10 h-10 md:w-11 md:h-11 rounded-full items-center justify-center"
            accessibilityRole="button"
            accessibilityLabel="Add account"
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
            <Text className="text-[15px] font-medium text-foreground mb-1">No accounts yet</Text>
            <Text className="text-[13px] text-muted-foreground text-center">
              Add your bank accounts, cash, credit cards, and wallets to track balances.
            </Text>
          </View>
        ) : (
          <>
            <Text className="px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              Your accounts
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

        <Text className="px-1 pt-1 text-[13px] text-muted-foreground">
          Balances are recomputed live from transactions (opening balance + income − expenses).
        </Text>

        <TouchableOpacity
          onPress={openAdd}
          activeOpacity={0.8}
          accessibilityRole="button"
          className="mt-4 bg-secondary rounded-full h-12 flex-row items-center justify-center gap-2"
        >
          <Icon as={Plus} size={18} className="text-foreground" />
          <Text className="text-[15px] font-semibold text-foreground">Add account</Text>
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
