import type { Business, BusinessTransaction } from '../../types';
import {
  buildStatementModel,
  buildStatementHtml,
  escapeHtml,
  statementFileName,
  type StatementCategory,
  type StatementInput,
} from '../buildStatementHtml';
import { monthPeriod, periodLabel } from '../periods';
import { hi as hiDateLocale } from 'date-fns/locale/hi';
import hi from '@/i18n/locales/hi.json';

const OCT = monthPeriod('2026-10');
const range = (from: string, to: string) => ({ from, to, label: periodLabel(from, to) });

const makeBusiness = (overrides: Partial<Business> = {}): Business => ({
  id: 'biz_1',
  name: 'Kiln',
  type: 'business',
  monthlyIncome: 0,
  totalIncome: 0,
  transactionCount: 0,
  lastActivity: '2026-10-01',
  createdAt: '2026-01-01',
  isActive: true,
  ...overrides,
});

let seq = 0;
const makeTxn = (
  overrides: Partial<BusinessTransaction> & Pick<BusinessTransaction, 'type' | 'amount' | 'date'>,
): BusinessTransaction => {
  seq += 1;
  return {
    id: `t_${seq}`,
    businessId: 'biz_1',
    description: 'entry',
    createdAt: `2026-01-01T00:00:${String(seq % 60).padStart(2, '0')}Z`,
    ...overrides,
  };
};

const CATEGORIES: StatementCategory[] = [
  { id: 'parent_ops', name: 'Operations', parent_id: null },
  { id: 'cat_rent', name: 'Rent', parent_id: 'parent_ops' },
  { id: 'cat_clay', name: 'Clay', parent_id: 'parent_ops' },
  { id: 'cat_sales', name: 'Sales' },
];

const fmt = (value: number): string => `Rs ${value.toFixed(2)}`;

const baseInput = (overrides: Partial<StatementInput> = {}): StatementInput => ({
  businesses: [makeBusiness(), makeBusiness({ id: 'biz_2', name: 'Tuition' })],
  transactions: [],
  categories: CATEGORIES,
  period: OCT,
  formatCurrency: fmt,
  generatedAt: new Date(2026, 9, 18, 14, 5),
  scope: 'all',
  ...overrides,
});

