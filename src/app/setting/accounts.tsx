import { useCallback, useEffect, useState } from "react";
import { View, ScrollView, Text, Pressable, ActivityIndicator, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Plus, Building2, CreditCard, Wallet, TrendingUp, CircleEllipsis, Banknote } from "lucide-react-native";
import { SettingsHeader, SettingsRow, SettingsButton } from "@/components/settings";
import { Switch } from "@/components/ui/switch";
import { Icon } from "@/components/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { Account, AccountType } from "@/types";
import { usePersonalStore, useComputedBalance } from "@/features/personal/stores/personalStore";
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

const accountTypeColors: Record<AccountType, string> = {
  bank: "bg-blue-500/10",
  credit: "bg-red-500/10",
  wallet: "bg-green-500/10",
  cash: "bg-yellow-500/10",
  investment: "bg-violet-500/10",
  other: "bg-gray-500/10",
};

const accountIconColors: Record<AccountType, string> = {
  bank: "text-blue-500",
  credit: "text-red-500",
  wallet: "text-green-500",
  cash: "text-yellow-600",
  investment: "text-violet-500",
  other: "text-gray-500",
};

interface AccountRowProps {
  account: Account;
  isLast: boolean;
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
function AccountRow({ account, isLast, onEdit, onDelete, onToggleActive }: AccountRowProps) {
  const { format: formatCurrency } = useCurrency();
  const balance = useComputedBalance(account.id);

  const IconComponent = accountTypeIcons[account.type];
  const isCredit = account.type === 'credit';
  const available = isCredit ? computeAvailableCredit(account, balance) : null;

  return (
    <View>
      <SettingsRow
        icon={IconComponent}
        iconBgColor={accountTypeColors[account.type]}
        iconColor={accountIconColors[account.type]}
        title={account.name}
        description={
          isCredit && available !== null
            ? `${ACCOUNT_TYPE_LABELS[account.type]} · ${formatCurrency(available)} available`
            : ACCOUNT_TYPE_LABELS[account.type]
        }
        value={formatCurrency(balance)}
        showChevron={false}
        rightElement={
          <Switch
            checked={account.isActive !== false}
            onCheckedChange={(next) => onToggleActive(account, next)}
            nativeID={`account-active-${account.id}`}
          />
        }
        isLast={isLast}
        onPress={() => onEdit(account)}
      />
      {/* Edit/Delete actions. `py-1.5` puts these at ~28pt with no hitSlop, the
          smallest targets in the app; `md:py-3.5` lifts them onto the 44pt floor
          on tablet and leaves the phone density alone. */}
      <View className="flex-row justify-end px-4 pb-2 gap-2 -mt-1">
        <Pressable
          onPress={() => onEdit(account)}
          className="px-3 py-1.5 rounded-md bg-secondary active:bg-secondary/70 md:px-4 md:py-3.5"
        >
          <Text className="text-xs font-medium text-foreground">Edit</Text>
        </Pressable>
        <Pressable
          onPress={() => onDelete(account)}
          className="px-3 py-1.5 rounded-md bg-red-500/10 active:bg-red-500/20 md:px-4 md:py-3.5"
        >
          <Text className="text-xs font-medium text-red-500">Delete</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function AccountsScreen() {
  const accounts = usePersonalStore((state) => state.accounts);
  const isLoadingAccounts = usePersonalStore((state) => state.isLoadingAccounts);
  const fetchAccounts = usePersonalStore((state) => state.fetchAccounts);
  const fetchTransactions = usePersonalStore((state) => state.fetchTransactions);
  const fetchCategories = usePersonalStore((state) => state.fetchCategories);
  const updateAccount = usePersonalStore((state) => state.updateAccount);
  const deleteAccount = usePersonalStore((state) => state.deleteAccount);

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);

  useEffect(() => {
    // Accounts + transactions both needed for live balance recomputation
    fetchAccounts();
    fetchTransactions();
    fetchCategories();
  }, [fetchAccounts, fetchTransactions, fetchCategories]);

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
      try {
        await updateAccount(account.id, { isActive: next });
      } catch (error) {
        console.error('[Accounts] Toggle active failed:', error);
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
              try {
                await deleteAccount(account.id);
              } catch (error) {
                console.error('[Accounts] Delete failed:', error);
              }
            },
          },
        ]
      );
    },
    [deleteAccount]
  );

  const visibleAccounts = accounts.filter((a) => a.isActive !== false);

  return (
    <SafeAreaView className="flex-1 bg-card" edges={["top"]}>
      <View className="flex-1 bg-background">
        <SettingsHeader
          title="Accounts"
          className={CONTENT_COLUMN_CLASS}
          rightElement={
            <Pressable
              onPress={openAdd}
              className="p-2 -mr-2 rounded-full active:bg-muted"
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Icon as={Plus} size={22} className="text-foreground" />
            </Pressable>
          }
        />

        <ScrollView
          className={cn("flex-1", CONTENT_COLUMN_CLASS)}
          contentContainerClassName="p-5 gap-4"
        >
          {/* Accounts List */}
          {isLoadingAccounts ? (
            <View className="py-10 items-center">
              <ActivityIndicator size="large" className="text-foreground" />
            </View>
          ) : visibleAccounts.length === 0 ? (
            <View className="py-10 items-center gap-2">
              <Icon as={Wallet} size={40} className="text-muted-foreground" />
              <Text className="text-muted-foreground text-sm">No accounts yet</Text>
              <Text className="text-muted-foreground text-xs text-center">
                Add your bank accounts, cash, credit cards, and wallets to track balances.
              </Text>
            </View>
          ) : (
            <View className="bg-card rounded-2xl border border-border/50 overflow-hidden">
              {visibleAccounts.map((account, index) => (
                <AccountRow
                  key={account.id}
                  account={account}
                  isLast={index === visibleAccounts.length - 1}
                  onEdit={openEdit}
                  onDelete={handleDelete}
                  onToggleActive={handleToggleActive}
                />
              ))}
            </View>
          )}

          <Text className="text-xs text-muted-foreground px-1">
            Balances are recomputed live from transactions (opening balance + income − expenses).
          </Text>

          {/* Add Account Button */}
          <SettingsButton
            title="Add New Account"
            icon={Plus}
            variant="dashed"
            onPress={openAdd}
          />
        </ScrollView>
      </View>

      <AccountEditorModal
        visible={modalVisible}
        editing={editing}
        onClose={() => setModalVisible(false)}
      />
    </SafeAreaView>
  );
}