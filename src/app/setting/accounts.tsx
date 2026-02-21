import { View, ScrollView, Text, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Plus, Building2, CreditCard, Wallet } from "lucide-react-native";
import { SettingsHeader, SettingsRow, SettingsButton } from "@/components/settings";
import { Icon } from "@/components/ui/icon";
import { Account, AccountType } from "@/types";
import { cn } from "@/lib/utils";

// Mock data - replace with actual data source
const mockAccounts: Account[] = [
  { id: "1", name: "Main Checking", type: "bank", balance: 5000 },
  { id: "2", name: "Credit Card", type: "credit", balance: -1200 },
  { id: "3", name: "Cash Wallet", type: "cash", balance: 300 },
];

const accountTypeIcons: Record<AccountType, typeof Building2> = {
  bank: Building2,
  credit: CreditCard,
  wallet: Wallet,
  cash: Wallet,
};

const accountTypeColors: Record<AccountType, string> = {
  bank: "bg-blue-500/10",
  credit: "bg-red-500/10",
  wallet: "bg-green-500/10",
  cash: "bg-yellow-500/10",
};

const accountIconColors: Record<AccountType, string> = {
  bank: "text-blue-500",
  credit: "text-red-500",
  wallet: "text-green-500",
  cash: "text-yellow-600",
};

export default function AccountsScreen() {
  const formatCurrency = (value: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(value);

  const handleAddAccount = () => {
    // Navigate to add account screen or show modal
    console.log("Add account pressed");
  };

  return (
    <SafeAreaView className="flex-1 bg-card" edges={["top"]}>
      <View className="flex-1 bg-background">
        <SettingsHeader
          title="Accounts"
          rightElement={
          <Pressable
            onPress={handleAddAccount}
            className="p-2 -mr-2 rounded-full active:bg-muted"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Icon as={Plus} size={22} className="text-foreground" />
          </Pressable>
        }
      />

      <ScrollView className="flex-1" contentContainerClassName="p-5 gap-4">
        {/* Accounts List */}
        <View className="bg-card rounded-2xl border border-border/50 overflow-hidden">
          {mockAccounts.map((account, index) => {
            const IconComponent = accountTypeIcons[account.type];
            return (
              <SettingsRow
                key={account.id}
                icon={IconComponent}
                iconBgColor={accountTypeColors[account.type]}
                iconColor={accountIconColors[account.type]}
                title={account.name}
                description={account.type.charAt(0).toUpperCase() + account.type.slice(1)}
                value={formatCurrency(account.balance)}
                isLast={index === mockAccounts.length - 1}
                onPress={() => console.log(`Open account: ${account.id}`)}
              />
            );
          })}
        </View>

        {/* Add Account Button */}
        <SettingsButton
          title="Add New Account"
          icon={Plus}
          variant="dashed"
          onPress={handleAddAccount}
        />
      </ScrollView>
      </View>
    </SafeAreaView>
  );
}
