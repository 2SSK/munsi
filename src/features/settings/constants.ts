/**
 * Supported Currencies
 *
 * The set of currencies a user can pick from in Settings → Currency. The first
 * entry (INR) is the app default.
 *
 * @module features/settings/constants
 */

export interface CurrencyOption {
  /** ISO 4217 currency code */
  code: string;
  /** Currency symbol used in compact amount inputs */
  symbol: string;
  /** Human-readable display name */
  label: string;
}

export const CURRENCIES: CurrencyOption[] = [
  { code: 'INR', symbol: '₹', label: 'Indian Rupee' },
  { code: 'USD', symbol: '$', label: 'US Dollar' },
  { code: 'EUR', symbol: '€', label: 'Euro' },
  { code: 'GBP', symbol: '£', label: 'British Pound' },
  { code: 'AED', symbol: 'د.إ', label: 'UAE Dirham' },
  { code: 'JPY', symbol: '¥', label: 'Japanese Yen' },
  { code: 'CAD', symbol: '$', label: 'Canadian Dollar' },
  { code: 'AUD', symbol: '$', label: 'Australian Dollar' },
  { code: 'SGD', symbol: '$', label: 'Singapore Dollar' },
];

/**
 * Resolve the symbol for a currency code, falling back to the code itself.
 */
export function getCurrencySymbol(code: string): string {
  return CURRENCIES.find((option) => option.code === code)?.symbol ?? code;
}
