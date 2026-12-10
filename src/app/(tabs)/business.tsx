import { useState, useCallback, useEffect, useLayoutEffect, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
} from "react-native";
import { useNavigation, useRouter } from "expo-router";
import { Plus, ChevronRight, Briefcase } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AddTransactionSheet } from "@/components/AddTransactionSheet";
import { CONTENT_COLUMN_CLASS } from "@/shared/components/layout/ContentColumn";
import { Button } from "@/shared/ui/button";
import { FloatingButton } from "@/shared/ui/floating-button";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { Icon } from "@/shared/ui/icon";
import {
  useBusinessStore,
  useBusinessesWithStats,
  getTypeLabel,
  formatLastActivity,
  INCOME_SOURCE_TYPES,
  IncomeSourceType,
} from "@/features/business";
import { StatementExportButton } from "@/features/business/components/StatementExportButton";
import { useStatementExport, type StatementPeriod } from "@/features/business/statement";
import useCategoryStore from "@/features/categories/stores/useCategoryStore";
import { useCurrency } from "@/features/settings";
import { cn } from "@/shared/utils";
import { useTranslation } from "react-i18next";

export default function BusinessScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const navigation = useNavigation();
  const tabBarHeight = useBottomTabBarHeight();
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [newSourceName, setNewSourceName] = useState("");
  const [newSourceType, setNewSourceType] =
    useState<IncomeSourceType>("salary");
  const [isSaving, setIsSaving] = useState(false);

  const businesses = useBusinessesWithStats();
  const isLoading = useBusinessStore((state) => state.isLoading);
  const error = useBusinessStore((state) => state.error);
  const fetchAll = useBusinessStore((state) => state.fetchAll);
  const createBusiness = useBusinessStore((state) => state.createBusiness);

  const { format } = useCurrency();
  const formatCurrency = (value: number) => format(Math.abs(value));

  // Statement export: period picked in the sheet, all sources. Reads store
  // snapshots at tap time (categories come from the persisted store — no extra fetch).
  const { isExporting, exportNow } = useStatementExport();
  const handleExport = useCallback((period: StatementPeriod) => {
    void exportNow(() => {
      const { businesses: allBusinesses, transactions } = useBusinessStore.getState();
      return {
        businesses: allBusinesses,
        transactions,
        categories: useCategoryStore.getState().categories,
        period,
        formatCurrency: format,
        generatedAt: new Date(),
        scope: "all",
      };
    });
  }, [exportNow, format]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <StatementExportButton
          onSelectPeriod={handleExport}
          isExporting={isExporting}
          className="mr-4"
        />
      ),
    });
  }, [navigation, handleExport, isExporting]);

  const totals = useMemo(
    () =>
      businesses.reduce(
        (acc, s) => ({
          income: acc.income + s.monthlyIncome,
          expense: acc.expense + s.monthlyExpense,
          net: acc.net + s.monthlyNet,
        }),
        { income: 0, expense: 0, net: 0 },
      ),
    [businesses],
  );

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleAddSource = useCallback(() => {
    const name = newSourceName.trim();
    if (!name) {
      setShowAddSheet(false);
      setNewSourceName("");
      return;
    }

    setIsSaving(true);
    createBusiness({ name, type: newSourceType })
      .then(() => {
        setShowAddSheet(false);
        setNewSourceName("");
      })
      .catch((error) => {
        console.error("[Business] Add source failed:", error);
      })
      .finally(() => setIsSaving(false));
  }, [createBusiness, newSourceName, newSourceType]);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["bottom"]}>
      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerStyle={{ paddingBottom: tabBarHeight + 88 }}
        contentInsetAdjustmentBehavior="never"
      >
        {/* This month — one card, hairline-divided columns */}
        <View className="px-5 pb-4 mt-4">
          <View className="flex-row bg-card rounded-2xl border border-border">
            <View className="flex-1 px-3 py-3">
              <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground mb-1">
                {t("common.income")}
              </Text>
              <Text
                className="font-mono text-[14px] tabular-nums text-success"
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                +{formatCurrency(totals.income)}
              </Text>
            </View>
            <View className="flex-1 px-3 py-3 border-l border-border">
              <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground mb-1">
                {t("common.spent")}
              </Text>
              <Text
                className="font-mono text-[14px] tabular-nums text-foreground"
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                -{formatCurrency(totals.expense)}
              </Text>
            </View>
            <View className="flex-1 px-3 py-3 border-l border-border">
              <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground mb-1">
                {t("common.net")}
              </Text>
              <Text
                className={cn(
                  "font-mono text-[14px] tabular-nums",
                  totals.net < 0 ? "text-expense" : "text-foreground",
                )}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {totals.net < 0 ? "-" : ""}
                {formatCurrency(totals.net)}
              </Text>
            </View>
          </View>
          <Text className="font-sans text-[13px] text-muted-foreground mt-2 px-1">
            {t("hisaab.thisMonthSources", { count: businesses.length })}
          </Text>
        </View>

        {/* Income Sources List */}
        <View className="px-5">
          <View className="flex-row items-center justify-between mb-2 px-1">
            <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t("hisaab.sources")}
            </Text>
            <TouchableOpacity
              onPress={() => setShowAddSheet(true)}
              activeOpacity={0.7}
              hitSlop={12}
            >
              <Text className="text-sm text-primary font-sans-medium">
                {t("common.add")}
              </Text>
            </TouchableOpacity>
          </View>

          {isLoading && businesses.length === 0 ? (
            <View className="py-20 items-center">
              <ActivityIndicator size="small" className="text-muted-foreground" />
              <Text className="font-sans text-sm text-muted-foreground mt-3">
                {t("hisaab.loading")}
              </Text>
            </View>
          ) : error ? (
            <View className="items-center justify-center py-20 px-5">
              <View className="w-16 h-16 bg-muted rounded-full items-center justify-center mb-4">
                <Icon
                  as={Briefcase}
                  size={28}
                  className="text-muted-foreground"
                />
              </View>
              <Text className="font-sans-medium text-foreground mb-1">
                {t("hisaab.loadFailed")}
              </Text>
              <Text className="font-sans text-sm text-muted-foreground text-center px-10 mb-4">
                {error}
              </Text>
              <TouchableOpacity
                onPress={() => fetchAll()}
                activeOpacity={0.8}
                className="px-4 py-2 md:min-h-11 md:justify-center bg-primary rounded-full"
              >
                <Text className="text-sm font-sans-medium text-primary-foreground">
                  {t("common.tryAgain")}
                </Text>
              </TouchableOpacity>
            </View>
          ) : businesses.length > 0 ? (
            <View className="bg-card rounded-2xl border border-border overflow-hidden">
              {businesses.map((source, index) => (
                <TouchableOpacity
                  key={source.id}
                  onPress={() => router.push(`/business/${source.id}`)}
                  activeOpacity={0.6}
                  className={cn(
                    "w-full px-4 py-3.5 flex-row items-center gap-3",
                    index > 0 && "border-t border-border",
                  )}
                >
                  {/* Icon */}
                  <View className="w-10 h-10 rounded-xl bg-secondary items-center justify-center">
                    <Icon as={Briefcase} size={18} className="text-secondary-foreground" />
                  </View>

                  {/* Info */}
                  <View className="flex-1">
                    <Text
                      className="text-[15px] font-sans-medium text-foreground"
                      numberOfLines={1}
                    >
                      {source.name}
                    </Text>
                    <Text className="font-sans text-[13px] text-muted-foreground mt-0.5" numberOfLines={1}>
                      {getTypeLabel(source.type)} •{" "}
                      {formatLastActivity(source.lastActivity)}
                    </Text>
                    {/* This month's in/out split, on its own line so long names keep their width */}
                    <Text className="font-mono text-[12px] tabular-nums text-muted-foreground mt-0.5" numberOfLines={1}>
                      {t("hisaab.inOut", {
                        income: formatCurrency(source.monthlyIncome),
                        expense: formatCurrency(source.monthlyExpense),
                      })}
                    </Text>
                  </View>

                  {/* This month's net */}
                  <View className="items-end self-start pt-0.5">
                    <Text
                      className={cn(
                        "font-mono text-[14px] tabular-nums",
                        source.monthlyNet > 0
                          ? "text-success"
                          : source.monthlyNet < 0
                            ? "text-expense"
                            : "text-muted-foreground",
                      )}
                    >
                      {source.monthlyNet > 0 ? "+" : source.monthlyNet < 0 ? "-" : ""}
                      {formatCurrency(source.monthlyNet)}
                    </Text>
                  </View>

                  <Icon
                    as={ChevronRight}
                    size={16}
                    className="text-muted-foreground"
                  />
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <View className="items-center justify-center py-20">
              <View className="w-16 h-16 bg-muted rounded-full items-center justify-center mb-4">
                <Icon
                  as={Briefcase}
                  size={28}
                  className="text-muted-foreground"
                />
              </View>
              <Text className="font-sans-medium text-foreground mb-1">
                {t("hisaab.emptyTitle")}
              </Text>
              <Text className="font-sans text-sm text-muted-foreground text-center px-10">
                {t("hisaab.emptyBody")}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* FAB */}
      <FloatingButton
        bottomOffset={tabBarHeight + 16}
        icon={Plus}
        onPress={() => setShowAddSheet(true)}
        accessibilityLabel={t("hisaab.addSource")}
        className="z-50"
      />

      {/* Add Source Sheet */}
      <AddTransactionSheet
        isOpen={showAddSheet}
        onClose={() => setShowAddSheet(false)}
        title={t("hisaab.addSource")}
      >
        <View className="px-5 gap-4">
          <View>
            <Text className="text-sm text-muted-foreground mb-2 font-sans-medium">
              {t("common.name")}
            </Text>
            <TextInput
              value={newSourceName}
              onChangeText={setNewSourceName}
              placeholder={t("hisaab.namePlaceholder")}
              placeholderClassName="text-muted-foreground"
              className="w-full bg-secondary text-foreground rounded-xl px-4 py-3.5 border-0 font-sans-medium"
            />
          </View>

          <View>
            <Text className="text-sm text-muted-foreground mb-2 font-sans-medium">
              {t("common.type")}
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {INCOME_SOURCE_TYPES.map((type) => (
                <TouchableOpacity
                  key={type}
                  onPress={() => setNewSourceType(type)}
                  activeOpacity={0.7}
                  className={cn(
                    "px-4 py-2.5 md:min-h-11 md:justify-center rounded-xl border",
                    newSourceType === type
                      ? "bg-primary border-primary"
                      : "bg-secondary border-transparent",
                  )}
                >
                  <Text
                    className={cn(
                      "font-sans-medium text-sm",
                      newSourceType === type
                        ? "text-primary-foreground"
                        : "text-foreground",
                    )}
                  >
                    {getTypeLabel(type)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View className="mt-2">
            <Button size="lg" onPress={handleAddSource} disabled={isSaving}>
              <Text className="text-primary-foreground font-sans-medium">
                {isSaving ? t("common.adding") : t("hisaab.addSourceButton")}
              </Text>
            </Button>
          </View>
        </View>
      </AddTransactionSheet>
    </SafeAreaView>
  );
}