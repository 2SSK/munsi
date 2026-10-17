/**
 * Transaction Form Hook
 * 
 * Custom hook for managing transaction form state with validation,
 * image handling, and submission logic.
 * 
 * @module features/personal/hooks
 * 
 * @example
 * ```typescript
 * function CreateTransactionScreen() {
 *   const {
 *     formState,
 *     errors,
 *     setType,
 *     setAmount,
 *     handleSubmit,
 *     pickImage,
 *   } = useTransactionForm();
 * 
 *   return (
 *     <View>
 *       <TypeSelector value={formState.type} onChange={setType} />
 *       <AmountInput value={formState.amount} onChange={setAmount} />
 *       <Button onPress={handleSubmit} disabled={!isValid} />
 *     </View>
 *   );
 * }
 * ```
 */

import { useReducer, useCallback, useMemo } from 'react';
import { Alert, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  TransactionFormState,
  TransactionFormErrors,
  TransactionFormAction,
  TransactionFormType,
  CreateTransferInput,
  createInitialFormState,
} from '../types/transactionForm';
import { usePersonalStore } from '../stores/personalStore';
import type { CreateTransactionInput, UpdateTransactionInput } from '../types';

// ==========================================
// Reducer
// ==========================================

function formReducer(state: TransactionFormState, action: TransactionFormAction): TransactionFormState {
  switch (action.type) {
    case 'SET_TYPE':
      return { ...state, type: action.payload };
    case 'SET_AMOUNT':
      // Only allow valid number input
      const sanitized = action.payload.replace(/[^0-9.]/g, '');
      // Prevent multiple decimal points
      const parts = sanitized.split('.');
      const formatted = parts.length > 2 
        ? `${parts[0]}.${parts.slice(1).join('')}`
        : sanitized;
      return { ...state, amount: formatted };
    case 'SET_DATE':
      return { ...state, date: action.payload };
    case 'SET_TIME':
      return { ...state, time: action.payload };
    case 'SET_CATEGORY':
      return { ...state, categoryId: action.payload };
    case 'SET_DESCRIPTION':
      return { ...state, description: action.payload };
    case 'ADD_ATTACHMENT':
      return { ...state, attachments: [...state.attachments, action.payload] };
    case 'REMOVE_ATTACHMENT':
      return { 
        ...state, 
        attachments: state.attachments.filter(uri => uri !== action.payload) 
      };
    case 'SET_FROM_ACCOUNT':
      return { ...state, fromAccountId: action.payload };
    case 'SET_TO_ACCOUNT':
      return { ...state, toAccountId: action.payload };
    case 'SET_ACCOUNT':
      return { ...state, accountId: action.payload };
    case 'INITIALIZE':
      // Replace the whole state with a fresh base + provided overrides.
      // Used by the edit flow to prefill the form from an existing
      // transaction without carrying over stale values.
      return createInitialFormState(action.payload);
    case 'RESET':
      return createInitialFormState();
    default:
      return state;
  }
}

// ==========================================
// Hook Return Type
// ==========================================

export interface UseTransactionFormReturn {
  /** Current form state */
  formState: TransactionFormState;
  /** Validation errors */
  errors: TransactionFormErrors;
  /** Whether form is valid for submission */
  isValid: boolean;
  /** Whether form is currently submitting */
  isSubmitting: boolean;
  /** Set transaction type */
  setType: (type: TransactionFormType) => void;
  /** Set amount value */
  setAmount: (amount: string) => void;
  /** Set transaction date */
  setDate: (date: Date) => void;
  /** Set transaction time */
  setTime: (time: Date) => void;
  /** Set category */
  setCategory: (categoryId: string | null) => void;
  /** Set description */
  setDescription: (description: string) => void;
  /** Set account for expense/income */
  setAccount: (accountId: string | null) => void;
  /** Set source account for transfer */
  setFromAccount: (accountId: string | null) => void;
  /** Set destination account for transfer */
  setToAccount: (accountId: string | null) => void;
  /** Prefill the form (edit mode). Replaces state with fresh base + overrides */
  initializeForm: (initial: Partial<TransactionFormState>) => void;
  /** Pick image from gallery */
  pickImage: () => Promise<void>;
  /** Take photo with camera */
  takePhoto: () => Promise<void>;
  /** Remove attachment */
  removeAttachment: (uri: string) => void;
  /** Reset form to initial state */
  resetForm: () => void;
  /** Validate and submit form (creates or updates per options.transactionId) */
  handleSubmit: () => Promise<boolean>;
  /** Get combined datetime */
  getCombinedDateTime: () => Date;
}

/**
 * Options for the transaction form
 */
