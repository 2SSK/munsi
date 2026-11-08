/**
 * Per-person khata statement — pure model + HTML rendering (ByajKhata style).
 *
 * `buildKhataModel` does the maths (opening balance before the period, the
 * ledger rows with a running balance, totals, closing balance in words);
 * `buildKhataHtml` renders it as a print-ready A4 document for expo-print.
 * No side effects, no React Native imports.
 *
 * Sign convention is the app's (features/people/utils): positive = THEY OWE
 * YOU. A debit ("Gave", you sent money) adds, a credit ("Got") subtracts.
 *
 * Copy comes from `input.labels` (the `khata.statement` block of a locale
 * file, English by default), so the caller picks the language.
 *
 * @module features/people/statement/buildKhataHtml
 */

import { format, type Locale } from 'date-fns';
import { enUS } from 'date-fns/locale/en-US';
import en from '@/i18n/locales/en.json';
import type { Person, PersonTransaction } from '@/types';
import { periodLabel, toDateKey, type StatementPeriod } from '@/shared/utils/periods';
import {
  MUNSI_LOGO_SVG,
  PRINT_COLORS,
  PRINT_FONT_STACK,
  PRINT_MONO_STACK,
  escapeHtml,
  fillTemplate,
  fillTemplateHtml,
} from '@/shared/utils/printHtml';
import { personTransactionDelta } from '../utils';

export type { StatementPeriod } from '@/shared/utils/periods';

// ==========================================
// Types
// ==========================================

/** Khata copy: the `khata.statement` block of a locale file. */
export type KhataLabels = typeof en.khata.statement;

export const DEFAULT_KHATA_LABELS: KhataLabels = en.khata.statement;

export interface KhataInput {
  person: Pick<Person, 'name'> & Partial<Pick<Person, 'phone' | 'interestRate'>>;
  /** The person's whole ledger (any order); split around `period` here. */
  transactions: ReadonlyArray<PersonTransaction>;
  /** Inclusive date range + label. */
  period: StatementPeriod;
  /** Formats a non-negative amount (signs are added by the renderer). */
  formatCurrency: (value: number) => string;
  generatedAt: Date;
  labels?: KhataLabels;
  /** date-fns locale for dates; defaults to en-US. */
  dateLocale?: Locale;
  /** BCP-47 code for `<html lang>`; defaults to 'en'. */
  language?: string;
}

export interface KhataRow {
  id: string;
  /** 'YYYY-MM-DD' */
  date: string;
  note: string;
  isInterest: boolean;
  /** You sent money (debit). */
  gave: number;
  /** You received money (credit). */
  got: number;
  /** Running balance after this row (positive = they owe you). */
  balance: number;
}

export interface KhataModel {
  title: string;
  period: StatementPeriod;
  /** Net before `period.from` (positive = they owe you). */
  opening: number;
  rows: KhataRow[];
  totals: {
    gave: number;
    got: number;
    /** Net interest entries in the period, positive = in your favour. */
    interest: number;
    count: number;
  };
  /** Balance as of `period.to`. */
  closing: number;
  /** "They owe you ₹X" / "You owe them ₹X" / "All settled". */
  closingText: string;
}

// ==========================================
// Helpers
// ==========================================

/** Round to paise; `0 +` folds -0 so a settled balance never shows "-0". */
const round2 = (n: number): number => 0 + Math.round(n * 100) / 100;

const dayOf = (t: Pick<PersonTransaction, 'date'>): string => t.date.slice(0, 10);

