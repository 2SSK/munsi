/**
 * Service Layer Types
 * 
 * Core interfaces and types for the service layer architecture.
 * Supports both mock and API implementations through a common interface.
 * 
 * @module services/types
 */

import type { Transaction, Account } from '@/types';

// ==========================================
// Error Handling
// ==========================================

/**
 * Standard error codes for service operations
 */
export type ServiceErrorCode =
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'CONFLICT'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'NOT_IMPLEMENTED'
  | 'INTERNAL_ERROR';

/**
 * Custom error class for service operations
 */
export class ServiceError extends Error {
  constructor(
    message: string,
    public code: ServiceErrorCode,
    public statusCode: number = 500,
    public details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ServiceError';
  }

  /**
   * Create a NOT_FOUND error
   */
  static notFound(resource: string, id?: string): ServiceError {
    return new ServiceError(
      `${resource}${id ? ` with id "${id}"` : ''} not found`,
      'NOT_FOUND',
      404
    );
  }

  /**
   * Create a VALIDATION_ERROR
   */
  static validation(message: string, details?: Record<string, unknown>): ServiceError {
    return new ServiceError(message, 'VALIDATION_ERROR', 400, details);
  }

  /**
   * Create an UNAUTHORIZED error
   */
  static unauthorized(message: string = 'Unauthorized'): ServiceError {
    return new ServiceError(message, 'UNAUTHORIZED', 401);
  }

  /**
   * Create a NOT_IMPLEMENTED error
   */
  static notImplemented(operation: string): ServiceError {
    return new ServiceError(
      `${operation} is not implemented in API service`,
      'NOT_IMPLEMENTED',
      501
    );
  }
}

// ==========================================
// Service Configuration
// ==========================================

/**
 * Configuration options for services
 */
export interface ServiceConfig {
  /** Enable debug logging */
  debug?: boolean;
  /** Request timeout in milliseconds */
  timeout?: number;
  /** Base URL for API services */
  baseUrl?: string;
}

// ==========================================
// Transaction Service Types
// ==========================================

/**
 * Parameters for listing transactions
 */
export interface TransactionListParams {
  /** Filter by account ID */
  accountId?: string;
  /** Filter by category */
  category?: string;
  /** Filter by transaction type */
  type?: 'income' | 'expense';
  /** Filter by date range - start date (ISO string) */
  startDate?: string;
  /** Filter by date range - end date (ISO string) */
  endDate?: string;
  /** Maximum number of results */
  limit?: number;
  /** Number of results to skip */
  offset?: number;
  /** Sort by field */
  sortBy?: 'date' | 'amount' | 'created_at';
  /** Sort direction */
  sortOrder?: 'asc' | 'desc';
}

/**
 * Data for creating a new transaction
 */
export interface CreateTransactionData {
  description: string;
  amount: number;
  type: 'income' | 'expense' | 'transfer';
  /** Category ID; null for transfer legs (they are not income or spending) */
  category: string | null;
  /** Transfer legs: direction + pair id, stored in transactions.metadata */
  transferDirection?: 'in' | 'out';
  transferId?: string;
  /** Account ID (feature layer resolves id-or-name before calling the service) */
  accountId: string;
  date: string;
  /** Optional: resolved by requireUserId() when omitted */
  userId?: string;
}

/**
 * Data for updating an existing transaction
 */
export interface UpdateTransactionData {
  description?: string;
  amount?: number;
  type?: 'income' | 'expense';
  category?: string;
  accountId?: string;
  date?: string;
}

/**
 * Transaction service interface
 */
export interface ITransactionService {
  /**
   * List transactions with optional filtering
   */
  list(params: TransactionListParams): Promise<Transaction[]>;

  /**
   * Get a single transaction by ID
   */
  getById(id: string): Promise<Transaction | null>;

  /**
   * Create a new transaction
   */
  create(data: CreateTransactionData): Promise<Transaction>;

  /**
   * Update an existing transaction
   */
  update(id: string, data: UpdateTransactionData): Promise<Transaction>;

  /**
   * Delete a transaction
   */
  delete(id: string): Promise<void>;

