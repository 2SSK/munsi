import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import * as Haptics from 'expo-haptics';
import { format as formatDate } from 'date-fns';
import {
  Calendar,
  CalendarRange,
  ChevronDown,
  ChevronRight,
  Infinity as InfinityIcon,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Icon } from '@/shared/ui/icon';
import { useTheme } from '@/providers';
import { cn } from '@/shared/utils';
import { useTranslation } from 'react-i18next';
import { getDateLocale } from '@/i18n';
import { Sheet } from '@/shared/ui/sheet';
import {
  customPeriod,
  lastMonth,
  thisMonth,
  toDateKey,
  type StatementPeriod,
} from '@/shared/utils/periods';

/** What the user picked; "all time" is resolved against the ledger by the caller. */
export type KhataPeriodChoice = { kind: 'all' } | { kind: 'period'; period: StatementPeriod };

interface KhataPeriodSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Called once with the choice; the sheet has already closed. */
  onSelect: (choice: KhataPeriodChoice) => void;
  /** Label for the "All time" row (e.g. "3 Jan 2025 – 18 Oct 2026"). */
  allTimeLabel: string;
}

interface PresetRow {
  key: string;
  title: string;
  subtitle: string;
  choice: KhataPeriodChoice;
  icon: LucideIcon;
}

const firstOfMonth = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), 1);

/**
 * "Download khata" sheet: All time / This month / Last month download on tap;
 * "Custom range" expands From/To rows and a Download pill. Same layout as the
 * Hisaab statement sheet (features/business/components/StatementPeriodSheet).
 */