export interface TransactionFormOptions {
  /**
   * When set, the form runs in edit mode: submitting calls
   * `updateTransaction(transactionId, ...)` instead of `createTransaction(...)`.
   * Prefill the fields with `initializeForm`.
   */
  transactionId?: string | null;
}

// ==========================================
// Validation
// ==========================================

function validateForm(state: TransactionFormState): TransactionFormErrors {
  const errors: TransactionFormErrors = {};

  // Amount validation
  const amount = parseFloat(state.amount);
  if (!state.amount || state.amount.trim() === '') {
    errors.amount = 'Amount is required';
  } else if (isNaN(amount) || amount <= 0) {
    errors.amount = 'Amount must be greater than 0';
  }

  // Category validation (required for expense/income)
  if (state.type !== 'transfer' && !state.categoryId) {
    errors.categoryId = 'Category is required';
  }

  // Account validation
  if (state.type === 'transfer') {
    if (!state.fromAccountId) {
      errors.fromAccountId = 'Source account is required';
    }
    if (!state.toAccountId) {
      errors.toAccountId = 'Destination account is required';
    }
    if (state.fromAccountId && state.toAccountId && state.fromAccountId === state.toAccountId) {
      errors.sameAccount = 'Source and destination accounts must be different';
    }
  } else {
    if (!state.accountId) {
      errors.accountId = 'Account is required';
    }
  }

  return errors;
}

// ==========================================
// Hook Implementation
// ==========================================

/**
 * Hook for managing transaction form state
 * 
 * Handles form validation, image picking, and submission to the store.
 * 
 * @param onSuccess - Callback called after successful submission
 * @param options - Optional configuration. Pass `{ transactionId }` to run in
 * edit mode: submission updates the existing transaction instead of creating.
 * @returns Form state, actions, and handlers
 */
