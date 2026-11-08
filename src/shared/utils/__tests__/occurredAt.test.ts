import { localDateKey, occurredDate, toOccurredAt } from '../occurredAt';

// Expectations are derived from local time so these hold in any zone.
const localKey = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

describe('occurredAt', () => {
  it('keeps a bare date key as-is', () => {
    expect(localDateKey('2026-10-01')).toBe('2026-10-01');
  });

  it('buckets an instant by its local calendar day, not the UTC slice', () => {
    const local = new Date(2026, 9, 1, 1, 0); // 01:00 local on 1 Oct
    expect(localDateKey(local.toISOString())).toBe('2026-10-01');
  });

  it('round-trips a date key through local noon', () => {
    const iso = toOccurredAt('2026-03-31');
    expect(localDateKey(iso)).toBe('2026-03-31');
    expect(occurredDate('2026-03-31').getHours()).toBe(12);
  });

  it('passes full instants through unchanged', () => {
    const iso = '2026-10-01T04:15:00.000Z';
    expect(toOccurredAt(iso)).toBe(iso);
    expect(occurredDate(iso).toISOString()).toBe(iso);
    expect(localDateKey(iso)).toBe(localKey(new Date(iso)));
  });
});
