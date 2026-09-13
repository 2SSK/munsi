/**
 * useCurrency Hook
 *
 * Reads the persisted display currency from the settings store and exposes a
 * formatter bound to it. Use `format(amount)` everywhere an amount is rendered
 * so all displays stay in sync with the user's selection.
 *
 * @module features/settings/hooks/useCurrency
 *
 * @example
 * ```tsx
 * const { currency, format } = useCurrency();
 * format(1234.56); // "₹1,234.56" (with the default INR setting)
 * ```
 */

import { useCallback } from 'react';

import { formatCurrency } from '@/shared/utils/formatters';
import { useSettingsStore } from '../stores/settingsStore';

export interface UseCurrencyResult {
  /** Currently selected ISO currency code */
  currency: string;
  /** Format an amount using the selected currency */
  format: (amount: number) => string;
}

export function useCurrency(): UseCurrencyResult {
  const currency = useSettingsStore((state) => state.currency);

  const format = useCallback(
    (amount: number) => formatCurrency(amount, currency),
    [currency]
  );

  return { currency, format };
}
