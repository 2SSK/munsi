import { useCallback, useSyncExternalStore } from "react";

export type CurrencyPreference = {
  code: string;
  symbol: string;
  locale: string;
};

export type CurrencyPreferencesState = {
  baseCurrency: CurrencyPreference;
  autoUpdateFx: boolean;
  showSecondaryTotals: boolean;
};

export type CurrencyPreferencesActions = {
  setBaseCurrency: (currency: CurrencyPreference) => void;
  setAutoUpdateFx: (value: boolean) => void;
  setShowSecondaryTotals: (value: boolean) => void;
  resetBaseCurrency: () => void;
};

export const DEFAULT_BASE_CURRENCY: CurrencyPreference = {
  code: "USD",
  symbol: "$",
  locale: "United States (en-US)",
};

type Listener = (state: CurrencyPreferencesState) => void;

let currencyPreferencesState: CurrencyPreferencesState = {
  baseCurrency: DEFAULT_BASE_CURRENCY,
  autoUpdateFx: true,
  showSecondaryTotals: false,
};

const listeners = new Set<Listener>();

function notifyListeners() {
  listeners.forEach((listener) => listener(currencyPreferencesState));
}

function updateCurrencyPreferencesState(
  updater:
    | Partial<CurrencyPreferencesState>
    | ((state: CurrencyPreferencesState) => CurrencyPreferencesState),
) {
  currencyPreferencesState =
    typeof updater === "function"
      ? (updater as (state: CurrencyPreferencesState) => CurrencyPreferencesState)(
          currencyPreferencesState,
        )
      : { ...currencyPreferencesState, ...updater };

  notifyListeners();
}

export function useCurrencyPreferences(): CurrencyPreferencesState & CurrencyPreferencesActions {
  const state = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => currencyPreferencesState,
    () => currencyPreferencesState,
  );

  const setBaseCurrency = useCallback((currency: CurrencyPreference) => {
    updateCurrencyPreferencesState({ baseCurrency: currency });
  }, []);

  const setAutoUpdateFx = useCallback((value: boolean) => {
    updateCurrencyPreferencesState({ autoUpdateFx: value });
  }, []);

  const setShowSecondaryTotals = useCallback((value: boolean) => {
    updateCurrencyPreferencesState({ showSecondaryTotals: value });
  }, []);

  const resetBaseCurrency = useCallback(() => {
    updateCurrencyPreferencesState({ baseCurrency: DEFAULT_BASE_CURRENCY });
  }, []);

  return {
    ...state,
    setBaseCurrency,
    setAutoUpdateFx,
    setShowSecondaryTotals,
    resetBaseCurrency,
  };
}