  /**
   * Reset mock data to initial state (mock only)
   */
  resetMockData?(): void;
}

// ==========================================
// Account Service Types
// ==========================================

/**
 * Data for creating a new account
 */
export interface CreateAccountData {
  name: string;
  type: 'cash' | 'bank' | 'credit' | 'wallet' | 'investment' | 'other';
  balance: number;
  color?: string;
  currency?: string;
  /** Credit limit for credit-type accounts (persisted to accounts.credit_limit). */
  creditLimit?: number;
  /** Optional: resolved by requireUserId() when omitted */
  userId?: string;
}

/**
 * Data for updating an existing account
 */
export interface UpdateAccountData {
  name?: string;
  type?: 'cash' | 'bank' | 'credit' | 'wallet' | 'investment' | 'other';
  balance?: number;
  pending?: number; // accepted for seam compatibility, not persisted (mock-only field)
  color?: string;
  currency?: string;
  isActive?: boolean;
  /** Credit limit for credit-type accounts (persisted to accounts.credit_limit). */
  creditLimit?: number;
}

/**
 * Account service interface
 */
export interface IAccountService {
  /**
   * List all accounts for a user
   */
  list(userId: string): Promise<Account[]>;

  /**
   * Get a single account by ID
   */
  getById(id: string): Promise<Account | null>;

  /**
   * Create a new account
   */
  create(data: CreateAccountData): Promise<Account>;

  /**
   * Update an existing account
   */
  update(id: string, data: UpdateAccountData): Promise<Account>;

  /**
   * Delete an account
   */
  delete(id: string): Promise<void>;

  /**
   * Reset mock data to initial state (mock only)
   */
  resetMockData?(): void;
}

// ==========================================
// User Service Types
// ==========================================

/**
 * User entity
 */
export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

/**
 * Authentication credentials
 */
export interface Credentials {
  email: string;
  password: string;
}

/**
 * Authentication result
 */
export interface AuthResult {
  user: User;
  token: string;
}

/**
 * User service interface
 */
export interface IUserService {
  /**
   * Sign in with credentials
   */
  signIn(credentials: Credentials): Promise<AuthResult>;

  /**
   * Sign out current user
   */
  signOut(): Promise<void>;

  /**
   * Get current authenticated user
   */
  getCurrentUser(): Promise<User | null>;

  /**
   * Get user by ID
   */
  getById(id: string): Promise<User | null>;

  /**
   * Check if user is authenticated
   */
  isAuthenticated(): Promise<boolean>;
}

// ==========================================
// Service Factory Types
// ==========================================

/**
 * Service factory interface for dependency injection
 */
export interface IServiceFactory {
  transactionService: ITransactionService;
  accountService: IAccountService;
  userService: IUserService;
}

// ==========================================
// Category Service Types
// ==========================================

/**
 * Category entity (mirrors the DB categories table, incl. system defaults
 * where user_id IS NULL).
 */
export interface CategoryEntity {
  id: string;
  name: string;
  type: 'expense' | 'income' | 'transfer';
  parentId?: string | null;
  /** Raw icon name stored in the DB (e.g. 'utensils-crossed') */
  iconName?: string;
  color?: string;
  /** Sort order within its parent (categories.position) */
  position?: number;
  /** True when the row is a system default (categories.user_id IS NULL) */
  isSystem?: boolean;
}

/**
 * A single "move category X to position N" instruction. Positions are absolute
 * 0-based slots, matching what useCategoryStore.reorder() writes locally.
 *
 * Deliberately a `type` alias rather than an `interface`: object-literal types
 * carry an implicit index signature, which keeps this assignable to the
 * generated `Json` type that `supabase.rpc('reorder_categories', ...)` takes.
 */
export type CategoryReorderUpdate = {
  id: string;
  position: number;
};

/**
 * Data for creating a new category (user-owned; system rows are read-only)
 */
export interface CreateCategoryData {
  name: string;
  type: 'expense' | 'income' | 'transfer';
  parentId?: string | null;
  iconName?: string;
  color?: string;
  /** Optional: resolved by requireUserId() when omitted */
  userId?: string;
}

/**
 * Data for updating an existing user-owned category
 */
