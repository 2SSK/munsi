import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, TouchableOpacity } from 'react-native';
import { FileDown } from 'lucide-react-native';
import { Icon } from '@/shared/ui/icon';
import { useTheme } from '@/providers';
import { getColors } from '@/shared/theme';
import { cn } from '@/shared/utils';
import { useTranslation } from 'react-i18next';
import type { Person, PersonTransaction } from '@/types';
import { allTimePeriod, type KhataInput } from './buildKhataHtml';
import { KhataPeriodSheet, type KhataPeriodChoice } from './KhataPeriodSheet';
import { useKhataExport } from './useKhataExport';

interface KhataExportButtonProps {
  person: KhataInput['person'] & Pick<Person, 'id'>;
  transactions: ReadonlyArray<PersonTransaction>;
  /** Formats a non-negative amount in the user's currency. */
  formatCurrency: (value: number) => string;
  className?: string;
}

/**
 * Let the period sheet's Modal finish dismissing before the export presents
 * the share sheet — iOS drops a presentation started mid-dismiss.
 */
const AFTER_SHEET_CLOSE_MS = 350;

/**
 * 40pt round secondary icon button in the person header. Opens the
 * "Download khata" period sheet, then renders the PDF and opens the share
 * sheet. Spinner + ignored taps while an export runs.
 */
export function KhataExportButton({ person, transactions, formatCurrency, className }: KhataExportButtonProps) {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const colors = getColors(isDark);
  const [sheetOpen, setSheetOpen] = useState(false);
  const { isExporting, exportNow } = useKhataExport();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Read at export time so a late store update is still included.
  const latest = useRef({ person, transactions, formatCurrency });
  latest.current = { person, transactions, formatCurrency };

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const allTimeLabel = useMemo(
    () => allTimePeriod(transactions, new Date()).label,
    [transactions, sheetOpen, i18n.language],
  );

  const handleSelect = useCallback(
    (choice: KhataPeriodChoice) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        timer.current = null;
        void exportNow(() => {
          const { person: p, transactions: txns, formatCurrency: fmt } = latest.current;
          return {
            person: { name: p.name, phone: p.phone, interestRate: p.interestRate },
            transactions: txns,
            period: choice.kind === 'all' ? allTimePeriod(txns, new Date()) : choice.period,
            formatCurrency: fmt,
            generatedAt: new Date(),
          };
        });
      }, AFTER_SHEET_CLOSE_MS);
    },
    [exportNow],
  );

  return (
    <>
      <TouchableOpacity
        onPress={() => setSheetOpen(true)}
        disabled={isExporting}
        activeOpacity={0.6}
        accessibilityRole="button"
        accessibilityLabel={t('khata.exportA11y', { name: person.name })}
        accessibilityState={{ busy: isExporting, disabled: isExporting }}
        className={cn('w-10 h-10 md:w-11 md:h-11 rounded-full bg-secondary items-center justify-center', className)}
      >
        {isExporting ? (
          <ActivityIndicator size="small" color={colors['muted-foreground']} />
        ) : (
          <Icon as={FileDown} size={18} className="text-secondary-foreground" />
        )}
      </TouchableOpacity>
      <KhataPeriodSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onSelect={handleSelect}
        allTimeLabel={allTimeLabel}
      />
    </>
  );
}
