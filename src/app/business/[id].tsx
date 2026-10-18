import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  ArrowUpRight,
  ArrowDownLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react-native';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import { format as formatDateFns, isToday, isYesterday, parseISO } from 'date-fns';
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
import type { BusinessTransaction, UpdateBusinessTransactionInput } from '@/features/business';
import {
  StatementExportButton,
  type StatementPeriodOption,
} from '@/features/business/components/StatementExportButton';
import {
  monthPeriod,
  useStatementExport,
  type StatementPeriod,
} from '@/features/business/statement';
import { useCategories } from '@/features/categories';
import { useCurrency } from '@/features/settings';

const MONTH_LABELS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const MICRO_LABEL =
  'text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground';

/** Height of the pinned action bar above the bottom inset (buttons only). */
const ACTION_BAR_HEIGHT = 72;

type TxnType = 'income' | 'expense';

/** Snapshot of the sheet's fields, used to detect unsaved edits. */
interface TxnForm {
  type: TxnType;
  amount: string;
  description: string;
  categoryId: string | undefined;
  date: string;
}

function todayKey(): string {
  return formatDateFns(new Date(), 'yyyy-MM-dd');
}

function dateLabel(key: string): string {
  const d = parseISO(key);
  if (isToday(d)) return 'Today';
  if (isYesterday(d)) return 'Yesterday';
  return formatDateFns(d, 'EEE, d MMM yyyy');
}

