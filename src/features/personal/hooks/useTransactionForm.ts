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

import { useReducer, useCallback, useMemo, useEffect, useState } from 'react';
import { Alert, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Crypto from 'expo-crypto';
import {
  TransactionFormState,
  TransactionFormErrors,
  TransactionFormAction,
  TransactionFormType,
  createInitialFormState,
} from '../types/transactionForm';
import { usePersonalStore } from '../stores/personalStore';
import type { CreateTransactionInput, UpdateTransactionInput } from '../types';
import { personalApi } from '../api';
import {
  diffAttachments,
  syncTransactionAttachments,
  type AttachmentPlan,
  type AttachmentSyncResult,
} from '../services/attachmentSync';
import type { AttachmentEntity } from '@/services/types';
import { MAX_ATTACHMENT_BYTES } from '@/services/api/attachmentService';
import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';

/** Max receipt photos per transaction. */
export const MAX_ATTACHMENTS = 5;

/**
 * Alert (translated) for attachment work that failed after the transaction
 * itself was saved. The transaction is kept either way.
 */
function reportAttachmentFailures(result: AttachmentSyncResult): void {
  const { uploadFailed, removeFailed, tooLarge } = result;
  if (uploadFailed === 0 && removeFailed === 0) return;
  const lines: string[] = [];
  if (uploadFailed > 0) {
    lines.push(i18n.t('attachments.uploadFailedBody', { count: uploadFailed }));
  }
  if (tooLarge > 0) {
    lines.push(
      i18n.t('attachments.tooLargeBody', {
        count: tooLarge,
        max: Math.round(MAX_ATTACHMENT_BYTES / (1024 * 1024)),
      })
    );
  }
  if (removeFailed > 0) {
    lines.push(i18n.t('attachments.removeFailedBody', { count: removeFailed }));
  }
  Alert.alert(i18n.t('attachments.syncFailedTitle'), lines.join('\n\n'));
}

/** Run an attachment plan in the background once the transaction id is known. */
function syncInBackground(transactionId: string, plan: AttachmentPlan): void {
  if (plan.toUpload.length === 0 && plan.toRemove.length === 0) return;
  syncTransactionAttachments(transactionId, plan)
    .then(reportAttachmentFailures)
    .catch((error) => console.error('[TransactionForm] Attachment sync failed:', error));
}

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
  /**
   * Remove attachment by display URI. A newly picked photo is dropped at once;
   * an attachment loaded in edit mode is only deleted from the server when the
   * edit is saved (discarding the edit keeps it).
   */
  removeAttachment: (uri: string) => void;
  /** Display URIs: loaded attachments (signed URLs) then new local picks */
  attachmentUris: string[];
  /** True while edit mode is loading the existing attachments */
  isLoadingAttachments: boolean;
  /** True when photos were added, or loaded ones removed */
  attachmentsDirty: boolean;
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

/** Messages are translated here, in the UI language at validation time. */
function validateForm(state: TransactionFormState): TransactionFormErrors {
  const errors: TransactionFormErrors = {};

  // Amount validation
  const amount = parseFloat(state.amount);
  if (!state.amount || state.amount.trim() === '') {
    errors.amount = i18n.t('transactionForm.errors.amountRequired');
  } else if (isNaN(amount) || amount <= 0) {
    errors.amount = i18n.t('transactionForm.errors.amountPositive');
  }

  // Category validation (required for expense/income)
  if (state.type !== 'transfer' && !state.categoryId) {
    errors.categoryId = i18n.t('transactionForm.errors.categoryRequired');
  }

  // Account validation
  if (state.type === 'transfer') {
    if (!state.fromAccountId) {
      errors.fromAccountId = i18n.t('transactionForm.errors.fromRequired');
    }
    if (!state.toAccountId) {
      errors.toAccountId = i18n.t('transactionForm.errors.toRequired');
    }
    if (state.fromAccountId && state.toAccountId && state.fromAccountId === state.toAccountId) {
      errors.sameAccount = i18n.t('transactionForm.errors.sameAccount');
    }
  } else {
    if (!state.accountId) {
      errors.accountId = i18n.t('transactionForm.errors.accountRequired');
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
  
  const createTransaction = usePersonalStore((state) => state.createTransaction);
  const updateTransaction = usePersonalStore((state) => state.updateTransaction);

  const editingId = options?.transactionId ?? null;

  // Edit mode: attachments already on the server. Kept outside the reducer so
  // INITIALIZE/RESET (prefill) can't wipe them; formState.attachments holds
  // only new local picks.
  const [existingAttachments, setExistingAttachments] = useState<AttachmentEntity[]>([]);
  const [removedAttachmentIds, setRemovedAttachmentIds] = useState<string[]>([]);
  const [isLoadingAttachments, setIsLoadingAttachments] = useState(false);

  useEffect(() => {
    setExistingAttachments([]);
    setRemovedAttachmentIds([]);
    if (!editingId) return;
    let cancelled = false;
    setIsLoadingAttachments(true);
    personalApi.attachments
      .listForTransaction(editingId)
      .then((rows) => {
        if (!cancelled) setExistingAttachments(rows);
      })
      .catch((error) => {
        console.error('[TransactionForm] Load attachments failed:', error);
        if (!cancelled) {
          Alert.alert(i18n.t('common.error'), i18n.t('attachments.loadFailed'));
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingAttachments(false);
      });
    return () => {
      cancelled = true;
    };
  }, [editingId]);

  const keptAttachments = useMemo(
    () => existingAttachments.filter((a) => a.url && !removedAttachmentIds.includes(a.id)),
    [existingAttachments, removedAttachmentIds]
  );
  const attachmentUris = useMemo(
    () => [...keptAttachments.map((a) => a.url as string), ...formState.attachments],
    [keptAttachments, formState.attachments]
  );
  const attachmentsDirty = formState.attachments.length > 0 || removedAttachmentIds.length > 0;

  // ==========================================
  // Computed Values
  // ==========================================

  // The language keys the memo so messages follow a language switch.
  const { i18n: i18nInstance } = useTranslation();
  const language = i18nInstance.language;
  const errors = useMemo(() => validateForm(formState), [formState, language]);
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
    const loaded = existingAttachments.find((a) => a.url === uri);
    if (loaded) {
      setRemovedAttachmentIds((ids) => (ids.includes(loaded.id) ? ids : [...ids, loaded.id]));
      return;
    }
    dispatch({ type: 'REMOVE_ATTACHMENT', payload: uri });
  }, [existingAttachments]);

  const initializeForm = useCallback((initial: Partial<TransactionFormState>) => {
    dispatch({ type: 'INITIALIZE', payload: initial });
  }, []);

  const resetForm = useCallback(() => {
    dispatch({ type: 'RESET' });
    setRemovedAttachmentIds([]);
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
        i18n.t('transactionForm.attachment.permissionTitle'),
        i18n.t('transactionForm.attachment.photoPermission'),
        [{ text: i18n.t('common.ok') }]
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
        selectionLimit: Math.max(1, MAX_ATTACHMENTS - attachmentUris.length),
      });

      if (!result.canceled) {
        // Android ignores selectionLimit; enforce the cap here.
        result.assets.slice(0, MAX_ATTACHMENTS - attachmentUris.length).forEach((asset) => {
          dispatch({ type: 'ADD_ATTACHMENT', payload: asset.uri });
        });
      }
    } catch (error) {
      console.error('[TransactionForm] Image picker error:', error);
      Alert.alert(i18n.t('common.error'), i18n.t('transactionForm.attachment.pickFailed'));
    }
  }, [requestPermissions, attachmentUris.length]);

  const takePhoto = useCallback(async () => {
    if (Platform.OS === 'web') {
      Alert.alert(i18n.t('transactionForm.attachment.notAvailableTitle'), i18n.t('transactionForm.attachment.cameraWebUnavailable'));
      return;
    }

    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    
    if (status !== 'granted') {
      Alert.alert(
        i18n.t('transactionForm.attachment.permissionTitle'),
        i18n.t('transactionForm.attachment.cameraPermission'),
        [{ text: i18n.t('common.ok') }]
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
      Alert.alert(i18n.t('common.error'), i18n.t('transactionForm.attachment.cameraFailed'));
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
        Alert.alert(i18n.t('transactionForm.validationErrorTitle'), firstError);
      }
      return false;
    }

    // Optimistic: the store applies each write to its arrays synchronously
    // (before its first await), so the UI updates now and the network write +
    // refetch continue in the background. A failure rolls the row back in the
    // store and is surfaced here.
    const reportFailure = (error: unknown) => {
      console.error('[TransactionForm] Save failed:', error);
      Alert.alert(
        i18n.t('transactionForm.notSaved'),
        error instanceof Error ? error.message : i18n.t('transactionForm.saveFailed')
      );
    };

    const amount = parseFloat(formState.amount);
    const dateTime = getCombinedDateTime().toISOString();

    // Receipts upload after the server returns the real transaction id; the
    // optimistic row appears immediately regardless.
    const attachmentPlan = diffAttachments(attachmentUris, existingAttachments);

    if (editingId) {
      // Edit mode: single update; the screen disables switching to transfer
      // while editing, so type stays income/expense.
      const input: UpdateTransactionInput = {
        type: formState.type as 'income' | 'expense',
        amount,
        category: formState.categoryId!,
        description: formState.description,
        date: dateTime,
        accountId: formState.accountId!,
      };
      updateTransaction(editingId, input)
        .then(() => syncInBackground(editingId, attachmentPlan))
        .catch(reportFailure);
    } else if (formState.type === 'transfer') {
      // Two legs of one move between the user's own accounts: type 'transfer'
      // (not income/expense, so stats ignore it), no category, linked by id.
      const transferId = Crypto.randomUUID();
      const leg = (direction: 'in' | 'out', accountId: string): CreateTransactionInput => ({
        type: 'transfer',
        transferDirection: direction,
        transferId,
        amount,
        category: '',
        description: formState.description,
        date: dateTime,
        accountId,
      });
      // Receipts belong to the 'out' leg only.
      Promise.all([
        createTransaction(leg('out', formState.fromAccountId!)),
        createTransaction(leg('in', formState.toAccountId!)),
      ])
        .then(([outLeg]) => syncInBackground(outLeg.id, attachmentPlan))
        .catch(reportFailure);
    } else {
      createTransaction({
        type: formState.type as 'income' | 'expense',
        amount,
        category: formState.categoryId!,
        description: formState.description,
        date: dateTime,
        accountId: formState.accountId!,
      })
        .then((created) => syncInBackground(created.id, attachmentPlan))
        .catch(reportFailure);
    }

    resetForm();
    onSuccess?.();
    return true;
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
    attachmentUris,
    existingAttachments,
  ]);

  // ==========================================
  // Return
  // ==========================================

  return {
    formState,
    errors,
    isValid,
    isSubmitting: false, // Saves are optimistic: nothing to wait on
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
    attachmentUris,
    isLoadingAttachments,
    attachmentsDirty,
    initializeForm,
    resetForm,
    handleSubmit,
    getCombinedDateTime,
  };
}
