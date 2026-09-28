import React, { useEffect } from "react";
import { View, Text, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useRouter } from "expo-router";
import Svg, { Circle, G } from "react-native-svg";
import {
  ArrowLeft,
  TrendingDown,
  TrendingUp,
  ArrowRightLeft,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Wallet,
  Users,
} from "lucide-react-native";
import { Icon } from "@/components/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import {
  usePersonalStore,
  useMonthlyStats,
  useMonthlyStatsFor,
  useCategorySpending,
  useTopPayees,
  useAccountsWithBalances,
} from "@/features/personal/stores/personalStore";
import { useTotalBalance, usePeopleStore } from "@/features/people/stores/peopleStore";
import { useCurrency } from "@/features/settings";

// Fallback palette for items without a category color
const CHART_COLORS = [
  "#65c8f6", // primary
  "#36d399", // success
  "#e55d5d", // expense
  "#7c8ce0", // blue-ish
  "#c084fc", // purple
  "#22d3ee", // cyan
];

const DONUT_SIZE = 176;
const DONUT_STROKE = 14;

/**
 * Donut chart built from react-native-svg.
 *
 * Each slice is a `Circle` with a `strokeDasharray` window sized by its share
 * of the total. A full-circle muted track sits underneath; the segments are
 * rotated −90° so the first slice starts at the top.
 */
function DonutChart({
  items,
}: {
  items: Array<{ value: number; color: string }>;
}) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const radius = (DONUT_SIZE - DONUT_STROKE) / 2;
  const circumference = 2 * Math.PI * radius;

  let accumulated = 0;
  const slices = items
    .filter((item) => item.value > 0)
    .map((item, idx) => {
      const segment = (item.value / total) * circumference;
      const slice = (
        <Circle
          key={idx}
          cx={DONUT_SIZE / 2}
          cy={DONUT_SIZE / 2}
          r={radius}
          stroke={item.color}
          strokeWidth={DONUT_STROKE}
          fill="none"
          strokeDasharray={`${segment} ${circumference - segment}`}
          strokeDashoffset={-accumulated}
          strokeLinecap="butt"
        />
      );
      accumulated += segment;
      return slice;
    });

  return (
    <Svg width={DONUT_SIZE} height={DONUT_SIZE}>
      {/* Muted track behind the slices */}
      <Circle
        cx={DONUT_SIZE / 2}
        cy={DONUT_SIZE / 2}
        r={radius}
        stroke="rgba(128,128,128,0.15)"
        strokeWidth={DONUT_STROKE}
        fill="none"
      />
      <G rotation={-90} originX={DONUT_SIZE / 2} originY={DONUT_SIZE / 2}>
        {slices}
      </G>
    </Svg>
  );
}

