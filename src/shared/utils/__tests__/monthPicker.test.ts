import { monthCells, monthKeyOf, shiftMonthKey, yearCells } from '../monthPicker';

describe('monthPicker', () => {
  it('formats and shifts month keys across years', () => {
    expect(monthKeyOf(new Date(2026, 0, 31))).toBe('2026-01');
    expect(shiftMonthKey('2026-01', -1)).toBe('2025-12');
    expect(shiftMonthKey('2025-12', 1)).toBe('2026-01');
  });

  it('builds 12 months with the selected, current and future ones marked', () => {
    const cells = monthCells(2026, { value: '2026-10', today: '2026-12', max: '2026-12' });
    expect(cells).toHaveLength(12);
    expect(cells[0]).toEqual({ key: '2026-01', index: 0, selected: false, current: false, disabled: false });
    expect(cells.filter((c) => c.selected).map((c) => c.key)).toEqual(['2026-10']);
    expect(cells.filter((c) => c.current).map((c) => c.key)).toEqual(['2026-12']);
    expect(cells.some((c) => c.disabled)).toBe(false);
  });

  it('disables months after max, and none without max', () => {
    const opts = { value: '2026-03', today: '2026-03' };
    const capped = monthCells(2026, { ...opts, max: '2026-03' });
    expect(capped.filter((c) => c.disabled)).toHaveLength(9);
    expect(monthCells(2027, { ...opts, max: '2026-03' }).every((c) => c.disabled)).toBe(true);
    expect(monthCells(2027, opts).some((c) => c.disabled)).toBe(false);
  });

  it('lists 12 years ending at the last allowed year', () => {
    const years = yearCells(2022, { today: '2026-12', max: '2026-12' });
    expect(years.map((y) => y.year)).toEqual([2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026]);
    expect(years.find((y) => y.selected)?.year).toBe(2022);
    expect(years.find((y) => y.current)?.year).toBe(2026);
  });

  it('keeps the viewed year on the page when it is older or newer', () => {
    expect(yearCells(2010, { today: '2026-12', max: '2026-12' }).some((y) => y.selected)).toBe(true);
    expect(yearCells(2028, { today: '2026-12' }).some((y) => y.selected)).toBe(true);
  });
});
