/**
 * CreateTransactionForm Component
 *
 * Complete form for creating a new transaction.
 * Combines DateTimePickerRow, AmountInputRow, CategoryRow, DescriptionRow,
 * and integrates with NumericKeypad for amount entry.
 */

import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Check } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DateTimePickerRow } from './DateTimePickerRow';
import { AmountInputRow } from './AmountInputRow';
import { CategoryRow } from './CategoryRow';
import { DescriptionRow } from './DescriptionRow';
import { NumericKeypad } from '@/components/NumericKeypad';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/shared/utils';
import { useDateTimePicker } from '../../hooks/useDateTimePicker';
import { useImagePicker, type ImageInfo } from '../../hooks/useImagePicker';
import type { Transaction, Category } from '@/types';

export interface CreateTransactionFormData {
  amount: string;
  transactionType: 'income' | 'expense';
  date: Date;
  categoryId: string | null;
  description: string;
  receiptImage: ImageInfo | null;
  accountId: string;
}

export interface CreateTransactionFormProps {
  /** Initial form data */
  initialData?: Partial<CreateTransactionFormData>;
  /** Default account ID */
  defaultAccountId?: string;
  /** Available categories */
  categories?: Category[];
  /** Callback when form is submitted */
  onSubmit: (data: CreateTransactionFormData) => Promise<void> | void;
  /** Callback when form is cancelled */
  onCancel?: () => void;
  /** Whether the form is in editing mode */
  isEditing?: boolean;
  /** Title shown in header */
  title?: string;
  /** Whether form is submitting */
  isSubmitting?: boolean;
}

