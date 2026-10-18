/**
 * Spreadsheet contract. Sheet names, headers and the Type / Yes-No values are
 * English in every UI language on purpose: the importer matches them exactly,
 * so a file exported in Hindi still imports anywhere.
 *
 * @module features/backup/excel/headers
 */

export const SHEET_NAMES = {
  transactions: 'Transactions',
  accounts: 'Accounts',
  people: 'People',
  hisaab: 'Hisaab',
} as const;

/** Transfers: `Account` is where money left, `To Account` where it arrived. */
export const TRANSACTION_HEADERS = [
  'Date',
  'Type',
  'Amount',
  'Currency',
  'Category',
  'Subcategory',
  'Account',
  'Note',
  'To Account',
] as const;

export type TransactionHeader = (typeof TRANSACTION_HEADERS)[number];

export const TYPE_LABELS = {
  income: 'Income',
  expense: 'Expense',
  transfer: 'Transfer',
} as const;

/** "Parent › Child" accepted in the Category column on import. */
export const CATEGORY_PATH_SEPARATOR = '›';

export const ACCOUNT_HEADERS = [
  'Name',
  'Type',
  'Currency',
  'Opening Balance',
  'Balance',
  'Active',
  'Credit Limit',
] as const;

export const PEOPLE_HEADERS = ['Name', 'Phone', 'Balance', 'Entries', 'Note'] as const;

export const HISAAB_SOURCE_HEADERS = ['Source', 'Type', 'Active', 'Income', 'Expenses', 'Net'] as const;

export const HISAAB_MONTH_HEADERS = ['Month', 'Source', 'Income', 'Expenses', 'Net'] as const;
