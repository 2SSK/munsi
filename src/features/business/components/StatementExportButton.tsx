import { ActivityIndicator, TouchableOpacity } from 'react-native';
import { FileDown } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { useTheme } from '@/providers';
import { getColors } from '@/shared/theme';
import { cn } from '@/shared/utils';

interface StatementExportButtonProps {
  onPress: () => void;
  isExporting: boolean;
  /** e.g. "Download October 2026 statement" */
  accessibilityLabel: string;
  className?: string;
}

/** 40pt round secondary icon button that exports the month's statement PDF. */
export function StatementExportButton({
  onPress,
  isExporting,
  accessibilityLabel,
  className,
}: StatementExportButtonProps) {
  const { isDark } = useTheme();
  const colors = getColors(isDark);

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isExporting}
      activeOpacity={0.6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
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
  );
}
