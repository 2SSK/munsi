import {
  customPeriod,
  isCalendarMonth,
  lastMonth,
  monthPeriod,
  periodLabel,
  thisMonth,
  thisWeek,
  toDateKey,
} from '../periods';
import { hi } from 'date-fns/locale/hi';

describe('statement periods', () => {
  describe('toDateKey', () => {
    it('formats a local date as YYYY-MM-DD', () => {
      expect(toDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    });
  });

  describe('thisMonth', () => {
    it('spans the 1st to the last day of the calendar month', () => {
      expect(thisMonth(new Date(2026, 9, 18))).toEqual({
        from: '2026-10-01',
        to: '2026-10-31',
        label: 'October 2026',
      });
    });

    it('handles February in a leap year and month edges', () => {
      expect(thisMonth(new Date(2028, 1, 29))).toMatchObject({ from: '2028-02-01', to: '2028-02-29' });
      expect(thisMonth(new Date(2026, 3, 1))).toMatchObject({ from: '2026-04-01', to: '2026-04-30' });
      expect(thisMonth(new Date(2026, 11, 31, 23, 59))).toMatchObject({ from: '2026-12-01', to: '2026-12-31' });
    });
  });

  describe('lastMonth', () => {
    it('is the previous calendar month', () => {
      expect(lastMonth(new Date(2026, 9, 18))).toEqual({
        from: '2026-09-01',
        to: '2026-09-30',
        label: 'September 2026',
      });
    });

    it('wraps to December of the previous year in January', () => {
      expect(lastMonth(new Date(2027, 0, 1))).toEqual({
        from: '2026-12-01',
        to: '2026-12-31',
        label: 'December 2026',
      });
    });

    it('does not overflow from the 31st into a short month', () => {
      expect(lastMonth(new Date(2026, 2, 31))).toMatchObject({ from: '2026-02-01', to: '2026-02-28' });
    });
  });

  describe('thisWeek (Monday–Sunday)', () => {
    it('starts on Monday mid-week', () => {
      // Sun 18 Oct 2026 → Mon 12 – Sun 18
      expect(thisWeek(new Date(2026, 9, 18))).toEqual({
        from: '2026-10-12',
        to: '2026-10-18',
        label: '12–18 Oct 2026',
      });
      // Wed 14 Oct 2026
      expect(thisWeek(new Date(2026, 9, 14))).toMatchObject({ from: '2026-10-12', to: '2026-10-18' });
    });

    it('treats Monday itself as the first day', () => {
      expect(thisWeek(new Date(2026, 9, 19, 0, 1))).toMatchObject({ from: '2026-10-19', to: '2026-10-25' });
    });

    it('crosses a month boundary', () => {
      // Fri 30 Oct 2026 → Mon 26 Oct – Sun 1 Nov
      expect(thisWeek(new Date(2026, 9, 30))).toEqual({
        from: '2026-10-26',
        to: '2026-11-01',
        label: '26 Oct – 1 Nov 2026',
      });
    });

    it('crosses a year boundary', () => {
      // Thu 31 Dec 2026 → Mon 28 Dec 2026 – Sun 3 Jan 2027
      expect(thisWeek(new Date(2026, 11, 31))).toEqual({
        from: '2026-12-28',
        to: '2027-01-03',
        label: '28 Dec 2026 – 3 Jan 2027',
      });
    });
  });

  describe('monthPeriod', () => {
    it('builds a calendar month from a YYYY-MM key', () => {
      expect(monthPeriod('2026-02')).toEqual({ from: '2026-02-01', to: '2026-02-28', label: 'February 2026' });
    });
  });

  describe('periodLabel', () => {
    it('uses the month name for an exact calendar month', () => {
      expect(periodLabel('2026-10-01', '2026-10-31')).toBe('October 2026');
    });
    it('collapses a single day', () => {
      expect(periodLabel('2026-10-13', '2026-10-13')).toBe('13 Oct 2026');
    });
    it('shares month and year within one month', () => {
      expect(periodLabel('2026-10-13', '2026-10-19')).toBe('13–19 Oct 2026');
    });
    it('shares the year across months', () => {
      expect(periodLabel('2026-09-01', '2026-10-15')).toBe('1 Sep – 15 Oct 2026');
    });
  });

  describe('customPeriod / isCalendarMonth', () => {
    it('labels a custom range from dates', () => {
      expect(customPeriod(new Date(2026, 8, 1), new Date(2026, 9, 15, 18))).toEqual({
        from: '2026-09-01',
        to: '2026-10-15',
        label: '1 Sep – 15 Oct 2026',
      });
    });

    it('detects exact calendar months only', () => {
      expect(isCalendarMonth({ from: '2026-10-01', to: '2026-10-31' })).toBe(true);
      expect(isCalendarMonth({ from: '2026-10-01', to: '2026-10-30' })).toBe(false);
      expect(isCalendarMonth({ from: '2026-10-02', to: '2026-10-31' })).toBe(false);
      expect(isCalendarMonth({ from: '2026-09-01', to: '2026-10-31' })).toBe(false);
    });
  });

  describe('localised labels', () => {
    it('uses the given date-fns locale for month names', () => {
      expect(periodLabel('2026-10-01', '2026-10-31', hi)).toBe('अक्टूबर 2026');
    });
  });
});