function chronological(a: PersonTransaction, b: PersonTransaction): number {
  const da = dayOf(a);
  const db = dayOf(b);
  if (da !== db) return da < db ? -1 : 1;
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

const parseDay = (key: string): Date => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/**
 * "All time": first entry → today (or the latest entry if it is
 * future-dated). Opening balance is therefore always 0.
 */
export function allTimePeriod(
  transactions: ReadonlyArray<Pick<PersonTransaction, 'date'>>,
  now: Date,
  locale?: Locale,
): StatementPeriod {
  const today = toDateKey(now);
  let from = today;
  let to = today;
  for (const t of transactions) {
    const day = dayOf(t);
    if (day < from) from = day;
    if (day > to) to = day;
  }
  return { from, to, label: periodLabel(from, to, locale) };
}

/** Characters that break file names on some platforms or share targets. */
const UNSAFE_FILE_CHARS = /[\s/\\:*?"<>|.,;'`#%&{}$!@+=^~[\]()]+/g;

/** `khata-{name-slug}-{from}_to_{to}.pdf`; non-Latin letters are kept. */
export function khataFileName(name: string, period: Pick<StatementPeriod, 'from' | 'to'>): string {
  const slug =
    name.toLowerCase().replace(UNSAFE_FILE_CHARS, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') ||
    'person';
  return `khata-${slug}-${period.from}_to_${period.to}.pdf`;
}

// ==========================================
// Model
// ==========================================

export function buildKhataModel(input: KhataInput): KhataModel {
  const labels = input.labels ?? DEFAULT_KHATA_LABELS;
  const { from, to } = input.period;
  const money = (n: number): string => input.formatCurrency(Math.abs(n));

  let opening = 0;
  const inPeriod: PersonTransaction[] = [];
  for (const t of input.transactions) {
    const day = dayOf(t);
    if (day < from) opening += personTransactionDelta(t);
    else if (day <= to) inPeriod.push(t);
  }
  opening = round2(opening);
  inPeriod.sort(chronological);

  let balance = opening;
  let gave = 0;
  let got = 0;
  let interest = 0;
  const rows: KhataRow[] = inPeriod.map((t) => {
    const delta = personTransactionDelta(t);
    const isGave = t.type === 'debit';
    const isInterest = t.category === 'interest';
    balance += delta;
    if (isGave) gave += t.amount;
    else got += t.amount;
    if (isInterest) interest += delta;
    return {
      id: t.id,
      date: dayOf(t),
      note: t.description.trim() || (isGave ? labels.paymentSent : labels.paymentReceived),
      isInterest,
      gave: isGave ? t.amount : 0,
      got: isGave ? 0 : t.amount,
      balance: round2(balance),
    };
  });

  const closing = round2(balance);
  const closingText =
    closing > 0
      ? fillTemplate(labels.theyOweYou, { amount: money(closing) })
      : closing < 0
        ? fillTemplate(labels.youOweThem, { amount: money(closing) })
        : labels.allSettled;

  return {
    title: fillTemplate(labels.title, { name: input.person.name }),
    period: input.period,
    opening,
    rows,
    totals: { gave: round2(gave), got: round2(got), interest: round2(interest), count: rows.length },
    closing,
    closingText,
  };
}

// ==========================================
// HTML rendering
// ==========================================

const C = PRINT_COLORS;

const STYLES = `
@page { size: A4; margin: 18mm 16mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body {
  font-family: ${PRINT_FONT_STACK};
  color: ${C.ink}; font-size: 10.5pt; line-height: 1.4;
  -webkit-print-color-adjust: exact; print-color-adjust: exact;
}
.num, .mono { font-family: ${PRINT_MONO_STACK}; font-variant-numeric: tabular-nums; }
.num { text-align: right; white-space: nowrap; }
header { display: flex; align-items: center; gap: 12px; padding-bottom: 12px; border-bottom: 1px solid ${C.hairline}; }
header h1 { margin: 0; font-size: 17pt; font-weight: 600; letter-spacing: -0.01em; }
header .meta { color: ${C.meta}; font-size: 9pt; margin-top: 2px; }
.label { font-size: 8pt; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; color: ${C.meta}; }
.summary { display: flex; border: 1px solid ${C.hairline}; border-radius: 10px; margin-top: 16px; }
.summary > div { flex: 1; padding: 10px 12px; }
.summary > div + div { border-left: 1px solid ${C.hairline}; }
.summary .value { font-size: 13pt; margin-top: 3px; }
.summary .sub { color: ${C.meta}; font-size: 8pt; margin-top: 2px; }
.caption { color: ${C.secondary}; font-size: 9pt; margin-top: 6px; }
table { width: 100%; border-collapse: collapse; margin-top: 18px; }
thead { display: table-header-group; }
tr { break-inside: avoid; }
th { text-align: left; font-size: 7.5pt; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; color: ${C.meta}; padding: 6px 6px; border-bottom: 1px solid ${C.hairline}; }
th.num { text-align: right; }
td { padding: 6px 6px; border-bottom: 1px solid ${C.hairline}; vertical-align: top; }
td.date { color: ${C.secondary}; white-space: nowrap; }
tr.opening td { color: ${C.secondary}; }
tr.subtotal td { font-weight: 600; border-bottom: none; border-top: 1px solid ${C.ink}; }
.tag { display: inline-block; font-size: 7.5pt; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: ${C.accent}; border: 1px solid ${C.accent}; border-radius: 999px; padding: 0 6px; }
.in { color: ${C.income}; }
.out { color: ${C.expense}; }
.muted { color: ${C.meta}; }
.closing { margin-top: 20px; border: 1px solid ${C.ink}; border-radius: 10px; padding: 12px 14px; display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
.closing .words { font-size: 13pt; font-weight: 600; }
footer { margin-top: 28px; color: ${C.meta}; font-size: 8pt; text-align: center; }
`;

/** Render the khata as a self-contained A4 HTML document. */
export function buildKhataHtml(input: KhataInput): string {
  const model = buildKhataModel(input);
  const labels = input.labels ?? DEFAULT_KHATA_LABELS;
  const locale = input.dateLocale ?? enUS;
  const L = (text: string): string => escapeHtml(text);
  const money = (n: number): string => escapeHtml(input.formatCurrency(Math.abs(n)));
  const signed = (n: number): string => `${n < 0 ? '-' : ''}${money(n)}`;
  const balanceCell = (n: number): string => `<td class="num${n < 0 ? ' out' : ''}">${signed(n)}</td>`;
  const day = (key: string, pattern: string): string =>
    escapeHtml(format(parseDay(key), pattern, { locale }));
  const entries = (count: number): string =>
    escapeHtml(fillTemplate(count === 1 ? labels.entries_one : labels.entries_other, { count }));

  const { person } = input;
  const { totals, period } = model;
  const generated = fillTemplateHtml(labels.generated, {
    date: escapeHtml(format(input.generatedAt, labels.timestampFormat, { locale })),
  });
  const metaParts = [
    person.phone ? fillTemplateHtml(labels.phone, { phone: escapeHtml(person.phone) }) : '',
    person.interestRate && person.interestRate > 0
      ? fillTemplateHtml(labels.interestRate, { rate: escapeHtml(String(person.interestRate)) })
      : '',
    generated,
  ].filter(Boolean);

  const header = `<header>
${MUNSI_LOGO_SVG}
<div>
<h1>${escapeHtml(model.title)}</h1>
<div class="meta">${metaParts.join(' · ')}</div>
</div>
</header>`;

  const summary = `<div class="summary">
<div><div class="label">${L(labels.period)}</div><div class="value">${escapeHtml(period.label)}</div><div class="sub mono">${entries(totals.count)}</div></div>
<div><div class="label">${L(labels.openingBalance)}</div><div class="value num${model.opening < 0 ? ' out' : ''}">${signed(model.opening)}</div><div class="sub">${fillTemplateHtml(labels.openingBefore, { date: day(period.from, labels.longDateFormat) })}</div></div>
<div><div class="label">${L(labels.totalGave)}</div><div class="value num out">${money(totals.gave)}</div></div>
<div><div class="label">${L(labels.totalGot)}</div><div class="value num in">${money(totals.got)}</div></div>
</div>`;

  const ledgerRows = model.rows.length
    ? model.rows
        .map(
          (r) => `<tr>
<td class="date mono">${day(r.date, labels.rowDateFormat)}</td>
<td>${escapeHtml(r.note)}</td>
<td>${r.isInterest ? `<span class="tag">${L(labels.interestTag)}</span>` : ''}</td>
<td class="num out">${r.gave ? money(r.gave) : ''}</td>
<td class="num in">${r.got ? money(r.got) : ''}</td>
${balanceCell(r.balance)}
</tr>`,
        )
        .join('\n')
    : `<tr><td colspan="6" class="muted">${L(labels.noEntries)}</td></tr>`;

  const table = `<table>
<thead><tr><th>${L(labels.date)}</th><th>${L(labels.note)}</th><th>${L(labels.interest)}</th><th class="num">${L(labels.gave)}</th><th class="num">${L(labels.got)}</th><th class="num">${L(labels.balance)}</th></tr></thead>
<tbody>
<tr class="opening"><td class="date mono">${day(period.from, labels.rowDateFormat)}</td><td colspan="4">${L(labels.openingBalance)}</td>${balanceCell(model.opening)}</tr>
${ledgerRows}
<tr class="subtotal"><td colspan="3">${L(labels.total)}</td><td class="num${totals.gave ? ' out' : ''}">${money(totals.gave)}</td><td class="num${totals.got ? ' in' : ''}">${money(totals.got)}</td>${balanceCell(model.closing)}</tr>
</tbody>
</table>
<div class="caption">${L(labels.balanceLegend)}${
    totals.interest !== 0
      ? ` ${fillTemplateHtml(labels.interestInPeriod, { amount: `<span class="mono">${signed(totals.interest)}</span>` })}`
      : ''
  }</div>`;

  const closing = `<div class="closing">
<div class="label">${fillTemplateHtml(labels.balanceAsOf, { date: day(period.to, labels.longDateFormat) })}</div>
<div class="words${model.closing < 0 ? ' out' : ''}">${escapeHtml(model.closingText)}</div>
</div>`;

  return `<!DOCTYPE html>
<html lang="${escapeHtml(input.language ?? 'en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(model.title)}</title>
<style>${STYLES}</style>
</head>
<body>
${header}
${summary}
${table}
${closing}
<footer>${L(labels.footer)}</footer>
</body>
</html>`;
}