export function KhataPeriodSheet({ visible, onClose, onSelect, allTimeLabel }: KhataPeriodSheetProps) {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const [showCustom, setShowCustom] = useState(false);
  const [from, setFrom] = useState<Date>(() => firstOfMonth(new Date()));
  const [to, setTo] = useState<Date>(() => new Date());
  const [picker, setPicker] = useState<'from' | 'to' | null>(null);

  // Fresh state each time the sheet opens ("today" may have moved on).
  useEffect(() => {
    if (!visible) return;
    const now = new Date();
    setShowCustom(false);
    setFrom(firstOfMonth(now));
    setTo(now);
    setPicker(null);
  }, [visible]);

  const presets = useMemo<PresetRow[]>(() => {
    const now = new Date();
    const month = thisMonth(now);
    const prev = lastMonth(now);
    return [
      { key: 'all', title: t('khata.period.allTime'), subtitle: allTimeLabel, choice: { kind: 'all' }, icon: InfinityIcon },
      { key: 'this-month', title: t('hisaab.period.thisMonth'), subtitle: month.label, choice: { kind: 'period', period: month }, icon: Calendar },
      { key: 'last-month', title: t('hisaab.period.lastMonth'), subtitle: prev.label, choice: { kind: 'period', period: prev }, icon: Calendar },
    ];
    // Recomputed per open so labels follow the current date (and language).
  }, [visible, allTimeLabel, t, i18n.language]);

  const isValid = toDateKey(from) <= toDateKey(to);
  const custom = useMemo(() => customPeriod(from, to), [from, to, i18n.language]);

  const choose = (choice: KhataPeriodChoice): void => {
    Haptics.selectionAsync().catch(() => undefined);
    onClose();
    onSelect(choice);
  };

  return (
    <Sheet visible={visible} title={t('khata.period.sheetTitle')} onClose={onClose}>
      <View className="px-4 pb-2 gap-3">
        <View className="bg-background rounded-2xl border border-border overflow-hidden">
          {presets.map((row, index) => (
            <Pressable
              key={row.key}
              onPress={() => choose(row.choice)}
              accessibilityRole="button"
              accessibilityLabel={t('hisaab.period.optionA11y', { title: row.title, period: row.subtitle })}
              className={cn(
                'flex-row items-center gap-3 px-4 py-3.5 active:opacity-60',
                index > 0 && 'border-t border-border',
              )}
            >
              <View className="w-10 h-10 rounded-xl bg-secondary items-center justify-center">
                <Icon as={row.icon} size={18} className="text-secondary-foreground" />
              </View>
              <View className="flex-1">
                <Text className="text-[15px] font-sans-medium text-foreground" numberOfLines={1}>
                  {row.title}
                </Text>
                <Text className="font-sans text-[13px] text-muted-foreground" numberOfLines={1}>
                  {row.subtitle}
                </Text>
              </View>
              <Icon as={ChevronRight} size={16} className="text-muted-foreground" />
            </Pressable>
          ))}
          <Pressable
            onPress={() => setShowCustom((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ expanded: showCustom }}
            accessibilityLabel={t('hisaab.period.customRange')}
            className="flex-row items-center gap-3 px-4 py-3.5 border-t border-border active:opacity-60"
          >
            <View className="w-10 h-10 rounded-xl bg-secondary items-center justify-center">
              <Icon as={CalendarRange} size={18} className="text-secondary-foreground" />
            </View>
            <View className="flex-1">
              <Text className="text-[15px] font-sans-medium text-foreground">{t('hisaab.period.customRange')}</Text>
              <Text className="font-sans text-[13px] text-muted-foreground">{t('hisaab.period.customHint')}</Text>
            </View>
            <Icon as={showCustom ? ChevronDown : ChevronRight} size={16} className="text-muted-foreground" />
          </Pressable>
        </View>

        {showCustom && (
          <>
            <View className="bg-background rounded-2xl border border-border overflow-hidden">
              <DateRow label={t('hisaab.period.from')} date={from} onPress={() => setPicker('from')} />
              <DateRow label={t('hisaab.period.to')} date={to} onPress={() => setPicker('to')} bordered />
            </View>
            {!isValid && (
              <Text className="font-sans text-[13px] text-destructive px-1">{t('hisaab.period.rangeInvalid')}</Text>
            )}
            <Pressable
              onPress={() => choose({ kind: 'period', period: custom })}
              disabled={!isValid}
              accessibilityRole="button"
              accessibilityLabel={t('hisaab.period.downloadFor', { period: custom.label })}
              accessibilityState={{ disabled: !isValid }}
              className={cn(
                'bg-primary rounded-full h-12 items-center justify-center active:opacity-60',
                !isValid && 'opacity-50',
              )}
            >
              <Text className="text-[15px] text-primary-foreground font-sans-semibold">
                {t('hisaab.period.download')}
              </Text>
            </Pressable>
          </>
        )}
      </View>

      <DateTimePickerModal
        isVisible={picker !== null}
        mode="date"
        date={picker === 'to' ? to : from}
        isDarkModeEnabled={isDark}
        display={Platform.OS === 'ios' ? 'inline' : 'default'}
        onConfirm={(selected) => {
          if (picker === 'from') setFrom(selected);
          else if (picker === 'to') setTo(selected);
          setPicker(null);
        }}
        onCancel={() => setPicker(null)}
      />
    </Sheet>
  );
}

interface DateRowProps {
  label: string;
  date: Date;
  onPress: () => void;
  bordered?: boolean;
}

function DateRow({ label, date, onPress, bordered }: DateRowProps) {
  const { t } = useTranslation();
  const text = formatDate(date, t('common.longDateFormat'), { locale: getDateLocale() });
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('hisaab.period.dateRowA11y', { label, date: text })}
      className={cn('flex-row items-center gap-3 px-4 h-12 active:opacity-60', bordered && 'border-t border-border')}
    >
      <Text className="font-sans w-12 text-[13px] text-muted-foreground">{label}</Text>
      <Text className="flex-1 font-mono text-[14px] tabular-nums text-foreground" numberOfLines={1}>
        {text}
      </Text>
      <Icon as={Calendar} size={16} className="text-muted-foreground" />
    </Pressable>
  );
}