function formsEqual(a: TxnForm, b: TxnForm): boolean {
  return (
    a.type === b.type &&
    (parseFloat(a.amount) || 0) === (parseFloat(b.amount) || 0) &&
    a.description.trim() === b.description.trim() &&
    (a.categoryId ?? '') === (b.categoryId ?? '') &&
    a.date === b.date
  );
}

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
  const [transactionType, setTransactionType] = useState<TxnType>('income');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState<string | undefined>(undefined);
  const [txnDate, setTxnDate] = useState(todayKey);
  const [showDatePicker, setShowDatePicker] = useState(false);
  /** Transaction being edited; null means the sheet is adding a new one. */
  const [editingId, setEditingId] = useState<string | null>(null);
  const [initialForm, setInitialForm] = useState<TxnForm | null>(null);
  const [pnlMonth, setPnlMonth] = useState(() => monthKey(new Date()));
  const [isSaving, setIsSaving] = useState(false);

  const fetchAll = useBusinessStore((state) => state.fetchAll);
  const setSelectedBusiness = useBusinessStore((state) => state.setSelectedBusiness);
  const createTransaction = useBusinessStore((state) => state.createTransaction);
  const updateTransaction = useBusinessStore((state) => state.updateTransaction);
  const deleteTransaction = useBusinessStore((state) => state.deleteTransaction);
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

  // Statement export: period picked in the sheet, this source only. "This
  // month" is the calendar month; the switcher's month is offered separately.
  const { isExporting, exportNow } = useStatementExport();
  const handleExport = useCallback((period: StatementPeriod) => {
    if (!id) return;
    void exportNow(() => {
      const state = useBusinessStore.getState();
      return {
        businesses: state.businesses,
        transactions: state.transactions,
        categories,
        period,
        formatCurrency: format,
        generatedAt: new Date(),
        scope: id,
      };
    });
  }, [exportNow, id, categories, format]);
  const statementExtraOptions = useMemo<StatementPeriodOption[] | undefined>(
    () =>
      pnlMonth === monthKey(new Date())
        ? undefined
        : [
            {
              key: 'selected-month',
              title: `Selected month (${monthLabel(pnlMonth)})`,
              period: monthPeriod(pnlMonth),
            },
          ],
    [pnlMonth],
  );

  // The list follows the month switcher, newest first — same filter as the P&L.
  const monthTransactions = useMemo(
    () =>
      transactions
        .filter((t) => t.date.startsWith(pnlMonth))
        .sort((a, b) =>
          a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date),
        ),
    [transactions, pnlMonth],
  );

  const currentForm: TxnForm = {
    type: transactionType,
    amount,
    description,
    categoryId,
    date: txnDate,
  };
  const isDirty = initialForm ? !formsEqual(initialForm, currentForm) : false;

  const closeForm = useCallback(() => {
    setShowTransactionForm(false);
    setShowDatePicker(false);
    setEditingId(null);
    setInitialForm(null);
  }, []);

  const handleRequestClose = () => {
    if (!isDirty || isSaving) {
      if (!isSaving) closeForm();
      return;
    }
    Alert.alert('Discard changes?', 'You have unsaved edits.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: closeForm },
    ]);
  };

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

  const availableCategories =
    transactionType === 'income' ? incomeCategories : expenseCategories;

  const openForm = (form: TxnForm, txnId: string | null) => {
    setTransactionType(form.type);
    setAmount(form.amount);
    setDescription(form.description);
    setCategoryId(form.categoryId);
    setTxnDate(form.date);
    setEditingId(txnId);
    setInitialForm(form);
    setShowTransactionForm(true);
  };

  const handleOpenForm = (type: TxnType) => {
    openForm({ type, amount: '', description: '', categoryId: undefined, date: todayKey() }, null);
  };

  const handleOpenEdit = (txn: BusinessTransaction) => {
    openForm(
      {
        type: txn.type,
        amount: String(txn.amount),
        description: txn.description,
        categoryId: txn.categoryId,
        date: txn.date,
      },
      txn.id,
    );
  };

  const handleChangeType = (type: TxnType) => {
    if (type === transactionType) return;
    setTransactionType(type);
    // Income and expense categories are disjoint subtrees.
    setCategoryId(undefined);
  };

  const handleSubmitTransaction = () => {
    const parsed = parseFloat(amount);
    if (!amount || Number.isNaN(parsed) || parsed <= 0) return;
    const fallbackDescription = transactionType === 'income' ? 'Income' : 'Expense';

    let request: Promise<unknown>;
    if (editingId && initialForm) {
      // Send only what changed, so an untouched date keeps its time of day.
      const patch: UpdateBusinessTransactionInput = {};
      if (transactionType !== initialForm.type) patch.type = transactionType;
      if (parsed !== (parseFloat(initialForm.amount) || 0)) patch.amount = parsed;
      if (description.trim() !== initialForm.description.trim()) {
        patch.description = description.trim() || fallbackDescription;
      }
      if ((categoryId ?? '') !== (initialForm.categoryId ?? '')) patch.categoryId = categoryId ?? '';
      if (txnDate !== initialForm.date) patch.date = txnDate;
      if (Object.keys(patch).length === 0) {
        closeForm();
        return;
      }
      request = updateTransaction(editingId, patch);
    } else {
      request = createTransaction({
        businessId: source.id,
        description: description.trim() || fallbackDescription,
        amount: parsed,
        type: transactionType,
        date: txnDate,
        categoryId,
      });
    }

    setIsSaving(true);
    request
      .then(closeForm)
      .catch((err: unknown) => {
        console.error('[Business] Save transaction failed:', err);
        Alert.alert("Couldn't save", err instanceof Error ? err.message : 'Please try again.');
      })
      .finally(() => setIsSaving(false));
  };

  const handleDeleteTransaction = () => {
    if (!editingId) return;
    const targetId = editingId;
    Alert.alert('Delete transaction?', 'This action cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          setIsSaving(true);
          deleteTransaction(targetId)
            .then(closeForm)
            .catch((err: unknown) => {
              console.error('[Business] Delete transaction failed:', err);
              Alert.alert("Couldn't delete", err instanceof Error ? err.message : 'Please try again.');
            })
            .finally(() => setIsSaving(false));
        },
      },
    ]);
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
        <StatementExportButton
          onSelectPeriod={handleExport}
          isExporting={isExporting}
          extraOptions={statementExtraOptions}
        />
      </View>

      <View className="flex-1 relative">
        <ScrollView
          className={cn('flex-1', CONTENT_COLUMN_CLASS)}
          contentContainerClassName="px-5"
          contentContainerStyle={{ paddingBottom: ACTION_BAR_HEIGHT + insets.bottom + 24 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Month switcher */}
          <View className="mt-2 flex-row items-center justify-between mb-2 px-1">
            <Text className={MICRO_LABEL}>This month</Text>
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

          {/* Summary — hairline-divided columns */}
          <View className="flex-row bg-card rounded-2xl border border-border">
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
                  pnl.net < 0 ? 'text-expense' : 'text-foreground',
                )}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {pnl.net < 0 ? '-' : ''}
                {formatCurrency(pnl.net)}
              </Text>
            </View>
          </View>

          {/* Transactions for the selected month */}
          <Text className={cn(MICRO_LABEL, 'mt-6 mb-2 px-1')}>Transactions</Text>

          {monthTransactions.length > 0 ? (
            <View className="bg-card rounded-2xl border border-border overflow-hidden">
              {monthTransactions.map((transaction, index) => {
                const isIncome = transaction.type === 'income';
                return (
                  <TouchableOpacity
                    key={transaction.id}
                    onPress={() => handleOpenEdit(transaction)}
                    activeOpacity={0.6}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${transaction.description}`}
                    className={cn(
                      'px-4 py-3.5 flex-row items-center gap-3',
                      index > 0 && 'border-t border-border',
                    )}
                  >
                    <View className="w-10 h-10 rounded-xl bg-secondary items-center justify-center">
                      <Icon
                        as={isIncome ? ArrowDownLeft : ArrowUpRight}
                        size={18}
                        className={isIncome ? 'text-success' : 'text-expense'}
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
                        <Text className="font-mono tabular-nums">{transaction.date}</Text>
                        {transaction.categoryId
                          ? ` · ${categoryLabel(transaction.categoryId)}`
                          : ''}
                      </Text>
                    </View>
                    <Text
                      className={cn(
                        'font-mono text-[14px] tabular-nums',
                        isIncome ? 'text-success' : 'text-expense',
                      )}
                    >
                      {isIncome ? '+' : '-'}
                      {formatCurrency(transaction.amount)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            <View className="bg-card rounded-2xl border border-border px-4 py-8 items-center gap-1">
              <Text className="text-[15px] font-medium text-foreground">
                No transactions in {monthLabel(pnlMonth)}
              </Text>
              <Text className="text-[13px] text-muted-foreground text-center">
                {transactions.length > 0
                  ? 'Switch months or add one below'
                  : 'Add your first transaction for this source'}
              </Text>
            </View>
          )}

          {/* Expense breakdown by category */}
          {pnlByCategoryEntries.length > 0 && (
            <>
              <Text className={cn(MICRO_LABEL, 'mt-6 mb-2 px-1')}>By category</Text>
              <View className="bg-card rounded-2xl border border-border overflow-hidden">
                {pnlByCategoryEntries.map(([cat, value], index) => (
                  <View
                    key={cat}
                    className={cn(
                      'px-4 py-3 flex-row items-center justify-between gap-3',
                      index > 0 && 'border-t border-border',
                    )}
                  >
                    <Text className="flex-1 text-[13px] text-muted-foreground" numberOfLines={1}>
                      {categoryLabel(cat)}
                    </Text>
                    <Text className="font-mono text-[14px] tabular-nums text-foreground">
                      -{formatCurrency(value)}
                    </Text>
                  </View>
                ))}
              </View>
            </>
          )}
        </ScrollView>

        {/* Pinned bottom action bar */}
        <View
          className="absolute bottom-0 left-0 right-0 bg-background border-t border-border pt-3"
          style={{ paddingBottom: insets.bottom + 12 }}
        >
          <View className={cn('px-5 flex-row gap-3', CONTENT_COLUMN_CLASS)}>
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
              <Icon as={ArrowUpRight} size={18} className="text-expense" />
              <Text className="text-[15px] font-semibold text-foreground">Expense</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Transaction Form Bottom Sheet (add + edit) */}
      <AddTransactionSheet
        isOpen={showTransactionForm}
        onClose={handleRequestClose}
        title={
          editingId
            ? 'Edit Transaction'
            : transactionType === 'income'
              ? 'Add Income'
              : 'Add Expense'
        }
      >
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView className="px-5 max-h-[80vh]" keyboardShouldPersistTaps="handled">
            {/* Type toggle (edit only — add mode is picked by the button pressed) */}
            {editingId && (
              <View className="flex-row bg-secondary rounded-full p-1 mb-4">
                {(['income', 'expense'] as const).map((type) => {
                  const isActive = transactionType === type;
                  return (
                    <TouchableOpacity
                      key={type}
                      onPress={() => handleChangeType(type)}
                      activeOpacity={0.7}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isActive }}
                      className={cn(
                        'flex-1 h-9 rounded-full items-center justify-center',
                        isActive && 'bg-card',
                      )}
                    >
                      <Text
                        className={cn(
                          'text-[14px] font-medium',
                          isActive
                            ? type === 'income'
                              ? 'text-success'
                              : 'text-expense'
                            : 'text-muted-foreground',
                        )}
                      >
                        {type === 'income' ? 'Income' : 'Expense'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* Amount display */}
            <View className="items-center justify-center py-6 rounded-2xl mb-5 bg-secondary">
              <Text className={cn(MICRO_LABEL, 'mb-2')}>Amount</Text>
              <Text
                className={cn(
                  'font-mono text-[34px] tabular-nums',
                  transactionType === 'income' ? 'text-success' : 'text-expense',
                )}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {transactionType === 'income' ? '+' : '-'}
                {formatCurrency(parseFloat(amount) || 0)}
              </Text>
            </View>

            {/* Date */}
            <View className="mb-5">
              <Text className={cn(MICRO_LABEL, 'mb-2 px-1')}>Date</Text>
              <TouchableOpacity
                onPress={() => setShowDatePicker(true)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={`Date, ${dateLabel(txnDate)}`}
                className="w-full bg-secondary rounded-xl h-11 px-4 flex-row items-center gap-2.5"
              >
                <Icon as={Calendar} size={16} className="text-muted-foreground" />
                <Text className="text-[15px] text-foreground">{dateLabel(txnDate)}</Text>
              </TouchableOpacity>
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

            {/* Submit (+ delete when editing) */}
            <View className="mt-6 mb-8 gap-3">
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
                    : editingId
                      ? 'Save Changes'
                      : transactionType === 'income'
                        ? 'Confirm Income'
                        : 'Confirm Expense'}
                </Text>
              </TouchableOpacity>
              {editingId && (
                <TouchableOpacity
                  onPress={handleDeleteTransaction}
                  disabled={isSaving}
                  activeOpacity={0.8}
                  className={cn(
                    'bg-secondary rounded-full h-12 items-center justify-center',
                    isSaving && 'opacity-50',
                  )}
                >
                  <Text className="text-[15px] text-expense font-semibold">Delete Transaction</Text>
                </TouchableOpacity>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>

        <DateTimePickerModal
          isVisible={showDatePicker}
          mode="date"
          date={parseISO(txnDate)}
          isDarkModeEnabled={isDark}
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onConfirm={(selected) => {
            setShowDatePicker(false);
            setTxnDate(formatDateFns(selected, 'yyyy-MM-dd'));
          }}
          onCancel={() => setShowDatePicker(false)}
        />
      </AddTransactionSheet>
    </SafeAreaView>
  );
}
