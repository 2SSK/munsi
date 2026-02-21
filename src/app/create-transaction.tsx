/**
 * Create Transaction Screen
 * 
 * Full-screen modal for creating transactions (expense, income, transfer).
 * Provides form input for amount, date/time, category, account, and attachments.
 * 
 * @module app/create-transaction
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Platform,
  TextInput,
  Alert,
  Image,
  KeyboardAvoidingView,
} from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Camera,
  Image as ImageIcon,
  X,
  ChevronRight,
  Wallet,
  Tag,
  FileText,
} from 'lucide-react-native';

import { cn } from '@/shared/utils/cn';
import { Icon } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useTheme } from '@/providers/ThemeProvider';
import { useTransactionForm } from '@/features/personal/hooks/useTransactionForm';
import { usePersonalStore } from '@/features/personal/stores/personalStore';
import type { TransactionFormType } from '@/features/personal/types/transactionForm';

// ==========================================
// Type Selector Component
// ==========================================

interface TypeSelectorProps {
  value: TransactionFormType;
  onChange: (type: TransactionFormType) => void;
}

function TypeSelector({ value, onChange }: TypeSelectorProps) {
  const types: { key: TransactionFormType; label: string; colorClass: string }[] = [
    { key: 'expense', label: 'Expense', colorClass: 'bg-expense' },
    { key: 'income', label: 'Income', colorClass: 'bg-success' },
    { key: 'transfer', label: 'Transfer', colorClass: 'bg-primary' },
  ];

  return (
    <View className="flex-row bg-muted rounded-xl p-1">
      {types.map(({ key, label, colorClass }) => (
        <Pressable
          key={key}
          onPress={() => onChange(key)}
          className={cn(
            'flex-1 py-2.5 rounded-lg items-center justify-center',
            value === key ? colorClass : 'bg-transparent'
          )}
        >
          <Text
            className={cn(
              'font-medium text-sm',
              value === key ? 'text-white' : 'text-muted-foreground'
            )}
          >
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

// ==========================================
// Amount Input Component
// ==========================================

interface AmountInputProps {
  value: string;
  type: TransactionFormType;
  onChange: (amount: string) => void;
  error?: string;
}

function AmountInput({ value, type, onChange, error }: AmountInputProps) {
  const colorClass = {
    expense: 'text-expense',
    income: 'text-success',
    transfer: 'text-primary',
  }[type];

  const prefix = type === 'expense' ? '-' : type === 'income' ? '+' : '';

  return (
    <View className="items-center mb-6">
      <View className="flex-row items-baseline">
        <Text className={cn('text-4xl font-bold tabular-nums', colorClass)}>
          {prefix}${value || '0.00'}
        </Text>
      </View>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType="decimal-pad"
        placeholder="0.00"
        className="absolute opacity-0 w-full h-full"
        accessibilityLabel="Amount input"
      />
      {error && (
        <Text className="text-destructive text-xs mt-1">{error}</Text>
      )}
    </View>
  );
}

// ==========================================
// Date Time Picker Component
// ==========================================

interface DateTimeSelectorProps {
  date: Date;
  time: Date;
  onDateChange: (date: Date) => void;
  onTimeChange: (time: Date) => void;
}

function DateTimeSelector({ date, time, onDateChange, onTimeChange }: DateTimeSelectorProps) {
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  const formatDate = (d: Date) => 
    d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  const formatTime = (d: Date) => 
    d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

  const handleDateConfirm = (selectedDate: Date) => {
    setShowDatePicker(false);
    onDateChange(selectedDate);
  };

  const handleTimeConfirm = (selectedTime: Date) => {
    setShowTimePicker(false);
    onTimeChange(selectedTime);
  };

  return (
    <View className="flex-row gap-3 mb-4">
      {/* Date Button */}
      <Pressable
        onPress={() => setShowDatePicker(true)}
        className="flex-1 flex-row items-center gap-2 bg-secondary rounded-xl px-4 py-3"
      >
        <Icon as={Calendar} size={18} className="text-muted-foreground" />
        <Text className="text-foreground text-sm">{formatDate(date)}</Text>
      </Pressable>

      {/* Time Button */}
      <Pressable
        onPress={() => setShowTimePicker(true)}
        className="flex-1 flex-row items-center gap-2 bg-secondary rounded-xl px-4 py-3"
      >
        <Icon as={Clock} size={18} className="text-muted-foreground" />
        <Text className="text-foreground text-sm">{formatTime(time)}</Text>
      </Pressable>

      {/* Date Picker Modal */}
      <DateTimePickerModal
        isVisible={showDatePicker}
        mode="date"
        date={date}
        onConfirm={handleDateConfirm}
        onCancel={() => setShowDatePicker(false)}
        maximumDate={new Date()}
        display={Platform.OS === 'ios' ? 'inline' : 'default'}
      />

      {/* Time Picker Modal */}
      <DateTimePickerModal
        isVisible={showTimePicker}
        mode="time"
        date={time}
        onConfirm={handleTimeConfirm}
        onCancel={() => setShowTimePicker(false)}
        display={Platform.OS === 'ios' ? 'spinner' : 'default'}
      />
    </View>
  );
}

