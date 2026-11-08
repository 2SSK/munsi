/**
 * Font families, by face.
 *
 * Android cannot pick a different face of a custom font from `fontWeight`
 * (it synthesises a fake bold from the one face it has), so every weight is
 * its own family and weight utilities select a family instead of setting
 * `fontWeight`. The Tailwind side lives in `tailwind.config.js`
 * (`font-sans`, `font-sans-medium`, `font-sans-semibold`, `font-sans-bold`,
 * `font-mono`); a test keeps the two in sync. See docs/design-system.md.
 *
 * The Inter names are the keys `useFonts` registers them under in
 * `src/app/_layout.tsx`; JetBrains Mono is the PostScript name the expo-font
 * config plugin embeds natively (and `_layout.tsx` also registers it for web).
 */
export const FONT_FAMILY = {
  sans: 'Inter_400Regular',
  'sans-medium': 'Inter_500Medium',
  'sans-semibold': 'Inter_600SemiBold',
  'sans-bold': 'Inter_700Bold',
  mono: 'JetBrainsMono-Medium',
} as const;

export type FontFamilyKey = keyof typeof FONT_FAMILY;
