/**
 * Hisaab statement — pure model + HTML rendering.
 *
 * `buildStatementModel` does all the maths (period filter, passbook rows with
 * running balances, totals, spending by category) so it can be unit tested
 * directly; `buildStatementHtml` only renders that model into a print-ready
 * A4 document for expo-print. No side effects, no React Native imports.
 *
 * Copy comes from `input.labels` (the `hisaab.statement` block of a locale
 * file, English by default) and dates from `input.dateLocale`, so the builder
 * stays pure: the caller picks the language (see exportStatement).
 *
 * @module features/business/statement/buildStatementHtml
 */

import { format, type Locale } from 'date-fns';
import { enUS } from 'date-fns/locale/en-US';
import en from '@/i18n/locales/en.json';
import { UNCATEGORIZED_KEY } from '../utils';
import type { Business, BusinessTransaction } from '../types';
import { isCalendarMonth, type StatementPeriod } from './periods';

export type { StatementPeriod } from './periods';

// ==========================================
// Types
// ==========================================

/** Minimal slice of the shared categories tree the statement needs. */
export interface StatementCategory {
  id: string;
  name: string;
  parent_id?: string | null;
}

/** Statement copy: the `hisaab.statement` block of a locale file. */
export type StatementLabels = typeof en.hisaab.statement;

/** English copy, used when no labels are passed. */
export const DEFAULT_STATEMENT_LABELS: StatementLabels = en.hisaab.statement;

export interface StatementInput {
  /** Sources (live-stats variants are fine; only id/name are read). */
  businesses: Business[];
  /** All business transactions; filtered to `period` here. */
  transactions: BusinessTransaction[];
  categories: StatementCategory[];
  /** Inclusive date range + label. */
  period: StatementPeriod;
  /** Formats a non-negative amount (signs are added by the renderer). */
  formatCurrency: (value: number) => string;
  generatedAt: Date;
  /** 'all' sources, or a single businessId. */
  scope: 'all' | string;
  /** Translated copy; defaults to English. */
  labels?: StatementLabels;
  /** date-fns locale for the generated-at stamp and row dates; defaults to en-US. */
  dateLocale?: Locale;
  /** BCP-47 code for `<html lang>`; defaults to 'en'. */
  language?: string;
}

export interface StatementRow {
  id: string;
  /** 'YYYY-MM-DD' */
  date: string;
  description: string;
  /** "Parent › Child" for subcategories, else the name, else 'Uncategorized'. */
  category: string;
  amountIn: number;
  amountOut: number;
  /** Running balance for the source, starting at 0 at `period.from`. */
  balance: number;
}

export interface StatementSection {
  businessId: string;
  name: string;
  rows: StatementRow[];
  totalIn: number;
  totalOut: number;
  net: number;
}

export interface CategorySpend {
  key: string;
  label: string;
  amount: number;
  /** Share of the period's total spent, 0–100. */
  percent: number;
}

export interface StatementModel {
  period: StatementPeriod;
  periodLabel: string;
  title: string;
  generatedAt: Date;
  scopeLabel: string;
  totals: { income: number; expense: number; net: number; count: number };
  sections: StatementSection[];
  spendingByCategory: CategorySpend[];
}

// ==========================================
// Helpers
// ==========================================

/** Round to paise/cents so float drift never reaches the page. */
const round2 = (n: number): number => Math.round(n * 100) / 100;

/** Replace `{{name}}` placeholders (values are inserted as given). */
function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/{{\s*(\w+)\s*}}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match,
  );
}

/**
 * Fill a template for HTML: the template text is escaped, the values are
 * inserted as given (escape them, or pass trusted markup).
 */
function fillHtml(template: string, vars: Record<string, string | number>): string {
  return fill(escapeHtml(template), vars);
}

/** Escape text for safe interpolation into HTML content or attributes. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * File name for the exported PDF: `hisaab-2026-10.pdf` for an exact calendar
 * month, else `hisaab-2026-10-12_to_2026-10-18.pdf`.
 */
export function statementFileName(period: Pick<StatementPeriod, 'from' | 'to'>): string {
  return isCalendarMonth(period)
    ? `hisaab-${period.from.slice(0, 7)}.pdf`
    : `hisaab-${period.from}_to_${period.to}.pdf`;
}