describe('buildStatementModel', () => {
  it('includes only the selected month (startsWith semantics, like withLiveStats)', () => {
    const model = buildStatementModel(
      baseInput({
        transactions: [
          makeTxn({ type: 'income', amount: 500, date: '2026-10-01' }),
          makeTxn({ type: 'income', amount: 200, date: '2026-10-31' }),
          makeTxn({ type: 'income', amount: 1000, date: '2026-09-30' }),
          makeTxn({ type: 'expense', amount: 75, date: '2026-11-01' }),
        ],
      }),
    );
    expect(model.totals).toEqual({ income: 700, expense: 0, net: 700, count: 2 });
    expect(model.periodLabel).toBe('October 2026');
    expect(model.title).toBe('Hisaab statement · October 2026');
  });

  it('computes summary totals across sources', () => {
    const model = buildStatementModel(
      baseInput({
        transactions: [
          makeTxn({ type: 'income', amount: 1000, date: '2026-10-02' }),
          makeTxn({ type: 'expense', amount: 250.5, date: '2026-10-03' }),
          makeTxn({ businessId: 'biz_2', type: 'income', amount: 300, date: '2026-10-04' }),
          makeTxn({ businessId: 'biz_2', type: 'expense', amount: 1200, date: '2026-10-05' }),
        ],
      }),
    );
    expect(model.totals).toEqual({ income: 1300, expense: 1450.5, net: -150.5, count: 4 });
  });

  it('builds a chronological passbook per source with a running balance from 0', () => {
    const model = buildStatementModel(
      baseInput({
        transactions: [
          makeTxn({ type: 'expense', amount: 300, date: '2026-10-15', description: 'Rent' }),
          makeTxn({ type: 'income', amount: 1000, date: '2026-10-02', description: 'Order' }),
          makeTxn({ type: 'expense', amount: 900, date: '2026-10-20', description: 'Kiln repair' }),
          makeTxn({ type: 'income', amount: 0.1, date: '2026-10-21' }),
          makeTxn({ type: 'income', amount: 0.2, date: '2026-10-21' }),
        ],
      }),
    );
    expect(model.sections).toHaveLength(1);
    const [kiln] = model.sections;
    expect(kiln.name).toBe('Kiln');
    expect(kiln.rows.map((r) => r.date)).toEqual([
      '2026-10-02',
      '2026-10-15',
      '2026-10-20',
      '2026-10-21',
      '2026-10-21',
    ]);
    expect(kiln.rows.map((r) => [r.amountIn, r.amountOut])).toEqual([
      [1000, 0],
      [0, 300],
      [0, 900],
      [0.1, 0],
      [0.2, 0],
    ]);
    expect(kiln.rows.map((r) => r.balance)).toEqual([1000, 700, -200, -199.9, -199.7]);
    expect(kiln.totalIn).toBe(1000.3);
    expect(kiln.totalOut).toBe(1200);
    expect(kiln.net).toBe(-199.7);
  });

  it('breaks same-day ties by creation time', () => {
    const model = buildStatementModel(
      baseInput({
        transactions: [
          makeTxn({ type: 'income', amount: 1, date: '2026-10-05', createdAt: '2026-10-05T12:00:00Z', description: 'later' }),
          makeTxn({ type: 'income', amount: 2, date: '2026-10-05', createdAt: '2026-10-05T08:00:00Z', description: 'earlier' }),
        ],
      }),
    );
    expect(model.sections[0].rows.map((r) => r.description)).toEqual(['earlier', 'later']);
  });

  it('omits sources without entries in "all" scope and ignores orphan transactions', () => {
    const model = buildStatementModel(
      baseInput({
        transactions: [
          makeTxn({ businessId: 'biz_2', type: 'income', amount: 10, date: '2026-10-05' }),
          makeTxn({ businessId: 'gone', type: 'income', amount: 99, date: '2026-10-05' }),
        ],
      }),
    );
    expect(model.sections.map((s) => s.businessId)).toEqual(['biz_2']);
    expect(model.totals.count).toBe(1);
    expect(model.scopeLabel).toBe('All sources');
  });

  it('restricts to one source when scope is a businessId (even when empty)', () => {
    const txns = [
      makeTxn({ type: 'income', amount: 10, date: '2026-10-05' }),
      makeTxn({ businessId: 'biz_2', type: 'expense', amount: 4, date: '2026-10-06' }),
    ];
    const model = buildStatementModel(baseInput({ transactions: txns, scope: 'biz_2' }));
    expect(model.scopeLabel).toBe('Tuition');
    expect(model.sections.map((s) => s.businessId)).toEqual(['biz_2']);
    expect(model.totals).toEqual({ income: 0, expense: 4, net: -4, count: 1 });

    const empty = buildStatementModel(
      baseInput({ transactions: [], scope: 'biz_1' }),
    );
    expect(empty.sections).toHaveLength(1);
    expect(empty.sections[0].rows).toEqual([]);
  });

  it('labels categories as "Parent › Child" and falls back to Uncategorized', () => {
    const model = buildStatementModel(
      baseInput({
        transactions: [
          makeTxn({ type: 'expense', amount: 1, date: '2026-10-01', categoryId: 'cat_rent' }),
          makeTxn({ type: 'income', amount: 1, date: '2026-10-02', categoryId: 'cat_sales' }),
          makeTxn({ type: 'expense', amount: 1, date: '2026-10-03' }),
          makeTxn({ type: 'expense', amount: 1, date: '2026-10-04', categoryId: 'deleted' }),
        ],
      }),
    );
    expect(model.sections[0].rows.map((r) => r.category)).toEqual([
      'Operations › Rent',
      'Sales',
      'Uncategorized',
      'Uncategorized',
    ]);
  });

  it('sums spending by category, sorted desc, with % of spent', () => {
    const model = buildStatementModel(
      baseInput({
        transactions: [
          makeTxn({ type: 'expense', amount: 100, date: '2026-10-01', categoryId: 'cat_clay' }),
          makeTxn({ type: 'expense', amount: 600, date: '2026-10-02', categoryId: 'cat_rent' }),
          makeTxn({ businessId: 'biz_2', type: 'expense', amount: 200, date: '2026-10-03', categoryId: 'cat_rent' }),
          makeTxn({ type: 'expense', amount: 100, date: '2026-10-04' }),
          makeTxn({ type: 'income', amount: 5000, date: '2026-10-05', categoryId: 'cat_sales' }),
          makeTxn({ type: 'expense', amount: 999, date: '2026-09-04', categoryId: 'cat_clay' }),
        ],
      }),
    );
    expect(model.spendingByCategory).toEqual([
      { key: 'cat_rent', label: 'Operations › Rent', amount: 800, percent: 80 },
      { key: 'cat_clay', label: 'Operations › Clay', amount: 100, percent: 10 },
      { key: 'uncategorized', label: 'Uncategorized', amount: 100, percent: 10 },
    ]);
  });

  it('returns an empty model for a month with no entries', () => {
    const model = buildStatementModel(
      baseInput({ transactions: [makeTxn({ type: 'income', amount: 5, date: '2026-09-01' })] }),
    );
    expect(model.totals).toEqual({ income: 0, expense: 0, net: 0, count: 0 });
    expect(model.sections).toEqual([]);
    expect(model.spendingByCategory).toEqual([]);
  });
});

