/**
 * Transaction Form Types
 * 
 * Type definitions for the transaction creation form including
 * expense, income, and transfer transaction types.
 * 
 * @module features/personal/types
 */

// ==========================================
// Transaction Types
// ==========================================

/**
 * Transaction type for form - includes transfer
 */
export type TransactionFormType = 'expense' | 'income' | 'transfer';

/**
 * Form state for creating a transaction
 */
export interface TransactionFormState {
  /** Transaction type */
  type: TransactionFormType;
  /** Amount as string for input handling */
  amount: string;
  /** Transaction date */
  date: Date;
  /** Transaction time */
  time: Date;
  /** Selected category ID */
  categoryId: string | null;
  /** Transaction description/note */
  description: string;
  /** Image attachment URIs */
  attachments: string[];
  /** Source account for transfers */
  fromAccountId: string | null;
  /** Destination account for transfers */
  toAccountId: string | null;
  /** Account for expense/income */
  accountId: string | null;
}

/**
 * Validation errors for the form
 */
export interface TransactionFormErrors {
  amount?: string;
  date?: string;
  categoryId?: string;
  accountId?: string;
  fromAccountId?: string;
  toAccountId?: string;
  sameAccount?: string;
}

/**
 * Input for creating a transfer transaction
 */
export interface CreateTransferInput {
  /** Shared by both legs (transactions.metadata.transfer_id) */
  transferId: string;
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  /** ISO instant or 'YYYY-MM-DD' */
  date: string;
  description?: string;
}

// ==========================================
// Form Action Types
// ==========================================

/**
 * Form action type for reducer
 */
export type TransactionFormAction =
  | { type: 'SET_TYPE'; payload: TransactionFormType }
  | { type: 'SET_AMOUNT'; payload: string }
  | { type: 'SET_DATE'; payload: Date }
  | { type: 'SET_TIME'; payload: Date }
  | { type: 'SET_CATEGORY'; payload: string | null }
  | { type: 'SET_DESCRIPTION'; payload: string }
  | { type: 'ADD_ATTACHMENT'; payload: string }
  | { type: 'REMOVE_ATTACHMENT'; payload: string }
  | { type: 'SET_FROM_ACCOUNT'; payload: string | null }
  | { type: 'SET_TO_ACCOUNT'; payload: string | null }
  | { type: 'SET_ACCOUNT'; payload: string | null }
  | { type: 'INITIALIZE'; payload: Partial<TransactionFormState> }
  | { type: 'RESET' };

/**
 * Initial form state factory
 *
 * @param initial - Optional overrides applied on top of a fresh state. Used
 * by the edit flow to prefill the form from an existing transaction while
 * always starting from a clean date/time base.
 */
export function createInitialFormState(
  initial?: Partial<TransactionFormState>,
): TransactionFormState {
  const now = new Date();
  return {
    type: 'expense',
    amount: '',
    date: now,
    time: now,
    categoryId: null,
    description: '',
    attachments: [],
    fromAccountId: null,
    toAccountId: null,
    accountId: null,
    ...initial,
  };
}