export function CreateTransactionForm({
  initialData,
  defaultAccountId,
  categories = [],
  onSubmit,
  onCancel,
  isEditing = false,
  title = 'Add Transaction',
  isSubmitting = false,
}: CreateTransactionFormProps) {
  const router = useRouter();

  // Form state
  const [amount, setAmount] = useState(initialData?.amount || '');
  const [transactionType, setTransactionType] = useState<'income' | 'expense'>(
    initialData?.transactionType || 'expense'
  );
  const [description, setDescription] = useState(initialData?.description || '');
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [isAmountFocused, setIsAmountFocused] = useState(true);

  // Date/Time picker
  const dateTimePicker = useDateTimePicker(initialData?.date);

  // Image picker
  const imagePicker = useImagePicker({
    allowsEditing: true,
    aspect: [4, 3],
    quality: 0.8,
  });

  // Form validation
  const isValid = useMemo(() => {
    return amount && parseFloat(amount) > 0;
  }, [amount]);

  // Handle form submission
  const handleSubmit = useCallback(async () => {
    if (!isValid || isSubmitting) return;

    try {
      const formData: CreateTransactionFormData = {
        amount,
        transactionType,
        date: dateTimePicker.date,
        categoryId: selectedCategory?.id || null,
        description,
        receiptImage: imagePicker.image,
        accountId: defaultAccountId || '',
      };

      await onSubmit(formData);
    } catch (error) {
      console.error('[CreateTransactionForm] Submit error:', error);
      Alert.alert('Error', 'Failed to save transaction. Please try again.');
    }
  }, [
    isValid,
    isSubmitting,
    amount,
    transactionType,
    dateTimePicker.date,
    selectedCategory,
    description,
    imagePicker.image,
    defaultAccountId,
    onSubmit,
  ]);

  // Handle cancel
  const handleCancel = useCallback(() => {
    if (onCancel) {
      onCancel();
    } else {
      router.back();
    }
  }, [onCancel, router]);

  // Toggle transaction type
  const toggleTransactionType = useCallback((type: 'income' | 'expense') => {
    setTransactionType(type);
  }, []);

  // Handle category selection (placeholder)
  const handleCategoryPress = useCallback(() => {
    // TODO: Implement category selection modal/bottom sheet
    Alert.alert('Coming Soon', 'Category selection will be implemented soon.');
  }, []);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      {/* Header */}
      <View className="flex-row items-center justify-between px-4 py-3 border-b border-border/50">
        <Pressable
          onPress={handleCancel}
          className="p-2 -ml-2 rounded-full active:bg-muted"
        >
          <Icon as={ArrowLeft} size={24} className="text-foreground" />
        </Pressable>

        <Text className="text-lg font-semibold text-foreground">{title}</Text>

        <Pressable
          onPress={handleSubmit}
          disabled={!isValid || isSubmitting}
          className={cn(
            'p-2 -mr-2 rounded-full',
            isValid && !isSubmitting ? 'bg-primary' : 'bg-muted'
          )}
        >
          <Icon
            as={Check}
            size={24}
            className={isValid && !isSubmitting ? 'text-primary-foreground' : 'text-muted-foreground'}
          />
        </Pressable>
      </View>

      {/* Form Content */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ padding: 16, paddingBottom: 300 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Transaction Type Toggle */}
          <View className="flex-row bg-muted rounded-xl p-1 mb-4">
            <Pressable
              onPress={() => toggleTransactionType('expense')}
              className={cn(
                'flex-1 py-3 rounded-lg items-center justify-center',
                transactionType === 'expense' ? 'bg-expense shadow-sm' : 'bg-transparent'
              )}
            >
              <Text
                className={cn(
                  'font-semibold',
                  transactionType === 'expense' ? 'text-white' : 'text-muted-foreground'
                )}
              >
                Expense
              </Text>
            </Pressable>
            <Pressable
              onPress={() => toggleTransactionType('income')}
              className={cn(
                'flex-1 py-3 rounded-lg items-center justify-center',
                transactionType === 'income' ? 'bg-success shadow-sm' : 'bg-transparent'
              )}
            >
              <Text
                className={cn(
                  'font-semibold',
                  transactionType === 'income' ? 'text-white' : 'text-muted-foreground'
                )}
              >
                Income
              </Text>
            </Pressable>
          </View>

          {/* Amount Input */}
          <AmountInputRow
            amount={amount}
            transactionType={transactionType}
            isFocused={isAmountFocused}
            onAmountChange={setAmount}
            onFocus={() => setIsAmountFocused(true)}
            onBlur={() => setIsAmountFocused(false)}
            containerClassName="mb-4"
          />

          {/* Date/Time Picker */}
          <DateTimePickerRow
            date={dateTimePicker.date}
            formattedDate={dateTimePicker.formattedDate}
            formattedTime={dateTimePicker.formattedTime}
            isDatePickerVisible={dateTimePicker.isDatePickerVisible}
            isTimePickerVisible={dateTimePicker.isTimePickerVisible}
            onShowDatePicker={dateTimePicker.showDatePicker}
            onHideDatePicker={dateTimePicker.hideDatePicker}
            onShowTimePicker={dateTimePicker.showTimePicker}
            onHideTimePicker={dateTimePicker.hideTimePicker}
            onDateConfirm={dateTimePicker.handleDateConfirm}
            onTimeConfirm={dateTimePicker.handleTimeConfirm}
            containerClassName="mb-4"
          />

          {/* Category Selection */}
          <CategoryRow
            selectedCategory={selectedCategory}
            onPress={handleCategoryPress}
            containerClassName="mb-4"
          />

          {/* Description */}
          <DescriptionRow
            value={description}
            onChangeText={setDescription}
            receiptImage={imagePicker.image}
            onPickFromCamera={imagePicker.pickFromCamera}
            onPickFromGallery={imagePicker.pickFromGallery}
            onRemoveImage={imagePicker.removeImage}
            isImageLoading={imagePicker.isLoading}
            containerClassName="mb-4"
          />
        </ScrollView>

        {/* Numeric Keypad (Fixed at Bottom) */}
        <View className="absolute bottom-0 left-0 right-0 bg-background border-t border-border/50">
          <NumericKeypad
            value={amount}
            onChange={setAmount}
            onSubmit={handleSubmit}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export default CreateTransactionForm;