describe('buildStatementModel with arbitrary periods', () => {
  it('covers a Monday–Sunday week only', () => {
    const model = buildStatementModel(
      baseInput({
        period: range('2026-10-12', '2026-10-18'),
        transactions: [
          makeTxn({ type: 'income', amount: 1, date: '2026-10-11' }),
          makeTxn({ type: 'income', amount: 10, date: '2026-10-12' }),
          makeTxn({ type: 'expense', amount: 3, date: '2026-10-15' }),
          makeTxn({ type: 'income', amount: 20, date: '2026-10-18' }),
          makeTxn({ type: 'income', amount: 100, date: '2026-10-19' }),
        ],
      }),
    );
    expect(model.totals).toEqual({ income: 30, expense: 3, net: 27, count: 3 });
    expect(model.title).toBe('Hisaab statement · 12–18 Oct 2026');
  });

  it('spans two months with one running balance from 0 at `from`', () => {
    const model = buildStatementModel(
      baseInput({
        period: range('2026-09-01', '2026-10-15'),
        transactions: [
          makeTxn({ type: 'income', amount: 999, date: '2026-08-31' }),
          makeTxn({ type: 'income', amount: 500, date: '2026-09-10' }),
          makeTxn({ type: 'expense', amount: 200, date: '2026-09-30' }),
          makeTxn({ type: 'income', amount: 50, date: '2026-10-15' }),
          makeTxn({ type: 'income', amount: 999, date: '2026-10-16' }),
        ],
      }),
    );
    expect(model.sections[0].rows.map((r) => r.balance)).toEqual([500, 300, 350]);
    expect(model.title).toBe('Hisaab statement · 1 Sep – 15 Oct 2026');
  });

  it('includes both bounds and compares by the date text (timestamps too)', () => {
    const model = buildStatementModel(
      baseInput({
        period: range('2026-10-05', '2026-10-06'),
        transactions: [
          makeTxn({ type: 'income', amount: 1, date: '2026-10-04T23:59:59Z' }),
          makeTxn({ type: 'income', amount: 2, date: '2026-10-05T00:00:00Z' }),
          makeTxn({ type: 'income', amount: 4, date: '2026-10-06T23:59:59Z' }),
          makeTxn({ type: 'income', amount: 8, date: '2026-10-07' }),
        ],
      }),
    );
    expect(model.totals.income).toBe(6);
    expect(model.sections[0].rows.map((r) => r.date)).toEqual(['2026-10-05', '2026-10-06']);
  });

  it('returns an empty model for a range with no entries', () => {
    const model = buildStatementModel(
      baseInput({
        period: range('2026-10-13', '2026-10-19'),
        transactions: [makeTxn({ type: 'income', amount: 5, date: '2026-10-20' })],
      }),
    );
    expect(model.totals).toEqual({ income: 0, expense: 0, net: 0, count: 0 });
    expect(model.sections).toEqual([]);
    const html = buildStatementHtml(
      baseInput({ period: range('2026-10-13', '2026-10-19'), transactions: [] }),
    );
    expect(html).toContain('No entries in this period');
    expect(html).toContain('13–19 Oct 2026');
  });
});

