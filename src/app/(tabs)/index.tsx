import React, { useEffect, useMemo } from 'react';
import { ActivityIndicator, View, Text, SectionList, Pressable, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { Plus, BarChart3, ChevronLeft, ChevronRight, Calendar, Wallet, Search, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TransactionRow } from '@/components/TransactionRow';
import { CONTENT_COLUMN_CLASS, contentColumnStyle } from '@/components/layout/ContentColumn';
import { Icon } from '@/components/ui/icon';
import {
  usePersonalStore,
  useFilteredTransactions,
  useMonthlyStats,
} from '@/features/personal/stores/personalStore';
import { groupTransactionsByDate } from '@/features/personal/utils';
import { useCurrency } from '@/features/settings';

export default function ExpensesScreen() {
  const router = useRouter();
  const selectedMonth = usePersonalStore((state) => state.selectedMonth);
  const setSelectedMonth = usePersonalStore((state) => state.setSelectedMonth);
  const searchQuery = usePersonalStore((state) => state.searchQuery);
  const setSearchQuery = usePersonalStore((state) => state.setSearchQuery);
  const isLoading = usePersonalStore((state) => state.isLoading);
  const error = usePersonalStore((state) => state.error);
  const fetchAll = usePersonalStore((state) => state.fetchAll);

  // Month transactions and stats come from the personal store (selected month)
  // useFilteredTransactions applies month + account + category + search filters
  const visibleTransactions = useFilteredTransactions();
  const stats = useMonthlyStats();

  // Hydrate from the service layer (mock mode) on mount
  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const groupedTransactions = useMemo(() => 
    groupTransactionsByDate(visibleTransactions), 
    [visibleTransactions]
  );

  const { format } = useCurrency();
    
  const formatMonth = (date: Date) => 
    date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });

  // Selected month as a Date (store keeps it as "YYYY-MM")
  const [year, month] = selectedMonth.split('-').map(Number);
  const currentMonth = new Date(year, month - 1, 1);

  // Check if we're on the current month (can't go forward)
  const now = new Date();
  const isCurrentMonth = year === now.getFullYear() 
    && month - 1 === now.getMonth();

  const changeMonth = (direction: 'prev' | 'next') => {
    if (direction === 'next' && isCurrentMonth) return; // Block future months
    const offset = direction === 'next' ? 1 : -1;
    const newDate = new Date(year, month - 1 + offset, 1);
    const key = `${newDate.getFullYear()}-${String(newDate.getMonth() + 1).padStart(2, '0')}`;
    setSelectedMonth(key);
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      
      {/* Header & Stats */}
      <View className={`px-5 py-4 bg-background/95 border-b border-border/50 z-10 ${CONTENT_COLUMN_CLASS}`}>
        {/* Month Navigation */}
        <View className="flex-row items-center justify-between mb-4">
          <View className="flex-row items-center gap-1">
            <Pressable 
              onPress={() => changeMonth('prev')}
              className="p-2 rounded-full active:bg-muted md:p-3.5"
            >
              <Icon as={ChevronLeft} size={20} className="text-foreground" />
            </Pressable>
            
            <View className="flex-row items-center gap-2 bg-secondary px-3 py-1.5 rounded-full">
              <Icon as={Calendar} size={14} className="text-muted-foreground" />
              <Text className="font-semibold text-sm text-foreground">{formatMonth(currentMonth)}</Text>
            </View>
            
            <Pressable 
              onPress={() => changeMonth('next')}
              className={`p-2 rounded-full active:bg-muted md:p-3.5 ${isCurrentMonth ? 'opacity-30' : ''}`}
              disabled={isCurrentMonth}
            >
              <Icon as={ChevronRight} size={20} className="text-foreground" />
            </Pressable>
          </View>
          
          <Pressable 
            onPress={() => router.push('/stats' as any)}
            className="p-2 rounded-full active:bg-muted md:p-3.5"
          >
            <Icon as={BarChart3} size={20} className="text-foreground" />
          </Pressable>
        </View>
        
        {/* Stats Grid */}
        <View className="flex-row gap-2">
          <View className="flex-1 bg-card rounded-xl p-3 border border-border/50">
            <Text className="text-[10px] text-muted-foreground mb-0.5">Income</Text>
            <Text className="text-sm font-semibold text-success">
              +{format(stats.income)}
            </Text>
          </View>
          <View className="flex-1 bg-card rounded-xl p-3 border border-border/50">
            <Text className="text-[10px] text-muted-foreground mb-0.5">Expenses</Text>
            <Text className="text-sm font-semibold text-expense">
              -{format(stats.expenses)}
            </Text>
          </View>
          <View className="flex-1 bg-card rounded-xl p-3 border border-border/50">
            <Text className="text-[10px] text-muted-foreground mb-0.5">Balance</Text>
            <Text className={`text-sm font-semibold ${stats.balance >= 0 ? 'text-success' : 'text-expense'}`}>
              {format(stats.balance)}
            </Text>
          </View>
        </View>

        {/* Search */}
        <View className="mt-3">
          <View className="flex-row items-center bg-secondary rounded-xl px-3 h-10 gap-2">
            <Icon as={Search} size={16} className="text-muted-foreground" />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search transactions..."
              placeholderTextColor="#94a3b8"
              className="flex-1 text-sm text-foreground"
              returnKeyType="search"
              autoCorrect={false}
              autoCapitalize="none"
            />
            {searchQuery.length > 0 && (
              <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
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
            onPress={() =>
              router.push({
                pathname: '/create-transaction',
                params: { transactionId: item.id },
              })
            }
          />
        )}
        renderSectionHeader={({ section: { label } }) => (
          <View className="bg-background px-5 py-2 border-b border-border/30">
            <Text className="text-xs font-semibold text-muted-foreground uppercase">{label}</Text>
          </View>
        )}
        contentContainerStyle={{ paddingBottom: 100 }}
        stickySectionHeadersEnabled={false}
        style={contentColumnStyle}
        ListEmptyComponent={
          isLoading && visibleTransactions.length === 0 ? (
            <View className="items-center justify-center py-20 px-5">
              <ActivityIndicator color="#94a3b8" />
            </View>
          ) : error && visibleTransactions.length === 0 ? (
            <View className="items-center justify-center py-20 px-5">
              <View className="w-16 h-16 bg-muted rounded-full items-center justify-center mb-4">
                <Icon as={Wallet} size={28} className="text-muted-foreground" />
              </View>
              <Text className="font-medium text-foreground mb-1">
                Couldn't load transactions
              </Text>
              <Text className="text-sm text-muted-foreground text-center px-10 mb-4">
                {error}
              </Text>
              <Pressable
                onPress={() => fetchAll()}
                className="px-4 py-2 bg-primary rounded-full active:bg-primary/90"
              >
                <Text className="text-sm font-medium text-primary-foreground">
                  Try again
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
                  <Text className="font-medium text-foreground mb-1">No results</Text>
                  <Text className="text-sm text-muted-foreground text-center">
                    Nothing matches "{searchQuery.trim()}"
                  </Text>
                </>
              ) : (
                <>
                  <Text className="font-medium text-foreground mb-1">No transactions</Text>
                  <Text className="text-sm text-muted-foreground text-center">
                    Tap the + button to add your first transaction
                  </Text>
                </>
              )}
            </View>
          )
        }
      />

      {/* FAB - Navigate to full create transaction screen */}
      <Pressable
        onPress={() => router.push('/create-transaction' as any)}
        className="absolute bottom-24 right-5 w-14 h-14 bg-primary rounded-full items-center justify-center z-50 active:bg-primary/90"
        style={{
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.3,
          shadowRadius: 4.65,
          elevation: 8,
        }}
      >
        <Icon as={Plus} size={24} className="text-primary-foreground" />
      </Pressable>
    </SafeAreaView>
  );
}
