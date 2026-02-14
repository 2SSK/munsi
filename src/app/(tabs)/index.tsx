import React, { useState, useMemo } from 'react';
import { View, Text, SectionList, Pressable, ScrollView, Platform } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { Plus, BarChart3, ChevronLeft, ChevronRight, Calendar, Wallet } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TransactionRow } from '@/components/TransactionRow';
import { AddTransactionSheet } from '@/components/AddTransactionSheet';
import { NumericKeypad } from '@/components/NumericKeypad';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon'; // Import from ui/icon, not lucide-react-native directly
import { mockTransactions, groupTransactionsByDate, mockAccounts } from '@/data/mockData';

export default function ExpensesScreen() {
  const router = useRouter();
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [amount, setAmount] = useState('');
  const [selectedAccount, setSelectedAccount] = useState(mockAccounts[0].id);
  const [transactionType, setTransactionType] = useState<'expense' | 'income'>('expense');
  const [currentMonth, setCurrentMonth] = useState(new Date());

  // Filter transactions for current month
  const monthTransactions = useMemo(() => {
    const monthStart = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const monthEnd = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);
    
    return mockTransactions.filter(t => {
      const date = new Date(t.date);
      return date >= monthStart && date <= monthEnd;
    });
  }, [currentMonth]);

  const groupedTransactions = useMemo(() => 
    groupTransactionsByDate(monthTransactions), 
    [monthTransactions]
  );

  // Statistics
  const stats = useMemo(() => {
    const expenses = monthTransactions
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
      
    const income = monthTransactions
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
      
    return {
      expenses,
      income,
      total: income - expenses
    };
  }, [monthTransactions]);

  const formatCurrency = (value: number) => 
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
    
  const formatMonth = (date: Date) => 
    date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });

  // Check if we're on the current month (can't go forward)
  const now = new Date();
  const isCurrentMonth = currentMonth.getFullYear() === now.getFullYear() 
    && currentMonth.getMonth() === now.getMonth();

  const changeMonth = (direction: 'prev' | 'next') => {
    if (direction === 'next' && isCurrentMonth) return; // Block future months
    setCurrentMonth(prev => {
      const newDate = new Date(prev);
      newDate.setMonth(prev.getMonth() + (direction === 'next' ? 1 : -1));
      return newDate;
    });
  };

  const handleSaveTransaction = () => {
    // In a real app, this would add the transaction
    setShowAddSheet(false);
    setAmount('');
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <Tabs.Screen options={{ headerShown: false }} />
      
      {/* Header & Stats */}
      <View className="px-5 py-4 bg-background/95 border-b border-border/50 z-10">
        {/* Month Navigation */}
        <View className="flex-row items-center justify-between mb-4">
          <View className="flex-row items-center gap-1">
            <Pressable 
              onPress={() => changeMonth('prev')}
              className="p-2 rounded-full active:bg-muted"
            >
              <Icon as={ChevronLeft} size={20} className="text-foreground" />
            </Pressable>
            
            <View className="flex-row items-center gap-2 bg-secondary px-3 py-1.5 rounded-full">
              <Icon as={Calendar} size={14} className="text-muted-foreground" />
              <Text className="font-semibold text-sm text-foreground">{formatMonth(currentMonth)}</Text>
            </View>
            
            <Pressable 
              onPress={() => changeMonth('next')}
              className={`p-2 rounded-full active:bg-muted ${isCurrentMonth ? 'opacity-30' : ''}`}
              disabled={isCurrentMonth}
            >
              <Icon as={ChevronRight} size={20} className="text-foreground" />
            </Pressable>
          </View>
          
          <Pressable 
            onPress={() => router.push('/stats' as any)}
            className="p-2 rounded-full active:bg-muted"
          >
            <Icon as={BarChart3} size={20} className="text-foreground" />
          </Pressable>
        </View>
        
        {/* Stats Grid */}
        <View className="flex-row gap-2">
          <View className="flex-1 bg-card rounded-xl p-3 border border-border/50">
            <Text className="text-[10px] text-muted-foreground mb-0.5">Income</Text>
            <Text className="text-sm font-semibold text-success">
              +{formatCurrency(stats.income)}
            </Text>
          </View>
          <View className="flex-1 bg-card rounded-xl p-3 border border-border/50">
            <Text className="text-[10px] text-muted-foreground mb-0.5">Expenses</Text>
            <Text className="text-sm font-semibold text-expense">
              -{formatCurrency(stats.expenses)}
            </Text>
          </View>
          <View className="flex-1 bg-card rounded-xl p-3 border border-border/50">
            <Text className="text-[10px] text-muted-foreground mb-0.5">Balance</Text>
            <Text className={`text-sm font-semibold ${stats.total >= 0 ? 'text-success' : 'text-expense'}`}>
              {formatCurrency(stats.total)}
            </Text>
          </View>
        </View>
      </View>

      {/* Transaction List */}
      <SectionList
        sections={groupedTransactions}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <TransactionRow transaction={item} />}
        renderSectionHeader={({ section: { label } }) => (
          <View className="bg-background px-5 py-2 border-b border-border/30">
            <Text className="text-xs font-semibold text-muted-foreground uppercase">{label}</Text>
          </View>
        )}
        contentContainerStyle={{ paddingBottom: 100 }}
        stickySectionHeadersEnabled={false}
        ListEmptyComponent={
          <View className="items-center justify-center py-20 px-5">
            <View className="w-16 h-16 bg-muted rounded-full items-center justify-center mb-4">
              <Icon as={Wallet} size={28} className="text-muted-foreground" />
            </View>
            <Text className="font-medium text-foreground mb-1">No transactions</Text>
            <Text className="text-sm text-muted-foreground text-center">
              Tap the + button to add your first transaction
            </Text>
          </View>
        }
      />

      {/* FAB */}
      <Pressable
        onPress={() => setShowAddSheet(true)}
        className="absolute bottom-6 right-5 w-14 h-14 bg-primary rounded-full shadow-lg items-center justify-center active:bg-primary/90"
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

      {/* Add Transaction Sheet */}
      <AddTransactionSheet 
        isOpen={showAddSheet} 
        onClose={() => setShowAddSheet(false)}
        title="Add Transaction"
      >
        <View className="px-5">
          {/* Type Toggle */}
          <View className="flex-row bg-muted rounded-xl p-1 mb-6">
            <Pressable
              onPress={() => setTransactionType('expense')}
              className={`flex-1 py-2.5 rounded-lg items-center justify-center ${
                transactionType === 'expense' 
                  ? 'bg-expense' 
                  : 'bg-transparent'
              }`}
            >
              <Text className={`font-medium ${
                transactionType === 'expense' 
                  ? 'text-white' 
                  : 'text-muted-foreground'
              }`}>Expense</Text>
            </Pressable>
            <Pressable
              onPress={() => setTransactionType('income')}
              className={`flex-1 py-2.5 rounded-lg items-center justify-center ${
                transactionType === 'income' 
                  ? 'bg-success' 
                  : 'bg-transparent'
              }`}
            >
              <Text className={`font-medium ${
                transactionType === 'income' 
                  ? 'text-white' 
                  : 'text-muted-foreground'
              }`}>Income</Text>
            </Pressable>
          </View>

          {/* Amount Display */}
          <View className="items-center mb-6">
            <Text className={`text-4xl font-bold tabular-nums ${
              transactionType === 'expense' ? 'text-expense' : 'text-success'
            }`}>
              {transactionType === 'expense' ? '-' : '+'}${amount || '0.00'}
            </Text>
          </View>

          {/* Account Selector (simplified) */}
          <View className="mb-4">
            <Text className="text-sm text-muted-foreground mb-2">Account</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {mockAccounts.map(account => (
                <Pressable
                  key={account.id}
                  onPress={() => setSelectedAccount(account.id)}
                  className={`px-4 py-2 rounded-xl border ${
                    selectedAccount === account.id 
                      ? 'bg-primary/10 border-primary' 
                      : 'bg-secondary border-transparent'
                  }`}
                >
                  <Text className={selectedAccount === account.id ? 'text-primary font-medium' : 'text-foreground'}>
                    {account.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
          
          <NumericKeypad value={amount} onChange={setAmount} />
          
          <View className="mt-4">
            <Button size="lg" onPress={handleSaveTransaction}>
              <Text className="text-primary-foreground font-medium">Save Transaction</Text>
            </Button>
          </View>
        </View>
      </AddTransactionSheet>
    </SafeAreaView>
  );
}
