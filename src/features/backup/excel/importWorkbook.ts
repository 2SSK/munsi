/**
 * Excel import (Transactions sheet only).
 *
 * The Transactions sheet must carry every export header (any column order).
 * Each row is validated on its own; good rows are imported, bad rows are
 * reported with their sheet row number so the user can fix the file. Imports
 * always ADD rows — there is no de-duplication, so re-importing the same file
 * creates copies.
 *
 * Accounts, People and Hisaab sheets are ignored on import (use the JSON
 * backup to move those).
 *
 * @module features/backup/excel/importWorkbook
 */

import * as XLSX from 'xlsx';
import type { CategoryRef } from '../types';
import {
  CATEGORY_PATH_SEPARATOR,
  SHEET_NAMES,
  TRANSACTION_HEADERS,
  type TransactionHeader,
} from './headers';

export interface ImportAccountRef {
  id: string;
  name: string;
  isActive?: boolean;
}

export interface ImportContext {
  accounts: ImportAccountRef[];
  categories: CategoryRef[];
}

export type ImportType = 'income' | 'expense' | 'transfer';

export interface ImportedTransaction {
  /** 1-based row number in the sheet. */
  row: number;
  /** 'YYYY-MM-DD' */
  date: string;
  type: ImportType;
  amount: number;
  accountId: string;
  toAccountId: string | null;
  categoryId: string | null;
  note: string;
}

export type ImportRowErrorCode =
  | 'date'
  | 'type'
  | 'amount'
  | 'account'
  | 'toAccount'
  | 'sameAccount'
  | 'category';

export interface ImportRowError {
  row: number;
  code: ImportRowErrorCode;
  /** The offending cell as text. */
  value: string;
}

export type ImportParseResult =
  | { ok: true; rows: ImportedTransaction[]; errors: ImportRowError[] }
  | { ok: false; error: { code: 'missingHeaders'; missing: TransactionHeader[] } };

export class ImportFileError extends Error {
  constructor(public readonly code: 'unreadable' | 'noTransactionsSheet') {
    super(code);
    this.name = 'ImportFileError';
  }
}

// ==========================================
// Reading the file
// ==========================================

/**
 * Read the Transactions sheet of a base64 .xlsx as rows of cells. Row index
 * + 1 is the sheet row number (leading empty rows are kept as `[]`).
 */
export function readTransactionsSheet(base64: string): unknown[][] {
  let wb: XLSX.WorkBook;
  try {
    wb = XLSX.read(base64, { type: 'base64', cellDates: true });
  } catch {
    throw new ImportFileError('unreadable');
  }
  const name = wb.SheetNames.find(
    (n) => n.trim().toLowerCase() === SHEET_NAMES.transactions.toLowerCase(),
  );
  const sheet = name ? wb.Sheets[name] : undefined;
  if (!sheet) throw new ImportFileError('noTransactionsSheet');

  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: true,
    defval: '',
    blankrows: true,
  });
  const ref = sheet['!ref'];
  const offset = ref ? XLSX.utils.decode_range(ref).s.r : 0;
  return [...Array.from({ length: offset }, () => [] as unknown[]), ...rows];
}

// ==========================================
// Cell parsing
// ==========================================

const pad2 = (n: number): string => String(n).padStart(2, '0');
const norm = (value: string): string => value.trim().toLowerCase().replace(/\s+/g, ' ');

function cellText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  return String(value).trim();
}

function validDateKey(y: number, m: number, d: number): string | null {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return null;
  if (y < 1900 || y > 9999 || m < 1 || m > 12 || d < 1) return null;
  if (d > new Date(y, m, 0).getDate()) return null;
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

/** 'YYYY-MM-DD', D/M/YYYY (day first), a Date cell, or an Excel serial. */
export function parseDateCell(value: unknown): string | null {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return validDateKey(value.getFullYear(), value.getMonth() + 1, value.getDate());
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 1 || value > 2958465) return null;
    const parsed = XLSX.SSF.parse_date_code(value);
    return parsed ? validDateKey(parsed.y, parsed.m, parsed.d) : null;
  }
  const text = cellText(value);
  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/.exec(text);
  if (match) return validDateKey(Number(match[1]), Number(match[2]), Number(match[3]));
  match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text);
  if (match) return validDateKey(Number(match[3]), Number(match[2]), Number(match[1]));
  return null;
}

function parseAmountCell(value: unknown): number | null {
  const n = typeof value === 'number' ? value : Number(cellText(value).replace(/[,\s]/g, ''));
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100) / 100;
}

function parseTypeCell(value: unknown): ImportType | null {
  const text = norm(cellText(value));
  return text === 'income' || text === 'expense' || text === 'transfer' ? text : null;
}

function findAccount(name: string, accounts: ImportAccountRef[]): ImportAccountRef | null {
  const key = norm(name);
  if (!key) return null;
  const matches = accounts.filter((a) => norm(a.name) === key);
  return matches.find((a) => a.isActive !== false) ?? matches[0] ?? null;
}

/**
 * Resolve Category / Subcategory cells to an id. Blank → null (uncategorised).
 * Returns `undefined` when names are given but nothing matches.
 */