export interface UpdateCategoryData {
  name?: string;
  type?: 'expense' | 'income' | 'transfer';
  parentId?: string | null;
  iconName?: string;
  color?: string;
}

/**
 * Category service interface (mock + Supabase-backed API implementations both
 * satisfy it). Wired into the categories feature via
 * features/categories/api/categoriesApi.ts (ROADMAP Phase 3.5a).
 */
export interface ICategoryService {
  /** User categories + readable system defaults (deleted rows excluded) */
  list(userId?: string): Promise<CategoryEntity[]>;
  getById(id: string): Promise<CategoryEntity | null>;
  create(data: CreateCategoryData): Promise<CategoryEntity>;
  update(id: string, data: UpdateCategoryData): Promise<CategoryEntity>;
  /**
   * Persist a new category order in one atomic request. System defaults are
   * read-only, so a batch containing one fails as a whole (FORBIDDEN).
   */
  reorder(updates: CategoryReorderUpdate[]): Promise<void>;
  /** Reparent children to null, then soft-delete (deleted_at = now()) */
  delete(id: string): Promise<void>;
}

// ==========================================
// People Service Types
// ==========================================

/**
 * Person entity (mirrors the DB people table). balance is maintained by the
 * DB trigger: credits − debits (positive = they owe you).
 *
 * interestRate is the optional monthly percentage the ByajKhata (interest)
 * flow accrues at. Absent (`undefined`) means "no rate set" — the DB column is
 * nullable, and the mapper folds NULL to undefined so the entity stays
 * structurally assignable to the app's `Person` type.
 */
export interface PersonEntity {
  id: string;
  name: string;
  note?: string | null;
  balance: number;
  transactionCount: number;
  /** Monthly interest percentage (e.g. 2 = 2% per month) */
  interestRate?: number;
  /** Phone number (people.phone, migration 013); absent when unset */
  phone?: string;
  /**
   * Write-result signal, set only by create()/update(): a phone number was
   * given but could not be stored because people.phone does not exist yet
   * (migration 013 not applied). The rest of the row was saved.
   */
  phoneNotSaved?: true;
}

/** Minimal ledger row (people_transactions) for netting balances per person. */
export interface PersonLedgerRowEntity {
  personId: string;
  type: 'credit' | 'debit';
  amount: number;
}

/**
 * Ledger entry kind: 'principal' moves the lent/borrowed amount, 'interest' is
 * an accrual row created by recomputeInterest(). NULL/absent is treated as
 * principal by the app's interest summary.
 */
export type PersonTransactionCategory = 'principal' | 'interest';

/**
 * Person transaction entity (mirrors people_transactions).
 */
export interface PersonTransactionEntity {
  id: string;
  personId: string;
  description: string;
  amount: number;
  type: 'credit' | 'debit';
  date: string; // local YYYY-MM-DD of occurred_at
  occurredAt?: string;
  /** Ledger entry kind; undefined when the row predates the column */
  category?: PersonTransactionCategory;
}

/**
 * Filtering options for listPerson...
 */
export interface PersonListParams {
  /** creditor = balance > 0, debtor = balance < 0, settled = balance = 0 */
  type?: 'creditor' | 'debtor' | 'settled';
  /** Case-insensitive match against name or note */
  searchQuery?: string;
}

/**
 * Data for creating a new person. interestRate is persisted (nullable column);
 * omit it to create a person with no interest rate.
 */
export interface CreatePersonData {
  name: string;
  note?: string | null;
  /** Monthly interest percentage; null/undefined leaves the column NULL */
  interestRate?: number | null;
  /** Phone number; if migration 013 is not applied yet it is dropped and the result carries phoneNotSaved */
  phone?: string | null;
  /** Optional: resolved by requireUserId() when omitted */
  userId?: string;
}

/**
 * Data for updating a person. Pass `interestRate: null` to clear the rate.
 */
export interface UpdatePersonData {
  name?: string;
  note?: string | null;
  interestRate?: number | null;
  /** Pass null to clear; dropped (result.phoneNotSaved) if migration 013 is not applied yet */
  phone?: string | null;
}

