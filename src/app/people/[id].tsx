import { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, KeyboardAvoidingView, Platform, Dimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, ArrowUpRight, ArrowDownLeft, FileText, Phone, Bell, MessageSquare, MoreHorizontal, StickyNote } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AddTransactionSheet } from '@/components/AddTransactionSheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { NumericKeypad } from '@/components/NumericKeypad';
import { cn } from '@/lib/utils';
import { mockPeople, mockPersonTransactions, Person } from '@/services/mock';
import { useCurrency } from '@/features/settings';

export default function PersonDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const person = mockPeople.find(p => p.id === id);

  const [showTransactionForm, setShowTransactionForm] = useState(false);
  const [transactionType, setTransactionType] = useState<'credit' | 'debit'>('credit');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [showNoteInput, setShowNoteInput] = useState(false);
  const { width } = Dimensions.get('window');

  if (!person) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <Text className="text-foreground">Person not found</Text>
        <Button onPress={() => router.back()} className="mt-4">
          <Text className="text-primary-foreground">Go Back</Text>
        </Button>
      </View>
    );
  }

  const transactions = mockPersonTransactions.filter(t => t.personId === person.id);
  const quickNotes = ['Payment', 'Loan', 'Refund', 'Gift', 'Shared expense', 'Services'];

  const { format } = useCurrency();
  const formatCurrency = (value: number) => format(Math.abs(value));

  const handleOpenForm = (type: 'credit' | 'debit') => {
    setTransactionType(type);
    setAmount('');
    setDescription('');
    setShowNoteInput(false);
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
          <Text className="text-lg font-semibold text-foreground" numberOfLines={1}>{person.name}</Text>
          {person.note && (
            <Text className="text-xs text-muted-foreground">{person.note}</Text>
          )}
        </View>
        <TouchableOpacity className="p-2 rounded-full active:bg-muted">
          <Icon as={FileText} size={20} className="text-muted-foreground" />
        </TouchableOpacity>
        <TouchableOpacity className="p-2 -mr-2 rounded-full active:bg-muted">
          <Icon as={Phone} size={20} className="text-muted-foreground" />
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
                        const isCredit = transaction.type === 'credit';
                        return (
                            <View 
                                key={transaction.id}
                                className={cn(
                                    "flex-row px-2",
                                    isCredit ? 'justify-start' : 'justify-end'
                                )}
                            >
                                <View 
                                    className={cn(
                                        "max-w-[85%] rounded-[20px] p-4 shadow-sm",
                                        isCredit 
                                            ? 'bg-green-500/10 rounded-tl-sm' 
                                            : 'bg-red-500/10 rounded-tr-sm'
                                    )}
                                >
                                    <View className="flex-row items-center gap-3">
                                        <View className={cn(
                                            "w-8 h-8 rounded-full items-center justify-center shrink-0",
                                            isCredit 
                                            ? 'bg-green-500/20' 
                                            : 'bg-red-500/20'
                                        )}>
                                            <Icon as={isCredit ? ArrowDownLeft : ArrowUpRight} size={14} className={isCredit ? 'text-green-500' : 'text-red-500'} />
                                        </View>
                                        <View className="flex-1 min-w-0">
                                            <Text className="font-medium text-base text-foreground">{transaction.description}</Text>
                                            <Text className="text-xs text-muted-foreground mt-0.5">{transaction.date}</Text>
                                        </View>
                                        <Text className={cn(
                                            "font-bold text-base tabular-nums ml-2",
                                            isCredit ? 'text-green-500' : 'text-red-500'
                                        )}>
                                            {isCredit ? '+' : '-'}{formatCurrency(transaction.amount)}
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
                    <Text className="text-sm text-muted-foreground">Add your first transaction with this person</Text>
                </View>
            )}
        </ScrollView>

        {/* Floating Bottom Action Bar */}
        <View className="absolute bottom-0 left-0 right-0 bg-card border-t border-border pt-2 pb-safe-offset-4 shadow-lg" style={{ paddingBottom: Platform.OS === 'ios' ? 34 : 16 }}>
             {/* Action Row */}
            <View className="px-4 py-1.5 flex-row items-center justify-between">
                <View className="flex-row items-center gap-1">
                    <TouchableOpacity className="p-2 rounded-full active:bg-muted">
                        <Icon as={Bell} size={20} className="text-muted-foreground" />
                    </TouchableOpacity>
                    <TouchableOpacity className="p-2 rounded-full active:bg-muted">
                        <Icon as={MessageSquare} size={20} className="text-muted-foreground" />
                    </TouchableOpacity>
                </View>
                <TouchableOpacity className="p-2 rounded-full active:bg-muted">
                    <Icon as={MoreHorizontal} size={20} className="text-muted-foreground" />
                </TouchableOpacity>
            </View>

            {/* Net Balance Banner */}
            <View className={cn(
                "mx-4 mt-2 rounded-xl p-3 mb-3 flex-row items-center justify-between",
                person.balance > 0 
                    ? 'bg-green-500/10 border border-green-500/20' 
                    : person.balance < 0 
                        ? 'bg-red-500/10 border border-red-500/20'
                        : 'bg-muted border border-border/50'
            )}>
                <Text className="text-sm font-medium text-foreground">
                    {person.balance > 0 ? 'Due (They owe you)' : 
                     person.balance < 0 ? 'Advance (You owe them)' : 'All Settled'}
                </Text>
                <Text className={cn(
                    "text-lg font-bold tabular-nums",
                    person.balance > 0 ? 'text-green-500' : 
                    person.balance < 0 ? 'text-red-500' : 'text-muted-foreground'
                )}>
                    {formatCurrency(person.balance)}
                </Text>
            </View>

            {/* Action Buttons */}
            <View className="px-4 flex-row gap-3">
                <TouchableOpacity
                    onPress={() => handleOpenForm('credit')}
                    activeOpacity={0.8}
                    className="flex-1 flex-row items-center justify-center gap-2 h-12 rounded-xl bg-green-500/10 border border-green-500/20 active:bg-green-500/20"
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
        title={transactionType === 'credit' ? 'Receive from ' + person.name : 'Send to ' + person.name}
      >
        <ScrollView className="px-5 max-h-[80vh]">
          {/* Amount Display */}
          <View className={cn(
            "items-center justify-center py-6 rounded-xl mb-4 border",
            transactionType === 'credit' 
              ? 'bg-green-500/10 border-green-500/20' 
              : 'bg-red-500/10 border-red-500/20'
          )}>
            <Text className="text-sm text-muted-foreground mb-1">Amount</Text>
            <Text className={cn(
              "text-4xl font-bold tabular-nums",
              transactionType === 'credit' ? 'text-green-500' : 'text-red-500'
            )}>
              ${amount || '0'}
            </Text>
          </View>

          {/* Quick Notes */}
          <View className="flex-row flex-wrap gap-2 mb-4">
            {quickNotes.map((note) => (
              <TouchableOpacity
                key={note}
                onPress={() => setDescription(note)}
                className={cn(
                  "px-3 py-1.5 rounded-full border",
                  description === note 
                    ? 'bg-primary border-primary' 
                    : 'bg-secondary border-transparent'
                )}
              >
                <Text className={cn(
                   "text-sm font-medium",
                   description === note ? "text-primary-foreground" : "text-card-foreground"
                )}>{note}</Text>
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
                    <Text className="text-sm text-muted-foreground flex-1" numberOfLines={1}>{description || 'Add a note...'}</Text>
                    {description ? <Text className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full">Edit</Text> : null}
                </TouchableOpacity>
             ) : (
                 <View className="bg-secondary rounded-xl p-2 border border-border">
                    <TextInput 
                        placeholder="Add context or details..."
                        placeholderTextColor="#94a3b8"
                        value={description}
                        onChangeText={setDescription}
                        className="min-h-[80px] text-foreground p-2"
                        multiline
                        textAlignVertical="top"
                        autoFocus
                    />
                    <TouchableOpacity onPress={() => setShowNoteInput(false)} className="items-end p-2">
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
              disabled={!amount || parseFloat(amount) <= 0}
              className={cn(
                  "opacity-100",
                  (!amount || parseFloat(amount) <= 0) && "opacity-50"
              )}
            >
              <Text className="text-primary-foreground font-medium">
                {transactionType === 'credit' ? 'Confirm Received' : 'Confirm Sent'}
              </Text>
            </Button>
          </View>
        </ScrollView>
      </AddTransactionSheet>
    </SafeAreaView>
  );
}