export default function StatsScreen() {
  const router = useRouter();
  const selectedMonth = usePersonalStore((state) => state.selectedMonth);
  const setSelectedMonth = usePersonalStore((state) => state.setSelectedMonth);
  const categories = usePersonalStore((state) => state.categories);
  const fetchAll = usePersonalStore((state) => state.fetchAll);
  const people = usePeopleStore((state) => state.people);
  const fetchPeople = usePeopleStore((state) => state.fetchPeople);
  const isLoading = usePersonalStore((state) => state.isLoading);
  const error = usePersonalStore((state) => state.error);
  const isLoadingPeople = usePeopleStore((state) => state.isLoadingPeople);

  const stats = useMonthlyStats();
  const categorySpending = useCategorySpending();
  const topPayees = useTopPayees(5);
  const accountsWithBalances = useAccountsWithBalances();
  const peopleNet = useTotalBalance();

  // Hydrate personal + people stores if not yet loaded (mock mode)
  useEffect(() => {
    if (categories.length === 0) {
      fetchAll();
    }
  }, [categories.length, fetchAll]);

  useEffect(() => {
    if (people.length === 0) {
      fetchPeople();
    }
  }, [people.length, fetchPeople]);

  const { format: formatCurrency } = useCurrency();

  // Month navigation — mirrors the Personal tab (block future months)
  const [year, month] = selectedMonth.split("-").map(Number);
  const currentMonth = new Date(year, month - 1, 1);
  const now = new Date();
  const isCurrentMonth =
    year === now.getFullYear() && month - 1 === now.getMonth();

  const formatMonthLabel = (date: Date) =>
    date.toLocaleDateString("en-US", { month: "short", year: "2-digit" });

  const previousMonthDate = new Date(year, month - 2, 1);
  const previousMonthKey = `${previousMonthDate.getFullYear()}-${String(previousMonthDate.getMonth() + 1).padStart(2, "0")}`;

  const changeMonth = (direction: "prev" | "next") => {
    if (direction === "next" && isCurrentMonth) return;
    const offset = direction === "next" ? 1 : -1;
    const newDate = new Date(year, month - 1 + offset, 1);
    setSelectedMonth(
      `${newDate.getFullYear()}-${String(newDate.getMonth() + 1).padStart(2, "0")}`,
    );
  };

  // Real month-over-month deltas vs the previous month
  const previousStats = useMonthlyStatsFor(previousMonthKey);
  const expenseDelta =
    previousStats.expenses > 0
      ? Math.round(((stats.expenses - previousStats.expenses) / previousStats.expenses) * 100)
      : null;
  const incomeDelta =
    previousStats.income > 0
      ? Math.round(((stats.income - previousStats.income) / previousStats.income) * 100)
      : null;

  const totalSpending = categorySpending.reduce(
    (sum, c) => sum + c.amount,
    0,
  );
  const accountTotal = accountsWithBalances.reduce(
    (sum, { balance }) => sum + balance,
    0,
  );
  const netWorth = accountTotal + peopleNet;

  // Map category display name → color (fall back to the palette)
  const colorByName = new Map(
    categories.map((c) => [c.name, c.color] as const),
  );
  const donutItems = categorySpending.map((cat, idx) => ({
    value: cat.amount,
    color: colorByName.get(cat.category) ?? CHART_COLORS[idx % CHART_COLORS.length],
  }));

  // Cash flow totals come from the store's monthly stats
  const totalIncome = stats.income;
  const totalExpense = stats.expenses;
  const incomePercent =
    totalIncome + totalExpense > 0
      ? Math.round((totalIncome / (totalIncome + totalExpense)) * 100)
      : 50;
  const expensePercent = 100 - incomePercent;

  const renderDelta = (value: number | null, inverted: boolean) => {
    if (value === null) {
      return <Text className="text-xl font-bold text-muted-foreground">—</Text>;
    }
    const positive = value > 0;
    const good = inverted ? !positive : positive;
    return (
      <View className="flex-row items-center gap-1">
        <Icon
          as={positive ? TrendingUp : TrendingDown}
          size={14}
          className={good ? "text-success" : "text-expense"}
        />
        <Text
          className={`text-xl font-bold ${good ? "text-success" : "text-expense"}`}
        >
          {positive ? "+" : ""}
          {value}%
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-card" edges={["top"]}>
      <Stack.Screen options={{ headerShown: false }} />

      <View className="flex-1 bg-background">
        {/* Header */}
        <View
          className={`px-5 py-4 flex-row items-center justify-between border-b border-border/50 bg-card ${CONTENT_COLUMN_CLASS}`}
        >
          {/* 38pt and, unlike SettingsHeader's equivalent back button, no
              hitSlop. `md:p-3` puts it back over the floor on tablet. */}
          <Pressable
            onPress={() => router.back()}
            className="p-2 -ml-2 rounded-full active:bg-muted md:p-3"
          >
            <Icon as={ArrowLeft} size={22} className="text-foreground" />
          </Pressable>
          <Text className="text-xl font-bold text-foreground">Insights</Text>
          <View className="w-10" />
        </View>

        <ScrollView
          className={`flex-1 ${CONTENT_COLUMN_CLASS}`}
          contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: 40 }}
        >
          {/* ── Net Worth ── */}
          <View className="bg-card rounded-2xl p-5 border border-border/50">
            <View className="flex-row items-center gap-2 mb-1">
              <View className="w-8 h-8 rounded-full bg-primary/10 items-center justify-center">
                <Icon as={Wallet} size={16} className="text-primary" />
              </View>
              <Text className="font-semibold text-foreground">Net Worth</Text>
            </View>
            <Text
              className={`text-2xl font-bold mt-2 ${netWorth >= 0 ? "text-success" : "text-expense"}`}
            >
              {formatCurrency(netWorth)}
            </Text>
            <View className="flex-row gap-4 mt-3">
              <View>
                <Text className="text-xs text-muted-foreground">Accounts</Text>
                <Text className="font-semibold text-sm text-foreground">
                  {formatCurrency(accountTotal)}
                </Text>
              </View>
              <View>
                <Text className="text-xs text-muted-foreground">
                  Lend / Borrow
                </Text>
                <Text
                  className={`font-semibold text-sm ${peopleNet >= 0 ? "text-success" : "text-expense"}`}
                >
                  {formatCurrency(peopleNet)}
                </Text>
              </View>
            </View>
          </View>

          {/* ── Month Navigation ── */}
          <View className="flex-row items-center justify-center gap-4">
            <Pressable
              onPress={() => changeMonth("prev")}
              className="p-2 rounded-full bg-card border border-border/50 active:bg-muted md:p-3.5"
            >
              <Icon as={ChevronLeft} size={18} className="text-foreground" />
            </Pressable>
            <View className="flex-row items-center gap-2 bg-secondary px-4 py-2 rounded-full">
              <Icon as={Calendar} size={14} className="text-muted-foreground" />
              <Text className="font-semibold text-sm text-foreground">
                {formatMonthLabel(currentMonth)}
              </Text>
            </View>
            <Pressable
              onPress={() => changeMonth("next")}
              disabled={isCurrentMonth}
              className={`p-2 rounded-full bg-card border border-border/50 active:bg-muted md:p-3.5 ${isCurrentMonth ? "opacity-30" : ""}`}
            >
              <Icon as={ChevronRight} size={18} className="text-foreground" />
            </Pressable>
          </View>

          {/* ── Spending by Category ── */}
          <View className="bg-card rounded-2xl p-5 border border-border/50">
            <Text className="font-semibold text-foreground mb-1">
              Spending by Category
            </Text>
            <Text className="text-sm text-muted-foreground mb-5">
              {formatMonthLabel(currentMonth)}'s breakdown
            </Text>

            {/* SVG donut with real category slices */}
            <View className="items-center mb-5">
              <View className="relative">
                <DonutChart items={donutItems} />
                <View className="absolute inset-0 items-center justify-center">
                  <Text className="text-xs text-muted-foreground">Total</Text>
                  <Text className="text-lg font-bold text-foreground">
                    {formatCurrency(totalSpending)}
                  </Text>
                </View>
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
                        colorByName.get(cat.category) ??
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

          {/* ── Monthly Comparison (real deltas) ── */}
          <View className="flex-row gap-3">
            <View className="flex-1 bg-card rounded-2xl p-4 border border-border/50">
              <View className="w-8 h-8 rounded-full bg-success/10 items-center justify-center mb-2">
                <Icon as={TrendingDown} size={16} className="text-success" />
              </View>
              <Text className="text-xs text-muted-foreground mb-1">
                Spending
              </Text>
              {renderDelta(expenseDelta, true)}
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
              {renderDelta(incomeDelta, false)}
              <Text className="text-xs text-muted-foreground mt-0.5">
                vs last month
              </Text>
            </View>
          </View>

          {/* ── Top Payees ── */}
          <View className="bg-card rounded-2xl p-5 border border-border/50">
            <View className="flex-row items-center gap-2 mb-1">
              <View className="w-8 h-8 rounded-full bg-success/10 items-center justify-center">
                <Icon as={Users} size={16} className="text-success" />
              </View>
              <Text className="font-semibold text-foreground">
                Top Payees
              </Text>
            </View>
            <Text className="text-sm text-muted-foreground mb-4">
              Where {formatMonthLabel(currentMonth).toLowerCase()} spending went
            </Text>

            {topPayees.length === 0 ? (
              <Text className="text-sm text-muted-foreground">
                No expenses recorded this month.
              </Text>
            ) : (
              <View className="gap-3">
                {topPayees.map((payee) => {
                  const share =
                    totalSpending > 0
                      ? Math.round((payee.amount / totalSpending) * 100)
                      : 0;
// API mode: avoid flashing zeros while the stores hydrate on first open
  const hasData =
    accountsWithBalances.length > 0 ||
    categories.length > 0 ||
    people.length > 0;

  if ((isLoading || isLoadingPeople) && !hasData) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-card">
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator size="large" className="text-primary" />
      </SafeAreaView>
    );
  }

  if (error && !hasData) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-card px-6">
        <Stack.Screen options={{ headerShown: false }} />
        <Text className="text-foreground font-medium">
          Couldn't load your data
        </Text>
        <Text className="text-sm text-muted-foreground text-center mt-1 mb-4">
          {error}
        </Text>
        <Pressable
          onPress={() => {
            fetchAll();
            if (people.length === 0) fetchPeople();
          }}
          className="px-4 py-2 bg-primary rounded-full active:bg-primary/90"
        >
          <Text className="text-sm font-medium text-primary-foreground">
            Try again
          </Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
                    <View key={payee.payee}>
                      <View className="flex-row items-center justify-between mb-1.5">
                        <View className="flex-row items-center gap-2 flex-1">
                          <Text
                            className="text-sm text-foreground font-medium"
                            numberOfLines={1}
                          >
                            {payee.payee}
                          </Text>
                          <Text className="text-xs text-muted-foreground">
                            ×{payee.count}
                          </Text>
                        </View>
                        <Text className="font-semibold text-sm text-foreground">
                          {formatCurrency(payee.amount)}
                        </Text>
                      </View>
                      <View className="h-1.5 bg-muted rounded-full overflow-hidden">
                        <View
                          className="h-full rounded-full bg-success"
                          style={{ width: `${Math.min(share, 100)}%` }}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {/* ── Account Balances (live recomputed) ── */}
          <View className="bg-card rounded-2xl p-5 border border-border/50">
            <View className="flex-row items-center justify-between mb-4">
              <Text className="font-semibold text-foreground">
                Account Balances
              </Text>
              <Text
                className={`font-bold text-foreground ${accountTotal >= 0 ? "text-success" : "text-expense"}`}
              >
                {formatCurrency(accountTotal)}
              </Text>
            </View>

            <View className="gap-4">
              {accountsWithBalances.map(({ account, balance }) => {
                const percentage =
                  accountTotal !== 0
                    ? Math.abs(balance / accountTotal) * 100
                    : 0;
                return (
                  <View key={account.id}>
                    <View className="flex-row items-center justify-between mb-1.5">
                      <Text className="text-sm text-foreground">
                        {account.name}
                      </Text>
                      <Text
                        className={`font-semibold text-sm ${balance < 0 ? "text-expense" : "text-foreground"}`}
                      >
                        {formatCurrency(balance)}
                      </Text>
                    </View>
                    <View className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <View
                        className={`h-full rounded-full ${balance < 0 ? "bg-expense" : "bg-primary"}`}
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