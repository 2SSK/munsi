import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { useTranslation } from "react-i18next";

import { cn } from "@/shared/utils/cn";
import { canShiftPeriod, shiftPeriod, type Period, type PeriodMode } from "@/shared/utils/period";
import { Icon } from "./icon";
import { MonthPickerSheet } from "./month-picker-sheet";

interface PeriodBarProps {
  period: Period;
  onChange: (period: Period) => void;
  /** Label for the current period, e.g. "Jul 2025", "2025" or "All time". */
  label: string;
  /** Last month that can be shown; omit to allow the future. */
  max?: string;
  className?: string;
  /** Shown to the right of [Month | Year | All], e.g. a stats button. */
  accessory?: ReactNode;
}

const MODES: PeriodMode[] = ["month", "year", "all"];

/**
 * [Month | Year | All] plus ‹ label ›. Tapping the label opens the month (or
 * year) picker. Swipe is wired separately with useHorizontalSwipe.
 */
export function PeriodBar({ period, onChange, label, max, className, accessory }: PeriodBarProps) {
  const { t } = useTranslation();
  const [pickerOpen, setPickerOpen] = useState(false);
  const canPrev = canShiftPeriod(period, -1, max);
  const canNext = canShiftPeriod(period, 1, max);

  return (
    <View className={cn("gap-2", className)}>
      <View className="flex-row items-center gap-2">
      <View className="flex-1 flex-row bg-secondary rounded-full p-1">
        {MODES.map((mode) => {
          const selected = period.mode === mode;
          return (
            <Pressable
              key={mode}
              onPress={() => onChange({ ...period, mode })}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              className={cn("flex-1 h-8 md:h-11 rounded-full items-center justify-center", selected && "bg-card")}
            >
              <Text
                className={cn(
                  "text-[13px]",
                  selected ? "font-sans-semibold text-foreground" : "font-sans-medium text-muted-foreground",
                )}
              >
                {t(`common.period.${mode}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {accessory}
      </View>

      <View className="flex-row items-center justify-between">
        <Pressable
          onPress={() => onChange(shiftPeriod(period, -1))}
          disabled={!canPrev}
          accessibilityRole="button"
          accessibilityLabel={t("common.period.previous")}
          className={cn("w-10 h-10 md:w-11 md:h-11 rounded-full items-center justify-center active:bg-muted", !canPrev && "opacity-0")}
        >
          <Icon as={ChevronLeft} size={20} className="text-foreground" />
        </Pressable>
        <Pressable
          onPress={() => period.mode !== "all" && setPickerOpen(true)}
          disabled={period.mode === "all"}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={label}
          className="h-9 md:h-11 px-4 rounded-full bg-secondary items-center justify-center active:opacity-70"
        >
          <Text className="font-sans-semibold text-[14px] text-foreground">{label}</Text>
        </Pressable>
        <Pressable
          onPress={() => onChange(shiftPeriod(period, 1))}
          disabled={!canNext}
          accessibilityRole="button"
          accessibilityLabel={t("common.period.next")}
          className={cn("w-10 h-10 md:w-11 md:h-11 rounded-full items-center justify-center active:bg-muted", !canNext && "opacity-0")}
        >
          <Icon as={ChevronRight} size={20} className="text-foreground" />
        </Pressable>
      </View>

      <MonthPickerSheet
        visible={pickerOpen}
        value={period.month}
        max={max}
        mode={period.mode === "year" ? "year" : "month"}
        onSelect={(month) => onChange({ ...period, month })}
        onClose={() => setPickerOpen(false)}
      />
    </View>
  );
}