/**
 * Data for creating a person transaction. `category` marks a ledger entry as a
 * principal movement or an interest accrual.
 */
export interface CreatePersonTransactionData {
  personId: string;
  description: string;
  amount: number;
  type: 'credit' | 'debit';
  date: string; // YYYY-MM-DD
  category?: PersonTransactionCategory | null;
  /** Optional: resolved by requireUserId() when omitted */
  userId?: string;
}

/**
 * Data for updating a person transaction.
 */
export interface UpdatePersonTransactionData {
  description?: string;
  amount?: number;
  type?: 'credit' | 'debit';
  date?: string; // YYYY-MM-DD
  category?: PersonTransactionCategory | null;
}

/**
 * People service interface (backed by the real Supabase API service).
 */
export interface IPeopleService {
  list(userId?: string, params?: PersonListParams): Promise<PersonEntity[]>;
  getById(userId: string | undefined, id: string): Promise<PersonEntity | null>;
  create(data: CreatePersonData): Promise<PersonEntity>;
  update(userId: string | undefined, id: string, data: UpdatePersonData): Promise<PersonEntity>;
  delete(userId: string | undefined, id: string): Promise<void>;
  getTransactions(userId: string | undefined, personId: string): Promise<PersonTransactionEntity[]>;
  /** Every ledger row of the user (person_id/type/amount) in one query */
  listLedgerRows(userId?: string): Promise<PersonLedgerRowEntity[]>;
  createTransaction(data: CreatePersonTransactionData): Promise<PersonTransactionEntity>;
  updateTransaction(
    userId: string | undefined,
    transactionId: string,
    data: UpdatePersonTransactionData
  ): Promise<PersonTransactionEntity>;
  deleteTransaction(userId: string | undefined, transactionId: string): Promise<void>;
}

// ==========================================
// Business Service Types
// ==========================================

/**
 * Business income-source type (kept inline so services do not import from
 * feature modules; structurally identical to IncomeSourceType).
 */
export type BusinessSourceType =
  | 'salary'
  | 'business'
  | 'freelance'
  | 'investment'
  | 'rental'
  | 'other';

/**
 * Business entity (mirrors the businesses table).
 */
export interface BusinessEntity {
  id: string;
  name: string;
  type: BusinessSourceType;
  description?: string;
  monthlyIncome: number;
  totalIncome: number;
  transactionCount: number;
  lastActivity: string | null; // YYYY-MM-DD (max business_transactions.occurred_at)
  createdAt: string; // YYYY-MM-DD
  isActive: boolean;
}

/**
 * Business transaction entity (mirrors business_transactions).
 */
export interface BusinessTransactionEntity {
  id: string;
  businessId: string;
  description: string;
  amount: number;
  type: 'income' | 'expense';
  date: string; // local YYYY-MM-DD of occurred_at
  occurredAt?: string;
  /** Shared categories tree reference (user_id NULL rows are system defaults). */
  categoryId?: string | null;
  notes?: string | null;
  createdAt: string; // YYYY-MM-DD
}

/**
 * Filtering options for listBusinesses.
 */
export interface BusinessListParams {
  type?: BusinessSourceType;
  isActive?: boolean;
  search?: string;
}

/**
 * Filtering options for listing business transactions.
 */
export interface BusinessTransactionListParams {
  businessId?: string;
  type?: 'income' | 'expense';
  startDate?: string;
  endDate?: string;
}

/**
 * Data for creating a business.
 */
export interface CreateBusinessData {
  name: string;
  type: BusinessSourceType;
  description?: string;
  monthlyIncome?: number;
  /** Optional: resolved by requireUserId() when omitted */
  userId?: string;
}

/**
 * Data for updating a business.
 */
export interface UpdateBusinessData {
  name?: string;
  type?: BusinessSourceType;
  description?: string;
  monthlyIncome?: number;
  isActive?: boolean;
}

/**
 * Data for creating a business transaction.
 */
export interface CreateBusinessTransactionData {
  businessId: string;
  description: string;
  amount: number;
  type: 'income' | 'expense';
  date: string; // YYYY-MM-DD
  categoryId?: string | null;
  notes?: string | null;
  /** Optional: resolved by requireUserId() when omitted */
  userId?: string;
}

