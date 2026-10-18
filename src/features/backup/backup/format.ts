/**
 * JSON backup format: build, serialize, parse and validate.
 *
 * Pure (no React Native / Supabase imports) so it is unit-tested directly.
 * Validation is schema-driven and hand-written (no zod dependency): every
 * table has a column spec, rows are rebuilt from the spec only, so unknown
 * keys — including any `user_id` — never reach the restore RPC.
 *
 * @module features/backup/backup/format
 */

import {
  BACKUP_FORMAT,
  BACKUP_TABLES,
  BACKUP_VERSION,
  type BackupCounts,
  type BackupData,
  type BackupPayload,
  type BackupSettings,
  type BackupSnapshot,
  type BackupTable,
} from '../types';

// ==========================================
// Build / serialize
// ==========================================

const pad2 = (n: number): string => String(n).padStart(2, '0');

/** `munsi-backup-YYYY-MM-DD.json` (local calendar date). */
export function backupFileName(now: Date): string {
  return `munsi-backup-${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}.json`;
}

export interface BuildBackupOptions {
  now: Date;
  appVersion: string | null;
}

/**
 * Wrap a server snapshot into a backup payload. Rows are re-picked through
 * the column specs, so stray columns (e.g. `user_id`) are dropped.
 */
export function buildBackupPayload(
  snapshot: BackupSnapshot,
  settings: BackupSettings,
  options: BuildBackupOptions,
): BackupPayload {
  const data = {} as BackupData;
  for (const table of BACKUP_TABLES) {
    const spec = TABLE_SPECS[table];
    (data as unknown as Record<string, unknown[]>)[table] = (snapshot[table] as unknown as Raw[]).map(
      (row) => pickColumns(row, spec),
    );
  }
  data.settings = {
    currency: settings.currency ?? null,
    theme: settings.theme ?? null,
    language: settings.language ?? null,
  };
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: options.now.toISOString(),
    appVersion: options.appVersion,
    data,
  };
}

export function serializeBackup(payload: BackupPayload): string {
  return JSON.stringify(payload, null, 2);
}

export function summarizeBackup(payload: BackupPayload): BackupCounts {
  const counts = {} as BackupCounts;
  for (const table of BACKUP_TABLES) counts[table] = payload.data[table].length;
  return counts;
}

// ==========================================
// Validation
// ==========================================

export type BackupValidationCode =
  | 'notJson'
  | 'notMunsiBackup'
  | 'unsupportedVersion'
  | 'invalidShape'
  | 'duplicateId'
  | 'brokenReference';

export interface BackupValidationError {
  code: BackupValidationCode;
  /** Where it failed, e.g. `transactions[3].amount`. */
  detail?: string;
}

export type BackupValidationResult =
  | { ok: true; payload: BackupPayload }
  | { ok: false; error: BackupValidationError };

type Raw = Record<string, unknown>;

type ColumnKind =
  | 'uuid'
  | 'string'
  | 'timestamp'
  | 'number'
  | 'positive'
  | 'integer'
  | 'boolean'
  | 'object';

interface ColumnSpec {
  kind: ColumnKind;
  /** null allowed (and used when the key is missing). */
  nullable?: boolean;
  /** Allowed values for an enum-like text column. */
  oneOf?: readonly string[];
  /** Default when the key is missing (non-nullable columns only). */
  fallback?: unknown;
}

type TableSpec = Record<string, ColumnSpec>;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Mirrors the CHECK constraints in supabase/migrations/001_init_schema.sql. */
const ACCOUNT_TYPES = ['cash', 'bank', 'credit', 'wallet', 'investment', 'other'] as const;
const CATEGORY_TYPES = ['expense', 'income', 'transfer'] as const;
const TRANSACTION_TYPES = ['income', 'expense', 'transfer'] as const;
const TRANSACTION_STATUSES = ['posted', 'pending', 'reconciled', 'cancelled'] as const;
const PERSON_TX_TYPES = ['credit', 'debit'] as const;
const BUSINESS_TYPES = ['salary', 'business', 'freelance', 'investment', 'rental', 'other'] as const;
const BUSINESS_TX_TYPES = ['income', 'expense'] as const;

