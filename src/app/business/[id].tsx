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
  Pencil,
} from 'lucide-react-native';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import { format as formatDateFns, isToday, isYesterday, parseISO } from 'date-fns';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AddTransactionSheet } from '@/components/AddTransactionSheet';
import { CONTENT_COLUMN_CLASS } from '@/shared/components/layout/ContentColumn';
import { Icon } from '@/shared/ui/icon';
import { MonthPickerSheet } from '@/shared/ui/month-picker-sheet';
import { monthKeyOf, shiftMonthKey } from '@/shared/utils/monthPicker';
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
  INCOME_SOURCE_TYPES,
  BUSINESS_EXPENSE_PARENT_ID,
  BUSINESS_INCOME_PARENT_ID,
} from '@/features/business';
import type {
  BusinessTransaction,
  IncomeSourceType,
  UpdateBusinessTransactionInput,
} from '@/features/business';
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
import { useTranslation } from 'react-i18next';
import i18n, { getDateLocale } from '@/i18n';

const MICRO_LABEL =
  'text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground';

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
  if (isToday(d)) return i18n.t('common.today');
  if (isYesterday(d)) return i18n.t('common.yesterday');
  return formatDateFns(d, i18n.t('common.longDateFormat'), { locale: getDateLocale() });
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

/** "October 2026" / "अक्टूबर 2026" in the UI language. */
function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return formatDateFns(new Date(y, m - 1, 1), i18n.t('hisaab.detail.monthFormat'), {
    locale: getDateLocale(),
  });
}

