import { useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  ActivityIndicator,
  Linking,
  Platform,
  ActionSheetIOS,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import { format as formatDateFns, isToday, isYesterday, parseISO } from 'date-fns';
import {
  ArrowLeft,
  ArrowUpRight,
  ArrowDownLeft,
  Cable,
  Calendar,
  StickyNote,
  Phone,
  Pencil,
  BellRing,
  type LucideIcon,
} from 'lucide-react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AddTransactionSheet } from '@/components/AddTransactionSheet';
import { CONTENT_COLUMN_CLASS } from '@/shared/components/layout/ContentColumn';
import { PeriodBar } from '@/shared/ui/period-bar';
import { useHorizontalSwipe } from '@/shared/hooks/useHorizontalSwipe';
import { monthKeyOf } from '@/shared/utils/monthPicker';
import { canShiftPeriod, inPeriod, shiftPeriod, type Period } from '@/shared/utils/period';
import { format as formatPeriodDate } from 'date-fns';
import { getDateLocale as periodLocale } from '@/i18n';
import { Icon } from '@/shared/ui/icon';
import { NumericKeypad } from '@/components/NumericKeypad';
import { cn } from '@/shared/utils';
import { getColors } from '@/shared/theme';
import { useTheme } from '@/providers/ThemeProvider';
import { useCurrency } from '@/features/settings';
import { useTranslation } from 'react-i18next';
import i18n, { getDateLocale } from '@/i18n';
import {
  usePeopleStore,
  useInterestSummary,
  InterestNotice,
  computeNetBalance,
  buildReminderMessage,
  buildWhatsAppUrl,
  buildSmsUrl,
  type UpdatePersonTransactionInput,
} from '@/features/people';
import type { PersonTransaction } from '@/types';
// Deep import: the statement module pulls in expo-print/expo-sharing, so it
// stays out of the people barrel.
import { KhataExportButton } from '@/features/people/statement';

// Stable fallback: a fresh `[]` per selector call is a new snapshot every
// read, which React flags ("getSnapshot should be cached") and can loop.
const NO_TRANSACTIONS: PersonTransaction[] = [];

type EntryType = 'credit' | 'debit';

/** Entry sheet fields; `date` is a yyyy-MM-dd day key. */
interface EntryForm {
  type: EntryType;
  amount: string;
  description: string;
  date: string;
}

function todayKey(): string {
  return formatDateFns(new Date(), 'yyyy-MM-dd');
}

function entryDateLabel(key: string): string {
  const date = parseISO(key);
  if (isToday(date)) return i18n.t('common.today');
  if (isYesterday(date)) return i18n.t('common.yesterday');
  return formatDateFns(date, i18n.t('common.longDateFormat'), { locale: getDateLocale() });
}

function formsEqual(a: EntryForm, b: EntryForm): boolean {
  return (
    a.type === b.type &&
    (parseFloat(a.amount) || 0) === (parseFloat(b.amount) || 0) &&
    a.description.trim() === b.description.trim() &&
    a.date === b.date
  );
}

function fallbackDescription(type: EntryType): string {
  return type === 'credit'
    ? i18n.t('people.detail.paymentReceived')
    : i18n.t('people.detail.paymentSent');
}

export default function PersonDetailScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { isDark } = useTheme();
  const colors = getColors(isDark);
  // Explicit input colours (NativeWind's scheme can disagree with the app
  // theme — two theme sources of truth).
  const inputColors = useMemo(
    () => ({
      style: { color: colors.foreground },
      placeholderTextColor: colors['muted-foreground'],
      cursorColor: colors.primary,
      selectionColor: colors.primary,
    }),
    [colors]
  );
  const { id } = useLocalSearchParams<{ id: string }>();

  const person = usePeopleStore(
    useCallback(
      (state) => state.people.find((p) => p.id === id) ?? null,
      [id]
    )
  );
  const isLoading = usePeopleStore((state) => state.isLoading);
  const error = usePeopleStore((state) => state.error);
  const isLoadingTransactions = usePeopleStore(
    (state) => state.isLoadingTransactions
  );
  const fetchPerson = usePeopleStore((state) => state.fetchPerson);
  const fetchTransactions = usePeopleStore((state) => state.fetchTransactions);
  const createPersonTransaction = usePeopleStore(
    (state) => state.createPersonTransaction
  );
  const updatePersonTransaction = usePeopleStore(
    (state) => state.updatePersonTransaction
  );
  const deletePersonTransaction = usePeopleStore(
    (state) => state.deletePersonTransaction
  );
  const recomputeInterest = usePeopleStore((state) => state.recomputeInterest);
  const updatePerson = usePeopleStore((state) => state.updatePerson);
  const deletePerson = usePeopleStore((state) => state.deletePerson);

  const transactions = usePeopleStore(
    useCallback(
      (state) => (id ? state.personTransactions[id] ?? NO_TRANSACTIONS : NO_TRANSACTIONS),
      [id]
    )
  );
  // Whether this person's ledger has been loaded at least once (an empty
  // ledger is still "loaded" and means a genuine 0 balance).
  const isLedgerLoaded = usePeopleStore(
    useCallback((state) => !!id && id in state.personTransactions, [id])
  );
  const interest = useInterestSummary(id);

  const [showTransactionForm, setShowTransactionForm] = useState(false);
  const [period, setPeriod] = useState<Period>(() => ({ mode: 'all', month: monthKeyOf(new Date()) }));
  const [transactionType, setTransactionType] = useState<EntryType>('credit');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [entryDate, setEntryDate] = useState(todayKey);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showNoteInput, setShowNoteInput] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  /** Entry being edited; null means the sheet is adding a new one. */
  const [editingId, setEditingId] = useState<string | null>(null);
  /** Fields as loaded into the edit sheet, for the dirty check and patch. */
  const [initialForm, setInitialForm] = useState<EntryForm | null>(null);
  const [isAccruing, setIsAccruing] = useState(false);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  // Height of the pinned bottom bar, so the list can scroll clear of it.
  const [bottomBarHeight, setBottomBarHeight] = useState(0);

  // Edit-person sheet
  const [showEditSheet, setShowEditSheet] = useState(false);
  const [editName, setEditName] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRate, setEditRate] = useState('');
  const [isSavingPerson, setIsSavingPerson] = useState(false);

  useEffect(() => {
    if (id) {
      setIsDetailLoading(true);
      // fetchPerson does not toggle store isLoading, so track detail load
      // locally (API mode: direct entry to this screen needs this gate).
      Promise.all([
        fetchPerson(id).catch(() => undefined),
        fetchTransactions(id).catch(() => undefined),
      ]).finally(() => setIsDetailLoading(false));
    }
  }, [id, fetchPerson, fetchTransactions]);

  const { format } = useCurrency();
  const formatCurrency = (value: number) => format(Math.abs(value));

  // Chips fill the note with text in the current language (it is stored as typed).
  const quickNotes = useMemo(
    () => [
      t('people.quickNotes.payment'),
      t('people.quickNotes.loan'),
      t('people.quickNotes.refund'),
      t('people.quickNotes.gift'),
      t('people.quickNotes.sharedExpense'),
      t('people.quickNotes.services'),
    ],
    [t]
  );

  // History in the selected period, plus what moved in it and the balance at its end.
  const periodEntries = useMemo(
    () => (period.mode === 'all' ? transactions : transactions.filter((tx) => inPeriod(tx.date, period))),
    [transactions, period],
  );
  const periodSummary = useMemo(() => {
    if (period.mode === 'all') return null;
    const end = period.mode === 'year' ? period.month.slice(0, 4) : period.month;
    let gave = 0;
    let got = 0;
    for (const tx of periodEntries) {
      if (tx.type === 'credit') got += tx.amount;
      else gave += tx.amount;
    }
    const closing = computeNetBalance(transactions.filter((tx) => tx.date.slice(0, end.length) <= end));
    return { gave, got, closing };
  }, [period, periodEntries, transactions]);
  const periodLabel =
    period.mode === 'month'
      ? formatPeriodDate(new Date(Number(period.month.slice(0, 4)), Number(period.month.slice(5, 7)) - 1, 1), 'MMMM yyyy', { locale: periodLocale() })
      : period.mode === 'year'
        ? period.month.slice(0, 4)
        : t('common.period.allTime');
  const swipe = useHorizontalSwipe(
    () => setPeriod((p) => (canShiftPeriod(p, -1) ? shiftPeriod(p, -1) : p)),
    () => setPeriod((p) => (canShiftPeriod(p, 1) ? shiftPeriod(p, 1) : p)),
    period.mode !== 'all',
  );

  // Net balance, positive = they owe you. Derived from the loaded ledger (the
  // same sum the DB trigger keeps, in the app's sign) so it is right the
  // moment an entry is added optimistically and never trusts a stale
  // people.balance; falls back to person.balance until the ledger arrives.
  const currentBalance = useMemo(
    () =>
      isLedgerLoaded ? computeNetBalance(transactions) : person?.balance ?? 0,
    [isLedgerLoaded, transactions, person?.balance]
  );

  const handleCall = useCallback(async () => {
    const phone = person?.phone?.trim();
    if (!phone) return;
    // Dialers accept digits, +, *, #; strip spaces/dashes/brackets.
    const dialable = phone.replace(/[^\d+*#,;]/g, '');
    if (!/\d/.test(dialable)) {
      Alert.alert(t('people.detail.callFailedTitle'), t('people.detail.notAPhone', { phone }));
      return;
    }
    const url = `tel:${dialable}`;
    try {
      // No canOpenURL gate: it reports false for tel: unless the scheme is
      // declared (iOS LSApplicationQueriesSchemes / Android 11 <queries>),
      // even when a dialer exists. openURL rejects if nothing can handle it.
      await Linking.openURL(url);
    } catch (error) {
      console.error('[People] Call failed:', error);
      Alert.alert(t('people.detail.callFailedTitle'), t('people.detail.cannotDial', { phone }));
    }
  }, [person?.phone, t]);

  /** Open a reminder deep link; no canOpenURL gate (false negatives). */
  const openReminderUrl = useCallback(
    async (url: string | null, channel: 'WhatsApp' | 'SMS') => {
      const phone = person?.phone?.trim() ?? '';
      if (!url) {
        Alert.alert(
          t('people.detail.openFailedTitle', { channel }),
          t('people.detail.notAPhone', { phone })
        );
        return;
      }
      try {
        await Linking.openURL(url);
      } catch (error) {
        console.error(`[People] ${channel} reminder failed:`, error);
        Alert.alert(
          t('people.detail.openFailedTitle', { channel }),
          channel === 'WhatsApp'
            ? t('people.detail.whatsappFailed')
            : t('people.detail.smsFailed')
        );
      }
    },
    [person?.phone, t]
  );

  const handleRemind = useCallback(() => {
    const phone = person?.phone?.trim();
    if (!person || !phone) return;
    const message = buildReminderMessage(person.name, currentBalance, (value) =>
      format(Math.abs(value))
    );
    const sendWhatsApp = () => openReminderUrl(buildWhatsAppUrl(phone, message), 'WhatsApp');
    const sendSms = () =>
      openReminderUrl(
        buildSmsUrl(phone, message, Platform.select({ ios: 'ios', default: 'android' })),
        'SMS'
      );

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: t('people.detail.remindTitle', { name: person.name }),
          options: [
            t('people.detail.call'),
            t('people.detail.whatsapp'),
            t('people.detail.sms'),
            t('common.cancel'),
          ],
          cancelButtonIndex: 3,
        },
        (index) => {
          if (index === 0) handleCall();
          else if (index === 1) sendWhatsApp();
          else if (index === 2) sendSms();
        }
      );
      return;
    }
    Alert.alert(t('people.detail.remindTitle', { name: person.name }), message, [
      { text: t('people.detail.whatsapp'), onPress: sendWhatsApp },
      { text: t('people.detail.sms'), onPress: sendSms },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  }, [person, currentBalance, format, openReminderUrl, handleCall, t]);

  const handleOpenEdit = useCallback(() => {
    if (!person) return;
    setEditName(person.name);
    setEditNote(person.note ?? '');
    setEditPhone(person.phone ?? '');
    setEditRate(person.interestRate != null ? String(person.interestRate) : '');
    setShowEditSheet(true);
  }, [person]);

  const handleSavePerson = useCallback(() => {
    if (!id) return;
    const name = editName.trim();
    if (!name) {
      Alert.alert(t('people.nameRequiredTitle'), t('people.nameRequiredEditBody'));
      return;
    }
    let interestRate: number | null = null;
    if (editRate.trim()) {
      const parsed = Number(editRate.trim());
      if (Number.isNaN(parsed) || parsed < 0 || parsed > 100) {
        Alert.alert(t('people.invalidRateTitle'), t('people.invalidRateBody'));
        return;
      }
      interestRate = parsed;
    }

    setIsSavingPerson(true);
    updatePerson(id, {
      name,
      note: editNote.trim() || null,
      phone: editPhone.trim() || null,
      interestRate,
    })
      .then(() => {
        setShowEditSheet(false);
      })
      .catch((error) => {
        console.error('[People] Update person failed:', error);
        Alert.alert(
          t('common.error'),
          error instanceof Error ? error.message : t('people.saveFailed')
        );
      })
      .finally(() => setIsSavingPerson(false));
  }, [id, editName, editNote, editPhone, editRate, updatePerson, t]);

  const handleDeletePerson = useCallback(() => {
    if (!id || !person) return;
    Alert.alert(
      t('people.detail.deletePersonTitle', { name: person.name }),
      t('people.detail.deletePersonBody', { count: transactions.length }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            // Optimistic: leave the screen now; the store rolls back on failure.
            setShowEditSheet(false);
            router.back();
            deletePerson(id).catch((error) => {
              console.error('[People] Delete person failed:', error);
              Alert.alert(
                t('common.couldntDelete'),
                error instanceof Error ? error.message : String(error)
              );
            });
          },
        },
      ]
    );
  }, [id, person, transactions.length, deletePerson, router, t]);

  const openForm = useCallback((form: EntryForm, txnId: string | null) => {
    setTransactionType(form.type);
    setAmount(form.amount);
    setDescription(form.description);
    setEntryDate(form.date);
    setShowNoteInput(false);
    setShowDatePicker(false);
    setEditingId(txnId);
    setInitialForm(txnId ? form : null);
    setShowTransactionForm(true);
  }, []);

  const handleOpenForm = useCallback(
    (type: EntryType) => {
      openForm({ type, amount: '', description: '', date: todayKey() }, null);
    },
    [openForm]
  );

  const handleOpenEntry = useCallback(
    (txn: PersonTransaction) => {
      openForm(
        {
          type: txn.type,
          amount: String(txn.amount),
          description: txn.description,
          date: txn.date.slice(0, 10),
        },
        txn.id
      );
    },
    [openForm]
  );

  const closeForm = useCallback(() => {
    setShowTransactionForm(false);
    setShowDatePicker(false);
    setEditingId(null);
    setInitialForm(null);
  }, []);

  // Edit mode only: confirm before dropping fields changed from what loaded.
  const isDirty =
    initialForm !== null &&
    !formsEqual(initialForm, {
      type: transactionType,
      amount,
      description,
      date: entryDate,
    });

  const handleRequestClose = useCallback(() => {
    if (isSubmitting) return;
    if (!isDirty) {
      closeForm();
      return;
    }
    Alert.alert(t('common.discardChangesTitle'), t('common.unsavedEditsBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.discard'), style: 'destructive', onPress: closeForm },
    ]);
  }, [isDirty, isSubmitting, closeForm, t]);

  const handleSubmitTransaction = useCallback(() => {
    if (!id || !person) return;
    const value = parseFloat(amount);
    if (!value || value <= 0) return;

    let request: Promise<unknown>;
    if (editingId && initialForm) {
      // Send only what changed (category is never sent, so interest entries
      // stay interest; an untouched date keeps its time of day).
      const patch: UpdatePersonTransactionInput = {};
      if (transactionType !== initialForm.type) patch.type = transactionType;
      if (value !== (parseFloat(initialForm.amount) || 0)) patch.amount = value;
      if (description.trim() !== initialForm.description.trim()) {
        patch.description = description.trim() || fallbackDescription(transactionType);
      }
      if (entryDate !== initialForm.date) patch.date = entryDate;
      if (Object.keys(patch).length === 0) {
        closeForm();
        return;
      }
      request = updatePersonTransaction(id, editingId, patch);
    } else {
      request = createPersonTransaction({
        personId: id,
        description: description.trim() || fallbackDescription(transactionType),
        amount: value,
        type: transactionType,
        // Today keeps the exact moment; a back-dated entry is that day.
        date: entryDate === todayKey() ? new Date().toISOString() : entryDate,
      });
    }

    setIsSubmitting(true);
    request
      .then(closeForm)
      .catch((error: unknown) => {
        console.error('[People] Save transaction failed:', error);
        Alert.alert(
          t('common.couldntSave'),
          error instanceof Error ? error.message : t('common.pleaseTryAgain')
        );
      })
      .finally(() => setIsSubmitting(false));
  }, [
    id,
    person,
    amount,
    description,
    entryDate,
    transactionType,
    editingId,
    initialForm,
    closeForm,
    createPersonTransaction,
    updatePersonTransaction,
    t,
  ]);

  const handleDeleteTransaction = useCallback(() => {
    if (!id || !editingId) return;
    const targetId = editingId;
    Alert.alert(t('people.detail.deleteEntryTitle'), t('common.cannotUndo'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          setIsSubmitting(true);
          deletePersonTransaction(id, targetId)
            .then(closeForm)
            .catch((error: unknown) => {
              console.error('[People] Delete transaction failed:', error);
              Alert.alert(
                t('common.couldntDelete'),
                error instanceof Error ? error.message : t('common.pleaseTryAgain')
              );
            })
            .finally(() => setIsSubmitting(false));
        },
      },
    ]);
  }, [id, editingId, closeForm, deletePersonTransaction, t]);

  const handleAccrueInterest = useCallback(() => {
    if (!id) return;

    setIsAccruing(true);
    recomputeInterest(id)
      .catch((error) => {
        if (error instanceof InterestNotice) {
          console.warn('[People] Interest not accrued:', error.message);
          Alert.alert(t('people.detail.monthlyInterest'), error.message);
          return;
        }
        console.error('[People] Interest accrual failed:', error);
        Alert.alert(
          t('common.error'),
          error instanceof Error ? error.message : t('people.detail.accrueFailed')
        );
      })
      .finally(() => setIsAccruing(false));
  }, [id, recomputeInterest, t]);


  if ((isLoading || isDetailLoading) && !person) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator size="small" color={colors['muted-foreground']} />
      </SafeAreaView>
    );
  }

  if (!person) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background px-6">
        {error ? (
          <>
            <Text className="text-[15px] font-sans-medium text-foreground">
              {t('people.detail.loadFailed')}
            </Text>
            <Text className="font-sans text-[13px] text-muted-foreground text-center mt-1 mb-5">
              {error}
            </Text>
            <TouchableOpacity
              onPress={() => {
                if (id) {
                  fetchPerson(id);
                  fetchTransactions(id);
                }
              }}
              activeOpacity={0.7}
              className="px-5 h-10 md:h-11 rounded-full bg-primary items-center justify-center"
            >
              <Text className="text-[14px] font-sans-semibold text-primary-foreground">
                {t('common.retry')}
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text className="text-[15px] font-sans-medium text-foreground mb-5">
              {t('people.detail.notFound')}
            </Text>
            <TouchableOpacity
              onPress={() => router.back()}
              activeOpacity={0.7}
              className="px-5 h-10 md:h-11 rounded-full bg-secondary items-center justify-center"
            >
              <Text className="text-[14px] font-sans-medium text-foreground">{t('common.goBack')}</Text>
            </TouchableOpacity>
          </>
        )}
      </SafeAreaView>
    );
  }

  const isAmountValid = !!amount && parseFloat(amount) > 0;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      {/* Header */}
      <View className={cn("px-4 pt-2 pb-3 flex-row items-center gap-2 bg-background", CONTENT_COLUMN_CLASS)}>
        <TouchableOpacity
          onPress={() => router.back()}
          activeOpacity={0.6}
          accessibilityRole="button"
          accessibilityLabel={t('common.goBack')}
          className="w-10 h-10 md:w-11 md:h-11 -ml-2 rounded-full items-center justify-center"
        >
          <Icon as={ArrowLeft} size={22} className="text-foreground" />
        </TouchableOpacity>
        <View className="flex-1">
          <Text className="text-[17px] font-sans-semibold text-foreground" numberOfLines={1}>
            {person.name}
          </Text>
          {person.note ? (
            <Text className="font-sans text-[13px] text-muted-foreground" numberOfLines={1}>
              {person.note}
            </Text>
          ) : null}
        </View>
        <KhataExportButton
          person={person}
          transactions={transactions}
          formatCurrency={format}
        />
        <TouchableOpacity
          onPress={handleOpenEdit}
          activeOpacity={0.6}
          accessibilityRole="button"
          accessibilityLabel={t('common.editItemA11y', { name: person.name })}
          className="w-10 h-10 md:w-11 md:h-11 -mr-2 rounded-full items-center justify-center"
        >
          <Icon as={Pencil} size={18} className="text-muted-foreground" />
        </TouchableOpacity>
      </View>

      <View className="flex-1 relative" {...swipe}>
        <ScrollView
          className={`flex-1 ${CONTENT_COLUMN_CLASS}`}
          contentContainerClassName="px-5"
          contentContainerStyle={{ paddingBottom: bottomBarHeight + 24 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Interest summary card (shows when a rate is set) */}
          {interest.rate != null && (
            <View className="mt-2 bg-card rounded-2xl border border-border p-4">
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-2">
                  <Icon as={Cable} size={14} className="text-muted-foreground" />
                  <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    {t('people.detail.monthlyInterest')}
                  </Text>
                </View>
                <Text className="font-mono text-[13px] tabular-nums text-muted-foreground">
                  {t('people.ratePerMonth', { rate: interest.rate })}
                </Text>
              </View>

              <View className="flex-row items-baseline justify-between mt-3">
                <Text className="font-sans text-[13px] text-muted-foreground">{t('people.detail.accrued')}</Text>
                <Text
                  className={cn(
                    'font-mono text-[20px] tabular-nums',
                    interest.accrued > 0
                      ? 'text-success'
                      : interest.accrued < 0
                        ? 'text-expense'
                        : 'text-foreground'
                  )}
                >
                  {interest.accrued > 0 ? '+' : ''}
                  {formatCurrency(interest.accrued)}
                </Text>
              </View>

              {currentBalance !== 0 ? (
                <TouchableOpacity
                  onPress={handleAccrueInterest}
                  disabled={isAccruing}
                  activeOpacity={0.7}
                  className={cn(
                    'mt-4 h-10 md:h-11 rounded-full bg-secondary items-center justify-center',
                    isAccruing && 'opacity-50'
                  )}
                >
                  <Text className="text-[14px] font-sans-medium text-foreground">
                    {isAccruing ? t('people.detail.accruing') : t('people.detail.accrue')}
                  </Text>
                </TouchableOpacity>
              ) : (
                <Text className="font-sans text-[13px] text-muted-foreground mt-3">
                  {t('people.detail.settledNoInterest')}
                </Text>
              )}
            </View>
          )}

          <PeriodBar period={period} onChange={setPeriod} label={periodLabel} className="mt-4" />

          {periodSummary ? (
            <View className="mt-3 flex-row bg-card rounded-2xl border border-border">
              {[
                [t('people.detail.youGave'), periodSummary.gave, 'text-expense'],
                [t('people.detail.youGot'), periodSummary.got, 'text-success'],
              ].map(([label, value, color], i) => (
                <View key={String(label)} className={cn('flex-1 px-3 py-3', i > 0 && 'border-l border-border')}>
                  <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground mb-1">{label}</Text>
                  <Text className={cn('font-mono text-[14px] tabular-nums', color as string)} numberOfLines={1} adjustsFontSizeToFit>
                    {formatCurrency(value as number)}
                  </Text>
                </View>
              ))}
              <View className="flex-1 px-3 py-3 border-l border-border">
                <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground mb-1">{t('people.detail.balanceAtEnd')}</Text>
                <Text className="font-mono text-[14px] tabular-nums text-foreground" numberOfLines={1} adjustsFontSizeToFit>
                  {formatCurrency(Math.abs(periodSummary.closing))}
                </Text>
                {periodSummary.closing !== 0 ? (
                  <Text className="font-sans text-[11px] text-muted-foreground">
                    {t(periodSummary.closing > 0 ? 'people.owesYou' : 'people.youOwe')}
                  </Text>
                ) : null}
              </View>
            </View>
          ) : null}

          <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground mt-6 mb-2 px-1">
            {t('people.detail.history')}
          </Text>

          {isLoadingTransactions && transactions.length === 0 ? (
            <View className="py-12 items-center justify-center">
              <ActivityIndicator size="small" color={colors['muted-foreground']} />
            </View>
          ) : periodEntries.length > 0 ? (
            <View className="bg-card rounded-2xl border border-border overflow-hidden">
              {periodEntries.map((transaction, index) => {
                const isCredit = transaction.type === 'credit';
                const isInterest = transaction.category === 'interest';
                return (
                  <TouchableOpacity
                    key={transaction.id}
                    onPress={() => handleOpenEntry(transaction)}
                    activeOpacity={0.6}
                    accessibilityRole="button"
                    accessibilityLabel={t('common.editItemA11y', { name: transaction.description })}
                    className={cn(
                      'flex-row items-center gap-3 px-4 py-3.5',
                      index > 0 && 'border-t border-border'
                    )}
                  >
                    <View className="w-9 h-9 rounded-xl bg-secondary items-center justify-center">
                      <Icon
                        as={isInterest ? Cable : isCredit ? ArrowDownLeft : ArrowUpRight}
                        size={16}
                        className={
                          isInterest
                            ? 'text-primary'
                            : isCredit
                              ? 'text-success'
                              : 'text-muted-foreground'
                        }
                      />
                    </View>
                    <View className="flex-1">
                      <Text className="text-[15px] font-sans-medium text-foreground" numberOfLines={1}>
                        {transaction.description}
                      </Text>
                      <Text className="font-mono text-[12px] text-muted-foreground mt-0.5">
                        {isInterest ? `${t('people.detail.interestTag')} · ` : ''}
                        {transaction.date}
                      </Text>
                    </View>
                    {/* Received green, sent red (design-system principle 2) */}
                    <Text
                      className={cn(
                        'font-mono text-[14px] tabular-nums',
                        isCredit ? 'text-success' : 'text-expense'
                      )}
                    >
                      {isCredit ? '+' : '-'}
                      {formatCurrency(transaction.amount)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            <View className="py-12 items-center justify-center gap-1">
              <Text className="text-[15px] font-sans-medium text-foreground">
                {t('people.detail.emptyTitle')}
              </Text>
              <Text className="font-sans text-[13px] text-muted-foreground">
                {t('people.detail.emptyBody')}
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Pinned bottom bar: balance + actions. Android is edge-to-edge, so
            the bar adds the bottom inset itself. */}
        <View
          className="absolute bottom-0 left-0 right-0 bg-background border-t border-border pt-3"
          style={{ paddingBottom: insets.bottom + 12 }}
          onLayout={(e) => setBottomBarHeight(e.nativeEvent.layout.height)}
        >
          <View className={cn('px-5 gap-3', CONTENT_COLUMN_CLASS)}>
            {/* Net balance; call / remind sit small in the card's header row */}
            <View className="bg-card rounded-2xl border border-border px-4 py-3.5">
              <View className="flex-row items-center gap-2 min-h-8">
                <Text className="flex-1 text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {currentBalance > 0
                    ? t('people.detail.theyOweYou')
                    : currentBalance < 0
                      ? t('people.detail.youOweThem')
                      : t('people.detail.allSettled')}
                </Text>
                {person.phone ? (
                  <>
                    <BalanceAction
                      icon={Phone}
                      a11y={t('people.detail.callA11y', { name: person.name })}
                      onPress={handleCall}
                    />
                    {currentBalance > 0 ? (
                      <BalanceAction
                        icon={BellRing}
                        a11y={t('people.detail.remindA11y', { name: person.name })}
                        onPress={handleRemind}
                      />
                    ) : null}
                  </>
                ) : (
                  <TouchableOpacity
                    onPress={handleOpenEdit}
                    activeOpacity={0.6}
                    hitSlop={8}
                    accessibilityRole="button"
                    className="flex-row items-center gap-1"
                  >
                    <Icon as={Phone} size={13} className="text-primary" />
                    <Text className="font-sans-medium text-[12px] text-primary">
                      {t('people.detail.addPhone')}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
              <Text
                className={cn(
                  'font-mono text-[30px] tabular-nums',
                  currentBalance > 0
                    ? 'text-success'
                    : currentBalance < 0
                      ? 'text-expense'
                      : 'text-foreground'
                )}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatCurrency(currentBalance)}
              </Text>
            </View>

            {/* Actions */}
            <View className="flex-row gap-2">
              <TouchableOpacity
                onPress={() => handleOpenForm('credit')}
                activeOpacity={0.7}
                className="flex-1 h-11 rounded-full bg-secondary flex-row items-center justify-center gap-1.5"
              >
                <Icon as={ArrowDownLeft} size={16} className="text-success" />
                <Text className="text-[14px] font-sans-medium text-success">{t('people.detail.receive')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleOpenForm('debit')}
                activeOpacity={0.7}
                className="flex-1 h-11 rounded-full bg-secondary flex-row items-center justify-center gap-1.5"
              >
                <Icon as={ArrowUpRight} size={16} className="text-expense" />
                <Text className="text-[14px] font-sans-medium text-expense">{t('people.detail.send')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>

      {/* Transaction Form Bottom Sheet */}
      <AddTransactionSheet
        isOpen={showTransactionForm}
        onClose={handleRequestClose}
        title={
          editingId
            ? t('people.detail.editEntry')
            : transactionType === 'credit'
              ? t('people.detail.receiveFrom', { name: person.name })
              : t('people.detail.sendTo', { name: person.name })
        }
      >
        <View className="px-5">
          {/* Type toggle (edit only; add mode is picked by the button pressed) */}
          {editingId ? (
            <View className="flex-row bg-secondary rounded-full p-1 mb-2">
              {(['credit', 'debit'] as const).map((type) => {
                const isActive = transactionType === type;
                return (
                  <TouchableOpacity
                    key={type}
                    onPress={() => setTransactionType(type)}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isActive }}
                    className={cn(
                      'flex-1 h-9 md:h-11 rounded-full items-center justify-center',
                      isActive && 'bg-card'
                    )}
                  >
                    <Text
                      className={cn(
                        'text-[14px] font-sans-medium',
                        isActive
                          ? type === 'credit'
                            ? 'text-success'
                            : 'text-expense'
                          : 'text-muted-foreground'
                      )}
                    >
                      {type === 'credit' ? t('people.detail.received') : t('people.detail.sent')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}

          {/* Amount display */}
          <View className="items-center justify-center pt-1 pb-3">
            <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t('common.amount')}
            </Text>
            <Text
              className={cn(
                'font-mono text-[32px] tabular-nums mt-0.5',
                transactionType === 'credit' ? 'text-success' : 'text-expense'
              )}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {transactionType === 'credit' ? '+' : '-'}
              {format(Number(amount) || 0)}
            </Text>
          </View>

          {/* Date */}
          <TouchableOpacity
            onPress={() => setShowDatePicker(true)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={t('common.dateA11y', { date: entryDateLabel(entryDate) })}
            className="flex-row items-center gap-2.5 h-11 px-4 rounded-xl bg-secondary mb-3"
          >
            <Icon as={Calendar} size={16} className="text-muted-foreground" />
            <Text className="font-sans text-[15px] text-foreground">
              {entryDateLabel(entryDate)}
            </Text>
          </TouchableOpacity>

          {/* Quick notes: one swipeable row keeps the sheet's height fixed */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mb-3 -mx-5"
            contentContainerClassName="gap-2 px-5"
            keyboardShouldPersistTaps="handled"
          >
            {quickNotes.map((note) => {
              const isSelected = description === note;
              return (
                <TouchableOpacity
                  key={note}
                  onPress={() => setDescription(note)}
                  activeOpacity={0.7}
                  className={cn(
                    'px-3.5 h-8 md:h-11 rounded-full items-center justify-center',
                    isSelected ? 'bg-primary' : 'bg-secondary'
                  )}
                >
                  <Text
                    className={cn(
                      'text-[13px] font-sans-medium',
                      isSelected ? 'text-primary-foreground' : 'text-secondary-foreground'
                    )}
                  >
                    {note}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Note input */}
          <View className="mb-1">
            {!showNoteInput ? (
              <TouchableOpacity
                onPress={() => setShowNoteInput(true)}
                activeOpacity={0.7}
                className="flex-row items-center gap-2 h-11 px-4 rounded-xl bg-secondary"
              >
                <Icon as={StickyNote} size={16} className="text-muted-foreground" />
                <Text
                  className={cn(
                    'font-sans text-[15px] flex-1',
                    description ? 'text-foreground' : 'text-muted-foreground'
                  )}
                  numberOfLines={1}
                >
                  {description || t('people.detail.addNote')}
                </Text>
                {description ? (
                  <Text className="text-[13px] text-primary font-sans-medium">{t('common.edit')}</Text>
                ) : null}
              </TouchableOpacity>
            ) : (
              <View className="bg-secondary rounded-xl px-4 pt-3 pb-2">
                <TextInput
                  placeholder={t('people.detail.notePlaceholder')}
                  placeholderClassName="text-muted-foreground"
                  value={description}
                  onChangeText={setDescription}
                  className="font-sans min-h-[72px] text-[15px] text-foreground"
                  multiline
                  textAlignVertical="top"
                  autoFocus
                />
                <TouchableOpacity
                  onPress={() => setShowNoteInput(false)}
                  activeOpacity={0.6}
                  className="self-end py-1.5 pl-3 md:min-h-11 md:justify-center"
                >
                  <Text className="text-[13px] text-primary font-sans-medium">{t('common.done')}</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Numeric keypad */}
          <NumericKeypad value={amount} onChange={setAmount} compact />

          {/* Submit, with delete beside it when editing */}
          <View className="flex-row gap-2 mt-2 mb-2">
          {editingId ? (
            <TouchableOpacity
              onPress={handleDeleteTransaction}
              disabled={isSubmitting}
              activeOpacity={0.8}
              accessibilityRole="button"
              className={cn(
                'flex-1 px-3 h-12 rounded-full bg-secondary items-center justify-center',
                isSubmitting && 'opacity-50'
              )}
            >
              <Text className="text-[15px] font-sans-semibold text-expense" numberOfLines={1}>
                {t('people.detail.deleteEntry')}
              </Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            onPress={handleSubmitTransaction}
            disabled={!isAmountValid || isSubmitting}
            activeOpacity={0.8}
            accessibilityRole="button"
            className={cn(
              'flex-1 px-3 h-12 rounded-full bg-primary items-center justify-center',
              (!isAmountValid || isSubmitting) && 'opacity-50'
            )}
          >
            <Text className="text-[15px] font-sans-semibold text-primary-foreground">
              {isSubmitting
                ? t('common.saving')
                : editingId
                  ? t('common.saveChanges')
                  : transactionType === 'credit'
                    ? t('people.detail.confirmReceived')
                    : t('people.detail.confirmSent')}
            </Text>
          </TouchableOpacity>
          </View>
        </View>

        <DateTimePickerModal
          isVisible={showDatePicker}
          mode="date"
          date={parseISO(entryDate)}
          isDarkModeEnabled={isDark}
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onConfirm={(selected) => {
            setShowDatePicker(false);
            setEntryDate(formatDateFns(selected, 'yyyy-MM-dd'));
          }}
          onCancel={() => setShowDatePicker(false)}
        />
      </AddTransactionSheet>

      {/* Edit Person Sheet */}
      <AddTransactionSheet
        isOpen={showEditSheet}
        onClose={() => setShowEditSheet(false)}
        title={t('people.detail.editPerson')}
      >
        <View className="px-5">
          <View className="gap-4">
            <View>
              <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground mb-2 px-1">
                {t('common.name')}
              </Text>
              <TextInput
                value={editName}
                onChangeText={setEditName}
                placeholder={t('people.form.namePlaceholder')}
                placeholderClassName="text-muted-foreground"
                {...inputColors}
                className="font-sans bg-secondary rounded-xl h-11 px-4 text-[15px] text-foreground"
              />
            </View>
            <View>
              <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground mb-2 px-1">
                {t('people.form.phone')}
              </Text>
              <TextInput
                value={editPhone}
                onChangeText={setEditPhone}
                placeholder={t('people.form.phonePlaceholder')}
                placeholderClassName="text-muted-foreground"
                {...inputColors}
                keyboardType="phone-pad"
                textContentType="telephoneNumber"
                autoComplete="tel"
                className="bg-secondary rounded-xl h-11 px-4 font-mono text-[15px] text-foreground"
              />
            </View>
            <View>
              <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground mb-2 px-1">
                {t('people.form.note')}
              </Text>
              <TextInput
                value={editNote}
                onChangeText={setEditNote}
                placeholder={t('people.form.notePlaceholder')}
                placeholderClassName="text-muted-foreground"
                {...inputColors}
                className="font-sans bg-secondary rounded-xl h-11 px-4 text-[15px] text-foreground"
              />
            </View>
            <View>
              <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground mb-2 px-1">
                {t('people.form.rate')}
              </Text>
              <TextInput
                value={editRate}
                onChangeText={setEditRate}
                placeholder={t('people.form.ratePlaceholder')}
                placeholderClassName="text-muted-foreground"
                {...inputColors}
                keyboardType="decimal-pad"
                className="bg-secondary rounded-xl h-11 px-4 font-mono text-[15px] text-foreground"
              />
            </View>
          </View>

          <TouchableOpacity
            onPress={handleSavePerson}
            disabled={isSavingPerson}
            activeOpacity={0.8}
            className={cn(
              'mt-5 mb-2 h-12 rounded-full bg-primary items-center justify-center',
              isSavingPerson && 'opacity-50'
            )}
          >
            <Text className="text-[15px] font-sans-semibold text-primary-foreground">
              {isSavingPerson ? t('common.saving') : t('common.save')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleDeletePerson}
            disabled={isSavingPerson}
            activeOpacity={0.8}
            accessibilityRole="button"
            className="mb-2 h-12 rounded-full bg-secondary items-center justify-center"
          >
            <Text className="text-[15px] font-sans-semibold text-expense">
              {t('people.detail.deletePerson')}
            </Text>
          </TouchableOpacity>
        </View>
      </AddTransactionSheet>
    </SafeAreaView>
  );
}

/** Small round icon button for the balance card header (44pt with hitSlop). */
function BalanceAction({
  icon,
  a11y,
  onPress,
}: {
  icon: LucideIcon;
  a11y: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.6}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      className="w-8 h-8 rounded-full bg-secondary items-center justify-center"
    >
      <Icon as={icon} size={15} className="text-secondary-foreground" />
    </TouchableOpacity>
  );
}