const createdAt: ColumnSpec = { kind: 'timestamp' };

export const TABLE_SPECS: Record<BackupTable, TableSpec> = {
  accounts: {
    id: { kind: 'uuid' },
    name: { kind: 'string' },
    type: { kind: 'string', oneOf: ACCOUNT_TYPES },
    balance: { kind: 'number', fallback: 0 },
    currency: { kind: 'string', fallback: 'INR' },
    color: { kind: 'string', nullable: true },
    is_active: { kind: 'boolean', fallback: true },
    credit_limit: { kind: 'number', nullable: true },
    created_at: createdAt,
  },
  categories: {
    id: { kind: 'uuid' },
    name: { kind: 'string' },
    type: { kind: 'string', oneOf: CATEGORY_TYPES },
    icon: { kind: 'string', nullable: true },
    color: { kind: 'string', nullable: true },
    parent_id: { kind: 'uuid', nullable: true },
    position: { kind: 'integer', fallback: 0 },
    deleted_at: { kind: 'timestamp', nullable: true },
    created_at: createdAt,
  },
  transactions: {
    id: { kind: 'uuid' },
    account_id: { kind: 'uuid' },
    category_id: { kind: 'uuid', nullable: true },
    type: { kind: 'string', oneOf: TRANSACTION_TYPES },
    amount: { kind: 'positive' },
    currency: { kind: 'string', fallback: 'USD' },
    description: { kind: 'string', nullable: true },
    payee: { kind: 'string', nullable: true },
    notes: { kind: 'string', nullable: true },
    status: { kind: 'string', oneOf: TRANSACTION_STATUSES, fallback: 'posted' },
    occurred_at: { kind: 'timestamp' },
    metadata: { kind: 'object', fallback: {} },
    created_at: createdAt,
  },
  people: {
    id: { kind: 'uuid' },
    name: { kind: 'string' },
    note: { kind: 'string', nullable: true },
    phone: { kind: 'string', nullable: true },
    interest_rate: { kind: 'number', nullable: true },
    balance: { kind: 'number', fallback: 0 },
    created_at: createdAt,
  },
  peopleTransactions: {
    id: { kind: 'uuid' },
    person_id: { kind: 'uuid' },
    type: { kind: 'string', oneOf: PERSON_TX_TYPES },
    amount: { kind: 'positive' },
    description: { kind: 'string', fallback: '' },
    category: { kind: 'string', nullable: true },
    occurred_at: { kind: 'timestamp' },
    created_at: createdAt,
  },
  businesses: {
    id: { kind: 'uuid' },
    name: { kind: 'string' },
    type: { kind: 'string', oneOf: BUSINESS_TYPES, fallback: 'other' },
    description: { kind: 'string', nullable: true },
    is_active: { kind: 'boolean', fallback: true },
    created_at: createdAt,
  },
  businessTransactions: {
    id: { kind: 'uuid' },
    business_id: { kind: 'uuid' },
    category_id: { kind: 'uuid', nullable: true },
    type: { kind: 'string', oneOf: BUSINESS_TX_TYPES },
    amount: { kind: 'positive' },
    description: { kind: 'string', fallback: '' },
    notes: { kind: 'string', nullable: true },
    occurred_at: { kind: 'timestamp' },
    created_at: createdAt,
  },
};

/** Required references that must resolve inside the same file. */
const REFERENCES: { table: BackupTable; column: string; target: BackupTable }[] = [
  { table: 'transactions', column: 'account_id', target: 'accounts' },
  { table: 'peopleTransactions', column: 'person_id', target: 'people' },
  { table: 'businessTransactions', column: 'business_id', target: 'businesses' },
];

