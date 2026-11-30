import { formatLastActivity } from '../index';

describe('formatLastActivity', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 10, 30, 21, 0)); // 30 Nov, 9 pm local
  });
  afterEach(() => jest.useRealTimers());

  it('says "no records yet" for a source without activity', () => {
    expect(formatLastActivity(null)).toBe('No records yet');
    expect(formatLastActivity(undefined)).toBe('No records yet');
    expect(formatLastActivity('')).toBe('No records yet');
  });

  it('counts calendar days in local time', () => {
    expect(formatLastActivity('2026-11-30')).toBe('Today');
    expect(formatLastActivity('2026-11-29')).toBe('Yesterday');
    expect(formatLastActivity('2026-11-27')).toBe('3 days ago');
  });

  it('accepts full instants', () => {
    expect(formatLastActivity(new Date(2026, 10, 30, 0, 30).toISOString())).toBe('Today');
  });
});
