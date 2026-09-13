import { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, Dimensions, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, ArrowUpRight, ArrowDownLeft, FileText, BarChart3, TrendingUp } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AddTransactionSheet } from '@/components/AddTransactionSheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { NumericKeypad } from '@/components/NumericKeypad';
import { cn } from '@/lib/utils';
import { mockIncomeSources, mockSourceTransactions, IncomeSource } from '@/services/mock';
import { useCurrency } from '@/features/settings';

export default function BusinessDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const source = mockIncomeSources.find(s => s.id === id);

  const [showTransactionForm, setShowTransactionForm] = useState(false);
  const [transactionType, setTransactionType] = useState<'income' | 'expense'>('income');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const { width } = Dimensions.get('window');

  if (!source) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <Text className="text-foreground">Source not found</Text>
        <Button onPress={() => router.back()} className="mt-4">
          <Text className="text-primary-foreground">Go Back</Text>
        </Button>
      </View>
    );
  }

  const transactions = mockSourceTransactions.filter(t => t.sourceId === source.id);

  const sourceTypeLabels: Record<IncomeSource['type'], string> = {
    salary: 'Salary',
    business: 'Business',
    freelance: 'Freelance',
    investment: 'Investment',
    other: 'Other',
  };

  const { format } = useCurrency();
  const formatCurrency = (value: number) => format(Math.abs(value));

  // Calculate totals
  const totalIncome = transactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  
  const totalExpense = transactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const netProfit = totalIncome - totalExpense;

  const handleOpenForm = (type: 'income' | 'expense') => {
    setTransactionType(type);
    setAmount('');
    setDescription('');
    setShowTransactionForm(true);
  };

  const handleSubmitTransaction = () => {
    // TODO: Add transaction logic
    console.log('New transaction:', { type: transactionType, amount, description });
    setShowTransactionForm(false);
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      {/* Header */}
      <View className="px-4 py-3 flex-row items-center gap-3 border-b border-border/50 sticky top-0 z-10 bg-background/95 backdrop-blur-md">
        <TouchableOpacity 
          onPress={() => router.back()}
          className="p-2 -ml-2 rounded-full active:bg-muted"
        >
          <Icon as={ArrowLeft} size={22} className="text-foreground" />
        </TouchableOpacity>
        <View className="flex-1">
          <Text className="text-lg font-semibold text-foreground" numberOfLines={1}>{source.name}</Text>
          <Text className="text-xs text-muted-foreground">{sourceTypeLabels[source.type]}</Text>
        </View>
        <TouchableOpacity className="p-2 rounded-full active:bg-muted">
          <Icon as={FileText} size={20} className="text-muted-foreground" />
        </TouchableOpacity>
        <TouchableOpacity className="p-2 -mr-2 rounded-full active:bg-muted">
          <Icon as={BarChart3} size={20} className="text-muted-foreground" />
        </TouchableOpacity>
      </View>

      <View className="flex-1 relative">
        <ScrollView 
            className="flex-1" 
            contentContainerClassName="pb-32 px-4"
            showsVerticalScrollIndicator={false}
        >
            <View className="py-4">
                <Text className="text-sm font-medium text-muted-foreground mb-3 text-center">Transaction History</Text>
            </View>
            
            {transactions.length > 0 ? (
                <View className="gap-3">
                    {transactions.map((transaction) => {
                        const isIncome = transaction.type === 'income';
                        return (
                            <View 
                                key={transaction.id}
                                className={cn(
                                    "flex-row px-2",
                                    isIncome ? 'justify-start' : 'justify-end'
                                )}
                            >
                                <View 
                                    className={cn(
                                        "max-w-[85%] rounded-[20px] p-4 shadow-sm",
                                        isIncome 
                                            ? 'bg-green-500/10 rounded-tl-sm' 
                                            : 'bg-red-500/10 rounded-tr-sm'
                                    )}
                                >
                                    <View className="flex-row items-center gap-3">
                                        <View className={cn(
                                            "w-8 h-8 rounded-full items-center justify-center shrink-0",
                                            isIncome 
                                            ? 'bg-green-500/20' 
                                            : 'bg-red-500/20'
                                        )}>
                                            <Icon as={isIncome ? ArrowDownLeft : ArrowUpRight} size={14} className={isIncome ? 'text-green-500' : 'text-red-500'} />
                                        </View>
                                        <View className="flex-1 min-w-0">
                                            <Text className="font-medium text-base text-foreground">{transaction.description}</Text>
                                            <Text className="text-xs text-muted-foreground mt-0.5">{transaction.date}</Text>
                                        </View>
                                        <Text className={cn(
                                            "font-bold text-base tabular-nums ml-2",
                                            isIncome ? 'text-green-500' : 'text-red-500'
                                        )}>
                                            {isIncome ? '+' : '-'}{formatCurrency(transaction.amount)}
                                        </Text>
                                    </View>
                                </View>
                            </View>
                        );
                    })}
                </View>
            ) : (
                <View className="py-12 items-center justify-center gap-1">
                    <Text className="text-muted-foreground">No transactions yet</Text>
                    <Text className="text-sm text-muted-foreground">Add your first transaction for this source</Text>
                </View>
            )}
        </ScrollView>

        {/* Floating Bottom Action Bar */}
        <View className="absolute bottom-0 left-0 right-0 bg-card border-t border-border pt-2 pb-safe-offset-4 shadow-lg" style={{ paddingBottom: Platform.OS === 'ios' ? 34 : 16 }}>
             
             {/* Net Profit Banner */}
             <View className={cn(
                "mx-4 mt-2 rounded-xl p-3 mb-3 flex-row items-center justify-between",
                netProfit > 0 
                    ? 'bg-green-500/10 border border-green-500/20' 
                    : netProfit < 0 
                        ? 'bg-red-500/10 border border-red-500/20'
                        : 'bg-muted border border-border/50'
            )}>
                <Text className="text-sm font-medium text-foreground">
                    {netProfit > 0 ? 'Net Profit' : 
                     netProfit < 0 ? 'Net Loss' : 'Break Even'}
                </Text>
                <Text className={cn(
                    "text-lg font-bold tabular-nums",
                    netProfit > 0 ? 'text-green-500' : 
                    netProfit < 0 ? 'text-red-500' : 'text-muted-foreground'
                )}>
                    {netProfit >= 0 ? '+' : '-'}{formatCurrency(netProfit)}
                </Text>
            </View>

            {/* Action Buttons */}
            <View className="px-4 flex-row gap-3">
                <TouchableOpacity
                    onPress={() => handleOpenForm('income')}
                    activeOpacity={0.8}
                    className="flex-1 flex-row items-center justify-center gap-2 h-12 rounded-xl bg-green-500/10 border border-green-500/20 active:bg-green-500/20"
                >
                    <Icon as={ArrowDownLeft} size={18} className="text-green-500" />
                    <Text className="text-green-500 font-medium">Income</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    onPress={() => handleOpenForm('expense')}
                    activeOpacity={0.8}
                    className="flex-1 flex-row items-center justify-center gap-2 h-12 rounded-xl bg-red-500/10 border border-red-500/20 active:bg-red-500/20"
                >
                    <Icon as={ArrowUpRight} size={18} className="text-red-500" />
                    <Text className="text-red-500 font-medium">Expense</Text>
                </TouchableOpacity>
            </View>
        </View>
      </View>

      {/* Transaction Form Bottom Sheet */}
      <AddTransactionSheet 
        isOpen={showTransactionForm} 
        onClose={() => setShowTransactionForm(false)}
        title={transactionType === 'income' ? 'Add Income' : 'Add Expense'}
      >
        <ScrollView className="px-5 max-h-[80vh]">
          {/* Amount Display */}
          <View className={cn(
            "items-center justify-center py-6 rounded-xl mb-4 border",
            transactionType === 'income' 
              ? 'bg-green-500/10 border-green-500/20' 
              : 'bg-red-500/10 border-red-500/20'
          )}>
            <Text className="text-sm text-muted-foreground mb-1">Amount</Text>
            <Text className={cn(
              "text-4xl font-bold tabular-nums",
              transactionType === 'income' ? 'text-green-500' : 'text-red-500'
            )}>
              ${amount || '0'}
            </Text>
          </View>

          {/* Description Input */}
          <View className="mb-4">
             <Text className="text-sm font-medium text-muted-foreground mb-2">Description (optional)</Text>
             <TextInput 
                placeholder="What's this for?"
                placeholderTextColor="#94a3b8"
                value={description}
                onChangeText={setDescription}
                className="w-full bg-secondary text-foreground rounded-xl px-4 py-3.5 border-0 font-medium"
             />
          </View>

          {/* Numeric Keypad */}
          <NumericKeypad value={amount} onChange={setAmount} />

          {/* Submit Button */}
          <View className="mt-6 mb-8">
            <Button
              size="lg"
              onPress={handleSubmitTransaction}
              disabled={!amount || parseFloat(amount) <= 0}
              className={cn(
                  "opacity-100",
                  (!amount || parseFloat(amount) <= 0) && "opacity-50"
              )}
            >
              <Text className="text-primary-foreground font-medium">
                {transactionType === 'income' ? 'Confirm Income' : 'Confirm Expense'}
              </Text>
            </Button>
          </View>
        </ScrollView>
      </AddTransactionSheet>
    </SafeAreaView>
  );
}
