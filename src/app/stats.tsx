import React, { useEffect, useState } from "react";
import { View, Text, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useRouter } from "expo-router";
import Svg, { Circle, G } from "react-native-svg";
import {
  ArrowLeft,
  TrendingDown,
  TrendingUp,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Calendar,
} from "lucide-react-native";
import { Icon } from "@/shared/ui/icon";
import { MonthPickerSheet } from "@/shared/ui/month-picker-sheet";
import { monthKeyOf, shiftMonthKey } from "@/shared/utils/monthPicker";
import { CONTENT_COLUMN_CLASS } from "@/shared/components/layout/ContentColumn";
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
import { useTheme } from "@/providers";
import { getColors, type ColorScheme } from "@/shared/theme";
import { cn } from "@/shared/utils";
import { useTranslation } from "react-i18next";
import { format as formatDate } from "date-fns";
import { getDateLocale } from "@/i18n";

const MICRO_LABEL =
  "text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground";

/**
 * Fallback palette for categories without their own colour, derived from the
 * theme tokens so it follows light/dark mode. Primary leads (main series).
 */
function chartPalette(colors: ColorScheme): string[] {
  return [
    colors.primary,
    colors.success,
    colors.warning,
    colors.expense,
    colors["secondary-foreground"],
    colors["muted-foreground"],
  ];
}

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
  trackColor,
}: {
  items: Array<{ value: number; color: string }>;
  trackColor: string;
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
        stroke={trackColor}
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
  const { t } = useTranslation();
  const { isDark } = useTheme();
  const colors = getColors(isDark);
  const palette = chartPalette(colors);

  const selectedMonth = usePersonalStore((state) => state.selectedMonth);
  const setSelectedMonth = usePersonalStore((state) => state.setSelectedMonth);
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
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

  // Hydrate personal + people stores if not yet loaded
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

  // Same pill format as the Personal tab, in the UI language.
  const formatMonthLabel = (date: Date) =>
    formatDate(date, t("personal.monthPillFormat"), { locale: getDateLocale() });

  const previousMonthKey = shiftMonthKey(selectedMonth, -1);

  const changeMonth = (direction: "prev" | "next") => {
    if (direction === "next" && isCurrentMonth) return;
    setSelectedMonth(shiftMonthKey(selectedMonth, direction === "next" ? 1 : -1));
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

  // Map category display name → color (fall back to the themed palette)
  const colorByName = new Map(
    categories.map((c) => [c.name, c.color] as const),
  );
  const colorFor = (name: string, idx: number): string =>
    colorByName.get(name) ?? palette[idx % palette.length];
  const donutItems = categorySpending.map((cat, idx) => ({
    value: cat.amount,
    color: colorFor(cat.category, idx),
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
      return (
        <Text className="font-mono text-[20px] tabular-nums text-muted-foreground">
          —
        </Text>
      );
    }
    const positive = value > 0;
    const good = inverted ? !positive : positive;
    return (
      <View className="flex-row items-center gap-1.5">
        <Icon
          as={positive ? TrendingUp : TrendingDown}
          size={14}
          className={good ? "text-success" : "text-expense"}
        />
        <Text
          className={cn(
            "font-mono text-[20px] tabular-nums",
            good ? "text-success" : "text-expense",
          )}
        >
          {positive ? "+" : ""}
          {value}%
        </Text>
      </View>
    );
  };

  // API mode: avoid flashing zeros while the stores hydrate on first open
  const hasData =
    accountsWithBalances.length > 0 ||
    categories.length > 0 ||
    people.length > 0;

  if ((isLoading || isLoadingPeople) && !hasData) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background">
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator size="small" color={colors["muted-foreground"]} />
      </SafeAreaView>
    );
  }

  if (error && !hasData) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background px-6">
        <Stack.Screen options={{ headerShown: false }} />
        <Text className="text-[15px] font-sans-medium text-foreground">
          {t("stats.loadFailed")}
        </Text>
        <Text className="font-sans text-[13px] text-muted-foreground text-center mt-1 mb-4">
          {error}
        </Text>
        <Pressable
          onPress={() => {
            fetchAll();
            if (people.length === 0) fetchPeople();
          }}
          className="px-5 h-10 md:h-11 items-center justify-center bg-primary rounded-full active:opacity-80"
        >
          <Text className="text-sm font-sans-semibold text-primary-foreground">
            {t("common.tryAgain")}
          </Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Header */}
      <View
        className={cn(
          "px-3 h-14 flex-row items-center justify-between",
          CONTENT_COLUMN_CLASS,
        )}
      >
        <Pressable
          onPress={() => router.back()}
          hitSlop={4}
          accessibilityLabel={t("common.goBack")}
          className="w-10 h-10 rounded-full items-center justify-center active:bg-muted"
        >
          <Icon as={ArrowLeft} size={22} className="text-foreground" />
        </Pressable>
        <Text className="text-[17px] font-sans-semibold text-foreground">{t("stats.title")}</Text>
        <View className="w-10" />
      </View>

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 40, gap: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Net Worth ── */}
        <View className="bg-card rounded-2xl border border-border overflow-hidden">
          <View className="p-5">
            <Text className={cn(MICRO_LABEL, "mb-2")}>{t("stats.netWorth")}</Text>
            <Text
              className={cn(
                "font-mono text-[30px] tabular-nums",
                netWorth >= 0 ? "text-foreground" : "text-expense",
              )}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatCurrency(netWorth)}
            </Text>
          </View>
          <View className="flex-row border-t border-border">
            <View className="flex-1 px-4 py-3">
              <Text className={cn(MICRO_LABEL, "mb-1")}>{t("stats.accounts")}</Text>
              <Text
                className={cn(
                  "font-mono text-[14px] tabular-nums",
                  accountTotal >= 0 ? "text-foreground" : "text-expense",
                )}
                numberOfLines={1}
              >
                {formatCurrency(accountTotal)}
              </Text>
            </View>
            <View className="flex-1 px-4 py-3 border-l border-border">
              <Text className={cn(MICRO_LABEL, "mb-1")}>{t("stats.lendBorrow")}</Text>
              <Text
                className={cn(
                  "font-mono text-[14px] tabular-nums",
                  peopleNet >= 0 ? "text-success" : "text-expense",
                )}
                numberOfLines={1}
              >
                {formatCurrency(peopleNet)}
              </Text>
            </View>
          </View>
        </View>

        {/* ── Month Navigation ── */}
        <View className="flex-row items-center justify-center gap-1">
          <Pressable
            onPress={() => changeMonth("prev")}
            accessibilityLabel={t("common.previousMonth")}
            className="w-10 h-10 md:w-11 md:h-11 rounded-full items-center justify-center active:bg-muted"
          >
            <Icon as={ChevronLeft} size={20} className="text-foreground" />
          </Pressable>
          <Pressable
            onPress={() => setMonthPickerOpen(true)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`${t("common.monthPicker.title")}, ${formatMonthLabel(currentMonth)}`}
            className="flex-row items-center gap-2 bg-secondary px-3 py-1.5 rounded-full active:opacity-70 md:min-h-11"
          >
            <Icon as={Calendar} size={14} className="text-muted-foreground" />
            <Text className="font-mono text-[13px] tabular-nums text-foreground">
              {formatMonthLabel(currentMonth)}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => changeMonth("next")}
            disabled={isCurrentMonth}
            accessibilityLabel={t("common.nextMonth")}
            className={cn(
              "w-10 h-10 md:w-11 md:h-11 rounded-full items-center justify-center active:bg-muted",
              isCurrentMonth && "opacity-30",
            )}
          >
            <Icon as={ChevronRight} size={20} className="text-foreground" />
          </Pressable>
        </View>

        {/* ── Spending by Category ── */}
        <View>
          <Text className={cn(MICRO_LABEL, "mb-2 px-1")}>
            {t("stats.spendingByCategory")}
          </Text>
          <View className="bg-card rounded-2xl border border-border p-5">
            {/* SVG donut with real category slices */}
            <View className="items-center mb-5">
              <View className="relative">
                <DonutChart items={donutItems} trackColor={colors.muted} />
                <View className="absolute inset-0 items-center justify-center">
                  <Text className={MICRO_LABEL}>{t("stats.total")}</Text>
                  <Text className="font-mono text-[18px] tabular-nums text-foreground mt-0.5">
                    {formatCurrency(totalSpending)}
                  </Text>
                </View>
              </View>
            </View>

            {/* Legend grid */}
            <View className="flex-row flex-wrap gap-y-2.5">
              {categorySpending.map((cat, idx) => (
                <View
                  key={cat.category}
                  className="flex-row items-center gap-2 w-1/2 pr-3"
                >
                  <View
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: colorFor(cat.category, idx) }}
                  />
                  <Text
                    className="font-sans flex-1 text-[13px] text-muted-foreground"
                    numberOfLines={1}
                  >
                    {cat.category}
                  </Text>
                  <Text className="font-mono text-[12px] tabular-nums text-foreground">
                    {cat.percent}%
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* ── Monthly Comparison (real deltas) ── */}
        <View>
          <Text className={cn(MICRO_LABEL, "mb-2 px-1")}>{t("stats.vsLastMonth")}</Text>
          <View className="flex-row bg-card rounded-2xl border border-border">
            <View className="flex-1 px-4 py-3.5">
              <Text className={cn(MICRO_LABEL, "mb-1")}>{t("stats.spending")}</Text>
              {renderDelta(expenseDelta, true)}
            </View>
            <View className="flex-1 px-4 py-3.5 border-l border-border">
              <Text className={cn(MICRO_LABEL, "mb-1")}>{t("common.income")}</Text>
              {renderDelta(incomeDelta, false)}
            </View>
          </View>
        </View>

        {/* ── Top Payees ── */}
        <View>
          <Text className={cn(MICRO_LABEL, "mb-2 px-1")}>
            {t("stats.topPayees", { month: formatMonthLabel(currentMonth) })}
          </Text>
          {topPayees.length === 0 ? (
            <View className="bg-card rounded-2xl border border-border px-4 py-5">
              <Text className="font-sans text-[13px] text-muted-foreground text-center">
                {t("stats.noExpenses")}
              </Text>
            </View>
          ) : (
            <View className="bg-card rounded-2xl border border-border overflow-hidden">
              {topPayees.map((payee, index) => {
                const share =
                  totalSpending > 0
                    ? Math.round((payee.amount / totalSpending) * 100)
                    : 0;
                return (
                  <View
                    key={payee.payee}
                    className={cn(
                      "px-4 py-3.5",
                      index > 0 && "border-t border-border",
                    )}
                  >
                    <View className="flex-row items-center gap-3 mb-2">
                      <View className="flex-1 flex-row items-center gap-2">
                        <Text
                          className="shrink text-[15px] font-sans-medium text-foreground"
                          numberOfLines={1}
                        >
                          {payee.payee}
                        </Text>
                        <Text className="font-mono text-[12px] tabular-nums text-muted-foreground">
                          ×{payee.count}
                        </Text>
                      </View>
                      <Text className="font-mono text-[14px] tabular-nums text-foreground">
                        {formatCurrency(payee.amount)}
                      </Text>
                    </View>
                    <View className="h-1 bg-muted rounded-full overflow-hidden">
                      <View
                        className="h-full rounded-full bg-primary"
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
        <View>
          <View className="flex-row items-center justify-between mb-2 px-1">
            <Text className={MICRO_LABEL}>{t("stats.accountBalances")}</Text>
            <Text
              className={cn(
                "font-mono text-[13px] tabular-nums",
                accountTotal >= 0 ? "text-foreground" : "text-expense",
              )}
            >
              {formatCurrency(accountTotal)}
            </Text>
          </View>
          {accountsWithBalances.length > 0 && (
            <View className="bg-card rounded-2xl border border-border overflow-hidden">
              {accountsWithBalances.map(({ account, balance }, index) => {
                const percentage =
                  accountTotal !== 0
                    ? Math.abs(balance / accountTotal) * 100
                    : 0;
                return (
                  <View
                    key={account.id}
                    className={cn(
                      "px-4 py-3.5",
                      index > 0 && "border-t border-border",
                    )}
                  >
                    <View className="flex-row items-center justify-between gap-3 mb-2">
                      <Text
                        className="flex-1 text-[15px] font-sans-medium text-foreground"
                        numberOfLines={1}
                      >
                        {account.name}
                      </Text>
                      <Text
                        className={cn(
                          "font-mono text-[14px] tabular-nums",
                          balance < 0 ? "text-expense" : "text-foreground",
                        )}
                      >
                        {formatCurrency(balance)}
                      </Text>
                    </View>
                    <View className="h-1 bg-muted rounded-full overflow-hidden">
                      <View
                        className={cn(
                          "h-full rounded-full",
                          balance < 0 ? "bg-expense" : "bg-primary",
                        )}
                        style={{ width: `${Math.min(percentage, 100)}%` }}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* ── Cash Flow ── */}
        <View>
          <Text className={cn(MICRO_LABEL, "mb-2 px-1")}>{t("stats.cashFlow")}</Text>
          <View className="bg-card rounded-2xl border border-border overflow-hidden">
            <View className="px-4 pt-4 pb-3">
              {/* Stacked bar: income vs expense share */}
              <View className="h-2 bg-muted rounded-full overflow-hidden flex-row gap-0.5">
                <View
                  className="h-full bg-success rounded-full"
                  style={{ width: `${incomePercent}%` }}
                />
                <View
                  className="h-full bg-expense rounded-full"
                  style={{ width: `${expensePercent}%` }}
                />
              </View>
            </View>
            <View className="flex-row border-t border-border">
              <View className="flex-1 px-4 py-3">
                <View className="flex-row items-center gap-1.5 mb-1">
                  <View className="w-2 h-2 rounded-full bg-success" />
                  <Text className={MICRO_LABEL}>{t("stats.in")}</Text>
                </View>
                <Text
                  className="font-mono text-[14px] tabular-nums text-success"
                  numberOfLines={1}
                >
                  {formatCurrency(totalIncome)}
                </Text>
              </View>
              <View className="flex-1 px-4 py-3 border-l border-border">
                <View className="flex-row items-center gap-1.5 mb-1">
                  <View className="w-2 h-2 rounded-full bg-expense" />
                  <Text className={MICRO_LABEL}>{t("stats.out")}</Text>
                </View>
                <Text
                  className="font-mono text-[14px] tabular-nums text-foreground"
                  numberOfLines={1}
                >
                  {formatCurrency(totalExpense)}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* ── More Coming ── */}
        <View className="items-center px-6 py-4">
          <View className="w-10 h-10 rounded-xl bg-secondary items-center justify-center mb-3">
            <Icon as={BarChart3} size={18} className="text-secondary-foreground" />
          </View>
          <Text className="text-[15px] font-sans-medium text-foreground mb-1">
            {t("stats.moreComing")}
          </Text>
          <Text className="font-sans text-[13px] text-muted-foreground text-center">
            {t("stats.moreComingBody")}
          </Text>
        </View>
      </ScrollView>

      <MonthPickerSheet
        visible={monthPickerOpen}
        value={selectedMonth}
        max={monthKeyOf(now)}
        onSelect={setSelectedMonth}
        onClose={() => setMonthPickerOpen(false)}
      />
    </SafeAreaView>
  );
}
