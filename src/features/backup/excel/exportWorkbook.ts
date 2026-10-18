/**
 * Excel export: pure table building over in-memory rows, then SheetJS.
 *
 * Dates are the first 10 chars of `occurred_at`, the same bucketing the rest
 * of the app uses (`toTransaction` → `date`). Amounts are positive numbers;
 * the Type column carries the direction. Currency is the app's display
 * currency (the per-row `transactions.currency` column is a DB default that
 * the app never sets).
 *
 * @module features/backup/excel/exportWorkbook
 */

import * as XLSX from 'xlsx';
import { isCalendarMonth } from '@/shared/utils/periods';
import { localDateKey } from '@/shared/utils/occurredAt';
import type { BackupSnapshot, BackupTransaction, CategoryRef } from '../types';
import {
  ACCOUNT_HEADERS,
  HISAAB_MONTH_HEADERS,
  HISAAB_SOURCE_HEADERS,
  PEOPLE_HEADERS,
  SHEET_NAMES,
  TRANSACTION_HEADERS,
  TYPE_LABELS,
} from './headers';

export type Cell = string | number;
export type Table = Cell[][];

export interface ExportPeriod {
  /** 'YYYY-MM-DD', inclusive */
  from: string;
  /** 'YYYY-MM-DD', inclusive */
  to: string;
}

export interface ExcelExportInput {
  snapshot: BackupSnapshot;
  /** Every category the user can see (own + system), for names. */
  categories: CategoryRef[];
  period: ExportPeriod;
  currency: string;
}