function isPlainObject(value: unknown): value is Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function pickColumns(row: Raw, spec: TableSpec): Raw {
  const out: Raw = {};
  for (const key of Object.keys(spec)) {
    if (key in row) out[key] = row[key];
  }
  return out;
}

/** Returns the normalized value, or `undefined` when invalid. */
function checkValue(value: unknown, spec: ColumnSpec): unknown {
  if (value === undefined) {
    if (spec.nullable) return null;
    if (spec.fallback !== undefined) return spec.fallback;
    return undefined;
  }
  if (value === null) return spec.nullable ? null : undefined;

  switch (spec.kind) {
    case 'uuid':
      return typeof value === 'string' && UUID_PATTERN.test(value) ? value : undefined;
    case 'string':
      if (typeof value !== 'string') return undefined;
      if (spec.oneOf && !spec.oneOf.includes(value)) return undefined;
      return value;
    case 'timestamp':
      return typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : undefined;
    case 'number':
      return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
    case 'positive':
      return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;
    case 'integer':
      return typeof value === 'number' && Number.isInteger(value) ? value : undefined;
    case 'boolean':
      return typeof value === 'boolean' ? value : undefined;
    case 'object':
      return isPlainObject(value) ? value : undefined;
    default:
      return undefined;
  }
}

function fail(code: BackupValidationCode, detail?: string): BackupValidationResult {
  return { ok: false, error: detail === undefined ? { code } : { code, detail } };
}

function validateSettings(value: unknown): BackupSettings {
  const raw = isPlainObject(value) ? value : {};
  const text = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);
  return { currency: text(raw.currency), theme: text(raw.theme), language: text(raw.language) };
}

/**
 * Validate an already-parsed backup file and return a normalized copy that
 * only contains known columns. Never throws.
 */
export function validateBackup(value: unknown): BackupValidationResult {
  if (!isPlainObject(value) || value.format !== BACKUP_FORMAT) return fail('notMunsiBackup');
  if (value.version !== BACKUP_VERSION) return fail('unsupportedVersion', String(value.version));
  if (!isPlainObject(value.data)) return fail('invalidShape', 'data');

  const rawData = value.data;
  const data = {} as Record<BackupTable, Raw[]>;
  const ids = {} as Record<BackupTable, Set<string>>;

  for (const table of BACKUP_TABLES) {
    const rows = rawData[table];
    if (!Array.isArray(rows)) return fail('invalidShape', table);
    const spec = TABLE_SPECS[table];
    const seen = new Set<string>();
    const normalized: Raw[] = [];

    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      if (!isPlainObject(row)) return fail('invalidShape', `${table}[${i}]`);
      const out: Raw = {};
      for (const [column, columnSpec] of Object.entries(spec)) {
        const checked = checkValue(row[column], columnSpec);
        if (checked === undefined) return fail('invalidShape', `${table}[${i}].${column}`);
        out[column] = checked;
      }
      const id = out.id as string;
      if (seen.has(id)) return fail('duplicateId', `${table}[${i}].id`);
      seen.add(id);
      normalized.push(out);
    }
    data[table] = normalized;
    ids[table] = seen;
  }

  for (const ref of REFERENCES) {
    const rows = data[ref.table];
    for (let i = 0; i < rows.length; i += 1) {
      if (!ids[ref.target].has(rows[i][ref.column] as string)) {
        return fail('brokenReference', `${ref.table}[${i}].${ref.column}`);
      }
    }
  }

  return {
    ok: true,
    payload: {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: typeof value.exportedAt === 'string' ? value.exportedAt : '',
      appVersion: typeof value.appVersion === 'string' ? value.appVersion : null,
      data: { ...(data as unknown as BackupSnapshot), settings: validateSettings(rawData.settings) },
    },
  };
}

/** JSON.parse + validateBackup. */
export function parseBackupJson(text: string): BackupValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return fail('notJson');
  }
  return validateBackup(parsed);
}
