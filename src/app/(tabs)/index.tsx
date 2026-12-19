import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View, Text, SectionList, Pressable, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { Plus, BarChart3, ChevronRight, Wallet, Search, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TransactionRow } from '@/components/TransactionRow';
import { CONTENT_COLUMN_CLASS, contentColumnStyle } from '@/shared/components/layout/ContentColumn';
import { FloatingButton } from '@/shared/ui/floating-button';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { Icon } from '@/shared/ui/icon';
import { PeriodBar } from '@/shared/ui/period-bar';
import { useHorizontalSwipe } from '@/shared/hooks/useHorizontalSwipe';
import { monthKeyOf } from '@/shared/utils/monthPicker';
import { canShiftPeriod, inPeriod, periodBuckets, shiftPeriod, type Period, type PeriodMode } from '@/shared/utils/period';
import { localDateKey } from '@/shared/utils/occurredAt';
import {
  usePersonalStore,
  useFilteredTransactions,
  useMonthlyStats,
} from '@/features/personal/stores/personalStore';
import { calculateStats, groupTransactionsByDate } from '@/features/personal/utils';
import { useCurrency } from '@/features/settings';
import { useTranslation } from 'react-i18next';
import { format as formatDate, isToday, isYesterday, parseISO } from 'date-fns';
import { getDateLocale } from '@/i18n';
import { markPerf, perfSource } from '@/shared/utils/perfMarks';

