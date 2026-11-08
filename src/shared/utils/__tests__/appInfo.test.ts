import { describeDevice } from '../appInfo';

describe('describeDevice', () => {
  it('joins Android manufacturer and model', () => {
    expect(describeDevice('android', { Manufacturer: 'samsung', Model: 'SM-S911B' })).toBe('samsung SM-S911B');
  });

  it('does not repeat the maker when the model already contains it', () => {
    expect(describeDevice('android', { Manufacturer: 'Google', Model: 'Google Pixel 8' })).toBe('Google Pixel 8');
  });

  it('falls back to brand, then to maker alone', () => {
    expect(describeDevice('android', { Brand: 'OnePlus', Model: 'CPH2449' })).toBe('OnePlus CPH2449');
    expect(describeDevice('android', { Manufacturer: 'Xiaomi' })).toBe('Xiaomi');
  });

  it('maps the iOS idiom', () => {
    expect(describeDevice('ios', { interfaceIdiom: 'pad' })).toBe('iPad');
    expect(describeDevice('ios', { interfaceIdiom: 'phone' })).toBe('iPhone');
  });

  it('returns null on web or without constants', () => {
    expect(describeDevice('web', {})).toBeNull();
    expect(describeDevice('android', undefined)).toBeNull();
  });
});
