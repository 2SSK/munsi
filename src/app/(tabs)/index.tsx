import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View, Text, SectionList, Pressable, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { Plus, BarChart3, ChevronLeft, ChevronRight, Calendar, Wallet, Search, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TransactionRow } from '@/components/TransactionRow';
import { CONTENT_COLUMN_CLASS, contentColumnStyle } from '@/shared/components/layout/ContentColumn';
import { FloatingButton } from '@/shared/ui/floating-button';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { Icon } from '@/shared/ui/icon';
import { MonthPickerSheet } from '@/shared/ui/month-picker-sheet';
import { monthKeyOf, shiftMonthKey } from '@/shared/utils/monthPicker';
import {
  usePersonalStore,
  useFilteredTransactions,
  useMonthlyStats,
} from '@/features/personal/stores/personalStore';
import { groupTransactionsByDate } from '@/features/personal/utils';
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
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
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

  // Selected month as a Date (store keeps it as "YYYY-MM")
  const [year, month] = selectedMonth.split('-').map(Number);
  const currentMonth = new Date(year, month - 1, 1);

  // Check if we're on the current month (can't go forward)
  const now = new Date();
  const isCurrentMonth = year === now.getFullYear() 
    && month - 1 === now.getMonth();

  const changeMonth = (direction: 'prev' | 'next') => {
    if (direction === 'next' && isCurrentMonth) return; // Block future months
    setSelectedMonth(shiftMonthKey(selectedMonth, direction === 'next' ? 1 : -1));
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      
      {/* Header & Stats */}
      <View className={`px-5 pt-3 pb-4 bg-background z-10 ${CONTENT_COLUMN_CLASS}`}>
        {/* Month Navigation */}
        <View className="flex-row items-center justify-between mb-4">
          <View className="flex-row items-center gap-1">
            <Pressable 
              onPress={() => changeMonth('prev')}
              accessibilityRole="button"
              accessibilityLabel={t('personal.previousMonth')}
              className="p-2 rounded-full active:bg-muted md:p-3.5"
            >
              <Icon as={ChevronLeft} size={20} className="text-foreground" />
            </Pressable>
            
            <Pressable
              onPress={() => setMonthPickerOpen(true)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`${t('common.monthPicker.title')}, ${formatMonth(currentMonth)}`}
              className="flex-row items-center gap-2 bg-secondary px-3 py-1.5 rounded-full active:opacity-70 md:min-h-11"
            >
              <Icon as={Calendar} size={14} className="text-muted-foreground" />
              <Text className="font-sans-semibold text-sm text-foreground">{formatMonth(currentMonth)}</Text>
            </Pressable>
            
            <Pressable 
              onPress={() => changeMonth('next')}
              accessibilityRole="button"
              accessibilityLabel={t('personal.nextMonth')}
              className={`p-2 rounded-full active:bg-muted md:p-3.5 ${isCurrentMonth ? 'opacity-30' : ''}`}
              disabled={isCurrentMonth}
            >
              <Icon as={ChevronRight} size={20} className="text-foreground" />
            </Pressable>
          </View>
          
          <Pressable 
            onPress={() => router.push('/stats')}
            accessibilityRole="button"
            accessibilityLabel={t('personal.openStats')}
            className="p-2 rounded-full active:bg-muted md:p-3.5"
          >
            <Icon as={BarChart3} size={20} className="text-foreground" />
          </Pressable>
        </View>
        
        {/* Stats — one card, hairline-divided columns */}
        <View className="flex-row bg-card rounded-2xl border border-border">
          <View className="flex-1 px-3 py-3">
            <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground mb-1">{t('personal.income')}</Text>
            <Text className="font-mono text-[14px] tabular-nums text-success" numberOfLines={1} adjustsFontSizeToFit>
              +{format(stats.income)}
            </Text>
          </View>
          <View className="flex-1 px-3 py-3 border-l border-border">
            <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground mb-1">{t('personal.spent')}</Text>
            <Text className="font-mono text-[14px] tabular-nums text-foreground" numberOfLines={1} adjustsFontSizeToFit>
              -{format(stats.expenses)}
            </Text>
          </View>
          <View className="flex-1 px-3 py-3 border-l border-border">
            <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground mb-1">{t('personal.balance')}</Text>
            <Text className={`font-mono text-[14px] tabular-nums ${stats.balance >= 0 ? 'text-foreground' : 'text-expense'}`} numberOfLines={1} adjustsFontSizeToFit>
              {format(stats.balance)}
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

      {/* Transaction List */}
      <SectionList
        sections={groupedTransactions}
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

      {/* FAB - Navigate to full create transaction screen */}
      <FloatingButton
        bottomOffset={tabBarHeight + 16}
        icon={Plus}
        onPress={() => router.push('/create-transaction')}
        accessibilityLabel={t('personal.addTransaction')}
        className="z-50"
      />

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