// ==========================================
// Account Selector Component
// ==========================================

interface AccountSelectorProps {
  label: string;
  value: string | null;
  accounts: { id: string; name: string; type: string; balance: number }[];
  onChange: (accountId: string | null) => void;
  error?: string;
  excludeId?: string;
}

function AccountSelector({ label, value, accounts, onChange, error, excludeId }: AccountSelectorProps) {
  const selectedAccount = accounts.find(a => a.id === value);
  const filteredAccounts = excludeId ? accounts.filter(a => a.id !== excludeId) : accounts;

  return (
    <View className="mb-4">
      <Text className="text-sm text-muted-foreground mb-2">{label}</Text>
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        {filteredAccounts.map(account => (
          <Pressable
            key={account.id}
            onPress={() => onChange(account.id)}
            className={cn(
              'px-4 py-2.5 rounded-xl border min-w-[100px]',
              value === account.id
                ? 'bg-primary/10 border-primary'
                : 'bg-secondary border-transparent'
            )}
          >
            <Text
              className={cn(
                'font-medium',
                value === account.id ? 'text-primary' : 'text-foreground'
              )}
            >
              {account.name}
            </Text>
            <Text className="text-xs text-muted-foreground">
              ${account.balance.toLocaleString()}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      {error && (
        <Text className="text-destructive text-xs mt-1">{error}</Text>
      )}
    </View>
  );
}

// ==========================================
// Category Selector Component
// ==========================================

interface CategorySelectorProps {
  value: string | null;
  categories: { id: string; name: string; icon: any; color: string }[];
  onChange: (categoryId: string | null) => void;
  error?: string;
}

function CategorySelector({ value, categories, onChange, error }: CategorySelectorProps) {
  const selectedCategory = categories.find(c => c.id === value);

  return (
    <View className="mb-4">
      <Text className="text-sm text-muted-foreground mb-2">Category</Text>
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        {categories.map(category => {
          const IconComponent = category.icon;
          const isSelected = value === category.id;
          
          return (
            <Pressable
              key={category.id}
              onPress={() => onChange(category.id)}
              className={cn(
                'px-3 py-2 rounded-xl border items-center gap-1',
                isSelected
                  ? 'bg-primary/10 border-primary'
                  : 'bg-secondary border-transparent'
              )}
            >
              <Icon 
                as={IconComponent} 
                size={20} 
                className={cn(
                  isSelected ? 'text-primary' : `text-${category.color}-500`
                )} 
              />
              <Text
                className={cn(
                  'text-xs',
                  isSelected ? 'text-primary font-medium' : 'text-foreground'
                )}
              >
                {category.name}
              </Text>
              </Pressable>
          );
        })}
      </ScrollView>
      {error && (
        <Text className="text-destructive text-xs mt-1">{error}</Text>
      )}
    </View>
  );
}

// ==========================================
// Attachments Component
// ==========================================

interface AttachmentsSectionProps {
  attachments: string[];
  onPickImage: () => void;
  onTakePhoto: () => void;
  onRemove: (uri: string) => void;
}

function AttachmentsSection({ attachments, onPickImage, onTakePhoto, onRemove }: AttachmentsSectionProps) {
  const canAddMore = attachments.length < 5;

  return (
    <View className="mb-4">
      <Text className="text-sm text-muted-foreground mb-2">Attachments ({attachments.length}/5)</Text>
      
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        {/* Attachment previews */}
        {attachments.map((uri, index) => (
          <View key={uri} className="relative">
            <Image
              source={{ uri }}
              className="w-20 h-20 rounded-xl"
              resizeMode="cover"
            />
            <Pressable
              onPress={() => onRemove(uri)}
              className="absolute -top-2 -right-2 w-6 h-6 bg-destructive rounded-full items-center justify-center"
            >
              <Icon as={X} size={14} className="text-white" />
            </Pressable>
          </View>
        ))}

        {/* Add buttons */}
        {canAddMore && (
          <>
            <Pressable
              onPress={onPickImage}
              className="w-20 h-20 rounded-xl border-2 border-dashed border-border items-center justify-center bg-secondary"
            >
              <Icon as={ImageIcon} size={24} className="text-muted-foreground" />
              <Text className="text-xs text-muted-foreground mt-1">Gallery</Text>
            </Pressable>
            
            {Platform.OS !== 'web' && (
              <Pressable
                onPress={onTakePhoto}
                className="w-20 h-20 rounded-xl border-2 border-dashed border-border items-center justify-center bg-secondary"
              >
                <Icon as={Camera} size={24} className="text-muted-foreground" />
                <Text className="text-xs text-muted-foreground mt-1">Camera</Text>
              </Pressable>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

// ==========================================
// Description Input Component
// ==========================================

interface DescriptionInputProps {
  value: string;
  onChange: (text: string) => void;
}

function DescriptionInput({ value, onChange }: DescriptionInputProps) {
  return (
    <View className="mb-4">
      <Text className="text-sm text-muted-foreground mb-2">Description (optional)</Text>
      <View className="flex-row items-center gap-2 bg-secondary rounded-xl px-4">
        <Icon as={FileText} size={18} className="text-muted-foreground" />
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder="Add a note..."
          placeholderTextColor="#9ca3af"
          className="flex-1 py-3 text-foreground"
          maxLength={200}
        />
      </View>
    </View>
  );
}

// ==========================================
// Main Screen Component
// ==========================================

export default function CreateTransactionScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isDark } = useTheme();
  
  // Store data
  const accounts = usePersonalStore((state) => state.accounts);
  const categories = usePersonalStore((state) => state.categories);
  const fetchAccounts = usePersonalStore((state) => state.fetchAccounts);
  const fetchCategories = usePersonalStore((state) => state.fetchCategories);

  // Form state
  const {
    formState,
    errors,
    isValid,
    isSubmitting,
    setType,
    setAmount,
    setDate,
    setTime,
    setCategory,
    setDescription,
    setAccount,
    setFromAccount,
    setToAccount,
    pickImage,
    takePhoto,
    removeAttachment,
    handleSubmit,
  } = useTransactionForm(() => {
    // Navigate back on success
    router.back();
  });

  // Fetch accounts and categories on mount
  useEffect(() => {
    fetchAccounts();
    fetchCategories();
  }, [fetchAccounts, fetchCategories]);

  // Set default account if not set
  useEffect(() => {
    if (accounts.length > 0 && !formState.accountId) {
      setAccount(accounts[0].id);
    }
    if (accounts.length > 0 && !formState.fromAccountId) {
      setFromAccount(accounts[0].id);
    }
    if (accounts.length > 1 && !formState.toAccountId) {
      setToAccount(accounts[1].id);
    }
  }, [accounts, formState.accountId, formState.fromAccountId, formState.toAccountId, setAccount, setFromAccount, setToAccount]);

  const handleSave = useCallback(async () => {
    const success = await handleSubmit();
    if (success) {
      router.back();
    }
  }, [handleSubmit, router]);

  const handleClose = useCallback(() => {
    // Check if there are unsaved changes
    if (formState.amount || formState.description) {
      Alert.alert(
        'Discard Changes?',
        'You have unsaved changes. Are you sure you want to leave?',
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: 'Discard', 
            style: 'destructive',
            onPress: () => router.back() 
          },
        ]
      );
    } else {
      router.back();
    }
  }, [formState.amount, formState.description, router]);

  // Dynamic header title based on transaction type
  const headerTitle = useMemo(() => {
    switch (formState.type) {
      case 'expense':
        return 'Add Expense';
      case 'income':
        return 'Add Income';
      case 'transfer':
        return 'Transfer Money';
      default:
        return 'New Transaction';
    }
  }, [formState.type]);

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          headerTransparent: false,
          headerTitle,
          headerTitleStyle: {
            fontWeight: 'bold',
          },
          headerLeft: () => (
            <Pressable onPress={handleClose} className="p-2 -ml-2 rounded-full active:bg-muted">
              <Icon as={ArrowLeft} size={22} className="text-foreground" />
            </Pressable>
          ),
          headerRight: () => (
            <Pressable
              onPress={handleSave}
              disabled={!isValid || isSubmitting}
              className={cn(
                'px-4 py-1.5 rounded-full',
                isValid ? 'bg-primary' : 'bg-muted'
              )}
            >
              <Text
                className={cn(
                  'font-medium text-sm',
                  isValid ? 'text-primary-foreground' : 'text-muted-foreground'
                )}
              >
                Save
              </Text>
            </Pressable>
          ),
        }}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView
          className="flex-1 bg-background"
          contentContainerStyle={{ 
            padding: 20,
            paddingBottom: insets.bottom + 100,
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Type Selector */}
          <View className="mb-6">
            <TypeSelector value={formState.type} onChange={setType} />
          </View>

          {/* Date & Time - First row as per user requirements */}
          <DateTimeSelector
            date={formState.date}
            time={formState.time}
            onDateChange={setDate}
            onTimeChange={setTime}
          />

          {/* Amount Input - Second row */}
          <AmountInput
            value={formState.amount}
            type={formState.type}
            onChange={setAmount}
            error={errors.amount}
          />

          {/* Category Selector (placeholder) - Third row */}
          {formState.type !== 'transfer' && (
            <CategorySelector
              value={formState.categoryId}
              categories={categories}
              onChange={setCategory}
              error={errors.categoryId}
            />
          )}

          {/* Account Selector(s) */}
          {formState.type === 'transfer' ? (
            <>
              <AccountSelector
                label="From Account"
                value={formState.fromAccountId}
                accounts={accounts}
                onChange={setFromAccount}
                error={errors.fromAccountId}
                excludeId={formState.toAccountId || undefined}
              />
              <AccountSelector
                label="To Account"
                value={formState.toAccountId}
                accounts={accounts}
                onChange={setToAccount}
                error={errors.toAccountId}
                excludeId={formState.fromAccountId || undefined}
              />
              {errors.sameAccount && (
                <Text className="text-destructive text-xs mb-2">{errors.sameAccount}</Text>
              )}
            </>
          ) : (
            <AccountSelector
              label="Account"
              value={formState.accountId}
              accounts={accounts}
              onChange={setAccount}
              error={errors.accountId}
            />
          )}

          {/* Description/Note with camera icon - Fourth row */}
          <DescriptionInput
            value={formState.description}
            onChange={setDescription}
          />

          {/* Attachments (Receipt images) */}
          <AttachmentsSection
            attachments={formState.attachments}
            onPickImage={pickImage}
            onTakePhoto={takePhoto}
            onRemove={removeAttachment}
          />
        </ScrollView>

        {/* Bottom Save Button */}
        <View
          className="absolute bottom-0 left-0 right-0 p-5 bg-background border-t border-border"
          style={{ paddingBottom: insets.bottom + 20 }}
        >
          <Button
            size="lg"
            onPress={handleSave}
            disabled={!isValid || isSubmitting}
            className="w-full"
          >
            <Text className="text-primary-foreground font-semibold text-base">
              {isSubmitting ? 'Saving...' : 'Save Transaction'}
            </Text>
          </Button>
        </View>
      </KeyboardAvoidingView>
    </>
  );
}
