import { useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Platform,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  ArrowUpRight,
  ArrowDownLeft,
  FileText,
  Cable,
  StickyNote,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AddTransactionSheet } from '@/components/AddTransactionSheet';
import { CONTENT_COLUMN_CLASS } from '@/components/layout/ContentColumn';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { NumericKeypad } from '@/components/NumericKeypad';
import { cn } from '@/lib/utils';
import { useCurrency } from '@/features/settings';
import {
  usePeopleStore,
  useInterestSummary,
  useBalanceAsOfDate,
} from '@/features/people';

export default function PersonDetailScreen() {
  const router = useRouter();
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
  const settleUp = usePeopleStore((state) => state.settleUp);
  const recomputeInterest = usePeopleStore((state) => state.recomputeInterest);

  const transactions = usePeopleStore(
    useCallback(
      (state) => (id ? state.personTransactions[id] || [] : []),
      [id]
    )
  );
  const interest = useInterestSummary(id);

  // Balance as-of-date filter (empty = all-time)
  const [asOfDate, setAsOfDate] = useState('');
  const balanceAsOf = useBalanceAsOfDate(id, asOfDate || undefined);

  const [showTransactionForm, setShowTransactionForm] = useState(false);
  const [transactionType, setTransactionType] = useState<
    'credit' | 'debit'
  >('credit');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [showNoteInput, setShowNoteInput] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSettling, setIsSettling] = useState(false);
  const [isAccruing, setIsAccruing] = useState(false);
  const [isDetailLoading, setIsDetailLoading] = useState(false);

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

  const quickNotes = useMemo(
    () => ['Payment', 'Loan', 'Refund', 'Gift', 'Shared expense', 'Services'],
    []
  );

  const currentBalance = person?.balance ?? 0;

  const handleOpenForm = useCallback((type: 'credit' | 'debit') => {
    setTransactionType(type);
    setAmount('');
    setDescription('');
    setShowNoteInput(false);
    setShowTransactionForm(true);
  }, []);

  const handleSubmitTransaction = useCallback(() => {
    if (!id || !person) return;
    const value = parseFloat(amount);
    if (!value || value <= 0) return;

    setIsSubmitting(true);
    createPersonTransaction({
      personId: id,
      description: description.trim() || transactionType === 'credit'
        ? 'Payment received'
        : 'Payment sent',
      amount: value,
      type: transactionType,
      date: new Date().toISOString(),
    })
      .then(() => {
        setShowTransactionForm(false);
        setAmount('');
        setDescription('');
      })
      .catch((error) => {
        console.error('[People] Add transaction failed:', error);
        Alert.alert(
          'Error',
          error instanceof Error ? error.message : 'Failed to add transaction'
        );
      })
      .finally(() => setIsSubmitting(false));
  }, [id, person, amount, description, transactionType, createPersonTransaction]);

  const handleSettleUp = useCallback(() => {
    if (!id || currentBalance === 0) return;

    Alert.alert(
      'Settle up',
      currentBalance > 0
        ? `${person?.name} pays you ${formatCurrency(currentBalance)}?`
        : `You pay ${person?.name} ${formatCurrency(currentBalance)}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Settle now',
          style: 'default',
          onPress: () => {
            setIsSettling(true);
            settleUp(id)
              .catch((error) => {
                console.error('[People] Settle up failed:', error);
                Alert.alert(
                  'Error',
                  error instanceof Error ? error.message : 'Settle up failed'
                );
              })
              .finally(() => setIsSettling(false));
          },
        },
      ]
    );
  }, [id, person, currentBalance, formatCurrency, settleUp]);

  const handleAccrueInterest = useCallback(() => {
    if (!id) return;

    setIsAccruing(true);
    recomputeInterest(id)
      .catch((error) => {
        console.error('[People] Interest accrual failed:', error);
        Alert.alert(
          'Error',
          error instanceof Error ? error.message : 'Failed to accrue interest'
        );
      })
      .finally(() => setIsAccruing(false));
  }, [id, recomputeInterest]);

  if ((isLoading || isDetailLoading) && !person) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator size="large" className="text-primary" />
      </SafeAreaView>
    );
  }

  if (!person) {
    return (
      <View className="flex-1 items-center justify-center bg-background px-6">
        {error ? (
          <>
            <Text className="text-foreground font-medium">
              Couldn't load this person
            </Text>
            <Text className="text-sm text-muted-foreground text-center mt-1 mb-4">
              {error}
            </Text>
            <Button
              onPress={() => {
                if (id) {
                  fetchPerson(id);
                  fetchTransactions(id);
                }
              }}
              className="mt-2"
            >
              <Text className="text-primary-foreground">Retry</Text>
            </Button>
          </>
        ) : (
          <>
            <Text className="text-foreground">Person not found</Text>
            <Button onPress={() => router.back()} className="mt-4">
              <Text className="text-primary-foreground">Go Back</Text>
            </Button>
          </>
        )}
      </View>
    );
  }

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
            {person.name}
          </Text>
          {person.note && (
            <Text className="text-xs text-muted-foreground">{person.note}</Text>
          )}
        </View>
        <TouchableOpacity className="p-2 rounded-full active:bg-muted">
          <Icon as={FileText} size={20} className="text-muted-foreground" />
        </TouchableOpacity>
      </View>

      <View className="flex-1 relative">
        <ScrollView
          className={`flex-1 ${CONTENT_COLUMN_CLASS}`}
          contentContainerClassName="pb-32 px-4"
          showsVerticalScrollIndicator={false}
        >
          {/* Interest summary card (shows when a rate is set) */}
          {interest.rate != null && (
            <View className="mt-4 rounded-xl border border-border/60 bg-card p-4">
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-2">
                  <Icon as={Cable} size={16} className="text-muted-foreground" />
                  <Text className="text-sm font-medium text-foreground">
                    Monthly interest · {interest.rate}%
                  </Text>
                </View>
                <Text
                  className={cn(
                    'text-sm font-semibold tabular-nums',
                    interest.accrued > 0
                      ? 'text-green-500'
                      : interest.accrued < 0
                        ? 'text-red-500'
                        : 'text-muted-foreground'
                  )}
                >
                  {interest.accrued > 0 ? '+' : ''}
                  {formatCurrency(interest.accrued)}
                </Text>
              </View>

              {currentBalance !== 0 && (
                <Button
                  size="sm"
                  onPress={handleAccrueInterest}
                  disabled={isAccruing}
                  className="mt-3"
                >
                  <Text className="text-primary-foreground font-medium">
                    {isAccruing ? 'Accruing...' : 'Accrue interest for this month'}
                  </Text>
                </Button>
              )}
              {currentBalance === 0 && (
                <Text className="text-xs text-muted-foreground mt-3">
                  Balance is settled — nothing to accrue interest on.
                </Text>
              )}
            </View>
          )}

          {/* Balance as-of-date filter */}
          <View className="mt-4 flex-row items-center gap-2">
            <Text className="text-sm font-medium text-muted-foreground">
              Balance as of
            </Text>
            <TextInput
              value={asOfDate}
              onChangeText={setAsOfDate}
              placeholder="YYYY-MM-DD"
              placeholderClassName="text-muted-foreground"
              keyboardType="numbers-and-punctuation"
              className="flex-1 bg-secondary text-foreground rounded-lg px-3 py-2 border-0 text-sm font-medium"
            />
            {asOfDate ? (
              <TouchableOpacity
                onPress={() => setAsOfDate('')}
                className="p-2 rounded-lg active:bg-muted"
              >
                <Text className="text-xs text-primary font-medium">Clear</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <View className="py-4">
            <Text className="text-sm font-medium text-muted-foreground mb-3 text-center">
              Transaction History
            </Text>
          </View>

          {isLoadingTransactions && transactions.length === 0 ? (
            <View className="py-12 items-center justify-center">
              <ActivityIndicator className="text-primary" />
            </View>
          ) : transactions.length > 0 ? (
            <View className="gap-3">
              {transactions.map((transaction) => {
                const isCredit = transaction.type === 'credit';
                const isInterest = transaction.category === 'interest';
                return (
                  <View
                    key={transaction.id}
                    className={cn(
                      'flex-row px-2',
                      isCredit ? 'justify-start' : 'justify-end'
                    )}
                  >
                    <View
                      className={cn(
                        'max-w-[85%] rounded-[20px] p-4 shadow-sm',
                        isCredit
                          ? 'bg-green-500/10 rounded-tl-sm'
                          : 'bg-red-500/10 rounded-tr-sm',
                        isInterest && 'bg-blue-500/10 border border-blue-500/20'
                      )}
                    >
                      <View className="flex-row items-center gap-3">
                        <View
                          className={cn(
                            'w-8 h-8 rounded-full items-center justify-center shrink-0',
                            isInterest
                              ? 'bg-blue-500/20'
                              : isCredit
                                ? 'bg-green-500/20'
                                : 'bg-red-500/20'
                          )}
                        >
                          <Icon
                            as={isInterest ? Cable : isCredit ? ArrowDownLeft : ArrowUpRight}
                            size={14}
                            className={
                              isInterest
                                ? 'text-blue-500'
                                : isCredit
                                  ? 'text-green-500'
                                  : 'text-red-500'
                            }
                          />
                        </View>
                        <View className="flex-1 min-w-0">
                          <Text className="font-medium text-base text-foreground">
                            {transaction.description}
                          </Text>
                          <Text className="text-xs text-muted-foreground mt-0.5">
                            {isInterest ? 'Interest · ' : ''}
                            {transaction.date}
                          </Text>
                        </View>
                        <Text
                          className={cn(
                            'font-bold text-base tabular-nums ml-2',
                            isCredit ? 'text-green-500' : 'text-red-500'
                          )}
                        >
                          {isCredit ? '+' : '-'}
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
                Add your first transaction with this person
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Floating Bottom Action Bar */}
        <View
          className="absolute bottom-0 left-0 right-0 bg-card border-t border-border pt-2 pb-safe-offset-4 shadow-lg"
          style={{ paddingBottom: Platform.OS === 'ios' ? 34 : 16 }}
        >
          {/* Net Balance Banner */}
          <View
            className={cn(
              'mx-4 mt-2 rounded-xl p-3 mb-3 flex-row items-center justify-between',
              currentBalance > 0
                ? 'bg-green-500/10 border border-green-500/20'
                : currentBalance < 0
                  ? 'bg-red-500/10 border border-red-500/20'
                  : 'bg-muted border border-border/50'
            )}
          >
            <View className="flex-1">
              <Text className="text-sm font-medium text-foreground">
                {currentBalance > 0
                  ? 'Due (They owe you)'
                  : currentBalance < 0
                    ? 'Advance (You owe them)'
                    : 'All Settled'}
              </Text>
              {asOfDate && (
                <Text className="text-xs text-muted-foreground mt-0.5">
                  as of {asOfDate}: {formatCurrency(balanceAsOf)}
                </Text>
              )}
            </View>
            <Text
              className={cn(
                'text-lg font-bold tabular-nums',
                currentBalance > 0
                  ? 'text-green-500'
                  : currentBalance < 0
                    ? 'text-red-500'
                    : 'text-muted-foreground'
              )}
            >
              {formatCurrency(currentBalance)}
            </Text>
          </View>

          {/* Action Buttons */}
          <View className="px-4 flex-row gap-3">
            {currentBalance !== 0 && (
              <Button
                variant="outline"
                onPress={handleSettleUp}
                disabled={isSettling}
                className="flex-1 h-12"
              >
                <Text className="font-medium text-card-foreground">
                  {isSettling ? 'Settling...' : 'Settle up'}
                </Text>
              </Button>
            )}
            <TouchableOpacity
              onPress={() => handleOpenForm('credit')}
              activeOpacity={0.8}
              className={cn(
                'flex-1 flex-row items-center justify-center gap-2 h-12 rounded-xl bg-green-500/10 border border-green-500/20 active:bg-green-500/20',
                currentBalance !== 0 && ''
              )}
            >
              <Icon as={ArrowDownLeft} size={18} className="text-green-500" />
              <Text className="text-green-500 font-medium">Receive</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handleOpenForm('debit')}
              activeOpacity={0.8}
              className="flex-1 flex-row items-center justify-center gap-2 h-12 rounded-xl bg-red-500/10 border border-red-500/20 active:bg-red-500/20"
            >
              <Icon as={ArrowUpRight} size={18} className="text-red-500" />
              <Text className="text-red-500 font-medium">Send</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Transaction Form Bottom Sheet */}
      <AddTransactionSheet
        isOpen={showTransactionForm}
        onClose={() => setShowTransactionForm(false)}
        title={transactionType === 'credit'
          ? `Receive from ${person.name}`
          : `Send to ${person.name}`}
      >
        <ScrollView className="px-5 max-h-[80vh]">
          {/* Amount Display */}
          <View
            className={cn(
              'items-center justify-center py-6 rounded-xl mb-4 border',
              transactionType === 'credit'
                ? 'bg-green-500/10 border-green-500/20'
                : 'bg-red-500/10 border-red-500/20'
            )}
          >
            <Text className="text-sm text-muted-foreground mb-1">Amount</Text>
            <Text
              className={cn(
                'text-4xl font-bold tabular-nums',
                transactionType === 'credit'
                  ? 'text-green-500'
                  : 'text-red-500'
              )}
            >
              {format(Number(amount) || 0)}
            </Text>
          </View>

          {/* Quick Notes */}
          <View className="flex-row flex-wrap gap-2 mb-4">
            {quickNotes.map((note) => (
              <TouchableOpacity
                key={note}
                onPress={() => setDescription(note)}
                className={cn(
                  'px-3 py-1.5 rounded-full border',
                  description === note
                    ? 'bg-primary border-primary'
                    : 'bg-secondary border-transparent'
                )}
              >
                <Text
                  className={cn(
                    'text-sm font-medium',
                    description === note
                      ? 'text-primary-foreground'
                      : 'text-card-foreground'
                  )}
                >
                  {note}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Note Input Toggle */}
          <View className="mb-6">
            {!showNoteInput ? (
              <TouchableOpacity
                onPress={() => setShowNoteInput(true)}
                className="flex-row items-center gap-2 w-full p-3 rounded-xl border border-dashed border-border bg-secondary/50 active:bg-secondary"
              >
                <Icon as={StickyNote} size={18} className="text-muted-foreground" />
                <Text
                  className="text-sm text-muted-foreground flex-1"
                  numberOfLines={1}
                >
                  {description || 'Add a note...'}
                </Text>
                {description ? (
                  <Text className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                    Edit
                  </Text>
                ) : null}
              </TouchableOpacity>
            ) : (
              <View className="bg-secondary rounded-xl p-2 border border-border">
                <TextInput
                  placeholder="Add context or details..."
                  placeholderClassName="text-muted-foreground"
                  value={description}
                  onChangeText={setDescription}
                  className="min-h-[80px] text-foreground p-2"
                  multiline
                  textAlignVertical="top"
                  autoFocus
                />
                <TouchableOpacity
                  onPress={() => setShowNoteInput(false)}
                  className="items-end p-2 md:min-h-11"
                >
                  <Text className="text-xs text-primary font-medium">Done</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Numeric Keypad */}
          <NumericKeypad value={amount} onChange={setAmount} />

          {/* Submit Button */}
          <View className="mt-6 mb-8">
            <Button
              size="lg"
              onPress={handleSubmitTransaction}
              disabled={!amount || parseFloat(amount) <= 0 || isSubmitting}
              className={cn(
                'opacity-100',
                (!amount || parseFloat(amount) <= 0) && 'opacity-50'
              )}
            >
              <Text className="text-primary-foreground font-medium">
                {isSubmitting
                  ? 'Adding...'
                  : transactionType === 'credit'
                    ? 'Confirm Received'
                    : 'Confirm Sent'}
              </Text>
            </Button>
          </View>
        </ScrollView>
      </AddTransactionSheet>
    </SafeAreaView>
  );
}