export interface ExportTables {
  transactions: Table;
  accounts: Table;
  people: Table;
  hisaab: Table;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;
const dateKey = localDateKey;
const yesNo = (value: boolean): string => (value ? 'Yes' : 'No');

function inPeriod(iso: string, period: ExportPeriod): boolean {
  const key = dateKey(iso);
  return key >= period.from && key <= period.to;
}

function transferInfo(txn: BackupTransaction): { id: string | null; direction: 'in' | 'out' } {
  const meta = txn.metadata ?? {};
  const id = typeof meta.transfer_id === 'string' ? meta.transfer_id : null;
  return { id, direction: meta.transfer_direction === 'in' ? 'in' : 'out' };
}

/** [Category, Subcategory] for a category id ('' when none / unknown). */
function categoryColumns(id: string | null, byId: Map<string, CategoryRef>): [string, string] {
  if (!id) return ['', ''];
  const category = byId.get(id);
  if (!category) return ['', ''];
  const parent = category.parent_id ? byId.get(category.parent_id) : undefined;
  return parent ? [parent.name, category.name] : [category.name, ''];
}

function buildTransactionsTable(input: ExcelExportInput): Table {
  const { snapshot, period, currency } = input;
  const categoriesById = new Map(input.categories.map((c) => [c.id, c]));
  const accountName = new Map(snapshot.accounts.map((a) => [a.id, a.name]));
  const nameOf = (id: string | undefined): string => (id ? accountName.get(id) ?? '' : '');

  const inRange = snapshot.transactions.filter((t) => inPeriod(t.occurred_at, period));

  // Pair transfer legs by transfer_id so a transfer is one row (from → to).
  const legsByTransfer = new Map<string, { out?: BackupTransaction; in?: BackupTransaction }>();
  for (const txn of inRange) {
    if (txn.type !== 'transfer') continue;
    const { id, direction } = transferInfo(txn);
    if (!id) continue;
    const pair = legsByTransfer.get(id) ?? {};
    pair[direction] = txn;
    legsByTransfer.set(id, pair);
  }

  const emitted = new Set<string>();
  const rows: { sortKey: string; cells: Cell[] }[] = [];

  for (const txn of inRange) {
    const note = txn.description || txn.notes || '';
    if (txn.type === 'transfer') {
      const { id, direction } = transferInfo(txn);
      const pair = id ? legsByTransfer.get(id) : undefined;
      if (id && emitted.has(id)) continue;
      if (id) emitted.add(id);
      const out = pair?.out ?? (direction === 'out' ? txn : undefined);
      const incoming = pair?.in ?? (direction === 'in' ? txn : undefined);
      const lead = out ?? incoming ?? txn;
      rows.push({
        sortKey: lead.occurred_at,
        cells: [
          dateKey(lead.occurred_at),
          TYPE_LABELS.transfer,
          round2(lead.amount),
          currency,
          '',
          '',
          nameOf(out?.account_id),
          lead.description || lead.notes || '',
          nameOf(incoming?.account_id),
        ],
      });
      continue;
    }
    const [category, subcategory] = categoryColumns(txn.category_id, categoriesById);
    rows.push({
      sortKey: txn.occurred_at,
      cells: [
        dateKey(txn.occurred_at),
        txn.type === 'income' ? TYPE_LABELS.income : TYPE_LABELS.expense,
        round2(txn.amount),
        currency,
        category,
        subcategory,
        nameOf(txn.account_id),
        note,
        '',
      ],
    });
  }

  rows.sort((a, b) => (a.sortKey < b.sortKey ? -1 : a.sortKey > b.sortKey ? 1 : 0));
  return [[...TRANSACTION_HEADERS], ...rows.map((r) => r.cells)];
}

/** Opening balance + income − expense ± transfer legs (all time). */
export function liveAccountBalance(accountId: string, opening: number, txns: BackupTransaction[]): number {
  let total = opening;
  for (const txn of txns) {
    if (txn.account_id !== accountId) continue;
    const incoming =
      txn.type === 'income' || (txn.type === 'transfer' && transferInfo(txn).direction === 'in');
    total += incoming ? txn.amount : -txn.amount;
  }
  return round2(total);
}

function buildAccountsTable(input: ExcelExportInput): Table {
  const { accounts, transactions } = input.snapshot;
  return [
    [...ACCOUNT_HEADERS],
    ...accounts.map((a) => [
      a.name,
      a.type,
      a.currency,
      round2(a.balance),
      liveAccountBalance(a.id, a.balance, transactions),
      yesNo(a.is_active),
      a.credit_limit ?? '',
    ]),
  ];
}

function buildPeopleTable(input: ExcelExportInput): Table {
  const { people, peopleTransactions } = input.snapshot;
  return [
    [...PEOPLE_HEADERS],
    ...people.map((p) => {
      const ledger = peopleTransactions.filter((t) => t.person_id === p.id);
      // App sign: positive = they owe you (debit = you gave them).
      const net = ledger.reduce((s, t) => s + (t.type === 'debit' ? t.amount : -t.amount), 0);
      return [p.name, p.phone ?? '', round2(net), ledger.length, p.note ?? ''];
    }),
  ];
}

function buildHisaabTable(input: ExcelExportInput): Table {
  const { businesses, businessTransactions } = input.snapshot;
  const inRange = businessTransactions.filter((t) => inPeriod(t.occurred_at, input.period));

  const sources: Table = businesses.map((b) => {
    const own = inRange.filter((t) => t.business_id === b.id);
    const income = own.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expenses = own.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    return [b.name, b.type, yesNo(b.is_active), round2(income), round2(expenses), round2(income - expenses)];
  });

  const monthly = new Map<string, { month: string; name: string; income: number; expenses: number }>();
  const nameOf = new Map(businesses.map((b) => [b.id, b.name]));
  for (const txn of inRange) {
    const month = txn.occurred_at.slice(0, 7);
    const key = `${month}|${txn.business_id}`;
    const entry = monthly.get(key) ?? { month, name: nameOf.get(txn.business_id) ?? '', income: 0, expenses: 0 };
    if (txn.type === 'income') entry.income += txn.amount;
    else entry.expenses += txn.amount;
    monthly.set(key, entry);
  }
  const months: Table = [...monthly.values()]
    .sort((a, b) => a.month.localeCompare(b.month) || a.name.localeCompare(b.name))
    .map((m) => [m.month, m.name, round2(m.income), round2(m.expenses), round2(m.income - m.expenses)]);

  return [[...HISAAB_SOURCE_HEADERS], ...sources, [], [...HISAAB_MONTH_HEADERS], ...months];
}

export function buildExportTables(input: ExcelExportInput): ExportTables {
  return {
    transactions: buildTransactionsTable(input),
    accounts: buildAccountsTable(input),
    people: buildPeopleTable(input),
    hisaab: buildHisaabTable(input),
  };
}

function sheetFrom(table: Table, widths: number[]): XLSX.WorkSheet {
  const sheet = XLSX.utils.aoa_to_sheet(table);
  sheet['!cols'] = widths.map((wch) => ({ wch }));
  return sheet;
}

export function buildWorkbook(tables: ExportTables): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheetFrom(tables.transactions, [12, 10, 12, 9, 18, 18, 18, 30, 18]), SHEET_NAMES.transactions);
  XLSX.utils.book_append_sheet(wb, sheetFrom(tables.accounts, [20, 12, 9, 16, 14, 8, 12]), SHEET_NAMES.accounts);
  XLSX.utils.book_append_sheet(wb, sheetFrom(tables.people, [20, 16, 12, 9, 30]), SHEET_NAMES.people);
  XLSX.utils.book_append_sheet(wb, sheetFrom(tables.hisaab, [20, 20, 10, 12, 12, 12]), SHEET_NAMES.hisaab);
  return wb;
}

export function workbookToBase64(wb: XLSX.WorkBook): string {
  return XLSX.write(wb, { type: 'base64', bookType: 'xlsx', compression: true }) as string;
}

/** `munsi-2026-10.xlsx` for a whole month, else `munsi-{from}_to_{to}.xlsx`. */
export function excelFileName(period: ExportPeriod): string {
  if (isCalendarMonth(period)) return `munsi-${period.from.slice(0, 7)}.xlsx`;
  return `munsi-${period.from}_to_${period.to}.xlsx`;
}
