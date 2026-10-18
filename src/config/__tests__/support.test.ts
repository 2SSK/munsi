import {
  buildSupportMailtoUrl,
  buildSupportWhatsAppUrl,
  parseSupportEmail,
  parseSupportWhatsApp,
  readSupportConfig,
} from '../support';

describe('parseSupportWhatsApp', () => {
  it.each([
    ['919876543210', '919876543210'],
    ['+91 98765 43210', '919876543210'],
    ['+1 (415) 555-0100', '14155550100'],
  ])('normalises %p to E.164 digits', (raw, expected) => {
    expect(parseSupportWhatsApp(raw)).toBe(expected);
  });

  it.each([undefined, '', '   ', 'abc', '12345', '1234567890123456', '0919876543210'])(
    'treats %p as not configured',
    (raw) => {
      expect(parseSupportWhatsApp(raw)).toBeNull();
    }
  );
});

describe('parseSupportEmail', () => {
  it('accepts and trims a plausible address', () => {
    expect(parseSupportEmail('  help@munsi.app ')).toBe('help@munsi.app');
    expect(parseSupportEmail('a+b@x.co')).toBe('a+b@x.co');
  });

  it.each([undefined, '', 'nope', 'a@b', 'a b@c.de', 'a@b.c?cc=x@y.z'])('rejects %p', (raw) => {
    expect(parseSupportEmail(raw)).toBeNull();
  });
});

describe('readSupportConfig', () => {
  it('reads both values', () => {
    expect(readSupportConfig({ email: 'help@munsi.app', whatsapp: '+91 98765 43210' })).toEqual({
      email: 'help@munsi.app',
      whatsapp: '919876543210',
    });
  });

  it('returns nulls when unset', () => {
    expect(readSupportConfig({})).toEqual({ email: null, whatsapp: null });
  });
});

describe('buildSupportWhatsAppUrl', () => {
  it('builds a wa.me link with the text percent-encoded', () => {
    expect(buildSupportWhatsAppUrl('919876543210', 'Hi Munsi support, … (Munsi 1.0.0, android 14) & more?')).toBe(
      'https://wa.me/919876543210?text=Hi%20Munsi%20support%2C%20%E2%80%A6%20(Munsi%201.0.0%2C%20android%2014)%20%26%20more%3F'
    );
  });

  it('encodes Devanagari text', () => {
    expect(buildSupportWhatsAppUrl('919876543210', 'नमस्ते')).toBe(
      `https://wa.me/919876543210?text=${encodeURIComponent('नमस्ते')}`
    );
  });
});

describe('buildSupportMailtoUrl', () => {
  it('encodes subject and body (spaces as %20, newlines as %0A, & and = escaped)', () => {
    const url = buildSupportMailtoUrl('help@munsi.app', 'Munsi support', 'Line 1 & 2\n\n—\nUser ID: u=1');
    expect(url).toBe(
      'mailto:help@munsi.app?subject=Munsi%20support&body=Line%201%20%26%202%0A%0A%E2%80%94%0AUser%20ID%3A%20u%3D1'
    );
    expect(url).not.toContain('+');
  });

  it('keeps a plus in the address but encodes one in the body', () => {
    expect(buildSupportMailtoUrl('a+b@x.co', 's', '1+1')).toBe('mailto:a+b@x.co?subject=s&body=1%2B1');
  });
});
