import * as XLSX from 'xlsx';
import {
  buildExportTables,
  buildWorkbook,
  excelFileName,
  workbookToBase64,
} from '../excel/exportWorkbook';
import {
  parseTransactionRows,
  readTransactionsSheet,
  toCreateInputs,
} from '../excel/importWorkbook';
import { SHEET_NAMES, TRANSACTION_HEADERS } from '../excel/headers';
import {
  ACC_BANK,
  ACC_CASH,
  CAT_FOOD,
  CAT_FOOD_CHAI,
  SYS_SALARY,
  makeCategoryRefs,
  makeSnapshot,
} from './fixtures';

const OCTOBER = { from: '2026-10-01', to: '2026-10-31' };

function exportInput() {
  return {
    snapshot: makeSnapshot(),
    categories: makeCategoryRefs(),
    period: OCTOBER,
    currency: 'INR',
  };
}

const importContext = () => {
  const snapshot = makeSnapshot();
  return {
    accounts: snapshot.accounts.map((a) => ({ id: a.id, name: a.name, isActive: a.is_active })),
    categories: makeCategoryRefs(),
  };
};

describe('excelFileName', () => {
  it('names a whole month by its key and other ranges by both ends', () => {
    expect(excelFileName(OCTOBER)).toBe('munsi-2026-10.xlsx');
    expect(excelFileName({ from: '2026-10-12', to: '2026-10-18' })).toBe(
      'munsi-2026-10-12_to_2026-10-18.xlsx',
    );
  });
});

describe('buildExportTables', () => {
  it('lists the period’s transactions with names resolved, transfers as one row', () => {
    const { transactions } = buildExportTables(exportInput());
    expect(transactions[0]).toEqual([...TRANSACTION_HEADERS]);
    expect(transactions.slice(1)).toEqual([
      ['2026-10-01', 'Income', 50000, 'INR', 'Income', 'Salary', 'HDFC Bank', 'October salary', ''],
      ['2026-10-02', 'Expense', 20, 'INR', 'Food', 'Chai', 'Cash', 'Morning chai', ''],
      ['2026-10-05', 'Transfer', 2000, 'INR', '', '', 'HDFC Bank', 'ATM', 'Cash'],
    ]);
  });

  it('shows live account balances over all transactions', () => {
    const { accounts } = buildExportTables(exportInput());
    expect(accounts[0]).toEqual([
      'Name',
      'Type',
      'Currency',
      'Opening Balance',
      'Balance',
      'Active',
      'Credit Limit',
    ]);
    expect(accounts.slice(1)).toEqual([
      ['Cash', 'cash', 'INR', 1000, 2529.5, 'Yes', ''],
      ['HDFC Bank', 'bank', 'INR', 5000, 53000, 'Yes', ''],
    ]);
  });

  it('shows people with their net balance (positive = they owe you)', () => {
    const { people } = buildExportTables(exportInput());
    expect(people).toEqual([
      ['Name', 'Phone', 'Balance', 'Entries', 'Note'],
      ['Ravi', '+919999999999', 300, 2, ''],
    ]);
  });

  it('summarises Hisaab sources and monthly totals for the period', () => {
    const { hisaab } = buildExportTables(exportInput());
    expect(hisaab).toEqual([
      ['Source', 'Type', 'Active', 'Income', 'Expenses', 'Net'],
      ['Kiln', 'business', 'Yes', 12000, 3000, 9000],
      [],
      ['Month', 'Source', 'Income', 'Expenses', 'Net'],
      ['2026-10', 'Kiln', 12000, 3000, 9000],
    ]);
  });
});

describe('buildWorkbook', () => {
  it('has the four sheets in order', () => {
    const wb = buildWorkbook(buildExportTables(exportInput()));
    expect(wb.SheetNames).toEqual([
      SHEET_NAMES.transactions,
      SHEET_NAMES.accounts,
      SHEET_NAMES.people,
      SHEET_NAMES.hisaab,
    ]);
  });
});

