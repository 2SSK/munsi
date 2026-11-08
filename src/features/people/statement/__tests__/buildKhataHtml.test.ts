import { hi as hiLocale } from 'date-fns/locale/hi';
import hi from '@/i18n/locales/hi.json';
import type { PersonTransaction } from '@/types';
import { monthPeriod, periodLabel } from '@/shared/utils/periods';
import {
  allTimePeriod,
  buildKhataHtml,
  buildKhataModel,
  khataFileName,
  type KhataInput,
} from '../buildKhataHtml';

let seq = 0;
function txn(
  date: string,
  type: PersonTransaction['type'],
  amount: number,
  extra: Partial<PersonTransaction> = {},
): PersonTransaction {
  seq += 1;
  return { id: `t${String(seq).padStart(3, '0')}`, personId: 'p1', description: '', date, type, amount, ...extra };
}

const money = (n: number): string => `₹${n.toFixed(2)}`;

function input(transactions: PersonTransaction[], overrides: Partial<KhataInput> = {}): KhataInput {
  return {
    person: { name: 'Ramesh Kumar', phone: '+91 98765 43210' },
    transactions,
    period: monthPeriod('2026-10'),
    formatCurrency: money,
    generatedAt: new Date(2026, 9, 18, 9, 30),
    ...overrides,
  };
}

describe('buildKhataModel', () => {
  beforeEach(() => {
    seq = 0;
  });

  it('opening balance is the net (positive = they owe you) of entries before `from`', () => {
    const model = buildKhataModel(
      input([
        txn('2026-09-02', 'debit', 1000), // you gave → +1000
        txn('2026-09-20', 'credit', 300), // they paid → -300
        txn('2026-10-05', 'debit', 50),
      ]),
    );
    expect(model.opening).toBe(700);
  });

  it('lists in-period entries chronologically with a running balance from the opening', () => {
    const model = buildKhataModel(
      input([
        txn('2026-10-20', 'credit', 200, { description: 'Part payment' }),
        txn('2026-09-01', 'debit', 500),
        txn('2026-10-03', 'debit', 1000, { description: 'Loan' }),
        txn('2026-11-01', 'debit', 9999), // after `to`: ignored
      ]),
    );
    expect(model.rows.map((r) => [r.date, r.note, r.gave, r.got, r.balance])).toEqual([
      ['2026-10-03', 'Loan', 1000, 0, 1500],
      ['2026-10-20', 'Part payment', 0, 200, 1300],
    ]);
    expect(model.totals).toEqual({ gave: 1000, got: 200, interest: 0, count: 2 });
    expect(model.closing).toBe(1300);
  });

  it('uses the period bounds inclusively and the first 10 chars of the date', () => {
    const model = buildKhataModel(
      input([txn('2026-10-01T08:00:00Z', 'debit', 10), txn('2026-10-31T23:00:00', 'debit', 20)]),
    );
    expect(model.rows.map((r) => r.date)).toEqual(['2026-10-01', '2026-10-31']);
  });

  it('marks interest entries and totals them in your favour', () => {
    const model = buildKhataModel(
      input([
        txn('2026-10-01', 'debit', 1000),
        txn('2026-10-31', 'debit', 20, { category: 'interest', description: 'Interest Oct' }),
      ]),
    );
    expect(model.rows.map((r) => r.isInterest)).toEqual([false, true]);
    expect(model.totals.interest).toBe(20);
  });

  it('falls back to a label when an entry has no note', () => {
    const model = buildKhataModel(input([txn('2026-10-01', 'debit', 10), txn('2026-10-02', 'credit', 5)]));
    expect(model.rows.map((r) => r.note)).toEqual(['Payment sent', 'Payment received']);
  });

  it('describes the closing balance in words', () => {
    const owe = buildKhataModel(input([txn('2026-10-01', 'debit', 100)]));
    expect(owe.closingText).toBe('They owe you ₹100.00');
    const owed = buildKhataModel(input([txn('2026-10-01', 'credit', 250.5)]));
    expect(owed.closingText).toBe('You owe them ₹250.50');
    const settled = buildKhataModel(input([txn('2026-10-01', 'credit', 0.1), txn('2026-10-02', 'debit', 0.1)]));
    expect(settled.closing).toBe(0);
    expect(settled.closingText).toBe('All settled');
  });

  it('rounds away float drift', () => {
    const model = buildKhataModel(input([txn('2026-10-01', 'debit', 0.1), txn('2026-10-02', 'debit', 0.2)]));
    expect(model.closing).toBe(0.3);
  });
});

