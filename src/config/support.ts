/**
 * Support contact config (Settings → Help).
 *
 * EXPO_PUBLIC_SUPPORT_EMAIL     support inbox for the "Email support" row.
 * EXPO_PUBLIC_SUPPORT_WHATSAPP  WhatsApp number for "Live chat", E.164 digits
 *                               (country code + number, e.g. 919876543210;
 *                               "+", spaces, dashes and brackets are ignored).
 *
 * Unset or invalid values give `null`, and the Help screen shows that row
 * disabled with a "not configured" hint. Expo inlines EXPO_PUBLIC_* only when
 * accessed as a literal `process.env.EXPO_PUBLIC_…`, so read them that way.
 */

export interface SupportConfig {
  email: string | null;
  /** Digits only, ready for wa.me. */
  whatsapp: string | null;
}

// Conservative: one @, a dot in the domain, no spaces or URL syntax.
const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

/** E.164 digits (8–15, no leading 0), or null when unusable. */
export function parseSupportWhatsApp(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/[A-Za-z]/.test(trimmed)) return null;
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15 || digits.startsWith('0')) return null;
  return digits;
}

export function parseSupportEmail(raw: string | undefined | null): string | null {
  const value = raw?.trim();
  return value && EMAIL_RE.test(value) ? value : null;
}

export function readSupportConfig(raw: { email?: string; whatsapp?: string }): SupportConfig {
  return {
    email: parseSupportEmail(raw.email),
    whatsapp: parseSupportWhatsApp(raw.whatsapp),
  };
}

export const supportConfig: SupportConfig = readSupportConfig({
  email: process.env.EXPO_PUBLIC_SUPPORT_EMAIL,
  whatsapp: process.env.EXPO_PUBLIC_SUPPORT_WHATSAPP,
});

/** `https://wa.me/{digits}?text={encoded}` — `number` must come from parseSupportWhatsApp. */
export function buildSupportWhatsAppUrl(number: string, text: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

/**
 * RFC 6068 mailto link. Subject and body are percent-encoded
 * (encodeURIComponent: spaces → %20, newlines → %0A, never "+"), so mail apps
 * don't show literal plus signs. `email` must come from parseSupportEmail.
 */
export function buildSupportMailtoUrl(email: string, subject: string, body: string): string {
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