function findCategory(
  categoryCell: string,
  subcategoryCell: string,
  type: ImportType,
  categories: CategoryRef[],
): string | null | undefined {
  let parentName = categoryCell;
  let childName = subcategoryCell;
  if (!childName && parentName.includes(CATEGORY_PATH_SEPARATOR)) {
    [parentName, childName] = parentName.split(CATEGORY_PATH_SEPARATOR).map((s) => s.trim());
  }
  if (!parentName && !childName) return null;

  const live = categories.filter((c) => !c.deleted_at);
  const byId = new Map(live.map((c) => [c.id, c]));
  let candidates: CategoryRef[];
  if (childName) {
    candidates = live.filter((c) => {
      if (norm(c.name) !== norm(childName)) return false;
      if (!parentName) return true;
      const parent = c.parent_id ? byId.get(c.parent_id) : undefined;
      return parent !== undefined && norm(parent.name) === norm(parentName);
    });
  } else {
    const named = live.filter((c) => norm(c.name) === norm(parentName));
    const topLevel = named.filter((c) => !c.parent_id);
    candidates = topLevel.length > 0 ? topLevel : named;
  }
  if (candidates.length === 0) return undefined;

  const rank = (c: CategoryRef): number => (c.type === type ? 0 : 2) + (c.is_system ? 1 : 0);
  return [...candidates].sort((a, b) => rank(a) - rank(b))[0].id;
}

// ==========================================
// Row validation
// ==========================================

export function parseTransactionRows(rows: unknown[][], ctx: ImportContext): ImportParseResult {
  const isBlank = (row: unknown[] | undefined): boolean =>
    !row || row.every((cell) => cellText(cell) === '');

  const headerIndex = rows.findIndex((row) => !isBlank(row));
  const header = headerIndex >= 0 ? rows[headerIndex].map((cell) => cellText(cell)) : [];
  const column = {} as Record<TransactionHeader, number>;
  const missing: TransactionHeader[] = [];
  for (const name of TRANSACTION_HEADERS) {
    const index = header.indexOf(name);
    if (index < 0) missing.push(name);
    column[name] = index;
  }
  if (missing.length > 0) return { ok: false, error: { code: 'missingHeaders', missing } };

  const imported: ImportedTransaction[] = [];
  const errors: ImportRowError[] = [];

  for (let i = headerIndex + 1; i < rows.length; i += 1) {
    const row = rows[i];
    if (isBlank(row)) continue;
    const rowNumber = i + 1;
    const cell = (name: TransactionHeader): unknown => row[column[name]];
    const text = (name: TransactionHeader): string => cellText(cell(name));
    const error = (code: ImportRowErrorCode, name: TransactionHeader): void => {
      errors.push({ row: rowNumber, code, value: text(name) });
    };

    const date = parseDateCell(cell('Date'));
    if (!date) { error('date', 'Date'); continue; }
    const type = parseTypeCell(cell('Type'));
    if (!type) { error('type', 'Type'); continue; }
    const amount = parseAmountCell(cell('Amount'));
    if (amount === null) { error('amount', 'Amount'); continue; }
    const account = findAccount(text('Account'), ctx.accounts);
    if (!account) { error('account', 'Account'); continue; }

    let toAccountId: string | null = null;
    let categoryId: string | null = null;
    if (type === 'transfer') {
      const to = findAccount(text('To Account'), ctx.accounts);
      if (!to) { error('toAccount', 'To Account'); continue; }
      if (to.id === account.id) { error('sameAccount', 'To Account'); continue; }
      toAccountId = to.id;
    } else {
      const found = findCategory(text('Category'), text('Subcategory'), type, ctx.categories);
      if (found === undefined) { error('category', 'Category'); continue; }
      categoryId = found;
    }

    imported.push({
      row: rowNumber,
      date,
      type,
      amount,
      accountId: account.id,
      toAccountId,
      categoryId,
      note: text('Note'),
    });
  }

  return { ok: true, rows: imported, errors };
}

// ==========================================
// Store inputs
// ==========================================

/**
 * Same shape as the personal store's `CreateTransactionInput` (declared here
 * so this feature does not import another feature; the screen passes the
 * store's `createTransaction`, which accepts it structurally).
 */
export interface ImportCreateInput {
  type: ImportType;
  amount: number;
  category: string;
  description: string;
  date: string;
  accountId: string;
  transferDirection?: 'in' | 'out';
  transferId?: string;
}

/**
 * Midday UTC keeps the calendar date the same after `occurred_at.slice(0, 10)`
 * (how the app buckets dates) in every timezone from UTC−11 to UTC+11.
 */
const toOccurredAt = (date: string): string => `${date}T12:00:00.000Z`;

/** One input per row; a transfer becomes two legs sharing `makeTransferId()`. */
export function toCreateInputs(
  rows: ImportedTransaction[],
  makeTransferId: () => string,
): ImportCreateInput[] {
  const inputs: ImportCreateInput[] = [];
  for (const row of rows) {
    const base = { amount: row.amount, description: row.note, date: toOccurredAt(row.date) };
    if (row.type === 'transfer' && row.toAccountId) {
      const transferId = makeTransferId();
      inputs.push({ type: 'transfer', transferDirection: 'out', transferId, ...base, category: '', accountId: row.accountId });
      inputs.push({ type: 'transfer', transferDirection: 'in', transferId, ...base, category: '', accountId: row.toAccountId });
    } else {
      inputs.push({ type: row.type, ...base, category: row.categoryId ?? '', accountId: row.accountId });
    }
  }
  return inputs;
}
