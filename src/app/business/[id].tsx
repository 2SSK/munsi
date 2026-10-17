import { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  ArrowUpRight,
  ArrowDownLeft,
  FileText,
  BarChart3,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AddTransactionSheet } from '@/components/AddTransactionSheet';
import { CONTENT_COLUMN_CLASS } from '@/components/layout/ContentColumn';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { NumericKeypad } from '@/components/NumericKeypad';
import { cn } from '@/lib/utils';
import {
  useBusinessStore,
  useSelectedBusiness,
  useBusinessTransactions,
  useBusinessMonthlyPnL,
  getTypeLabel,
  BUSINESS_EXPENSE_PARENT_ID,
  BUSINESS_INCOME_PARENT_ID,
} from '@/features/business';
import { useCategories } from '@/features/categories';
import { useCurrency } from '@/features/settings';

const MONTH_LABELS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function shiftMonth(key: string, delta: number): string {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return monthKey(d);
}

function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return `${MONTH_LABELS[m - 1]} ${y}`;
}

export default function BusinessDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [showTransactionForm, setShowTransactionForm] = useState(false);
  const [transactionType, setTransactionType] = useState<'income' | 'expense'>('income');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState<string | undefined>(undefined);
  const [pnlMonth, setPnlMonth] = useState(() => monthKey(new Date()));
  const [isSaving, setIsSaving] = useState(false);

  const fetchAll = useBusinessStore((state) => state.fetchAll);
  const setSelectedBusiness = useBusinessStore((state) => state.setSelectedBusiness);
  const createTransaction = useBusinessStore((state) => state.createTransaction);
  const businesses = useBusinessStore((state) => state.businesses);
  const isLoading = useBusinessStore((state) => state.isLoading);
  const error = useBusinessStore((state) => state.error);

  const business = useSelectedBusiness();
  const transactions = useBusinessTransactions(id);
  const pnl = useBusinessMonthlyPnL(id, pnlMonth);
  const { categories } = useCategories();

  const categoryNames = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );
  const categoryLabel = (catId: string | undefined): string =>
    (catId && categoryNames.get(catId)) || 'Uncategorized';

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.parent_id === BUSINESS_EXPENSE_PARENT_ID),
    [categories],
  );
  const incomeCategories = useMemo(
    () => categories.filter((c) => c.parent_id === BUSINESS_INCOME_PARENT_ID),
    [categories],
  );

  const { format } = useCurrency();
  const formatCurrency = (value: number) => format(Math.abs(value));

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Sync selection with the route param
  useEffect(() => {
    setSelectedBusiness(id ?? null);
    return () => setSelectedBusiness(null);
  }, [id, setSelectedBusiness]);

  // Fall back to a direct lookup if selection hasn't propagated yet
  const businessFallback = businesses.find((b) => b.id === id) ?? null;
  const source = business ?? businessFallback;

  if (isLoading && !source) {
    return (
      <View className="flex-1 items-center justify-center bg-background gap-3">
        <ActivityIndicator size="small" />
        <Text className="text-muted-foreground">Loading source...</Text>
      </View>
    );
  }

  if (!source) {
    return (
      <View className="flex-1 items-center justify-center bg-background px-6">
        {error ? (
          <>
            <Text className="text-foreground font-medium">
              Couldn't load this source
            </Text>
            <Text className="text-sm text-muted-foreground text-center mt-1 mb-4">
              {error}
            </Text>
            <Button onPress={() => fetchAll()} className="mt-2">
              <Text className="text-primary-foreground">Retry</Text>
            </Button>
          </>
        ) : (
          <>
            <Text className="text-foreground">Source not found</Text>
            <Button onPress={() => router.back()} className="mt-4">
              <Text className="text-primary-foreground">Go Back</Text>
            </Button>
          </>
        )}
      </View>
    );
  }

  const totalIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const netProfit = totalIncome - totalExpense;

  const availableCategories =
    transactionType === 'income' ? incomeCategories : expenseCategories;

  const handleOpenForm = (type: 'income' | 'expense') => {
    setTransactionType(type);
    setAmount('');
    setDescription('');
    setCategoryId(undefined);
    setShowTransactionForm(true);
  };

  const handleSubmitTransaction = () => {
    const parsed = parseFloat(amount);
    if (!amount || Number.isNaN(parsed) || parsed <= 0) return;

    setIsSaving(true);
    createTransaction({
      businessId: source.id,
      description: description.trim() || (transactionType === 'income' ? 'Income' : 'Expense'),
      amount: parsed,
      type: transactionType,
      date: new Date().toISOString().split('T')[0],
      categoryId,
    })
      .then(() => setShowTransactionForm(false))
      .catch((error) => {
        console.error('[Business] Add transaction failed:', error);
      })
      .finally(() => setIsSaving(false));
  };

  const pnlByCategoryEntries = Object.entries(pnl.byCategory).sort(
    (a, b) => b[1] - a[1],
  );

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
          <Text className="text-lg font-semibold text-foreground" numberOfLines={1}>
            {source.name}
          </Text>
          <Text className="text-xs text-muted-foreground">
            {getTypeLabel(source.type)}
          </Text>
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
          className={`flex-1 ${CONTENT_COLUMN_CLASS}`}
          contentContainerClassName="pb-32 px-4"
          showsVerticalScrollIndicator={false}
        >
          {/* Monthly P&L Card */}
          <View className="mt-4 bg-card rounded-2xl border border-border/50 p-4">
            <View className="flex-row items-center justify-between mb-3">
              <View className="flex-row items-center gap-2">
                <Icon as={TrendingUp} size={16} className="text-primary" />
                <Text className="text-sm font-semibold text-foreground">
                  Monthly P&L
                </Text>
              </View>
              <View className="flex-row items-center gap-1">
                <TouchableOpacity
                  onPress={() => setPnlMonth((m) => shiftMonth(m, -1))}
                  className="w-7 h-7 rounded-full bg-secondary items-center justify-center active:bg-muted"
                >
                  <Icon as={ChevronLeft} size={16} className="text-muted-foreground" />
                </TouchableOpacity>
                <Text className="text-xs font-medium text-muted-foreground w-24 text-center">
                  {monthLabel(pnlMonth)}
                </Text>
                <TouchableOpacity
                  onPress={() => setPnlMonth((m) => shiftMonth(m, 1))}
                  className="w-7 h-7 rounded-full bg-secondary items-center justify-center active:bg-muted"
                >
                  <Icon as={ChevronRight} size={16} className="text-muted-foreground" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Summary row */}
            <View className="flex-row gap-3 mb-3">
              <View className="flex-1">
                <Text className="text-xs text-muted-foreground">Income</Text>
                <Text className="text-base font-semibold text-green-500 tabular-nums">
                  +{formatCurrency(pnl.income)}
                </Text>
              </View>
              <View className="flex-1">
                <Text className="text-xs text-muted-foreground">Expenses</Text>
                <Text className="text-base font-semibold text-red-500 tabular-nums">
                  -{formatCurrency(pnl.expenses)}
                </Text>
              </View>
              <View className="flex-1">
                <Text className="text-xs text-muted-foreground">Net</Text>
                <Text
                  className={cn(
                    'text-base font-bold tabular-nums',
                    pnl.net > 0 ? 'text-green-500' : pnl.net < 0 ? 'text-red-500' : 'text-muted-foreground',
                  )}
                >
                  {pnl.net >= 0 ? '+' : ''}
                  {formatCurrency(pnl.net)}
                </Text>
              </View>
            </View>

            {/* Category breakdown */}
            {pnlByCategoryEntries.length > 0 ? (
              <View className="gap-2 border-t border-border/50 pt-3">
                {pnlByCategoryEntries.map(([cat, value]) => (
                  <View key={cat} className="flex-row items-center justify-between">
                    <Text className="text-sm text-muted-foreground">
                      {categoryLabel(cat)}
                    </Text>
                    <Text className="text-sm font-medium text-red-500 tabular-nums">
                      -{formatCurrency(value)}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text className="text-xs text-muted-foreground border-t border-border/50 pt-3">
                No activity this month
              </Text>
            )}
          </View>

          <View className="py-4">
            <Text className="text-sm font-medium text-muted-foreground mb-3 text-center">
              Transaction History
            </Text>
          </View>

          {transactions.length > 0 ? (
            <View className="gap-3">
              {transactions.map((transaction) => {
                const isIncome = transaction.type === 'income';
                return (
                  <View
                    key={transaction.id}
                    className={cn(
                      'flex-row px-2',
                      isIncome ? 'justify-start' : 'justify-end',
                    )}
                  >
                    <View
                      className={cn(
                        'max-w-[85%] rounded-[20px] p-4 shadow-sm',
                        isIncome
                          ? 'bg-green-500/10 rounded-tl-sm'
                          : 'bg-red-500/10 rounded-tr-sm',
                      )}
                    >
                      <View className="flex-row items-center gap-3">
                        <View
                          className={cn(
                            'w-8 h-8 rounded-full items-center justify-center shrink-0',
                            isIncome ? 'bg-green-500/20' : 'bg-red-500/20',
                          )}
                        >
                          <Icon
                            as={isIncome ? ArrowDownLeft : ArrowUpRight}
                            size={14}
                            className={isIncome ? 'text-green-500' : 'text-red-500'}
                          />
                        </View>
                        <View className="flex-1 min-w-0">
                          <Text className="font-medium text-base text-foreground">
                            {transaction.description}
                          </Text>
                          <Text className="text-xs text-muted-foreground mt-0.5">
                            {transaction.date}
                            {transaction.categoryId
                              ? ` • ${categoryLabel(transaction.categoryId)}`
                              : ''}
                          </Text>
                        </View>
                        <Text
                          className={cn(
                            'font-bold text-base tabular-nums ml-2',
                            isIncome ? 'text-green-500' : 'text-red-500',
                          )}
                        >
                          {isIncome ? '+' : '-'}
                          {formatCurrency(transaction.amount)}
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
              <Text className="text-sm text-muted-foreground">
                Add your first transaction for this source
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Floating Bottom Action Bar */}
        <View
          className="absolute bottom-0 left-0 right-0 bg-card border-t border-border pt-2 pb-safe-offset-4 shadow-lg"
          style={{ paddingBottom: Platform.OS === 'ios' ? 34 : 16 }}
        >
          {/* Net Profit Banner */}
          <View
            className={cn(
              'mx-4 mt-2 rounded-xl p-3 mb-3 flex-row items-center justify-between',
              netProfit > 0
                ? 'bg-green-500/10 border border-green-500/20'
                : netProfit < 0
                  ? 'bg-red-500/10 border border-red-500/20'
                  : 'bg-muted border border-border/50',
            )}
          >
            <Text className="text-sm font-medium text-foreground">
              {netProfit > 0
                ? 'Net Profit'
                : netProfit < 0
                  ? 'Net Loss'
                  : 'Break Even'}
              {' '}({transactions.length} txns)
            </Text>
            <Text
              className={cn(
                'text-lg font-bold tabular-nums',
                netProfit > 0
                  ? 'text-green-500'
                  : netProfit < 0
                    ? 'text-red-500'
                    : 'text-muted-foreground',
              )}
            >
              {netProfit >= 0 ? '+' : '-'}
              {formatCurrency(netProfit)}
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
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView className="px-5 max-h-[80vh]" keyboardShouldPersistTaps="handled">
            {/* Amount Display */}
            <View
              className={cn(
                'items-center justify-center py-6 rounded-xl mb-4 border',
                transactionType === 'income'
                  ? 'bg-green-500/10 border-green-500/20'
                  : 'bg-red-500/10 border-red-500/20',
              )}
            >
              <Text className="text-sm text-muted-foreground mb-1">Amount</Text>
              <Text
                className={cn(
                  'text-4xl font-bold tabular-nums',
                  transactionType === 'income' ? 'text-green-500' : 'text-red-500',
                )}
              >
                {formatCurrency(parseFloat(amount) || 0)}
              </Text>
            </View>

            {/* Description Input */}
            <View className="mb-4">
              <Text className="text-sm font-medium text-muted-foreground mb-2">
                Description (optional)
              </Text>
              <TextInput
                placeholder="What's this for?"
                placeholderClassName="text-muted-foreground"
                value={description}
                onChangeText={setDescription}
                className="w-full bg-secondary text-foreground rounded-xl px-4 py-3.5 border-0 font-medium"
              />
            </View>

            {/* Category chips */}
            <View className="mb-4">
              <Text className="text-sm font-medium text-muted-foreground mb-2">
                Category
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {availableCategories.map((cat) => (
                  <TouchableOpacity
                    key={cat.id}
                    onPress={() => setCategoryId((prev) => (prev === cat.id ? undefined : cat.id))}
                    activeOpacity={0.7}
                    className={cn(
                      'px-3 py-2 rounded-xl border',
                      categoryId === cat.id
                        ? 'bg-primary border-primary'
                        : 'bg-secondary border-transparent',
                    )}
                  >
                    <Text
                      className={cn(
                        'text-sm font-medium',
                        categoryId === cat.id ? 'text-primary-foreground' : 'text-foreground',
                      )}
                    >
                      {cat.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Numeric Keypad */}
            <NumericKeypad value={amount} onChange={setAmount} />

            {/* Submit Button */}
            <View className="mt-6 mb-8">
              <Button
                size="lg"
                onPress={handleSubmitTransaction}
                disabled={!amount || parseFloat(amount) <= 0 || isSaving}
                className={cn(
                  'opacity-100',
                  (!amount || parseFloat(amount) <= 0 || isSaving) && 'opacity-50',
                )}
              >
                <Text className="text-primary-foreground font-medium">
                  {isSaving
                    ? 'Saving...'
                    : transactionType === 'income'
                      ? 'Confirm Income'
                      : 'Confirm Expense'}
                </Text>
              </Button>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </AddTransactionSheet>
    </SafeAreaView>
  );
}