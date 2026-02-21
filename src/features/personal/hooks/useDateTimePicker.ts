/**
 * useDateTimePicker Hook
 *
 * Manages date and time picker state for transaction forms.
 * Provides individual pickers for date and time with formatted display values.
 */

import { useState, useCallback } from 'react';
import { formatDate, formatTime } from '@/shared/utils/formatters';

export interface UseDateTimePickerReturn {
  /** Current selected date */
  date: Date;
  /** Formatted date string for display (e.g., "Jan 15, 2024") */
  formattedDate: string;
  /** Formatted time string for display (e.g., "3:45 PM") */
  formattedTime: string;
  /** Whether the date picker modal is visible */
  isDatePickerVisible: boolean;
  /** Whether the time picker modal is visible */
  isTimePickerVisible: boolean;
  /** Show the date picker modal */
  showDatePicker: () => void;
  /** Hide the date picker modal */
  hideDatePicker: () => void;
  /** Show the time picker modal */
  showTimePicker: () => void;
  /** Hide the time picker modal */
  hideTimePicker: () => void;
  /** Handle date selection from picker */
  handleDateConfirm: (selectedDate: Date) => void;
  /** Handle time selection from picker */
  handleTimeConfirm: (selectedTime: Date) => void;
  /** Reset to current date/time */
  resetDateTime: () => void;
  /** Set a specific date directly */
  setDate: (date: Date) => void;
}

/**
 * Hook for managing date and time picker state
 *
 * @param initialDate - Optional initial date (defaults to now)
 * @returns DateTime picker state and handlers
 *
 * @example
 * ```tsx
 * const {
 *   date,
 *   formattedDate,
 *   formattedTime,
 *   isDatePickerVisible,
 *   showDatePicker,
 *   hideDatePicker,
 *   handleDateConfirm,
 * } = useDateTimePicker();
 *
 * return (
 *   <>
 *     <Pressable onPress={showDatePicker}>
 *       <Text>{formattedDate}</Text>
 *     </Pressable>
 *     <DateTimePickerModal
 *       isVisible={isDatePickerVisible}
 *       mode="date"
 *       onConfirm={handleDateConfirm}
 *       onCancel={hideDatePicker}
 *     />
 *   </>
 * );
 * ```
 */
export function useDateTimePicker(initialDate?: Date): UseDateTimePickerReturn {
  const [date, setDate] = useState<Date>(initialDate || new Date());
  const [isDatePickerVisible, setIsDatePickerVisible] = useState(false);
  const [isTimePickerVisible, setIsTimePickerVisible] = useState(false);

  const formattedDate = formatDate(date, 'medium');
  const formattedTime = formatTime(date);

  const showDatePicker = useCallback(() => {
    setIsDatePickerVisible(true);
  }, []);

  const hideDatePicker = useCallback(() => {
    setIsDatePickerVisible(false);
  }, []);

  const showTimePicker = useCallback(() => {
    setIsTimePickerVisible(true);
  }, []);

  const hideTimePicker = useCallback(() => {
    setIsTimePickerVisible(false);
  }, []);

  const handleDateConfirm = useCallback((selectedDate: Date) => {
    // Preserve the time from current date when changing date
    const newDate = new Date(date);
    newDate.setFullYear(
      selectedDate.getFullYear(),
      selectedDate.getMonth(),
      selectedDate.getDate()
    );
    setDate(newDate);
    hideDatePicker();
  }, [date, hideDatePicker]);

  const handleTimeConfirm = useCallback((selectedTime: Date) => {
    // Preserve the date from current date when changing time
    const newDate = new Date(date);
    newDate.setHours(
      selectedTime.getHours(),
      selectedTime.getMinutes(),
      0,
      0
    );
    setDate(newDate);
    hideTimePicker();
  }, [date, hideTimePicker]);

  const resetDateTime = useCallback(() => {
    setDate(new Date());
  }, []);

  return {
    date,
    formattedDate,
    formattedTime,
    isDatePickerVisible,
    isTimePickerVisible,
    showDatePicker,
    hideDatePicker,
    showTimePicker,
    hideTimePicker,
    handleDateConfirm,
    handleTimeConfirm,
    resetDateTime,
    setDate,
  };
}