export function useTransactionForm(
  onSuccess?: () => void,
  options?: TransactionFormOptions,
): UseTransactionFormReturn {
  const [formState, dispatch] = useReducer(formReducer, undefined, createInitialFormState);
  const [isSubmitting, setIsSubmitting] = useReducer((_: boolean, value: boolean) => value, false);
  
  const createTransaction = usePersonalStore((state) => state.createTransaction);
  const updateTransaction = usePersonalStore((state) => state.updateTransaction);

  const editingId = options?.transactionId ?? null;

  // ==========================================
  // Computed Values
  // ==========================================

  const errors = useMemo(() => validateForm(formState), [formState]);
  const isValid = useMemo(() => Object.keys(errors).length === 0, [errors]);

  // ==========================================
  // Actions
  // ==========================================

  const setType = useCallback((type: TransactionFormType) => {
    dispatch({ type: 'SET_TYPE', payload: type });
  }, []);

  const setAmount = useCallback((amount: string) => {
    dispatch({ type: 'SET_AMOUNT', payload: amount });
  }, []);

  const setDate = useCallback((date: Date) => {
    dispatch({ type: 'SET_DATE', payload: date });
  }, []);

  const setTime = useCallback((time: Date) => {
    dispatch({ type: 'SET_TIME', payload: time });
  }, []);

  const setCategory = useCallback((categoryId: string | null) => {
    dispatch({ type: 'SET_CATEGORY', payload: categoryId });
  }, []);

  const setDescription = useCallback((description: string) => {
    dispatch({ type: 'SET_DESCRIPTION', payload: description });
  }, []);

  const setAccount = useCallback((accountId: string | null) => {
    dispatch({ type: 'SET_ACCOUNT', payload: accountId });
  }, []);

  const setFromAccount = useCallback((accountId: string | null) => {
    dispatch({ type: 'SET_FROM_ACCOUNT', payload: accountId });
  }, []);

  const setToAccount = useCallback((accountId: string | null) => {
    dispatch({ type: 'SET_TO_ACCOUNT', payload: accountId });
  }, []);

  const removeAttachment = useCallback((uri: string) => {
    dispatch({ type: 'REMOVE_ATTACHMENT', payload: uri });
  }, []);

  const initializeForm = useCallback((initial: Partial<TransactionFormState>) => {
    dispatch({ type: 'INITIALIZE', payload: initial });
  }, []);

  const resetForm = useCallback(() => {
    dispatch({ type: 'RESET' });
  }, []);

  // ==========================================
  // Image Handling
  // ==========================================

  const requestPermissions = useCallback(async (): Promise<boolean> => {
    if (Platform.OS === 'web') {
      return true;
    }

    const { status: existingStatus } = await ImagePicker.getMediaLibraryPermissionsAsync();
    
    if (existingStatus === 'granted') {
      return true;
    }

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (status !== 'granted') {
      Alert.alert(
        'Permission Required',
        'Please grant access to your photo library to attach images.',
        [{ text: 'OK' }]
      );
      return false;
    }

    return true;
  }, []);

  const pickImage = useCallback(async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        quality: 0.8,
        selectionLimit: 5 - formState.attachments.length, // Max 5 attachments
      });

      if (!result.canceled) {
        result.assets.forEach((asset) => {
          dispatch({ type: 'ADD_ATTACHMENT', payload: asset.uri });
        });
      }
    } catch (error) {
      console.error('[TransactionForm] Image picker error:', error);
      Alert.alert('Error', 'Failed to pick image. Please try again.');
    }
  }, [requestPermissions, formState.attachments.length]);

  const takePhoto = useCallback(async () => {
    if (Platform.OS === 'web') {
      Alert.alert('Not Available', 'Camera is not available on web.');
      return;
    }

    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    
    if (status !== 'granted') {
      Alert.alert(
        'Permission Required',
        'Please grant access to your camera to take photos.',
        [{ text: 'OK' }]
      );
      return;
    }

    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        dispatch({ type: 'ADD_ATTACHMENT', payload: result.assets[0].uri });
      }
    } catch (error) {
      console.error('[TransactionForm] Camera error:', error);
      Alert.alert('Error', 'Failed to take photo. Please try again.');
    }
  }, []);

  // ==========================================
  // DateTime Helpers
  // ==========================================

  const getCombinedDateTime = useCallback((): Date => {
    const { date, time } = formState;
    const combined = new Date(date);
    combined.setHours(time.getHours());
    combined.setMinutes(time.getMinutes());
    combined.setSeconds(0);
    combined.setMilliseconds(0);
    return combined;
  }, [formState]);

  // ==========================================
  // Submission
  // ==========================================

  const handleSubmit = useCallback(async (): Promise<boolean> => {
    if (!isValid) {
      // Show first error
      const firstError = Object.values(errors)[0];
      if (firstError) {
        Alert.alert('Validation Error', firstError);
      }
      return false;
    }

    setIsSubmitting(true);

    try {
      const amount = parseFloat(formState.amount);
      const dateTime = getCombinedDateTime();

      if (editingId) {
        // Edit mode: single update; the screen disables switching to
        // transfer while editing, so type stays income/expense.
        const input: UpdateTransactionInput = {
          type: formState.type as 'income' | 'expense',
          amount,
          category: formState.categoryId!,
          description: formState.description,
          date: dateTime.toISOString(),
          accountId: formState.accountId!,
        };
        await updateTransaction(editingId, input);
      } else if (formState.type === 'transfer') {
        // Create transfer transactions
        const transferInput: CreateTransferInput = {
          fromAccountId: formState.fromAccountId!,
          toAccountId: formState.toAccountId!,
          amount,
          date: dateTime.toISOString(),
          description: formState.description,
          attachments: formState.attachments,
        };
        
        // TODO: Implement transfer creation in store
        console.log('[TransactionForm] Transfer input:', transferInput);
        
        // For now, create two transactions
        await Promise.all([
          createTransaction({
            type: 'expense',
            amount,
            category: 'transfer',
            description: formState.description || `Transfer to ${formState.toAccountId}`,
            date: dateTime.toISOString(),
            accountId: formState.fromAccountId!,
          }),
          createTransaction({
            type: 'income',
            amount,
            category: 'transfer',
            description: formState.description || `Transfer from ${formState.fromAccountId}`,
            date: dateTime.toISOString(),
            accountId: formState.toAccountId!,
          }),
        ]);
      } else {
        // Create expense or income transaction
        const input: CreateTransactionInput = {
          type: formState.type as 'income' | 'expense',
          amount,
          category: formState.categoryId!,
          description: formState.description,
          date: dateTime.toISOString(),
          accountId: formState.accountId!,
        };

        await createTransaction(input);
      }

      resetForm();
      onSuccess?.();
      return true;
    } catch (error) {
      console.error('[TransactionForm] Submit error:', error);
      Alert.alert(
        'Error',
        error instanceof Error ? error.message : 'Failed to save transaction'
      );
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }, [
    isValid,
    errors,
    formState,
    getCombinedDateTime,
    createTransaction,
    updateTransaction,
    editingId,
    resetForm,
    onSuccess,
  ]);

  // ==========================================
  // Return
  // ==========================================

  return {
    formState,
    errors,
    isValid,
    isSubmitting: false, // Managed by reducer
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
    initializeForm,
    resetForm,
    handleSubmit,
    getCombinedDateTime,
  };
}
