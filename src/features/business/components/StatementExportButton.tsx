import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, TouchableOpacity } from 'react-native';
import { FileDown } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { useTheme } from '@/providers';
import { getColors } from '@/shared/theme';
import { cn } from '@/shared/utils';
import { useTranslation } from 'react-i18next';
import type { StatementPeriod } from '../statement/periods';
import { StatementPeriodSheet, type StatementPeriodOption } from './StatementPeriodSheet';

export type { StatementPeriodOption } from './StatementPeriodSheet';

interface StatementExportButtonProps {
  /** Export the chosen period (the screen builds the input and runs the export). */
  onSelectPeriod: (period: StatementPeriod) => void;
  isExporting: boolean;
  /** Extra presets listed first in the sheet (e.g. the screen's selected month). */
  extraOptions?: StatementPeriodOption[];
  accessibilityLabel?: string;
  className?: string;
}

/**
 * Let the period sheet's Modal finish dismissing before the export presents
 * the share sheet — iOS drops a presentation started mid-dismiss.
 */
const AFTER_SHEET_CLOSE_MS = 350;

/**
 * 40pt round secondary icon button. Opens the "Download statement" period
 * sheet; the chosen period is handed to `onSelectPeriod`. Shows a spinner and
 * ignores taps while an export runs.
 */
export function StatementExportButton({
  onSelectPeriod,
  isExporting,
  extraOptions,
  accessibilityLabel,
  className,
}: StatementExportButtonProps) {
  const { isDark } = useTheme();
  const { t } = useTranslation();
  const colors = getColors(isDark);
  const [sheetOpen, setSheetOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const handleSelect = useCallback(
    (period: StatementPeriod) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        timer.current = null;
        onSelectPeriod(period);
      }, AFTER_SHEET_CLOSE_MS);
    },
    [onSelectPeriod],
  );

  return (
    <>
      <TouchableOpacity
        onPress={() => setSheetOpen(true)}
        disabled={isExporting}
        activeOpacity={0.6}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? t('hisaab.period.sheetTitle')}
        accessibilityState={{ busy: isExporting, disabled: isExporting }}
        hitSlop={4}
        className={cn('w-10 h-10 rounded-full bg-secondary items-center justify-center', className)}
      >
        {isExporting ? (
          <ActivityIndicator size="small" color={colors['muted-foreground']} />
        ) : (
          <Icon as={FileDown} size={18} className="text-foreground" />
        )}
      </TouchableOpacity>
      <StatementPeriodSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onSelect={handleSelect}
        extraOptions={extraOptions}
      />
    </>
  );
}
