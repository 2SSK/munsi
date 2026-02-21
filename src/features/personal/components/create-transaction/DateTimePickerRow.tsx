/**
 * DateTimePickerRow Component
 *
 * A row component displaying date and time with individual pickers.
 * Uses react-native-modal-datetime-picker for native date/time selection.
 */

import React, { memo } from 'react';
import { View, Text, Pressable, Platform } from 'react-native';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import { Calendar, Clock } from 'lucide-react-native';
import { cn } from '@/shared/utils';
import { Icon } from '@/components/ui/icon';

export interface DateTimePickerRowProps {
  /** Currently selected date */
  date: Date;
  /** Formatted date string for display */
  formattedDate: string;
  /** Formatted time string for display */
  formattedTime: string;
  /** Whether date picker is visible */
  isDatePickerVisible: boolean;
  /** Whether time picker is visible */
  isTimePickerVisible: boolean;
  /** Show date picker */
  onShowDatePicker: () => void;
  /** Hide date picker */
  onHideDatePicker: () => void;
  /** Show time picker */
  onShowTimePicker: () => void;
  /** Hide time picker */
  onHideTimePicker: () => void;
  /** Handle date confirmation */
  onDateConfirm: (date: Date) => void;
  /** Handle time confirmation */
  onTimeConfirm: (time: Date) => void;
  /** Optional label */
  label?: string;
  /** Minimum selectable date */
  minimumDate?: Date;
  /** Maximum selectable date */
  maximumDate?: Date;
  /** Whether the row is disabled */
  disabled?: boolean;
  /** Custom container class name */
  containerClassName?: string;
}

function DateTimePickerRowComponent({
  date,
  formattedDate,
  formattedTime,
  isDatePickerVisible,
  isTimePickerVisible,
  onShowDatePicker,
  onHideDatePicker,
  onShowTimePicker,
  onHideTimePicker,
  onDateConfirm,
  onTimeConfirm,
  label = 'Date & Time',
  minimumDate,
  maximumDate,
  disabled = false,
  containerClassName,
}: DateTimePickerRowProps) {
  return (
    <View className={cn('bg-card rounded-xl border border-border/50', containerClassName)}>
      {/* Label */}
      <View className="px-4 pt-3 pb-1">
        <Text className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {label}
        </Text>
      </View>

      {/* Date/Time Row */}
      <View className="flex-row items-center px-4 py-3">
        {/* Date Section */}
        <Pressable
          onPress={disabled ? undefined : onShowDatePicker}
          className={cn(
            'flex-1 flex-row items-center gap-3 py-2',
            disabled ? 'opacity-50' : 'active:opacity-70'
          )}
          disabled={disabled}
        >
          <View className="w-9 h-9 rounded-full bg-primary/10 items-center justify-center">
            <Icon as={Calendar} size={18} className="text-primary" />
          </View>
          <View className="flex-1">
            <Text className="text-sm font-medium text-foreground">
              {formattedDate}
            </Text>
          </View>
        </Pressable>

        {/* Divider */}
        <View className="w-px h-8 bg-border mx-2" />

        {/* Time Section */}
        <Pressable
          onPress={disabled ? undefined : onShowTimePicker}
          className={cn(
            'flex-row items-center gap-3 py-2',
            disabled ? 'opacity-50' : 'active:opacity-70'
          )}
          disabled={disabled}
        >
          <View className="w-9 h-9 rounded-full bg-primary/10 items-center justify-center">
            <Icon as={Clock} size={18} className="text-primary" />
          </View>
          <View className="flex-1">
            <Text className="text-sm font-medium text-foreground">
              {formattedTime}
            </Text>
          </View>
        </Pressable>
      </View>

      {/* Date Picker Modal */}
      <DateTimePickerModal
        isVisible={isDatePickerVisible}
        mode="date"
        date={date}
        onConfirm={onDateConfirm}
        onCancel={onHideDatePicker}
        minimumDate={minimumDate}
        maximumDate={maximumDate}
        display={Platform.OS === 'ios' ? 'inline' : 'default'}
      />

      {/* Time Picker Modal */}
      <DateTimePickerModal
        isVisible={isTimePickerVisible}
        mode="time"
        date={date}
        onConfirm={onTimeConfirm}
        onCancel={onHideTimePicker}
        display={Platform.OS === 'ios' ? 'spinner' : 'default'}
      />
    </View>
  );
}

export const DateTimePickerRow = memo(DateTimePickerRowComponent);
