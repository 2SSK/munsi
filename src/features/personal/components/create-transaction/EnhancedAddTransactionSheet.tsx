/**
 * EnhancedAddTransactionSheet Component
 *
 * An improved bottom sheet for creating transactions using the new form components.
 * Provides a complete transaction creation experience within a modal bottom sheet.
 */

import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { X } from 'lucide-react-native';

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
import type { Category, Transaction } from '@/types';

export interface EnhancedAddTransactionSheetProps {
  /** Whether the sheet is open */
  isOpen: boolean;
  /** Callback to close the sheet */
  onClose: () => void;
  /** Title displayed in the header */
  title?: string;
  /** Callback when transaction is saved */
  onSave?: (transaction: {
    amount: number;
    type: 'income' | 'expense';
    date: Date;
    description: string;
    categoryId: string | null;
    receiptImage: ImageInfo | null;
  }) => void | Promise<void>;
  /** Available accounts for selection */
  accounts?: { id: string; name: string }[];
  /** Default account ID */
  defaultAccountId?: string;
  /** Available categories */
  categories?: Category[];
}

export function EnhancedAddTransactionSheet({
  isOpen,
  onClose,
  title = 'Add Transaction',
  onSave,
  accounts = [],
  defaultAccountId,
  categories = [],
}: EnhancedAddTransactionSheetProps) {
  // Form state
  const [amount, setAmount] = useState('');
  const [transactionType, setTransactionType] = useState<'income' | 'expense'>('expense');
  const [description, setDescription] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Hooks
  const dateTimePicker = useDateTimePicker();
  const imagePicker = useImagePicker({
    allowsEditing: true,
    aspect: [4, 3],
    quality: 0.8,
  });

  // Reset form when sheet opens
  React.useEffect(() => {
    if (isOpen) {
      setAmount('');
      setTransactionType('expense');
      setDescription('');
      setSelectedCategory(null);
      dateTimePicker.resetDateTime();
      imagePicker.removeImage();
    }
  }, [isOpen]);

  // Form validation
  const isValid = useMemo(() => {
    return amount && parseFloat(amount) > 0;
  }, [amount]);

  // Handle save
  const handleSave = useCallback(async () => {
    if (!isValid || isSubmitting) return;

    setIsSubmitting(true);
    try {
      if (onSave) {
        await onSave({
          amount: parseFloat(amount),
          type: transactionType,
          date: dateTimePicker.date,
          description,
          categoryId: selectedCategory?.id || null,
          receiptImage: imagePicker.image,
        });
      }

      onClose();
    } catch (error) {
      console.error('[EnhancedAddTransactionSheet] Save error:', error);
      Alert.alert('Error', 'Failed to save transaction. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }, [
    isValid,
    isSubmitting,
    amount,
    transactionType,
    dateTimePicker.date,
    description,
    selectedCategory,
    imagePicker.image,
    onSave,
    onClose,
  ]);

  // Handle category selection
  const handleCategoryPress = useCallback(() => {
    Alert.alert('Coming Soon', 'Category selection will be implemented soon.');
  }, []);

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1 justify-end"
      >
        <Pressable className="absolute inset-0 bg-black/50" onPress={onClose} />

        <View className="bg-background rounded-t-3xl overflow-hidden border-t border-border max-h-[90%]">
          {/* Header */}
          <View className="flex-row items-center justify-between px-5 py-4 border-b border-border/50">
            <Text className="text-lg font-semibold text-foreground">{title}</Text>
            <Pressable onPress={onClose} className="p-2 -mr-2 active:opacity-50">
              <Icon as={X} size={24} className="text-muted-foreground" />
            </Pressable>
          </View>

          {/* Form Content */}
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ padding: 16 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Transaction Type Toggle */}
            <View className="flex-row bg-muted rounded-xl p-1 mb-4">
              <Pressable
                onPress={() => setTransactionType('expense')}
                className={cn(
                  'flex-1 py-2.5 rounded-lg items-center justify-center',
                  transactionType === 'expense' ? 'bg-expense shadow-sm' : 'bg-transparent'
                )}
              >
                <Text
                  className={cn(
                    'font-medium',
                    transactionType === 'expense' ? 'text-white' : 'text-muted-foreground'
                  )}
                >
                  Expense
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setTransactionType('income')}
                className={cn(
                  'flex-1 py-2.5 rounded-lg items-center justify-center',
                  transactionType === 'income' ? 'bg-success shadow-sm' : 'bg-transparent'
                )}
              >
                <Text
                  className={cn(
                    'font-medium',
                    transactionType === 'income' ? 'text-white' : 'text-muted-foreground'
                  )}
                >
                  Income
                </Text>
              </Pressable>
            </View>

            {/* Amount Display */}
            <View className="items-center mb-6 py-4">
              <Text
                className={cn(
                  'text-4xl font-bold tabular-nums',
                  transactionType === 'expense' ? 'text-expense' : 'text-success'
                )}
              >
                {transactionType === 'expense' ? '-' : '+'}${amount || '0.00'}
              </Text>
            </View>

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

          {/* Numeric Keypad */}
          <View className="border-t border-border/50">
            <NumericKeypad value={amount} onChange={setAmount} onSubmit={handleSave} />
          </View>

          {/* Save Button */}
          <View className="px-5 pb-8 pt-2 border-t border-border/50">
            <Button
              size="lg"
              onPress={handleSave}
              disabled={!isValid || isSubmitting}
              className={cn(
                'w-full',
                !isValid && 'opacity-50'
              )}
            >
              <Text className="text-primary-foreground font-semibold text-base">
                {isSubmitting ? 'Saving...' : 'Save Transaction'}
              </Text>
            </Button>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default EnhancedAddTransactionSheet;