/**
 * Data for updating a business transaction.
 */
export interface UpdateBusinessTransactionData {
  description?: string;
  amount?: number;
  type?: 'income' | 'expense';
  date?: string; // YYYY-MM-DD
  categoryId?: string | null;
  notes?: string | null;
}

/**
 * Business service interface (backed by the real Supabase API service).
 */
export interface IBusinessService {
  listBusinesses(userId?: string, params?: BusinessListParams): Promise<BusinessEntity[]>;
  getBusinessById(userId: string | undefined, id: string): Promise<BusinessEntity | null>;
  createBusiness(data: CreateBusinessData): Promise<BusinessEntity>;
  updateBusiness(
    userId: string | undefined,
    id: string,
    data: UpdateBusinessData
  ): Promise<BusinessEntity>;
  deleteBusiness(userId: string | undefined, id: string): Promise<void>;
  listTransactions(
    userId?: string,
    params?: BusinessTransactionListParams
  ): Promise<BusinessTransactionEntity[]>;
  getTransactionById(userId: string | undefined, id: string): Promise<BusinessTransactionEntity | null>;
  createTransaction(data: CreateBusinessTransactionData): Promise<BusinessTransactionEntity>;
  updateTransaction(
    userId: string | undefined,
    id: string,
    data: UpdateBusinessTransactionData
  ): Promise<BusinessTransactionEntity>;
  deleteTransaction(userId: string | undefined, id: string): Promise<void>;
}

// ==========================================
// Attachments (receipt photos)
// ==========================================

/**
 * A file attached to a transaction. Stored in the private `attachments`
 * bucket at `{user_id}/{transaction_id}/{uuid}.{ext}` and tracked by a row in
 * `public.attachments`.
 */
export interface AttachmentEntity {
  id: string;
  transactionId: string | null;
  bucket: string;
  objectKey: string;
  mimeType: string | null;
  fileSize: number | null;
  createdAt: string;
  /** Short-lived signed URL (private bucket). Null right after upload. */
  url: string | null;
}

export interface UploadAttachmentParams {
  userId: string;
  transactionId: string;
}

/**
 * Attachment service interface (backed by Supabase Storage + the
 * `attachments` table).
 */
export interface IAttachmentService {
  /** Read a local file, upload it and insert its attachments row. */
  upload(localUri: string, params: UploadAttachmentParams): Promise<AttachmentEntity>;
  /** Attachments of one transaction, each with a signed URL. */
  listForTransaction(transactionId: string): Promise<AttachmentEntity[]>;
  /** Delete one attachment's storage object, then its row. */
  remove(attachmentId: string): Promise<void>;
  /** Delete every attachment (objects + rows) of a transaction. */
  removeForTransaction(transactionId: string): Promise<void>;
}

// ==========================================
// Feedback (Settings → Feedback)
// ==========================================

export type FeedbackType = 'bug' | 'idea' | 'praise' | 'other';

/** What the user filled in. `rating` is null when no star was picked. */
export interface FeedbackInput {
  rating: number | null;
  type: FeedbackType;
  message: string;
}

/** Device/app context saved alongside the feedback for triage. */
export interface FeedbackContext {
  email: string | null;
  appVersion: string | null;
  platform: string | null;
  osVersion: string | null;
  device: string | null;
  locale: string | null;
}

/** The saved row's id and timestamp. */
export interface FeedbackReceipt {
  id: string;
  createdAt: string;
}

/** Result of asking the feedback-notify Edge Function to email the owner. */
export interface FeedbackNotifyResult {
  emailed: boolean;
}

/**
 * Feedback service: saves to `public.feedback` (017_feedback.sql), then
 * optionally pings the `feedback-notify` Edge Function.
 */
export interface IFeedbackService {
  /** Validate and insert. Throws ServiceError (VALIDATION_ERROR on bad input). */
  submit(input: FeedbackInput, context: FeedbackContext): Promise<FeedbackReceipt>;
  /** Ask the Edge Function to email the owner. Never throws. */
  notify(feedbackId: string): Promise<FeedbackNotifyResult>;
}
