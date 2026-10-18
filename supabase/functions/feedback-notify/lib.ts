/**
 * Pure helpers for the feedback-notify Edge Function.
 *
 * No Deno, npm: or jsr: imports here: index.ts (Deno) imports this file, and
 * Jest imports it too (supabase/functions/feedback-notify/__tests__).
 */

export type FeedbackType = 'bug' | 'idea' | 'praise' | 'other';

/** A public.feedback row (017_feedback.sql). */
export interface FeedbackRow {
  id: string;
  user_id: string;
  email: string | null;
  rating: number | null;
  type: FeedbackType;
  message: string;
  app_version: string | null;
  platform: string | null;
  os_version: string | null;
  device: string | null;
  locale: string | null;
  created_at: string;
}

export interface SmtpConfig {
  host: string;
  /** Always 465: Supabase Edge Functions block outbound 25 and 587. */
  port: 465;
  secure: true;
  user: string;
  pass: string;
  /** Owner inbox (CONTACT_EMAIL). */
  to: string;
}

export interface FeedbackEmail {
  from: string;
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
}

/** Emails per user per rolling hour; later submissions are saved but not emailed. */
export const RATE_LIMIT_MAX_PER_HOUR = 5;
export const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SUBJECT_PREVIEW_CHARS = 60;

const TYPE_LABELS: Record<FeedbackType, string> = {
  bug: 'Bug',
  idea: 'Idea',
  praise: 'Praise',
  other: 'Other',
};

export function escapeHtml(value: string | null | undefined): string {
  if (value == null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * `count` is the number of the user's feedback rows in the last hour, which
 * includes the row being notified, so exactly `max` rows is still allowed.
 */
export function isRateLimited(count: number, max: number = RATE_LIMIT_MAX_PER_HOUR): boolean {
  return count > max;
}

export function rateLimitWindowStart(now: Date = new Date()): string {
  return new Date(now.getTime() - RATE_LIMIT_WINDOW_MS).toISOString();
}

/** The feedback id from `{ id }`, or null when the body is not that shape. */
export function parseNotifyBody(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  const id = (body as { id?: unknown }).id;
  return typeof id === 'string' && UUID_RE.test(id) ? id : null;
}

/** SMTP settings from env (same names as the sskbtw.xyz contact route), or null if any is missing. */
export function readSmtpConfig(getEnv: (key: string) => string | undefined): SmtpConfig | null {
  const read = (key: string): string | null => {
    const value = getEnv(key)?.trim();
    return value ? value : null;
  };
  const host = read('SMTP_HOST');
  const user = read('SMTP_USER');
  const pass = read('SMTP_PASS');
  const to = read('CONTACT_EMAIL');
  if (!host || !user || !pass || !to) return null;
  return { host, port: 465, secure: true, user, pass, to };
}

function oneLine(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function preview(message: string): string {
  const flat = oneLine(message);
  return flat.length > SUBJECT_PREVIEW_CHARS ? `${flat.slice(0, SUBJECT_PREVIEW_CHARS)}…` : flat;
}

export function composeFeedbackEmail(
  row: FeedbackRow,
  addresses: { from: string; to: string; replyTo: string | null }
): FeedbackEmail {
  const typeLabel = TYPE_LABELS[row.type] ?? 'Other';
  const rating = row.rating ? `${row.rating}/5` : 'no rating';
  const platform = [row.platform, row.os_version].filter(Boolean).join(' ') || '—';

  const context: [string, string][] = [
    ['From', row.email ?? addresses.replyTo ?? '—'],
    ['User ID', row.user_id],
    ['Type', typeLabel],
    ['Rating', rating],
    ['App version', row.app_version ?? '—'],
    ['Platform', platform],
    ['Device', row.device ?? '—'],
    ['Locale', row.locale ?? '—'],
    ['Submitted', row.created_at],
    ['Feedback ID', row.id],
  ];

  const text = [
    row.message,
    '',
    '—',
    ...context.map(([label, value]) => `${label}: ${value}`),
  ].join('\n');

  const rows = context
    .map(
      ([label, value]) =>
        `<tr><td style="padding:2px 12px 2px 0;color:#666">${escapeHtml(label)}</td><td>${escapeHtml(value)}</td></tr>`
    )
    .join('');
  const html =
    `<div style="font-family:system-ui,sans-serif;font-size:14px;line-height:1.5">` +
    `<p style="white-space:normal">${escapeHtml(row.message).replace(/\r?\n/g, '<br>')}</p>` +
    `<hr style="border:none;border-top:1px solid #ddd">` +
    `<table style="font-size:13px">${rows}</table>` +
    `</div>`;

  return {
    from: addresses.from,
    to: addresses.to,
    ...(addresses.replyTo ? { replyTo: addresses.replyTo } : {}),
    subject: `[Munsi feedback] ${typeLabel} · ${rating} · ${preview(row.message)}`,
    text,
    html,
  };
}
