/**
 * Month keys ("YYYY-MM") and the cells behind MonthPickerSheet.
 * Keys compare correctly as strings, so no Date/timezone maths is needed.
 *
 * @module shared/utils/monthPicker
 */

export interface MonthCell {
  key: string;
  /** 0-11, for localized names. */
  index: number;
  selected: boolean;
  current: boolean;
  disabled: boolean;
}

export interface YearCell {
  year: number;
  selected: boolean;
  current: boolean;
}

const YEARS_PER_PAGE = 12;

const toKey = (year: number, index: number): string =>
  `${year}-${String(index + 1).padStart(2, '0')}`;

export const yearOfKey = (key: string): number => Number(key.slice(0, 4));

/** Local calendar month of a date. */
export function monthKeyOf(date: Date): string {
  return toKey(date.getFullYear(), date.getMonth());
}

export function shiftMonthKey(key: string, delta: number): string {
  const total = yearOfKey(key) * 12 + Number(key.slice(5, 7)) - 1 + delta;
  return toKey(Math.floor(total / 12), ((total % 12) + 12) % 12);
}

/** The 12 months of `year`. Months after `max` are disabled. */
export function monthCells(
  year: number,
  { value, today, max }: { value: string; today: string; max?: string }
): MonthCell[] {
  return Array.from({ length: 12 }, (_, index) => {
    const key = toKey(year, index);
    return {
      key,
      index,
      selected: key === value,
      current: key === today,
      disabled: max !== undefined && key > max,
    };
  });
}

/** One page of years that always contains `viewYear` (ends at `max`'s year when it fits). */
export function yearCells(
  viewYear: number,
  { today, max }: { today: string; max?: string }
): YearCell[] {
  const thisYear = yearOfKey(today);
  let last = max === undefined ? Math.max(thisYear, viewYear) : yearOfKey(max);
  while (viewYear <= last - YEARS_PER_PAGE) last -= YEARS_PER_PAGE;
  return Array.from({ length: YEARS_PER_PAGE }, (_, i) => {
    const year = last - YEARS_PER_PAGE + 1 + i;
    return { year, selected: year === viewYear, current: year === thisYear };
  });
}