/** "Parent › Child" / name for a known category id, else undefined. */
function categoryLabeler(categories: StatementCategory[]): (id?: string) => string | undefined {
  const byId = new Map(categories.map((c) => [c.id, c]));
  return (id) => {
    const cat = id ? byId.get(id) : undefined;
    if (!cat) return undefined;
    const parent = cat.parent_id ? byId.get(cat.parent_id) : undefined;
    return parent ? `${parent.name} › ${cat.name}` : cat.name;
  };
}

function chronological(a: BusinessTransaction, b: BusinessTransaction): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

// ==========================================
// Model
// ==========================================

/**
 * Numbers and rows for one period's statement. Membership compares the
 * transaction's date text (first 10 chars, 'YYYY-MM-DD') against the
 * inclusive bounds — the same text bucketing the rest of the app uses.
 */
export function buildStatementModel(input: StatementInput): StatementModel {
  const { businesses, transactions, categories, period, generatedAt, scope } = input;
  const labels = input.labels ?? DEFAULT_STATEMENT_LABELS;
  const { from, to } = period;
  const knownLabel = categoryLabeler(categories);
  const labelFor = (id?: string): string => knownLabel(id) ?? labels.uncategorized;

  const scoped = scope === 'all' ? businesses : businesses.filter((b) => b.id === scope);
  const byBusiness = new Map<string, BusinessTransaction[]>(scoped.map((b) => [b.id, []]));
  for (const txn of transactions) {
    const day = txn.date.slice(0, 10);
    if (day < from || day > to) continue;
    byBusiness.get(txn.businessId)?.push(txn);
  }

  const spend = new Map<string, number>();
  let income = 0;
  let expense = 0;
  let count = 0;

  const sections: StatementSection[] = [];
  for (const business of scoped) {
    const txns = (byBusiness.get(business.id) ?? []).sort(chronological);
    if (scope === 'all' && txns.length === 0) continue;

    let balance = 0;
    let totalIn = 0;
    let totalOut = 0;
    const rows: StatementRow[] = txns.map((txn) => {
      const isIncome = txn.type === 'income';
      if (isIncome) {
        totalIn += txn.amount;
        balance += txn.amount;
      } else {
        totalOut += txn.amount;
        balance -= txn.amount;
        const key = txn.categoryId && knownLabel(txn.categoryId) !== undefined
          ? txn.categoryId
          : UNCATEGORIZED_KEY;
        spend.set(key, (spend.get(key) ?? 0) + txn.amount);
      }
      return {
        id: txn.id,
        date: txn.date.slice(0, 10),
        description: txn.description,
        category: labelFor(txn.categoryId),
        amountIn: isIncome ? txn.amount : 0,
        amountOut: isIncome ? 0 : txn.amount,
        balance: round2(balance),
      };
    });

    income += totalIn;
    expense += totalOut;
    count += rows.length;
    sections.push({
      businessId: business.id,
      name: business.name,
      rows,
      totalIn: round2(totalIn),
      totalOut: round2(totalOut),
      net: round2(totalIn - totalOut),
    });
  }

  const spendingByCategory: CategorySpend[] = [...spend.entries()]
    .map(([key, amount]) => ({
      key,
      label: key === UNCATEGORIZED_KEY ? labels.uncategorized : labelFor(key),
      amount: round2(amount),
      percent: expense > 0 ? round2((amount / expense) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount || a.label.localeCompare(b.label));

  const scopeLabel =
    scope === 'all' ? labels.allSources : (scoped[0]?.name ?? labels.unknownSource);

  return {
    period,
    periodLabel: period.label,
    title: fill(labels.title, { period: period.label }),
    generatedAt,
    scopeLabel,
    totals: {
      income: round2(income),
      expense: round2(expense),
      net: round2(income - expense),
      count,
    },
    sections,
    spendingByCategory,
  };
}

// ==========================================
// HTML rendering
// ==========================================

/** Print palette — design-system light tokens. */
const INK = '#1a1b26';
const SECONDARY = '#565a6e';
const META = '#858aa0';
const HAIRLINE = '#e5e6ec';
const INCOME = '#3d7a2f';
const EXPENSE = '#d6335a';
const ACCENT = '#2a6fdb';

/**
 * Munsi ji, light palette, no tile. Geometry copied from
 * src/components/brand/MunsiLogo.tsx — change both together.
 */
const LOGO_SVG = `<svg class="logo" width="44" height="44" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Munsi">
<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="37.2">
<path stroke="${INK}" d="M 249.1 395.4 C 348.3 264 675.7 264 774.9 395.4 L 745.1 457.4 C 621.1 437.6 402.9 437.6 278.9 457.4 Z"/>
<path stroke="${INK}" d="M 512 298.7 C 499.6 343.4 499.6 388 512 435.1"/>
<circle stroke="${ACCENT}" cx="390.5" cy="591.4" r="86.8"/>
<circle stroke="${ACCENT}" cx="633.5" cy="591.4" r="86.8"/>
<path stroke="${ACCENT}" d="M 477.3 583.9 Q 512 556.6 546.7 583.9"/>
<path stroke="${INK}" d="M 363.2 740.2 Q 437.6 688.1 512 725.3 Q 586.4 688.1 660.8 740.2"/>
</g>
</svg>`;

const STYLES = `
@page { size: A4; margin: 18mm 16mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body {
  /* Devanagari fallbacks (system fonts) so Hindi copy renders, not tofu. */
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans Devanagari', 'Mukta', sans-serif;
  color: ${INK}; font-size: 10.5pt; line-height: 1.4;
  -webkit-print-color-adjust: exact; print-color-adjust: exact;
}
.num, .mono {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-variant-numeric: tabular-nums;
}
.num { text-align: right; white-space: nowrap; }
header { display: flex; align-items: center; gap: 12px; padding-bottom: 12px; border-bottom: 1px solid ${HAIRLINE}; }
header h1 { margin: 0; font-size: 17pt; font-weight: 600; letter-spacing: -0.01em; }
header .meta { color: ${META}; font-size: 9pt; margin-top: 2px; }
.label { font-size: 8pt; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; color: ${META}; }
h2 { font-size: 8pt; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; color: ${META}; margin: 22px 0 6px; }
.summary { display: flex; border: 1px solid ${HAIRLINE}; border-radius: 10px; margin-top: 16px; }
.summary > div { flex: 1; padding: 10px 12px; }
.summary > div + div { border-left: 1px solid ${HAIRLINE}; }
.summary .value { font-size: 13pt; margin-top: 3px; }
.caption { color: ${SECONDARY}; font-size: 9pt; margin-top: 6px; }
.source { break-inside: auto; }
.source-head { display: flex; justify-content: space-between; align-items: baseline; margin: 22px 0 6px; }
.source-head .name { font-size: 11.5pt; font-weight: 600; }
table { width: 100%; border-collapse: collapse; }
thead { display: table-header-group; }
tr { break-inside: avoid; }
th { text-align: left; font-size: 7.5pt; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; color: ${META}; padding: 6px 6px; border-bottom: 1px solid ${HAIRLINE}; }
th.num { text-align: right; }
td { padding: 6px 6px; border-bottom: 1px solid ${HAIRLINE}; vertical-align: top; }
td.date { color: ${SECONDARY}; white-space: nowrap; }
td.cat { color: ${SECONDARY}; }
tr.subtotal td { font-weight: 600; border-bottom: none; border-top: 1px solid ${INK}; }
.in { color: ${INCOME}; }
.out { color: ${EXPENSE}; }
.muted { color: ${META}; }
.empty { border: 1px solid ${HAIRLINE}; border-radius: 10px; padding: 28px 16px; text-align: center; margin-top: 16px; }
.empty .title { font-size: 11.5pt; font-weight: 500; }
.empty .sub { color: ${SECONDARY}; font-size: 9pt; margin-top: 4px; }
footer { margin-top: 28px; color: ${META}; font-size: 8pt; text-align: center; }
`;


/**
 * Render the statement as a self-contained A4 HTML document (light palette,
 * system sans for prose, mono tabular figures).
 */
export function buildStatementHtml(input: StatementInput): string {
  const model = buildStatementModel(input);
  const labels = input.labels ?? DEFAULT_STATEMENT_LABELS;
  const locale = input.dateLocale ?? enUS;
  const L = (text: string): string => escapeHtml(text);
  const money = (n: number): string => escapeHtml(input.formatCurrency(Math.abs(n)));
  const signed = (n: number): string => `${n < 0 ? '-' : ''}${money(n)}`;
  const entryCount = (count: number): string =>
    escapeHtml(fill(count === 1 ? labels.entries_one : labels.entries_other, { count }));
  const rowDate = (key: string): string => {
    const [y, m, d] = key.split('-').map(Number);
    return escapeHtml(format(new Date(y, m - 1, d), labels.rowDateFormat, { locale }));
  };
  const { totals } = model;
  const period = escapeHtml(model.periodLabel);
  const noEntries = L(isCalendarMonth(model.period) ? labels.noEntriesMonth : labels.noEntriesPeriod);
  const generated = fillHtml(labels.generated, {
    date: escapeHtml(format(model.generatedAt, labels.timestampFormat, { locale })),
  });

  const header = `<header>
${LOGO_SVG}
<div>
<h1>${escapeHtml(model.title)}</h1>
<div class="meta">${escapeHtml(model.scopeLabel)} · ${generated}</div>
</div>
</header>`;

  const summary = `<div class="summary">
<div><div class="label">${L(labels.income)}</div><div class="value num in">+${money(totals.income)}</div></div>
<div><div class="label">${L(labels.spent)}</div><div class="value num">-${money(totals.expense)}</div></div>
<div><div class="label">${L(labels.net)}</div><div class="value num${totals.net < 0 ? ' out' : ''}">${signed(totals.net)}</div></div>
</div>
<div class="caption">${fillHtml(labels.entriesIn, { entries: `<span class="mono">${entryCount(totals.count)}</span>`, period })}</div>`;

  if (totals.count === 0) {
    const body = `${header}
${summary}
<div class="empty"><div class="title">${noEntries}</div><div class="sub">${fillHtml(labels.nothingRecorded, { period })}</div></div>`;
    return wrapDocument(model.title, body, labels.footer, input.language);
  }

  const sections = model.sections
    .map((section) => {
      const rows = section.rows.length
        ? section.rows
            .map(
              (r) => `<tr>
<td class="date mono">${rowDate(r.date)}</td>
<td>${escapeHtml(r.description)}</td>
<td class="cat">${escapeHtml(r.category)}</td>
<td class="num in">${r.amountIn ? money(r.amountIn) : ''}</td>
<td class="num out">${r.amountOut ? money(r.amountOut) : ''}</td>
<td class="num${r.balance < 0 ? ' out' : ''}">${signed(r.balance)}</td>
</tr>`,
            )
            .join('\n')
        : `<tr><td colspan="6" class="muted">${noEntries}</td></tr>`;
      return `<section class="source">
<div class="source-head"><span class="name">${escapeHtml(section.name)}</span><span class="caption mono">${entryCount(section.rows.length)}</span></div>
<table>
<thead><tr><th>${L(labels.date)}</th><th>${L(labels.description)}</th><th>${L(labels.category)}</th><th class="num">${L(labels.in)}</th><th class="num">${L(labels.out)}</th><th class="num">${L(labels.balance)}</th></tr></thead>
<tbody>
${rows}
<tr class="subtotal"><td colspan="3">${L(labels.subtotal)}</td><td class="num${section.totalIn ? ' in' : ''}">${money(section.totalIn)}</td><td class="num${section.totalOut ? ' out' : ''}">${money(section.totalOut)}</td><td class="num${section.net < 0 ? ' out' : ''}">${signed(section.net)}</td></tr>
</tbody>
</table>
</section>`;
    })
    .join('\n');

  const categories = model.spendingByCategory.length
    ? `<h2>${L(labels.spendingByCategory)}</h2>
<table>
<thead><tr><th>${L(labels.category)}</th><th class="num">${L(labels.amount)}</th><th class="num">${L(labels.share)}</th></tr></thead>
<tbody>
${model.spendingByCategory
  .map(
    (c) => `<tr><td>${escapeHtml(c.label)}</td><td class="num">${money(c.amount)}</td><td class="num muted">${c.percent.toFixed(1)}%</td></tr>`,
  )
  .join('\n')}
</tbody>
</table>`
    : '';

  const body = `${header}
${summary}
${sections}
${categories}`;
  return wrapDocument(model.title, body, labels.footer, input.language);
}

function wrapDocument(title: string, body: string, footer: string, language = 'en'): string {
  return `<!DOCTYPE html>
<html lang="${escapeHtml(language)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>${STYLES}</style>
</head>
<body>
${body}
<footer>${escapeHtml(footer)}</footer>
</body>
</html>`;
}
