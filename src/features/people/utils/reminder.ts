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

import i18n from '@/i18n';

/** Translator for the reminder text; defaults to the app's i18n instance. */
export type ReminderTranslate = (
  key: 'people.reminder.owed' | 'people.reminder.owing' | 'people.reminder.settled',
  vars: { name: string; amount?: string }
) => string;

const defaultTranslate: ReminderTranslate = (key, vars) => i18n.t(key, vars);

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
 * Prefilled reminder text for a person's net balance (positive = they owe you),
 * in the UI language. `formatAmount` receives the absolute amount (use
 * useCurrency().format). Pass `translate` to pin a language (e.g. in tests).
 */
export function buildReminderMessage(
  name: string,
  balance: number,
  formatAmount: (amount: number) => string,
  translate: ReminderTranslate = defaultTranslate
): string {
  const firstName = name.trim();
  if (balance > 0) {
    return translate('people.reminder.owed', { name: firstName, amount: formatAmount(balance) });
  }
  if (balance < 0) {
    return translate('people.reminder.owing', {
      name: firstName,
      amount: formatAmount(Math.abs(balance)),
    });
  }
  return translate('people.reminder.settled', { name: firstName });
}
