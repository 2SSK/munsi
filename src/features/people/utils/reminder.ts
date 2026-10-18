/**
 * Payment reminder helpers: prefilled message text plus WhatsApp / SMS deep
 * links. Pure functions so they are unit-tested without React Native.
 *
 * Number normalisation for WhatsApp (wa.me needs the full international number
 * as digits only, no "+", no leading zeros):
 * - strip every non-digit;
 * - a leading "00" is the international dialling prefix → dropped;
 * - a 10-digit number, or 11 digits starting with the trunk "0", is assumed to
 *   be an Indian mobile without its country code → "91" is prefixed (Munsi's
 *   users are in India; a 10-digit number elsewhere would need its code typed);
 * - anything else is assumed to already include its country code.
 *
 * @module features/people/utils/reminder
 */

export type ReminderPlatform = 'ios' | 'android';

/** Country code assumed for bare 10-digit numbers (India). */
export const DEFAULT_COUNTRY_CODE = '91';

/** Digits-only international number for wa.me, or null if there are no digits. */
export function toWhatsAppNumber(phone: string): string | null {
  let digits = phone.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length === 10) digits = `${DEFAULT_COUNTRY_CODE}${digits}`;
  return digits;
}

/** `https://wa.me/{digits}?text={encoded}`, or null for an unusable number. */
export function buildWhatsAppUrl(phone: string, text: string): string | null {
  const number = toWhatsAppNumber(phone);
  if (!number) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

/**
 * SMS compose link. Android takes `sms:{n}?body=`, iOS `sms:{n}&body=`.
 * The number keeps a leading "+" and its digits; spaces/dashes are dropped.
 */
export function buildSmsUrl(
  phone: string,
  body: string,
  platform: ReminderPlatform
): string | null {
  const number = phone.trim().replace(/[^\d+]/g, '');
  if (!/\d/.test(number)) return null;
  const separator = platform === 'ios' ? '&' : '?';
  return `sms:${number}${separator}body=${encodeURIComponent(body)}`;
}

/**
 * Prefilled reminder text for a person's net balance (positive = they owe you).
 * `formatAmount` receives the absolute amount (use useCurrency().format).
 */
export function buildReminderMessage(
  name: string,
  balance: number,
  formatAmount: (amount: number) => string
): string {
  const firstName = name.trim();
  if (balance > 0) {
    return `Hi ${firstName}, a friendly reminder that ${formatAmount(balance)} is pending. — sent from Munsi`;
  }
  if (balance < 0) {
    return `Hi ${firstName}, just a note that I haven't forgotten — I'll settle ${formatAmount(Math.abs(balance))} soon. — sent from Munsi`;
  }
  return `Hi ${firstName}, hope you're doing well! — sent from Munsi`;
}