describe('allTimePeriod', () => {
  it('runs from the first entry to today', () => {
    const p = allTimePeriod([txn('2025-03-04', 'debit', 1), txn('2024-12-31', 'credit', 1)], new Date(2026, 9, 18));
    expect(p.from).toBe('2024-12-31');
    expect(p.to).toBe('2026-10-18');
    expect(p.label).toBe(periodLabel('2024-12-31', '2026-10-18'));
  });

  it('reaches a future-dated entry', () => {
    const p = allTimePeriod([txn('2026-12-01', 'debit', 1)], new Date(2026, 9, 18));
    expect(p).toMatchObject({ from: '2026-10-18', to: '2026-12-01' });
  });

  it('is just today with no entries', () => {
    expect(allTimePeriod([], new Date(2026, 9, 18))).toMatchObject({ from: '2026-10-18', to: '2026-10-18' });
  });
});

describe('khataFileName', () => {
  it('is khata-{slug}-{from}_to_{to}.pdf', () => {
    expect(khataFileName('Ramesh Kumar', { from: '2026-10-01', to: '2026-10-31' })).toBe(
      'khata-ramesh-kumar-2026-10-01_to_2026-10-31.pdf',
    );
  });

  it('strips characters that are unsafe in file names but keeps Devanagari', () => {
    expect(khataFileName(' A/B: "C" ', { from: '2026-01-01', to: '2026-01-02' })).toBe(
      'khata-a-b-c-2026-01-01_to_2026-01-02.pdf',
    );
    expect(khataFileName('राम लाल', { from: '2026-01-01', to: '2026-01-02' })).toBe(
      'khata-राम-लाल-2026-01-01_to_2026-01-02.pdf',
    );
  });

  it('falls back to "person" for an empty slug', () => {
    expect(khataFileName('///', { from: '2026-01-01', to: '2026-01-02' })).toBe(
      'khata-person-2026-01-01_to_2026-01-02.pdf',
    );
  });
});

describe('buildKhataHtml', () => {
  beforeEach(() => {
    seq = 0;
  });

  it('renders a full A4 document with logo, person, period, opening, ledger and closing line', () => {
    const html = buildKhataHtml(
      input([
        txn('2026-09-10', 'debit', 500),
        txn('2026-10-03', 'debit', 1000, { description: 'Loan' }),
        txn('2026-10-31', 'debit', 15, { category: 'interest', description: 'Interest' }),
        txn('2026-10-20', 'credit', 200, { description: 'Part payment' }),
      ]),
    );
    expect(html).toMatch(/^<!DOCTYPE html>/);
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('aria-label="Munsi"');
    expect(html).toContain('Khata · Ramesh Kumar');
    expect(html).toContain('+91 98765 43210');
    expect(html).toContain('October 2026');
    expect(html).toContain('Opening balance');
    expect(html).toContain('₹500.00');
    expect(html).toContain('<th>Date</th><th>Note</th><th>Interest</th>');
    expect(html).toContain('class="tag"');
    expect(html).toContain('Balance as of 31 Oct 2026');
    expect(html).toContain('They owe you ₹1315.00');
    expect(html).toContain('Noto Sans Devanagari');
  });

  it('escapes user text', () => {
    const html = buildKhataHtml(
      input([txn('2026-10-03', 'debit', 1, { description: '<script>alert(1)</script>' })], {
        person: { name: 'A & "B"', phone: '<b>' },
      }),
    );
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('A &amp; &quot;B&quot;');
    expect(html).toContain('&lt;b&gt;');
  });

  it('shows an empty-period row when nothing falls in range', () => {
    const html = buildKhataHtml(input([txn('2026-09-01', 'credit', 40)]));
    expect(html).toContain('No entries in this period');
    expect(html).toContain('You owe them ₹40.00');
  });

  it('omits the phone line when there is no phone', () => {
    const html = buildKhataHtml(input([], { person: { name: 'X' } }));
    expect(html).not.toContain('Phone ');
  });

  it('renders Hindi labels, dates and <html lang>', () => {
    const html = buildKhataHtml(
      input([txn('2026-10-03', 'debit', 100)], {
        labels: hi.khata.statement,
        dateLocale: hiLocale,
        language: 'hi',
        period: { ...monthPeriod('2026-10'), label: periodLabel('2026-10-01', '2026-10-31', hiLocale) },
      }),
    );
    expect(html).toContain('<html lang="hi">');
    expect(html).toContain('खाता · Ramesh Kumar');
    expect(html).toContain('उनसे लेने हैं ₹100.00');
    expect(html).toContain('अक्टूबर');
  });
});
