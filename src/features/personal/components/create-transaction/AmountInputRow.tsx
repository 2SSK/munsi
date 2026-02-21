/**
 * AmountInputRow Component
 *
 * A row component for displaying and inputting transaction amounts.
 * Shows formatted currency value and integrates with NumericKeypad.
 */

import React, { memo, useCallback, useMemo } from 'react';
import { View, Text, Pressable, TextInput, Platform } from 'react-native';
import { DollarSign, TrendingUp, TrendingDown } from 'lucide-react-native';
import { cn } from '@/shared/utils';
import { formatCurrency } from '@/shared/utils/formatters';
import { Icon } from '@/components/ui/icon';

export interface AmountInputRowProps {
  /** Raw amount string (e.g., "123.45") */
  amount: string;
  /** Transaction type affecting styling */
  transactionType: 'income' | 'expense';
  /** Currency code */
  currency?: string;
  /** Currency symbol */
  currencySymbol?: string;
  /** Whether to show formatted display */
  showFormatted?: boolean;
  /** Whether the input is focused */
  isFocused?: boolean;
  /** Callback when amount changes */
  onAmountChange: (amount: string) => void;
  /** Callback when input is focused */
  onFocus?: () => void;
  /** Callback when input loses focus */
  onBlur?: () => void;
  /** Whether the input is disabled */
  disabled?: boolean;
  /** Placeholder text */
  placeholder?: string;
  /** Custom container class name */
  containerClassName?: string;
  /** Show transaction type indicator */
  showTypeIndicator?: boolean;
  /** Label for the field */
  label?: string;
}

function AmountInputRowComponent({
  amount,
  transactionType,
  currency = 'USD',
  currencySymbol = '$',
  showFormatted = true,
  isFocused = false,
  onAmountChange,
  onFocus,
  onBlur,
  disabled = false,
  placeholder = '0.00',
  containerClassName,
  showTypeIndicator = true,
  label = 'Amount',
}: AmountInputRowProps) {
  // Parse amount for display
  const numericAmount = useMemo(() => {
    const parsed = parseFloat(amount);
    return isNaN(parsed) ? 0 : parsed;
  }, [amount]);

  // Format for display
  const formattedAmount = useMemo(() => {
    if (!amount || amount === '0' || amount === '0.00') {
      return `${currencySymbol}0.00`;
    }
    return formatCurrency(numericAmount, currency);
  }, [amount, numericAmount, currency, currencySymbol]);

  // Determine colors based on transaction type
  const typeColors = useMemo(() => {
    return transactionType === 'income'
      ? {
          bg: 'bg-success/10',
          text: 'text-success',
          icon: 'text-success',
        }
      : {
          bg: 'bg-expense/10',
          text: 'text-expense',
          icon: 'text-expense',
        };
  }, [transactionType]);

  const handleClearAmount = useCallback(() => {
    onAmountChange('');
  }, [onAmountChange]);

  return (
    <View className={cn('bg-card rounded-xl border border-border/50', containerClassName)}>
      {/* Label */}
      <View className="px-4 pt-3 pb-1 flex-row items-center justify-between">
        <Text className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {label}
        </Text>
        {showTypeIndicator && (
          <View className={cn('flex-row items-center gap-1 px-2 py-0.5 rounded-full', typeColors.bg)}>
            <Icon
              as={transactionType === 'income' ? TrendingUp : TrendingDown}
              size={12}
              className={typeColors.icon}
            />
            <Text className={cn('text-xs font-medium capitalize', typeColors.text)}>
              {transactionType}
            </Text>
          </View>
        )}
      </View>

      {/* Amount Display/Input Area */}
      <Pressable
        onPress={onFocus}
        className={cn(
          'flex-row items-center px-4 py-4 gap-3',
          disabled && 'opacity-50'
        )}
        disabled={disabled}
      >
        {/* Currency Icon */}
        <View className={cn('w-12 h-12 rounded-full items-center justify-center', typeColors.bg)}>
          <Icon as={DollarSign} size={24} className={typeColors.icon} />
        </View>

        {/* Amount Display */}
        <View className="flex-1">
          {showFormatted ? (
            <Text
              className={cn(
                'text-3xl font-bold tabular-nums',
                isFocused ? typeColors.text : 'text-foreground'
              )}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {transactionType === 'income' ? '+' : '-'}
              {amount ? formattedAmount : `${currencySymbol}${placeholder}`}
            </Text>
          ) : (
            <TextInput
              value={amount}
              onChangeText={onAmountChange}
              onFocus={onFocus}
              onBlur={onBlur}
              keyboardType="decimal-pad"
              placeholder={placeholder}
              editable={!disabled}
              className={cn(
                'text-3xl font-bold tabular-nums placeholder:text-muted-foreground/50',
                typeColors.text
              )}
              style={{ minWidth: 100 }}
            />
          )}
        </View>

        {/* Clear Button (when has amount) */}
        {amount && amount !== '0' && amount !== '0.00' && !disabled && (
          <Pressable
            onPress={handleClearAmount}
            className="p-2 rounded-full active:bg-muted"
          >
            <Text className="text-sm text-muted-foreground">Clear</Text>
          </Pressable>
        )}
      </Pressable>

      {/* Quick Amount Buttons */}
      <View className="flex-row gap-2 px-4 pb-3">
        {['10', '50', '100', '500'].map((quickAmount) => (
          <Pressable
            key={quickAmount}
            onPress={() => onAmountChange(quickAmount)}
            className={cn(
              'flex-1 py-2 rounded-lg items-center justify-center',
              'bg-secondary active:bg-secondary/80'
            )}
          >
            <Text className="text-sm font-medium text-foreground">
              {currencySymbol}{quickAmount}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export const AmountInputRow = memo(AmountInputRowComponent);
