/**
 * Backup feature types.
 *
 * A backup holds raw table rows (snake_case, same columns as the database)
 * minus `user_id`: ownership is never read from a file, the restore RPC
 * writes every row as the signed-in user. Trigger-maintained totals
 * (people.balance, businesses.total_income …) are exported for reference but
 * ignored on restore; the database recomputes them from the ledgers.
 *
 * @module features/backup/types
 */

export const BACKUP_FORMAT = 'munsi-backup';
export const BACKUP_VERSION = 1;

export interface BackupAccount {
  id: string;
  name: string;
  type: string;
  /** Opening balance (the live balance is recomputed from transactions). */
  balance: number;
  currency: string;
  color: string | null;
  is_active: boolean;
  credit_limit: number | null;
  created_at: string;
}

/** User-owned category. System categories (user_id NULL) are never exported. */
export interface BackupCategory {
  id: string;
  name: string;
  type: string;
  icon: string | null;
  color: string | null;
  parent_id: string | null;
  position: number;
  deleted_at: string | null;
  created_at: string;
}

export interface BackupTransaction {
  id: string;
  account_id: string;
  category_id: string | null;
  type: string;
  amount: number;
  currency: string;
  description: string | null;
  payee: string | null;
  notes: string | null;
  status: string;
  occurred_at: string;
  /** Carries transfer_id / transfer_direction for transfer legs. */
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface BackupPerson {
  id: string;
  name: string;
  note: string | null;
  phone: string | null;
  interest_rate: number | null;
  /** Stored sign (SUM(credit) − SUM(debit)); informational, recomputed on restore. */
  balance: number;
  created_at: string;
}

export interface BackupPersonTransaction {
  id: string;
  person_id: string;
  type: string;
  amount: number;
  description: string;
  category: string | null;
  occurred_at: string;
  created_at: string;
}

export interface BackupBusiness {
  id: string;
  name: string;
  type: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export interface BackupBusinessTransaction {
  id: string;
  business_id: string;
  category_id: string | null;
  type: string;
  amount: number;
  description: string;
  notes: string | null;
  occurred_at: string;
  created_at: string;
}

export interface BackupSettings {
  currency: string | null;
  theme: string | null;
  language: string | null;
}

export interface BackupData {
  accounts: BackupAccount[];
  categories: BackupCategory[];
  transactions: BackupTransaction[];
  people: BackupPerson[];
  peopleTransactions: BackupPersonTransaction[];
  businesses: BackupBusiness[];
  businessTransactions: BackupBusinessTransaction[];
  settings: BackupSettings;
}

export interface BackupPayload {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  appVersion: string | null;
  data: BackupData;
}

/** Table rows read from the server (everything but settings). */
export type BackupSnapshot = Omit<BackupData, 'settings'>;

export type BackupTable = keyof BackupSnapshot;

export const BACKUP_TABLES: readonly BackupTable[] = [
  'accounts',
  'categories',
  'transactions',
  'people',
  'peopleTransactions',
  'businesses',
  'businessTransactions',
] as const;

export type BackupCounts = Record<BackupTable, number>;

/** Any category (system or user) — used to resolve names for Excel. */
export interface CategoryRef {
  id: string;
  name: string;
  type: string;
  parent_id: string | null;
  is_system: boolean;
  deleted_at: string | null;
}
