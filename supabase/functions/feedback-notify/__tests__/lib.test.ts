/**
 * Pure parts of the feedback-notify Edge Function. lib.ts has no Deno or npm
 * imports, so Jest can load it directly.
 */
import {
  RATE_LIMIT_MAX_PER_HOUR,
  composeFeedbackEmail,
  escapeHtml,
  isRateLimited,
  parseNotifyBody,
  readSmtpConfig,
  rateLimitWindowStart,
  type FeedbackRow,
} from '../lib';

const row: FeedbackRow = {
  id: '6f1c2f8e-3b1a-4c8e-9a43-0e8d6b7c1a22',
  user_id: 'u-1',
  email: 'row@example.com',
  rating: 4,
  type: 'bug',
  message: 'Totals are <b>wrong</b> & "odd"\nsecond line',
  app_version: '1.2.0',
  platform: 'android',
  os_version: '14',
  device: 'Google Pixel 8',
  locale: 'hi',
  created_at: '2026-10-18T10:00:00.000Z',
};

describe('escapeHtml', () => {
  it('escapes the five HTML-significant characters', () => {
    expect(escapeHtml(`<a href="x">Tom & Jerry's</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;'
    );
  });

  it('escapes ampersands first so entities are not double-decoded', () => {
    expect(escapeHtml('&lt;')).toBe('&amp;lt;');
  });

  it('returns an empty string for null/undefined', () => {
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });
});

describe('isRateLimited', () => {
  it('allows up to the limit (the count includes the row being notified)', () => {
    expect(isRateLimited(1)).toBe(false);
    expect(isRateLimited(RATE_LIMIT_MAX_PER_HOUR)).toBe(false);
  });

  it('blocks once the count exceeds the limit', () => {
    expect(isRateLimited(RATE_LIMIT_MAX_PER_HOUR + 1)).toBe(true);
  });

  it('honours a custom limit', () => {
    expect(isRateLimited(3, 2)).toBe(true);
    expect(isRateLimited(2, 2)).toBe(false);
  });

  it('computes the window start one hour back', () => {
    const now = new Date('2026-10-18T10:00:00.000Z');
    expect(rateLimitWindowStart(now)).toBe('2026-10-18T09:00:00.000Z');
  });
});

describe('parseNotifyBody', () => {
  it('accepts a uuid id', () => {
    expect(parseNotifyBody({ id: row.id })).toBe(row.id);
  });

  it.each([null, undefined, 'x', {}, { id: 42 }, { id: 'not-a-uuid' }, { id: `${row.id}x` }])(
    'rejects %p',
    (body) => {
      expect(parseNotifyBody(body)).toBeNull();
    }
  );
});

describe('readSmtpConfig', () => {
  const full: Record<string, string> = {
    SMTP_HOST: 'smtp.example.com',
    SMTP_USER: 'bot@example.com',
    SMTP_PASS: 'secret',
    CONTACT_EMAIL: 'owner@example.com',
  };

  it('returns port 465 with secure: true when everything is set', () => {
    expect(readSmtpConfig((k) => full[k])).toEqual({
      host: 'smtp.example.com',
      port: 465,
      secure: true,
      user: 'bot@example.com',
      pass: 'secret',
      to: 'owner@example.com',
    });
  });

  it.each(Object.keys(full))('returns null when %s is missing or blank', (key) => {
    expect(readSmtpConfig((k) => (k === key ? undefined : full[k]))).toBeNull();
    expect(readSmtpConfig((k) => (k === key ? '  ' : full[k]))).toBeNull();
  });
});

describe('composeFeedbackEmail', () => {
  const mail = composeFeedbackEmail(row, {
    from: 'bot@example.com',
    to: 'owner@example.com',
    replyTo: 'verified@example.com',
  });

  it('addresses the owner and replies to the verified user email', () => {
    expect(mail.from).toBe('bot@example.com');
    expect(mail.to).toBe('owner@example.com');
    expect(mail.replyTo).toBe('verified@example.com');
  });

  it('puts type, rating and a message preview in the subject without newlines', () => {
    expect(mail.subject).toBe('[Munsi feedback] Bug · 4/5 · Totals are <b>wrong</b> & "odd" second line');
    expect(mail.subject).not.toMatch(/[\r\n]/);
  });

  it('includes the message and context in the plain-text part', () => {
    expect(mail.text).toContain('Totals are <b>wrong</b> & "odd"\nsecond line');
    expect(mail.text).toContain('App version: 1.2.0');
    expect(mail.text).toContain('Platform: android 14');
    expect(mail.text).toContain('Device: Google Pixel 8');
    expect(mail.text).toContain('Locale: hi');
    expect(mail.text).toContain(`Feedback ID: ${row.id}`);
  });

  it('escapes user text in the HTML part', () => {
    expect(mail.html).not.toContain('<b>wrong</b>');
    expect(mail.html).toContain('&lt;b&gt;wrong&lt;/b&gt; &amp; &quot;odd&quot;<br>second line');
  });

  it('handles a missing rating, reply-to and context', () => {
    const bare = composeFeedbackEmail(
      { ...row, rating: null, device: null, os_version: null, type: 'praise', message: 'x'.repeat(200) },
      { from: 'a@b.c', to: 'd@e.f', replyTo: null }
    );
    expect(bare.subject).toMatch(/^\[Munsi feedback\] Praise · no rating · x{60}…$/);
    expect(bare.replyTo).toBeUndefined();
    expect(bare.text).toContain('Device: —');
  });
});