export default function BusinessDetailScreen() {
  const router = useRouter();
  const { t, i18n: i18nInstance } = useTranslation();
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
  const [pnlMonth, setPnlMonth] = useState(() => monthKeyOf(new Date()));
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const fetchAll = useBusinessStore((state) => state.fetchAll);
  const setSelectedBusiness = useBusinessStore((state) => state.setSelectedBusiness);
  const createTransaction = useBusinessStore((state) => state.createTransaction);
  const updateTransaction = useBusinessStore((state) => state.updateTransaction);
  const deleteTransaction = useBusinessStore((state) => state.deleteTransaction);
  const updateBusiness = useBusinessStore((state) => state.updateBusiness);
  const deleteBusiness = useBusinessStore((state) => state.deleteBusiness);
  const [showSourceSheet, setShowSourceSheet] = useState(false);
  const [sourceName, setSourceName] = useState('');
  const [sourceType, setSourceType] = useState<IncomeSourceType>('salary');
  const [isSavingSource, setIsSavingSource] = useState(false);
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
    (catId && categoryNames.get(catId)) || t('common.uncategorized');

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
      pnlMonth === monthKeyOf(new Date())
        ? undefined
        : [
            {
              key: 'selected-month',
              title: t('hisaab.detail.selectedMonth', { month: monthLabel(pnlMonth) }),
              period: monthPeriod(pnlMonth),
            },
          ],
    // The language keys the memo so the label and period follow a switch.
    [pnlMonth, t, i18nInstance.language],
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
    Alert.alert(t('common.discardChangesTitle'), t('common.unsavedEditsBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.discard'), style: 'destructive', onPress: closeForm },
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

  const openSourceSheet = useCallback(() => {
    if (!source) return;
    setSourceName(source.name);
    setSourceType(source.type);
    setShowSourceSheet(true);
  }, [source]);

  const handleSaveSource = useCallback(() => {
    if (!source) return;
    const name = sourceName.trim();
    if (!name) {
      Alert.alert(t('hisaab.nameRequiredTitle'), t('hisaab.nameRequiredBody'));
      return;
    }
    setIsSavingSource(true);
    updateBusiness(source.id, { name, type: sourceType })
      .then(() => setShowSourceSheet(false))
      .catch((error) => {
        console.error('[Business] Update source failed:', error);
        Alert.alert(t('common.couldntSave'), error instanceof Error ? error.message : String(error));
      })
      .finally(() => setIsSavingSource(false));
  }, [source, sourceName, sourceType, updateBusiness, t]);

  const handleDeleteSource = useCallback(() => {
    if (!source) return;
    Alert.alert(
      t('hisaab.deleteSourceTitle', { name: source.name }),
      t('hisaab.deleteSourceBody', { count: transactions.length }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            // Optimistic: leave the screen now; the store rolls back on failure.
            setShowSourceSheet(false);
            router.back();
            deleteBusiness(source.id).catch((error) => {
              console.error('[Business] Delete source failed:', error);
              Alert.alert(t('common.couldntDelete'), error instanceof Error ? error.message : String(error));
            });
          },
        },
      ]
    );
  }, [source, transactions.length, deleteBusiness, router, t]);

  if (isLoading && !source) {
    return (
      <View className="flex-1 items-center justify-center bg-background gap-3">
        <ActivityIndicator size="small" color={colors['muted-foreground']} />
        <Text className="font-sans text-[13px] text-muted-foreground">{t('hisaab.detail.loading')}</Text>
      </View>
    );
  }

  if (!source) {
    return (
      <View className="flex-1 items-center justify-center bg-background px-6">
        {error ? (
          <>
            <Text className="text-[15px] font-sans-medium text-foreground">
              {t('hisaab.detail.loadFailed')}
            </Text>
            <Text className="font-sans text-[13px] text-muted-foreground text-center mt-1 mb-4">
              {error}
            </Text>
            <TouchableOpacity
              onPress={() => fetchAll()}
              activeOpacity={0.8}
              className="px-5 h-10 md:h-11 items-center justify-center bg-primary rounded-full"
            >
              <Text className="text-sm font-sans-semibold text-primary-foreground">{t('common.retry')}</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text className="text-[15px] font-sans-medium text-foreground mb-4">
              {t('hisaab.detail.notFound')}
            </Text>
            <TouchableOpacity
              onPress={() => router.back()}
              activeOpacity={0.8}
              className="px-5 h-10 md:h-11 items-center justify-center bg-secondary rounded-full"
            >
              <Text className="text-sm font-sans-semibold text-foreground">{t('common.goBack')}</Text>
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
    const fallbackDescription =
      transactionType === 'income' ? t('common.income') : t('common.expense');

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
        Alert.alert(
          t('common.couldntSave'),
          err instanceof Error ? err.message : t('common.pleaseTryAgain'),
        );
      })
      .finally(() => setIsSaving(false));
  };

  const handleDeleteTransaction = () => {
    if (!editingId) return;
    const targetId = editingId;
    Alert.alert(t('hisaab.detail.deleteTitle'), t('common.cannotUndo'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          setIsSaving(true);
          deleteTransaction(targetId)
            .then(closeForm)
            .catch((err: unknown) => {
              console.error('[Business] Delete transaction failed:', err);
              Alert.alert(
                t('common.couldntDelete'),
                err instanceof Error ? err.message : t('common.pleaseTryAgain'),
              );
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
          accessibilityLabel={t('common.goBack')}
          className="w-10 h-10 md:w-11 md:h-11 rounded-full items-center justify-center"
        >
          <Icon as={ArrowLeft} size={22} className="text-foreground" />
        </TouchableOpacity>
        <View className="flex-1 px-1">
          <Text className="text-[17px] font-sans-semibold text-foreground" numberOfLines={1}>
            {source.name}
          </Text>
          <Text className="font-sans text-[12px] text-muted-foreground" numberOfLines={1}>
            {getTypeLabel(source.type)}
          </Text>
        </View>
        <StatementExportButton
          onSelectPeriod={handleExport}
          isExporting={isExporting}
          extraOptions={statementExtraOptions}
        />
        <TouchableOpacity
          onPress={openSourceSheet}
          activeOpacity={0.6}
          accessibilityRole="button"
          accessibilityLabel={t('common.editItemA11y', { name: source.name })}
          className="w-10 h-10 md:w-11 md:h-11 rounded-full items-center justify-center"
        >
          <Icon as={Pencil} size={18} className="text-muted-foreground" />
        </TouchableOpacity>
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
            <Text className={MICRO_LABEL}>{t('hisaab.detail.thisMonth')}</Text>
            <View className="flex-row items-center">
              <TouchableOpacity
                onPress={() => setPnlMonth((m) => shiftMonthKey(m, -1))}
                activeOpacity={0.6}
                accessibilityLabel={t('common.previousMonth')}
                className="w-8 h-8 md:w-11 md:h-11 rounded-full items-center justify-center"
              >
                <Icon as={ChevronLeft} size={16} className="text-muted-foreground" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setMonthPickerOpen(true)}
                activeOpacity={0.6}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`${t('common.monthPicker.title')}, ${monthLabel(pnlMonth)}`}
                className="h-8 md:h-11 px-3 rounded-full bg-secondary items-center justify-center"
              >
                <Text className="font-mono text-[12px] tabular-nums text-foreground">
                  {monthLabel(pnlMonth)}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setPnlMonth((m) => shiftMonthKey(m, 1))}
                activeOpacity={0.6}
                accessibilityLabel={t('common.nextMonth')}
                className="w-8 h-8 md:w-11 md:h-11 rounded-full items-center justify-center"
              >
                <Icon as={ChevronRight} size={16} className="text-muted-foreground" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Summary — hairline-divided columns */}
          <View className="flex-row bg-card rounded-2xl border border-border">
            <View className="flex-1 px-3 py-3">
              <Text className={cn(MICRO_LABEL, 'mb-1')}>{t('common.income')}</Text>
              <Text
                className="font-mono text-[14px] tabular-nums text-success"
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                +{formatCurrency(pnl.income)}
              </Text>
            </View>
            <View className="flex-1 px-3 py-3 border-l border-border">
              <Text className={cn(MICRO_LABEL, 'mb-1')}>{t('common.spent')}</Text>
              <Text
                className="font-mono text-[14px] tabular-nums text-foreground"
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                -{formatCurrency(pnl.expenses)}
              </Text>
            </View>
            <View className="flex-1 px-3 py-3 border-l border-border">
              <Text className={cn(MICRO_LABEL, 'mb-1')}>{t('common.net')}</Text>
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
          <Text className={cn(MICRO_LABEL, 'mt-6 mb-2 px-1')}>{t('hisaab.detail.transactions')}</Text>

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
                    accessibilityLabel={t('common.editItemA11y', { name: transaction.description })}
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
                        className="text-[15px] font-sans-medium text-foreground"
                        numberOfLines={1}
                      >
                        {transaction.description}
                      </Text>
                      <Text className="font-sans text-[13px] text-muted-foreground mt-0.5" numberOfLines={1}>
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
              <Text className="text-[15px] font-sans-medium text-foreground">
                {t('hisaab.detail.emptyMonth', { month: monthLabel(pnlMonth) })}
              </Text>
              <Text className="font-sans text-[13px] text-muted-foreground text-center">
                {transactions.length > 0
                  ? t('hisaab.detail.emptySwitch')
                  : t('hisaab.detail.emptyFirst')}
              </Text>
            </View>
          )}

          {/* Expense breakdown by category */}
          {pnlByCategoryEntries.length > 0 && (
            <>
              <Text className={cn(MICRO_LABEL, 'mt-6 mb-2 px-1')}>{t('hisaab.detail.byCategory')}</Text>
              <View className="bg-card rounded-2xl border border-border overflow-hidden">
                {pnlByCategoryEntries.map(([cat, value], index) => (
                  <View
                    key={cat}
                    className={cn(
                      'px-4 py-3 flex-row items-center justify-between gap-3',
                      index > 0 && 'border-t border-border',
                    )}
                  >
                    <Text className="font-sans flex-1 text-[13px] text-muted-foreground" numberOfLines={1}>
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
              <Text className="text-[15px] font-sans-semibold text-foreground">{t('common.income')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handleOpenForm('expense')}
              activeOpacity={0.7}
              className="flex-1 flex-row items-center justify-center gap-2 h-12 rounded-full bg-secondary"
            >
              <Icon as={ArrowUpRight} size={18} className="text-expense" />
              <Text className="text-[15px] font-sans-semibold text-foreground">{t('common.expense')}</Text>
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
            ? t('hisaab.detail.editTransaction')
            : transactionType === 'income'
              ? t('hisaab.detail.addIncome')
              : t('hisaab.detail.addExpense')
        }
      >
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View className="px-5">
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
                        'flex-1 h-9 md:h-11 rounded-full items-center justify-center',
                        isActive && 'bg-card',
                      )}
                    >
                      <Text
                        className={cn(
                          'text-[14px] font-sans-medium',
                          isActive
                            ? type === 'income'
                              ? 'text-success'
                              : 'text-expense'
                            : 'text-muted-foreground',
                        )}
                      >
                        {type === 'income' ? t('common.income') : t('common.expense')}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* Amount display */}
            <View className="items-center justify-center py-3 rounded-2xl mb-3 bg-secondary">
              <Text className={cn(MICRO_LABEL, 'mb-1')}>{t('common.amount')}</Text>
              <Text
                className={cn(
                  'font-mono text-[30px] tabular-nums',
                  transactionType === 'income' ? 'text-success' : 'text-expense',
                )}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {transactionType === 'income' ? '+' : '-'}
                {formatCurrency(parseFloat(amount) || 0)}
              </Text>
            </View>

            {/* Date (the calendar icon labels it; keeps the sheet one screen tall) */}
            <View className="mb-3">
              <TouchableOpacity
                onPress={() => setShowDatePicker(true)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={t('common.dateA11y', { date: dateLabel(txnDate) })}
                className="w-full bg-secondary rounded-xl h-11 px-4 flex-row items-center gap-2.5"
              >
                <Icon as={Calendar} size={16} className="text-muted-foreground" />
                <Text className="font-sans text-[15px] text-foreground">{dateLabel(txnDate)}</Text>
              </TouchableOpacity>
            </View>

            {/* Description input */}
            <View className="mb-3">
              <TextInput
                accessibilityLabel={t('hisaab.detail.descriptionOptional')}
                placeholder={t('hisaab.detail.descriptionPlaceholder')}
                placeholderClassName="text-muted-foreground"
                value={description}
                onChangeText={setDescription}
                className="font-sans w-full bg-secondary rounded-xl h-11 px-4 text-[15px] text-foreground"
              />
            </View>

            {/* Category chips: one swipeable row */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mb-1 -mx-5"
              contentContainerClassName="gap-2 px-5"
              keyboardShouldPersistTaps="handled"
              accessibilityLabel={t('common.category')}
            >
                {availableCategories.map((cat) => {
                  const isSelected = categoryId === cat.id;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      onPress={() => setCategoryId((prev) => (prev === cat.id ? undefined : cat.id))}
                      activeOpacity={0.7}
                      className={cn(
                        'rounded-full px-3 h-9 md:h-11 items-center justify-center',
                        isSelected ? 'bg-primary' : 'bg-secondary',
                      )}
                    >
                      <Text
                        className={cn(
                          'text-[14px] font-sans-medium',
                          isSelected ? 'text-primary-foreground' : 'text-foreground',
                        )}
                      >
                        {cat.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
            </ScrollView>

            {/* Numeric Keypad */}
            <NumericKeypad value={amount} onChange={setAmount} compact />

            {/* Submit, with delete beside it when editing */}
            <View className="flex-row gap-2 mt-2 mb-2">
              {editingId && (
                <TouchableOpacity
                  onPress={handleDeleteTransaction}
                  disabled={isSaving}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  className={cn(
                    'flex-1 px-3 bg-secondary rounded-full h-12 items-center justify-center',
                    isSaving && 'opacity-50',
                  )}
                >
                  <Text className="text-[15px] text-expense font-sans-semibold" numberOfLines={1}>
                    {t('hisaab.detail.deleteTransaction')}
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={handleSubmitTransaction}
                disabled={isSubmitDisabled}
                activeOpacity={0.8}
                accessibilityRole="button"
                className={cn(
                  'flex-1 px-3 bg-primary rounded-full h-12 items-center justify-center',
                  isSubmitDisabled && 'opacity-50',
                )}
              >
                <Text className="text-[15px] text-primary-foreground font-sans-semibold">
                  {isSaving
                    ? t('common.saving')
                    : editingId
                      ? t('common.saveChanges')
                      : transactionType === 'income'
                        ? t('hisaab.detail.confirmIncome')
                        : t('hisaab.detail.confirmExpense')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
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

      <MonthPickerSheet
        visible={monthPickerOpen}
        value={pnlMonth}
        onSelect={setPnlMonth}
        onClose={() => setMonthPickerOpen(false)}
      />

      {/* Edit source */}
      <AddTransactionSheet
        isOpen={showSourceSheet}
        onClose={() => setShowSourceSheet(false)}
        title={t('hisaab.editSource')}
      >
        <View className="px-5 gap-4">
          <View>
            <Text className="text-sm text-muted-foreground mb-2 font-sans-medium">{t('common.name')}</Text>
            <TextInput
              value={sourceName}
              onChangeText={setSourceName}
              placeholder={t('hisaab.namePlaceholder')}
              placeholderClassName="text-muted-foreground"
              className="w-full bg-secondary text-foreground rounded-xl px-4 py-3.5 border-0 font-sans-medium"
            />
          </View>
          <View>
            <Text className="text-sm text-muted-foreground mb-2 font-sans-medium">{t('common.type')}</Text>
            <View className="flex-row flex-wrap gap-2">
              {INCOME_SOURCE_TYPES.map((type) => (
                <TouchableOpacity
                  key={type}
                  onPress={() => setSourceType(type)}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityState={{ selected: sourceType === type }}
                  className={cn(
                    'px-4 py-2.5 md:min-h-11 md:justify-center rounded-xl border',
                    sourceType === type ? 'bg-primary border-primary' : 'bg-secondary border-transparent'
                  )}
                >
                  <Text
                    className={cn(
                      'font-sans-medium text-sm',
                      sourceType === type ? 'text-primary-foreground' : 'text-foreground'
                    )}
                  >
                    {getTypeLabel(type)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View className="flex-row gap-2 mt-2 mb-2">
            <TouchableOpacity
              onPress={handleDeleteSource}
              disabled={isSavingSource}
              activeOpacity={0.8}
              accessibilityRole="button"
              className="flex-1 px-3 h-12 rounded-full bg-secondary items-center justify-center"
            >
              <Text className="text-[15px] font-sans-semibold text-expense" numberOfLines={1}>
                {t('hisaab.deleteSource')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleSaveSource}
              disabled={isSavingSource}
              activeOpacity={0.8}
              accessibilityRole="button"
              className={cn(
                'flex-1 px-3 h-12 rounded-full bg-primary items-center justify-center',
                isSavingSource && 'opacity-50'
              )}
            >
              <Text className="text-[15px] font-sans-semibold text-primary-foreground">
                {isSavingSource ? t('common.saving') : t('common.save')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </AddTransactionSheet>
    </SafeAreaView>
  );
}
