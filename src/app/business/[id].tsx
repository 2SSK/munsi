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
  ChevronLeft,
  ChevronRight,
} from 'lucide-react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AddTransactionSheet } from '@/components/AddTransactionSheet';
import { CONTENT_COLUMN_CLASS } from '@/components/layout/ContentColumn';
import { Icon } from '@/components/ui/icon';
import { NumericKeypad } from '@/components/NumericKeypad';
import { cn } from '@/shared/utils';
import { useTheme } from '@/providers';
import { getColors } from '@/shared/theme';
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

const MICRO_LABEL =
  'text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground';

/** Height of the pinned action bar above the bottom inset (net row + buttons). */
const ACTION_BAR_HEIGHT = 128;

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
  const insets = useSafeAreaInsets();
  const { isDark } = useTheme();
  const colors = getColors(isDark);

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
        <ActivityIndicator size="small" color={colors['muted-foreground']} />
        <Text className="text-[13px] text-muted-foreground">Loading source...</Text>
      </View>
    );
  }

  if (!source) {
    return (
      <View className="flex-1 items-center justify-center bg-background px-6">
        {error ? (
          <>
            <Text className="text-[15px] font-medium text-foreground">
              Couldn't load this source
            </Text>
            <Text className="text-[13px] text-muted-foreground text-center mt-1 mb-4">
              {error}
            </Text>
            <TouchableOpacity
              onPress={() => fetchAll()}
              activeOpacity={0.8}
              className="px-5 h-10 items-center justify-center bg-primary rounded-full"
            >
              <Text className="text-sm font-semibold text-primary-foreground">Retry</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text className="text-[15px] font-medium text-foreground mb-4">
              Source not found
            </Text>
            <TouchableOpacity
              onPress={() => router.back()}
              activeOpacity={0.8}
              className="px-5 h-10 items-center justify-center bg-secondary rounded-full"
            >
              <Text className="text-sm font-semibold text-foreground">Go back</Text>
            </TouchableOpacity>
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

  const isSubmitDisabled = !amount || parseFloat(amount) <= 0 || isSaving;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      {/* Header */}
      <View className={cn('px-3 h-14 flex-row items-center gap-1', CONTENT_COLUMN_CLASS)}>
        <TouchableOpacity
          onPress={() => router.back()}
          activeOpacity={0.6}
          accessibilityLabel="Go back"
          className="w-10 h-10 rounded-full items-center justify-center"
        >
          <Icon as={ArrowLeft} size={22} className="text-foreground" />
        </TouchableOpacity>
        <View className="flex-1 px-1">
          <Text className="text-[17px] font-semibold text-foreground" numberOfLines={1}>
            {source.name}
          </Text>
          <Text className="text-[12px] text-muted-foreground" numberOfLines={1}>
            {getTypeLabel(source.type)}
          </Text>
        </View>
        <TouchableOpacity
          activeOpacity={0.6}
          className="w-10 h-10 rounded-full items-center justify-center"
        >
          <Icon as={FileText} size={20} className="text-muted-foreground" />
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.6}
          className="w-10 h-10 rounded-full items-center justify-center"
        >
          <Icon as={BarChart3} size={20} className="text-muted-foreground" />
        </TouchableOpacity>
      </View>

      <View className="flex-1 relative">
        <ScrollView
          className={cn('flex-1', CONTENT_COLUMN_CLASS)}
          contentContainerClassName="px-5"
          contentContainerStyle={{ paddingBottom: ACTION_BAR_HEIGHT + insets.bottom + 24 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Monthly P&L */}
          <View className="mt-2 flex-row items-center justify-between mb-2 px-1">
            <Text className={MICRO_LABEL}>Monthly P&L</Text>
            <View className="flex-row items-center">
              <TouchableOpacity
                onPress={() => setPnlMonth((m) => shiftMonth(m, -1))}
                activeOpacity={0.6}
                accessibilityLabel="Previous month"
                className="w-8 h-8 rounded-full items-center justify-center"
              >
                <Icon as={ChevronLeft} size={16} className="text-muted-foreground" />
              </TouchableOpacity>
              <Text className="font-mono text-[12px] tabular-nums text-muted-foreground w-28 text-center">
                {monthLabel(pnlMonth)}
              </Text>
              <TouchableOpacity
                onPress={() => setPnlMonth((m) => shiftMonth(m, 1))}
                activeOpacity={0.6}
                accessibilityLabel="Next month"
                className="w-8 h-8 rounded-full items-center justify-center"
              >
                <Icon as={ChevronRight} size={16} className="text-muted-foreground" />
              </TouchableOpacity>
            </View>
          </View>

          <View className="bg-card rounded-2xl border border-border overflow-hidden">
            {/* Summary — hairline-divided columns */}
            <View className="flex-row">
              <View className="flex-1 px-3 py-3">
                <Text className={cn(MICRO_LABEL, 'mb-1')}>Income</Text>
                <Text
                  className="font-mono text-[14px] tabular-nums text-success"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  +{formatCurrency(pnl.income)}
                </Text>
              </View>
              <View className="flex-1 px-3 py-3 border-l border-border">
                <Text className={cn(MICRO_LABEL, 'mb-1')}>Spent</Text>
                <Text
                  className="font-mono text-[14px] tabular-nums text-foreground"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  -{formatCurrency(pnl.expenses)}
                </Text>
              </View>
              <View className="flex-1 px-3 py-3 border-l border-border">
                <Text className={cn(MICRO_LABEL, 'mb-1')}>Net</Text>
                <Text
                  className={cn(
                    'font-mono text-[14px] tabular-nums',
                    pnl.net > 0
                      ? 'text-success'
                      : pnl.net < 0
                        ? 'text-expense'
                        : 'text-muted-foreground',
                  )}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {pnl.net >= 0 ? '+' : '-'}
                  {formatCurrency(pnl.net)}
                </Text>
              </View>
            </View>

            {/* Expense breakdown by category */}
            {pnlByCategoryEntries.length > 0 ? (
              pnlByCategoryEntries.map(([cat, value]) => (
                <View
                  key={cat}
                  className="px-4 py-3 flex-row items-center justify-between gap-3 border-t border-border"
                >
                  <Text className="flex-1 text-[13px] text-muted-foreground" numberOfLines={1}>
                    {categoryLabel(cat)}
                  </Text>
                  <Text className="font-mono text-[14px] tabular-nums text-foreground">
                    -{formatCurrency(value)}
                  </Text>
                </View>
              ))
            ) : (
              <View className="px-4 py-3 border-t border-border">
                <Text className="text-[13px] text-muted-foreground">
                  No activity this month
                </Text>
              </View>
            )}
          </View>

          {/* Transaction history */}
          <Text className={cn(MICRO_LABEL, 'mt-6 mb-2 px-1')}>Transactions</Text>

          {transactions.length > 0 ? (
            <View className="bg-card rounded-2xl border border-border overflow-hidden">
              {transactions.map((transaction, index) => {
                const isIncome = transaction.type === 'income';
                return (
                  <View
                    key={transaction.id}
                    className={cn(
                      'px-4 py-3.5 flex-row items-center gap-3',
                      index > 0 && 'border-t border-border',
                    )}
                  >
                    <View className="w-10 h-10 rounded-xl bg-secondary items-center justify-center">
                      <Icon
                        as={isIncome ? ArrowDownLeft : ArrowUpRight}
                        size={18}
                        className={isIncome ? 'text-success' : 'text-secondary-foreground'}
                      />
                    </View>
                    <View className="flex-1 min-w-0">
                      <Text
                        className="text-[15px] font-medium text-foreground"
                        numberOfLines={1}
                      >
                        {transaction.description}
                      </Text>
                      <Text className="text-[13px] text-muted-foreground mt-0.5" numberOfLines={1}>
                        {transaction.date}
                        {transaction.categoryId
                          ? ` • ${categoryLabel(transaction.categoryId)}`
                          : ''}
                      </Text>
                    </View>
                    <Text
                      className={cn(
                        'font-mono text-[14px] tabular-nums',
                        isIncome ? 'text-success' : 'text-foreground',
                      )}
                    >
                      {isIncome ? '+' : '-'}
                      {formatCurrency(transaction.amount)}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : (
            <View className="bg-card rounded-2xl border border-border px-4 py-8 items-center gap-1">
              <Text className="text-[15px] font-medium text-foreground">
                No transactions yet
              </Text>
              <Text className="text-[13px] text-muted-foreground text-center">
                Add your first transaction for this source
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Pinned bottom action bar */}
        <View
          className="absolute bottom-0 left-0 right-0 bg-background border-t border-border pt-3"
          style={{ paddingBottom: insets.bottom + 12 }}
        >
          <View className={cn('px-5', CONTENT_COLUMN_CLASS)}>
            {/* Net profit row */}
            <View className="flex-row items-center justify-between mb-3 px-1">
              <Text className={MICRO_LABEL}>
                {netProfit > 0
                  ? 'Net profit'
                  : netProfit < 0
                    ? 'Net loss'
                    : 'Break even'}
                {' · '}
                {transactions.length} txns
              </Text>
              <Text
                className={cn(
                  'font-mono text-[16px] tabular-nums',
                  netProfit > 0
                    ? 'text-success'
                    : netProfit < 0
                      ? 'text-expense'
                      : 'text-muted-foreground',
                )}
              >
                {netProfit >= 0 ? '+' : '-'}
                {formatCurrency(netProfit)}
              </Text>
            </View>

            {/* Action buttons */}
            <View className="flex-row gap-3">
              <TouchableOpacity
                onPress={() => handleOpenForm('income')}
                activeOpacity={0.7}
                className="flex-1 flex-row items-center justify-center gap-2 h-12 rounded-full bg-secondary"
              >
                <Icon as={ArrowDownLeft} size={18} className="text-success" />
                <Text className="text-[15px] font-semibold text-foreground">Income</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleOpenForm('expense')}
                activeOpacity={0.7}
                className="flex-1 flex-row items-center justify-center gap-2 h-12 rounded-full bg-secondary"
              >
                <Icon as={ArrowUpRight} size={18} className="text-foreground" />
                <Text className="text-[15px] font-semibold text-foreground">Expense</Text>
              </TouchableOpacity>
            </View>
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
            {/* Amount display */}
            <View className="items-center justify-center py-6 rounded-2xl mb-5 bg-secondary">
              <Text className={cn(MICRO_LABEL, 'mb-2')}>Amount</Text>
              <Text
                className={cn(
                  'font-mono text-[34px] tabular-nums',
                  transactionType === 'income' ? 'text-success' : 'text-foreground',
                )}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatCurrency(parseFloat(amount) || 0)}
              </Text>
            </View>

            {/* Description input */}
            <View className="mb-5">
              <Text className={cn(MICRO_LABEL, 'mb-2 px-1')}>Description (optional)</Text>
              <TextInput
                placeholder="What's this for?"
                placeholderClassName="text-muted-foreground"
                value={description}
                onChangeText={setDescription}
                className="w-full bg-secondary rounded-xl h-11 px-4 text-[15px] text-foreground"
              />
            </View>

            {/* Category chips */}
            <View className="mb-5">
              <Text className={cn(MICRO_LABEL, 'mb-2 px-1')}>Category</Text>
              <View className="flex-row flex-wrap gap-2">
                {availableCategories.map((cat) => {
                  const isSelected = categoryId === cat.id;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      onPress={() => setCategoryId((prev) => (prev === cat.id ? undefined : cat.id))}
                      activeOpacity={0.7}
                      className={cn(
                        'rounded-full px-3 h-9 items-center justify-center',
                        isSelected ? 'bg-primary' : 'bg-secondary',
                      )}
                    >
                      <Text
                        className={cn(
                          'text-[14px] font-medium',
                          isSelected ? 'text-primary-foreground' : 'text-foreground',
                        )}
                      >
                        {cat.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Numeric Keypad */}
            <NumericKeypad value={amount} onChange={setAmount} />

            {/* Submit */}
            <View className="mt-6 mb-8">
              <TouchableOpacity
                onPress={handleSubmitTransaction}
                disabled={isSubmitDisabled}
                activeOpacity={0.8}
                className={cn(
                  'bg-primary rounded-full h-12 items-center justify-center',
                  isSubmitDisabled && 'opacity-50',
                )}
              >
                <Text className="text-[15px] text-primary-foreground font-semibold">
                  {isSaving
                    ? 'Saving...'
                    : transactionType === 'income'
                      ? 'Confirm Income'
                      : 'Confirm Expense'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </AddTransactionSheet>
    </SafeAreaView>
  );
}