describe('parseTransactionRows', () => {
  it('accepts the exported rows unchanged', () => {
    const { transactions } = buildExportTables(exportInput());
    const result = parseTransactionRows(transactions, importContext());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.errors).toEqual([]);
    expect(result.rows).toEqual([
      { row: 2, date: '2026-10-01', type: 'income', amount: 50000, accountId: ACC_BANK, toAccountId: null, categoryId: SYS_SALARY, note: 'October salary' },
      { row: 3, date: '2026-10-02', type: 'expense', amount: 20, accountId: ACC_CASH, toAccountId: null, categoryId: CAT_FOOD_CHAI, note: 'Morning chai' },
      { row: 4, date: '2026-10-05', type: 'transfer', amount: 2000, accountId: ACC_BANK, toAccountId: ACC_CASH, categoryId: null, note: 'ATM' },
    ]);
  });

  it('requires the exact export headers', () => {
    const result = parseTransactionRows([['Date', 'Kind', 'Amount']], importContext());
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('missingHeaders');
      expect(result.error.missing).toContain('Type');
      expect(result.error.missing).toContain('Account');
    }
  });

  it('reports row-level errors and keeps the good rows', () => {
    const rows = [
      [...TRANSACTION_HEADERS],
      ['2026-13-45', 'Expense', 10, 'INR', '', '', 'Cash', '', ''],
      ['2026-10-02', 'Expense', 0, 'INR', '', '', 'Cash', '', ''],
      ['2026-10-02', 'Refund', 10, 'INR', '', '', 'Cash', '', ''],
      ['2026-10-02', 'Expense', 10, 'INR', '', '', 'Wallet', '', ''],
      ['2026-10-02', 'Expense', 10, 'INR', 'Groceries', '', 'Cash', '', ''],
      ['2026-10-02', 'Transfer', 10, 'INR', '', '', 'Cash', '', 'Cash'],
      ['2026-10-02', 'Transfer', 10, 'INR', '', '', 'Cash', '', ''],
      [],
      ['2026-10-03', 'expense', '15.50', 'INR', 'Food', '', ' cash ', 'ok', ''],
    ];
    const result = parseTransactionRows(rows, importContext());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.errors.map((e) => [e.row, e.code])).toEqual([
      [2, 'date'],
      [3, 'amount'],
      [4, 'type'],
      [5, 'account'],
      [6, 'category'],
      [7, 'sameAccount'],
      [8, 'toAccount'],
    ]);
    expect(result.rows).toEqual([
      { row: 10, date: '2026-10-03', type: 'expense', amount: 15.5, accountId: ACC_CASH, toAccountId: null, categoryId: CAT_FOOD, note: 'ok' },
    ]);
  });

  it('matches "Parent › Child" in the Category column and other date styles', () => {
    const rows = [
      [...TRANSACTION_HEADERS],
      ['02/10/2026', 'Expense', 20, 'INR', 'Food › Chai', '', 'Cash', '', ''],
      [46297, 'Income', 5, 'INR', '', '', 'Cash', '', ''],
    ];
    const result = parseTransactionRows(rows, importContext());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.errors).toEqual([]);
    expect(result.rows[0]).toMatchObject({ date: '2026-10-02', categoryId: CAT_FOOD_CHAI });
    // Excel serial 46297 = 2026-10-02
    expect(result.rows[1]).toMatchObject({ date: '2026-10-02', categoryId: null });
  });
});

describe('toCreateInputs', () => {
  it('maps rows onto store inputs; a transfer becomes two linked legs', () => {
    const { transactions } = buildExportTables(exportInput());
    const parsed = parseTransactionRows(transactions, importContext());
    if (!parsed.ok) throw new Error('should parse');
    const inputs = toCreateInputs(parsed.rows, () => 'tid-1');
    expect(inputs).toEqual([
      { type: 'income', amount: 50000, category: SYS_SALARY, description: 'October salary', date: new Date(2026, 9, 1, 12).toISOString(), accountId: ACC_BANK },
      { type: 'expense', amount: 20, category: CAT_FOOD_CHAI, description: 'Morning chai', date: new Date(2026, 9, 2, 12).toISOString(), accountId: ACC_CASH },
      { type: 'transfer', transferDirection: 'out', transferId: 'tid-1', amount: 2000, category: '', description: 'ATM', date: new Date(2026, 9, 5, 12).toISOString(), accountId: ACC_BANK },
      { type: 'transfer', transferDirection: 'in', transferId: 'tid-1', amount: 2000, category: '', description: 'ATM', date: new Date(2026, 9, 5, 12).toISOString(), accountId: ACC_CASH },
    ]);
  });
});

describe('xlsx round trip (export → file → import)', () => {
  it('gives back the same numbers', () => {
    const tables = buildExportTables(exportInput());
    const base64 = workbookToBase64(buildWorkbook(tables));
    expect(typeof base64).toBe('string');

    const rows = readTransactionsSheet(base64);
    const parsed = parseTransactionRows(rows, importContext());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.errors).toEqual([]);

    const sum = (type: string): number =>
      parsed.rows.filter((r) => r.type === type).reduce((s, r) => s + r.amount, 0);
    expect(sum('income')).toBe(50000);
    expect(sum('expense')).toBe(20);
    expect(sum('transfer')).toBe(2000);
    expect(parsed.rows).toHaveLength(tables.transactions.length - 1);
  });

  it('throws a typed error when the Transactions sheet is missing', () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['x']]), 'Other');
    const base64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' }) as string;
    expect(() => readTransactionsSheet(base64)).toThrow('noTransactionsSheet');
  });
});
