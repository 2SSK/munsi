import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { format } from "date-fns";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react-native";
import { useTranslation } from "react-i18next";

import { getDateLocale } from "@/i18n";
import { cn } from "@/shared/utils/cn";
import { monthCells, monthKeyOf, yearCells, yearOfKey } from "@/shared/utils/monthPicker";
import { Icon } from "./icon";
import { Sheet } from "./sheet";

interface MonthPickerSheetProps {
  visible: boolean;
  /** Selected month, "YYYY-MM". */
  value: string;
  /** Last month that can be picked; omit to allow future months. */
  max?: string;
  /** "year" opens on the year grid and picking a year selects it (same month part). */
  mode?: "month" | "year";
  onSelect: (month: string) => void;
  onClose: () => void;
}

interface CellProps {
  label: string;
  a11yLabel: string;
  selected: boolean;
  current: boolean;
  disabled?: boolean;
  onPress: () => void;
}

/** One grid cell: filled when selected, accent text for the current period. */
function Cell({ label, a11yLabel, selected, current, disabled, onPress }: CellProps) {
  return (
    <View className="w-1/3 p-1">
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={a11yLabel}
        accessibilityState={{ selected, disabled }}
        className={cn(
          "h-12 rounded-2xl items-center justify-center",
          selected ? "bg-primary" : "active:bg-secondary",
          disabled && "opacity-30",
        )}
      >
        <Text
          className={cn(
            "text-[15px]",
            selected
              ? "font-sans-semibold text-primary-foreground"
              : current
                ? "font-sans-semibold text-primary"
                : "font-sans-medium text-foreground",
          )}
        >
          {label}
        </Text>
      </Pressable>
    </View>
  );
}

/**
 * Calendar-style month picker: a 12-month grid with year arrows. Tapping the
 * year switches to a year grid, so any month is a few taps away.
 */
export function MonthPickerSheet({ visible, value, max, mode = "month", onSelect, onClose }: MonthPickerSheetProps) {
  const { t } = useTranslation();
  const [viewYear, setViewYear] = useState(() => yearOfKey(value));
  const [pickingYear, setPickingYear] = useState(false);
  const today = monthKeyOf(new Date());

  // Reopen on the selected month's year, whatever was browsed last time.
  useEffect(() => {
    if (!visible) return;
    setViewYear(yearOfKey(value));
    setPickingYear(mode === "year");
  }, [visible, value, mode]);

  const choose = (month: string): void => {
    onSelect(month);
    onClose();
  };
  const step = pickingYear ? 12 : 1;
  const atEnd =
    max !== undefined &&
    (pickingYear
      ? yearCells(viewYear, { today, max }).some((y) => y.year === yearOfKey(max))
      : viewYear >= yearOfKey(max));
  const monthName = (index: number, pattern: string): string =>
    format(new Date(viewYear, index, 1), pattern, { locale: getDateLocale() });

  return (
    <Sheet
      visible={visible}
      title={t(mode === "year" ? "common.monthPicker.chooseYear" : "common.monthPicker.title")}
      onClose={onClose}
      action={
        value === today ? null : (
          <Pressable onPress={() => choose(today)} hitSlop={14} accessibilityRole="button">
            <Text className="text-[14px] font-sans-medium text-primary">
              {t("common.monthPicker.thisMonth")}
            </Text>
          </Pressable>
        )
      }
    >
      <View className="px-4 pb-3">
        <View className="flex-row items-center justify-between mb-2">
          <Pressable
            onPress={() => setViewYear((y) => y - step)}
            accessibilityRole="button"
            accessibilityLabel={t("common.monthPicker.earlier")}
            className="w-11 h-11 rounded-full items-center justify-center active:bg-secondary"
          >
            <Icon as={ChevronLeft} size={20} className="text-foreground" />
          </Pressable>
          <Pressable
            onPress={() => mode === "month" && setPickingYear((open) => !open)}
            disabled={mode === "year"}
            accessibilityRole="button"
            accessibilityLabel={t("common.monthPicker.chooseYear")}
            accessibilityState={{ expanded: pickingYear }}
            className="h-11 px-4 flex-row items-center gap-1.5 rounded-full active:bg-secondary"
          >
            <Text className="font-sans-semibold text-[16px] text-foreground">{viewYear}</Text>
            <Icon as={ChevronDown} size={16} className="text-muted-foreground" />
          </Pressable>
          <Pressable
            onPress={() => setViewYear((y) => Math.min(y + step, max ? yearOfKey(max) : Infinity))}
            disabled={atEnd}
            accessibilityRole="button"
            accessibilityLabel={t("common.monthPicker.later")}
            className={cn(
              "w-11 h-11 rounded-full items-center justify-center active:bg-secondary",
              atEnd && "opacity-30",
            )}
          >
            <Icon as={ChevronRight} size={20} className="text-foreground" />
          </Pressable>
        </View>

        <View className="flex-row flex-wrap">
          {pickingYear
            ? yearCells(viewYear, { today, max }).map((cell) => (
                <Cell
                  key={cell.year}
                  label={String(cell.year)}
                  a11yLabel={String(cell.year)}
                  selected={cell.selected}
                  current={cell.current}
                  onPress={() => {
                    if (mode === "year") {
                      const key = `${cell.year}${value.slice(4)}`;
                      choose(max !== undefined && key > max ? max : key);
                      return;
                    }
                    setViewYear(cell.year);
                    setPickingYear(false);
                  }}
                />
              ))
            : monthCells(viewYear, { value, today, max }).map((cell) => (
                <Cell
                  key={cell.key}
                  label={monthName(cell.index, "MMM")}
                  a11yLabel={monthName(cell.index, "MMMM yyyy")}
                  selected={cell.selected}
                  current={cell.current}
                  disabled={cell.disabled}
                  onPress={() => choose(cell.key)}
                />
              ))}
        </View>
      </View>
    </Sheet>
  );
}
