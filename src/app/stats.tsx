import React, { useEffect } from "react";
import { View, Text, ScrollView, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useRouter } from "expo-router";
import {
  ArrowLeft,
  TrendingDown,
  TrendingUp,
  ArrowRightLeft,
  BarChart3,
} from "lucide-react-native";
import { Icon } from "@/components/ui/icon";
import {
  usePersonalStore,
  useMonthlyStats,
  useCategorySpending,
} from "@/features/personal/stores/personalStore";
import { useCurrency } from "@/features/settings";

// Theme-aligned colors for pie chart legend dots
const CHART_COLORS = [
  "#65c8f6", // primary
  "#36d399", // success
  "#e55d5d", // expense
  "#7c8ce0", // blue-ish
  "#c084fc", // purple
  "#22d3ee", // cyan
];

export default function StatsScreen() {
  const router = useRouter();
  const accounts = usePersonalStore((state) => state.accounts);
  const fetchAll = usePersonalStore((state) => state.fetchAll);

  const stats = useMonthlyStats();
  const categorySpending = useCategorySpending();

  // Hydrate the store if it hasn't been loaded yet (mock mode)
  useEffect(() => {
    if (accounts.length === 0) {
      fetchAll();
    }
  }, [accounts.length, fetchAll]);

  const { format: formatCurrency } = useCurrency();

  const totalSpending = categorySpending.reduce(
    (sum, c) => sum + c.amount,
    0,
  );
  const totalBalance = accounts.reduce(
    (sum, acc) => sum + acc.balance,
    0,
  );

  // Cash flow totals come from the store's monthly stats
  const totalIncome = stats.income;
  const totalExpense = stats.expenses;
  const incomePercent =
    totalIncome + totalExpense > 0
      ? Math.round((totalIncome / (totalIncome + totalExpense)) * 100)
      : 50;
  const expensePercent = 100 - incomePercent;

  return (
    <SafeAreaView className="flex-1 bg-card" edges={["top"]}>
      <Stack.Screen options={{ headerShown: false }} />

      <View className="flex-1 bg-background">
        {/* Header */}
        <View className="px-5 py-4 flex-row items-center justify-between border-b border-border/50 bg-card">
          <Pressable
            onPress={() => router.back()}
            className="p-2 -ml-2 rounded-full active:bg-muted"
          >
            <Icon as={ArrowLeft} size={22} className="text-foreground" />
          </Pressable>
          <Text className="text-xl font-bold text-foreground">Insights</Text>
          <View className="w-10" />
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: 40 }}
        >
        {/* ── Spending by Category ── */}
        <View className="bg-card rounded-2xl p-5 border border-border/50">
          <Text className="font-semibold text-foreground mb-1">
            Spending by Category
          </Text>
          <Text className="text-sm text-muted-foreground mb-5">
            This month's breakdown
          </Text>

          {/* Donut centre total (visual placeholder) */}
          <View className="items-center mb-5">
            <View className="w-44 h-44 rounded-full border-[14px] border-primary/20 items-center justify-center">
              <Text className="text-xs text-muted-foreground">Total</Text>
              <Text className="text-lg font-bold text-foreground">
                {formatCurrency(totalSpending)}
              </Text>
            </View>
          </View>

          {/* Legend grid */}
          <View className="flex-row flex-wrap gap-y-2">
            {categorySpending.map((cat, idx) => (
              <View
                key={cat.category}
                className="flex-row items-center gap-2 w-1/2"
              >
                <View
                  className="w-3 h-3 rounded-full"
                  style={{
                    backgroundColor:
                      CHART_COLORS[idx % CHART_COLORS.length],
                  }}
                />
                <Text
                  className="text-sm text-muted-foreground"
                  numberOfLines={1}
                >
                  {cat.category}
                </Text>
                <Text className="ml-auto text-sm font-medium text-foreground pr-2">
                  {cat.percent}%
                </Text>
              </View>
            ))}
          </View>

          {/* Total footer */}
          <View className="mt-4 pt-4 border-t border-border flex-row items-center justify-between">
            <Text className="text-muted-foreground">Total</Text>
            <Text className="font-bold text-lg text-foreground">
              {formatCurrency(totalSpending)}
            </Text>
          </View>
        </View>

        {/* ── Monthly Comparison ── */}
        <View className="flex-row gap-3">
          <View className="flex-1 bg-card rounded-2xl p-4 border border-border/50">
            <View className="w-8 h-8 rounded-full bg-success/10 items-center justify-center mb-2">
              <Icon as={TrendingDown} size={16} className="text-success" />
            </View>
            <Text className="text-xs text-muted-foreground mb-1">
              Spending
            </Text>
            <Text className="text-xl font-bold text-success">-12%</Text>
            <Text className="text-xs text-muted-foreground mt-0.5">
              vs last month
            </Text>
          </View>

          <View className="flex-1 bg-card rounded-2xl p-4 border border-border/50">
            <View className="w-8 h-8 rounded-full bg-success/10 items-center justify-center mb-2">
              <Icon as={TrendingUp} size={16} className="text-success" />
            </View>
            <Text className="text-xs text-muted-foreground mb-1">
              Income
            </Text>
            <Text className="text-xl font-bold text-success">+8%</Text>
            <Text className="text-xs text-muted-foreground mt-0.5">
              vs last month
            </Text>
          </View>
        </View>

        {/* ── Account Balances ── */}
        <View className="bg-card rounded-2xl p-5 border border-border/50">
          <View className="flex-row items-center justify-between mb-4">
            <Text className="font-semibold text-foreground">
              Account Balances
            </Text>
            <Text
              className={`font-bold text-foreground ${totalBalance >= 0 ? "text-success" : "text-expense"}`}
            >
              {formatCurrency(totalBalance)}
            </Text>
          </View>

          <View className="gap-4">
            {accounts.map((account) => {
              const percentage =
                Math.abs(account.balance / totalBalance) * 100;
              return (
                <View key={account.id}>
                  <View className="flex-row items-center justify-between mb-1.5">
                    <Text className="text-sm text-foreground">
                      {account.name}
                    </Text>
                    <Text
                      className={`font-semibold text-sm ${account.balance < 0 ? "text-expense" : "text-foreground"}`}
                    >
                      {formatCurrency(account.balance)}
                    </Text>
                  </View>
                  <View className="h-1.5 bg-muted rounded-full overflow-hidden">
                    <View
                      className={`h-full rounded-full ${account.balance < 0 ? "bg-expense" : "bg-primary"}`}
                      style={{
                        width: `${Math.min(percentage, 100)}%`,
                      }}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* ── Cash Flow ── */}
        <View className="bg-card rounded-2xl p-5 border border-border/50">
          <View className="flex-row items-center gap-2 mb-4">
            <Icon
              as={ArrowRightLeft}
              size={18}
              className="text-muted-foreground"
            />
            <Text className="font-semibold text-foreground">Cash Flow</Text>
          </View>

          {/* Stacked bar */}
          <View className="h-8 bg-muted rounded-full overflow-hidden flex-row">
            <View
              className="h-full bg-success items-end justify-center pr-2"
              style={{ width: `${incomePercent}%` }}
            >
              <Text className="text-xs font-medium text-white">
                Income
              </Text>
            </View>
            <View
              className="h-full bg-expense items-start justify-center pl-2"
              style={{ width: `${expensePercent}%` }}
            >
              <Text className="text-xs font-medium text-white">
                Expense
              </Text>
            </View>
          </View>

          <View className="flex-row justify-between mt-3">
            <View>
              <Text className="text-sm text-muted-foreground">In</Text>
              <Text className="font-semibold text-success">
                {formatCurrency(totalIncome)}
              </Text>
            </View>
            <View className="items-end">
              <Text className="text-sm text-muted-foreground">Out</Text>
              <Text className="font-semibold text-expense">
                {formatCurrency(totalExpense)}
              </Text>
            </View>
          </View>
        </View>

        {/* ── More Coming ── */}
        <View className="bg-card rounded-2xl p-8 border border-border/50 items-center">
          <View className="w-12 h-12 bg-muted rounded-full items-center justify-center mb-3">
            <Icon
              as={BarChart3}
              size={24}
              className="text-muted-foreground"
            />
          </View>
          <Text className="font-medium text-foreground mb-1">
            More Analytics Coming
          </Text>
          <Text className="text-sm text-muted-foreground text-center">
            Track trends over time as you log more transactions.
          </Text>
        </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