export default function ExpensesScreen() {
  const router = useRouter();
  const tabBarHeight = useBottomTabBarHeight();
  const selectedMonth = usePersonalStore((state) => state.selectedMonth);
  const setSelectedMonth = usePersonalStore((state) => state.setSelectedMonth);
  const [mode, setMode] = useState<PeriodMode>('month');
  const ensureMonthLoaded = usePersonalStore((state) => state.ensureMonthLoaded);
  const accounts = usePersonalStore((state) => state.accounts);
  const searchQuery = usePersonalStore((state) => state.searchQuery);
  const setSearchQuery = usePersonalStore((state) => state.setSearchQuery);
  // Both are true only when there is nothing cached to show: the first ever
  // load, or an older month the user just navigated back to.
  const isLoading = usePersonalStore((state) => state.isLoading);
  const isLoadingOlder = usePersonalStore((state) => state.isLoadingOlder);
  const error = usePersonalStore((state) => state.error);
  const fetchAll = usePersonalStore((state) => state.fetchAll);

  // Month transactions and stats come from the personal store (selected month)
  // useFilteredTransactions applies month + account + category + search filters
  const visibleTransactions = useFilteredTransactions();
  const stats = useMonthlyStats();

  // Revalidate on mount. Cached data (DataCacheGate) is already on screen and
  // the preload is usually in flight, which this call joins (no 2nd request).
  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const categories = usePersonalStore((state) => state.categories);
  const allTransactions = usePersonalStore((state) => state.transactions);
  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );
  // Dev-only launch timing: first render that has data (cache or network).
  const hasAnyData = allTransactions.length > 0 || categories.length > 0;
  useEffect(() => {
    if (hasAnyData) {
      markPerf('personal:first-data', { source: perfSource('personal'), rows: allTransactions.length });
    }
  }, [hasAnyData, allTransactions.length]);

  // Transfer legs by pair id, to show the other side's account.
  const legsByTransfer = useMemo(() => {
    const map = new Map<string, typeof allTransactions>();
    for (const t of allTransactions) {
      if (!t.transferId) continue;
      map.set(t.transferId, [...(map.get(t.transferId) ?? []), t]);
    }
    return map;
  }, [allTransactions]);

  // A transfer is listed once: hide the incoming leg.
  const groupedTransactions = useMemo(() =>
    groupTransactionsByDate(
      visibleTransactions.filter(
        (t) => !(t.type === 'transfer' && t.transferDirection === 'in'),
      ),
    ),
    [visibleTransactions]
  );

  const { format } = useCurrency();
  const { t } = useTranslation();

  // Worded dates follow the UI language (date-fns locale); patterns live in
  // the locale files so word order can differ per language.
  const formatMonth = (date: Date) =>
    formatDate(date, t('personal.monthPillFormat'), { locale: getDateLocale() });

  const formatSectionLabel = (date: string) => {
    const day = parseISO(date);
    if (Number.isNaN(day.getTime())) return date;
    if (isToday(day)) return t('common.today');
    if (isYesterday(day)) return t('common.yesterday');
    return formatDate(day, t('personal.sectionDateFormat'), { locale: getDateLocale() });
  };

  const now = new Date();
  const maxMonth = monthKeyOf(now);
  const period: Period = { mode, month: selectedMonth };
  const changePeriod = (next: Period) => {
    setMode(next.mode);
    if (next.month !== selectedMonth) setSelectedMonth(next.month);
  };
  const step = (delta: number) => {
    if (canShiftPeriod(period, delta, maxMonth)) changePeriod(shiftPeriod(period, delta));
  };
  const swipe = useHorizontalSwipe(() => step(-1), () => step(1), mode !== 'all');

  // Year and All need older months: load them once (paged, so any size works).
  useEffect(() => {
    if (mode === 'year') void ensureMonthLoaded(`${selectedMonth.slice(0, 4)}-01`);
    if (mode === 'all') void ensureMonthLoaded('2000-01');
  }, [mode, selectedMonth, ensureMonthLoaded]);

  // Year / All: entries in the period, the search applied the same way as in Month.
  const periodTransactions = useMemo(() => {
    if (mode === 'month') return [];
    const query = searchQuery.trim().toLowerCase();
    const categoryName = new Map(categories.map((c) => [c.id, c.name.toLowerCase()]));
    const accountName = new Map(accounts.map((a) => [a.id, a.name.toLowerCase()]));
    return allTransactions.filter((tx) => {
      if (!inPeriod(localDateKey(tx.date), { mode, month: selectedMonth })) return false;
      if (!query) return true;
      return (
        (tx.description ?? '').toLowerCase().includes(query) ||
        (categoryName.get(tx.category) ?? tx.category.toLowerCase()).includes(query) ||
        (accountName.get(tx.accountId) ?? tx.account.toLowerCase()).includes(query)
      );
    });
  }, [mode, selectedMonth, searchQuery, allTransactions, categories, accounts]);

  const periodStats = mode === 'month' ? stats : calculateStats(periodTransactions);
  const buckets = useMemo(
    () =>
      mode === 'month' || searchQuery.trim()
        ? []
        : periodBuckets(
            periodTransactions.filter((tx) => tx.type !== 'transfer'),
            mode,
            (tx) => localDateKey(tx.date),
            (tx) => (tx.type === 'income' ? [tx.amount, 0] : [0, tx.amount]),
          ),
    [mode, periodTransactions, searchQuery],
  );
  const sections = useMemo(
    () =>
      mode === 'month'
        ? groupedTransactions
        : buckets.length > 0
          ? []
          : groupTransactionsByDate(
              periodTransactions.filter((tx) => !(tx.type === 'transfer' && tx.transferDirection === 'in')),
            ),
    [mode, groupedTransactions, buckets.length, periodTransactions],
  );

  const monthName = (key: string) => {
    const [y, m] = key.split('-').map(Number);
    return formatMonth(new Date(y, m - 1, 1));
  };
  const periodLabel =
    mode === 'month' ? monthName(selectedMonth) : mode === 'year' ? selectedMonth.slice(0, 4) : t('common.period.allTime');

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      
      {/* Header & Stats */}
      <View className={`px-5 pt-3 pb-4 bg-background z-10 ${CONTENT_COLUMN_CLASS}`}>
        <PeriodBar
          period={period}
          onChange={changePeriod}
          label={periodLabel}
          max={maxMonth}
          className="mb-3"
          accessory={
            <Pressable
              onPress={() => router.push('/stats')}
              accessibilityRole="button"
              accessibilityLabel={t('personal.openStats')}
              className="w-10 h-10 md:w-11 md:h-11 rounded-full items-center justify-center active:bg-muted"
            >
              <Icon as={BarChart3} size={20} className="text-foreground" />
            </Pressable>
          }
        />

        {/* Stats — one card, hairline-divided columns */}
        <View className="flex-row bg-card rounded-2xl border border-border">
          <View className="flex-1 px-3 py-3">
            <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground mb-1">{t('personal.income')}</Text>
            <Text className="font-mono text-[14px] tabular-nums text-success" numberOfLines={1} adjustsFontSizeToFit>
              +{format(periodStats.income)}
            </Text>
          </View>
          <View className="flex-1 px-3 py-3 border-l border-border">
            <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground mb-1">{t('personal.spent')}</Text>
            <Text className="font-mono text-[14px] tabular-nums text-foreground" numberOfLines={1} adjustsFontSizeToFit>
              -{format(periodStats.expenses)}
            </Text>
          </View>
          <View className="flex-1 px-3 py-3 border-l border-border">
            <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground mb-1">{t('personal.balance')}</Text>
            <Text className={`font-mono text-[14px] tabular-nums ${periodStats.balance >= 0 ? 'text-foreground' : 'text-expense'}`} numberOfLines={1} adjustsFontSizeToFit>
              {format(periodStats.balance)}
            </Text>
          </View>
        </View>

        {/* Search */}
        <View className="mt-3">
          <View className="flex-row items-center bg-secondary rounded-xl px-3 h-10 md:h-11 gap-2">
            <Icon as={Search} size={16} className="text-muted-foreground" />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={t('personal.searchPlaceholder')}
              placeholderClassName="text-muted-foreground"
              className="font-sans flex-1 text-sm text-foreground"
              returnKeyType="search"
              autoCorrect={false}
              autoCapitalize="none"
            />
            {searchQuery.length > 0 && (
              <Pressable
                onPress={() => setSearchQuery('')}
                hitSlop={14}
                accessibilityRole="button"
                accessibilityLabel={t('personal.clearSearch')}
              >
                <Icon as={X} size={16} className="text-muted-foreground" />
              </Pressable>
            )}
          </View>
        </View>
      </View>

      {/* Year / All: one row per month or year */}
      {buckets.length > 0 ? (
        <View className="flex-1" {...swipe}>
          <SectionList
            sections={[{ date: 'buckets', data: buckets }]}
            keyExtractor={(b) => b.key}
            renderSectionHeader={() => null}
            renderItem={({ item: b, index }) => (
              <Pressable
                onPress={() =>
                  changePeriod(
                    mode === 'year'
                      ? { mode: 'month', month: b.key }
                      : { mode: 'year', month: `${b.key}${selectedMonth.slice(4)}` },
                  )
                }
                accessibilityRole="button"
                className={`mx-5 px-4 py-3 flex-row items-center gap-3 bg-card border-x border-border active:bg-secondary ${index === 0 ? 'mt-2 border-t rounded-t-2xl' : 'border-t'} ${index === buckets.length - 1 ? 'border-b rounded-b-2xl' : ''}`}
              >
                <View className="flex-1">
                  <Text className="text-[15px] font-sans-medium text-foreground">
                    {mode === 'year' ? monthName(b.key) : b.key}
                  </Text>
                  <Text className="font-mono text-[12px] tabular-nums text-muted-foreground mt-0.5">
                    {b.in > 0 ? <Text className="text-success">+{format(b.in)}  </Text> : null}
                    {b.out > 0 ? <Text className="text-expense">-{format(b.out)}</Text> : null}
                  </Text>
                </View>
                <Text className={`font-mono text-[14px] tabular-nums ${b.in - b.out < 0 ? 'text-expense' : 'text-foreground'}`}>
                  {format(b.in - b.out)}
                </Text>
                <Icon as={ChevronRight} size={16} className="text-muted-foreground" />
              </Pressable>
            )}
            contentContainerStyle={{ paddingBottom: tabBarHeight + 88 }}
            style={contentColumnStyle}
          />
        </View>
      ) : (
      <View className="flex-1" {...swipe}>
      {/* Transaction List */}
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TransactionRow
            transaction={item}
            {...(() => {
              // Subcategories carry pale seeded colours; tint with the parent's.
              const category = categoryById.get(item.category);
              const parent = category?.parentId ? categoryById.get(category.parentId) : undefined;
              return {
                category: category && { ...category, color: parent?.color ?? category.color },
                parentName: parent?.name,
              };
            })()}
            counterpartAccount={
              item.transferId
                ? legsByTransfer.get(item.transferId)?.find((leg) => leg.id !== item.id)?.account
                : undefined
            }
            formatAmount={format}
            onPress={() =>
              router.push({
                pathname: '/create-transaction',
                params: { transactionId: item.id },
              })
            }
          />
        )}
        renderSectionHeader={({ section: { date } }) => (
          <View className="bg-background px-5 pt-5 pb-1.5">
            <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground">{formatSectionLabel(date)}</Text>
          </View>
        )}
        // Clear the (inset-aware) tab bar plus the FAB
        contentContainerStyle={{ paddingBottom: tabBarHeight + 88 }}
        stickySectionHeadersEnabled={false}
        style={contentColumnStyle}
        ListEmptyComponent={
          (isLoading || isLoadingOlder) && visibleTransactions.length === 0 ? (
            <View className="items-center justify-center py-20 px-5">
              <ActivityIndicator className="text-muted-foreground" />
            </View>
          ) : error && visibleTransactions.length === 0 ? (
            <View className="items-center justify-center py-20 px-5">
              <View className="w-16 h-16 bg-muted rounded-full items-center justify-center mb-4">
                <Icon as={Wallet} size={28} className="text-muted-foreground" />
              </View>
              <Text className="font-sans-medium text-foreground mb-1">
                {t('personal.loadFailed')}
              </Text>
              <Text className="font-sans text-sm text-muted-foreground text-center px-10 mb-4">
                {error}
              </Text>
              <Pressable
                onPress={() => fetchAll()}
                className="px-4 py-2 md:min-h-11 md:justify-center bg-primary rounded-full active:bg-primary/90"
              >
                <Text className="text-sm font-sans-medium text-primary-foreground">
                  {t('common.tryAgain')}
                </Text>
              </Pressable>
            </View>
          ) : (
            <View className="items-center justify-center py-20 px-5">
              <View className="w-16 h-16 bg-muted rounded-full items-center justify-center mb-4">
                <Icon as={Wallet} size={28} className="text-muted-foreground" />
              </View>
              {searchQuery.trim() ? (
                <>
                  <Text className="font-sans-medium text-foreground mb-1">{t('personal.noResults')}</Text>
                  <Text className="font-sans text-sm text-muted-foreground text-center">
                    {t('personal.nothingMatches', { query: searchQuery.trim() })}
                  </Text>
                </>
              ) : (
                <>
                  <Text className="font-sans-medium text-foreground mb-1">{t('personal.noTransactions')}</Text>
                  <Text className="font-sans text-sm text-muted-foreground text-center">
                    {t('personal.emptyHint')}
                  </Text>
                </>
              )}
            </View>
          )
        }
      />
      </View>
      )}

      {/* FAB - Navigate to full create transaction screen */}
      <FloatingButton
        bottomOffset={tabBarHeight + 16}
        icon={Plus}
        onPress={() => router.push('/create-transaction')}
        accessibilityLabel={t('personal.addTransaction')}
        className="z-50"
      />

    </SafeAreaView>
  );
}
