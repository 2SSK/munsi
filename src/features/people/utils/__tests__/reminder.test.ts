/**
 * Reminder URL builders (WhatsApp / SMS) and the prefilled reminder text.
 */
import {
  toWhatsAppNumber,
  buildWhatsAppUrl,
  buildSmsUrl,
  buildReminderMessage,
} from '../reminder';
import i18n from '@/i18n';

const fmt = (n: number): string => `₹${n.toLocaleString('en-IN')}`;

describe('toWhatsAppNumber', () => {
  it('should strip everything but digits from an international number', () => {
    expect(toWhatsAppNumber('+91 98765-43210')).toBe('919876543210');
  });

  it('should prefix 91 (India) to a bare 10-digit number', () => {
    expect(toWhatsAppNumber('98765 43210')).toBe('919876543210');
  });

  it('should drop a leading trunk 0 before a 10-digit number and prefix 91', () => {
    expect(toWhatsAppNumber('098765 43210')).toBe('919876543210');
  });

  it('should drop an international 00 prefix', () => {
    expect(toWhatsAppNumber('0044 20 7946 0958')).toBe('442079460958');
  });

  it('should keep other lengths as given (assumed to carry a country code)', () => {
    expect(toWhatsAppNumber('+1 (415) 555-0123')).toBe('14155550123');
  });

  it('should return null when there are no digits', () => {
    expect(toWhatsAppNumber('n/a')).toBeNull();
  });
});

describe('buildWhatsAppUrl', () => {
  it('should build a wa.me link with the encoded text', () => {
    expect(buildWhatsAppUrl('9876543210', 'Hi Ravi, ₹500 & more?')).toBe(
      `https://wa.me/919876543210?text=${encodeURIComponent('Hi Ravi, ₹500 & more?')}`
    );
  });

  it('should return null for a number without digits', () => {
    expect(buildWhatsAppUrl('---', 'hi')).toBeNull();
  });
});

describe('buildSmsUrl', () => {
  it('should use ?body= on Android', () => {
    expect(buildSmsUrl('+91 98765 43210', 'Hi & bye', 'android')).toBe(
      `sms:+919876543210?body=${encodeURIComponent('Hi & bye')}`
    );
  });

  it('should use &body= on iOS', () => {
    expect(buildSmsUrl('+91 98765 43210', 'Hi', 'ios')).toBe('sms:+919876543210&body=Hi');
  });

  it('should return null for a number without digits', () => {
    expect(buildSmsUrl('abc', 'hi', 'android')).toBeNull();
  });
});

describe('buildReminderMessage', () => {
  it('should ask for the pending amount when they owe you', () => {
    expect(buildReminderMessage('Ravi', 500, fmt)).toBe(
      'Hi Ravi, a friendly reminder that ₹500 is pending. — sent from Munsi'
    );
  });

  it('should promise to settle when you owe them (absolute amount)', () => {
    const msg = buildReminderMessage('Ravi', -1200, fmt);
    expect(msg).toContain("I'll settle ₹1,200 soon");
    expect(msg).toMatch(/^Hi Ravi/);
    expect(msg).not.toContain('-');
  });

  it('should send a neutral hello when settled', () => {
    const msg = buildReminderMessage('Ravi', 0, fmt);
    expect(msg).toMatch(/^Hi Ravi/);
    expect(msg).not.toContain('₹');
  });

  it('should write the reminder in Hindi when the UI language is Hindi', async () => {
    await i18n.changeLanguage('hi');
    try {
      const msg = buildReminderMessage('Ravi', 500, fmt);
      expect(msg).toContain('नमस्ते Ravi');
      expect(msg).toContain('₹500');
    } finally {
      await i18n.changeLanguage('en');
    }
  });
});