describe('escapeHtml', () => {
  it('escapes the five HTML-significant characters', () => {
    expect(escapeHtml(`<a href="x">Tom & Jerry's</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;',
    );
  });
});

describe('statementFileName', () => {
  it('names the PDF after the month for an exact calendar month', () => {
    expect(statementFileName(OCT)).toBe('hisaab-2026-10.pdf');
  });

  it('names other ranges from_to_to', () => {
    expect(statementFileName(range('2026-10-12', '2026-10-18'))).toBe(
      'hisaab-2026-10-12_to_2026-10-18.pdf',
    );
    expect(statementFileName(range('2026-10-01', '2026-10-30'))).toBe(
      'hisaab-2026-10-01_to_2026-10-30.pdf',
    );
  });
});

describe('buildStatementHtml', () => {
  const input = baseInput({
    transactions: [
      makeTxn({ type: 'income', amount: 1000, date: '2026-10-02', description: 'Order <b>#1</b>' }),
      makeTxn({ type: 'expense', amount: 250, date: '2026-10-09', description: 'Rent', categoryId: 'cat_rent' }),
    ],
    businesses: [makeBusiness({ name: 'Kiln & Co <script>' })],
  });

  it('renders a complete document with the period header, logo and timestamp', () => {
    const html = buildStatementHtml(input);
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('</html>');
    expect(html).toContain('Hisaab statement · October 2026');
    expect(html).toContain('<svg');
    expect(html).toContain('Generated 18 Oct 2026, 14:05');
    expect(html).toContain('@page');
  });

  it('renders summary, passbook and category figures through the formatter', () => {
    const html = buildStatementHtml(input);
    expect(html).toContain('Rs 1000.00'); // income
    expect(html).toContain('Rs 250.00'); // spent
    expect(html).toContain('Rs 750.00'); // net + closing balance
    expect(html).toContain('Operations › Rent');
    expect(html).toContain('100.0%');
    expect(html).toContain('2 entries');
  });

  it('escapes user-provided text', () => {
    const html = buildStatementHtml(input);
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<b>#1</b>');
    expect(html).toContain('Kiln &amp; Co &lt;script&gt;');
    expect(html).toContain('Order &lt;b&gt;#1&lt;/b&gt;');
  });

  it('shows a clear empty state and is still a valid document', () => {
    const html = buildStatementHtml(baseInput({ transactions: [] }));
    expect(html).toContain('No entries this month');
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('</html>');
  });

  it('renders Hindi copy with a Devanagari-capable font and lang="hi" when given the hi labels', () => {
    const html = buildStatementHtml({
      ...input,
      labels: hi.hisaab.statement,
      dateLocale: hiDateLocale,
      language: 'hi',
      period: monthPeriod('2026-10'),
    });
    expect(html).toContain('<html lang="hi">');
    expect(html).toContain('श्रेणी के अनुसार खर्च');
    expect(html).toContain('हिसाब स्टेटमेंट');
    expect(html).toContain("'Noto Sans Devanagari', 'Mukta', sans-serif");
    expect(html).not.toContain('Spending by category');
  });

  it('defaults to English and lang="en"', () => {
    expect(buildStatementHtml(input)).toContain('<html lang="en">');
  });
});
