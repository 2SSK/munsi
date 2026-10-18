/**
 * Shared bits for print-ready HTML documents (expo-print PDFs): escaping,
 * `{{var}}` filling, the light print palette and the Munsi ji logo.
 * Used by the Hisaab statement and the per-person khata PDF. Pure, no React
 * Native imports.
 *
 * @module shared/utils/printHtml
 */

/** Print palette — design-system light tokens. */
export const PRINT_COLORS = {
  ink: '#1a1b26',
  secondary: '#565a6e',
  meta: '#858aa0',
  hairline: '#e5e6ec',
  income: '#3d7a2f',
  expense: '#d6335a',
  accent: '#2a6fdb',
} as const;

/** Body font stack; Devanagari fallbacks (system fonts) so Hindi renders, not tofu. */
export const PRINT_FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans Devanagari', 'Mukta', sans-serif";

/** Mono stack for tabular figures. */
export const PRINT_MONO_STACK =
  "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

/**
 * Munsi ji, light palette, no tile. Geometry copied from
 * src/components/brand/MunsiLogo.tsx — change both together.
 */
export const MUNSI_LOGO_SVG = `<svg class="logo" width="44" height="44" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Munsi">
<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="37.2">
<path stroke="${PRINT_COLORS.ink}" d="M 249.1 395.4 C 348.3 264 675.7 264 774.9 395.4 L 745.1 457.4 C 621.1 437.6 402.9 437.6 278.9 457.4 Z"/>
<path stroke="${PRINT_COLORS.ink}" d="M 512 298.7 C 499.6 343.4 499.6 388 512 435.1"/>
<circle stroke="${PRINT_COLORS.accent}" cx="390.5" cy="591.4" r="86.8"/>
<circle stroke="${PRINT_COLORS.accent}" cx="633.5" cy="591.4" r="86.8"/>
<path stroke="${PRINT_COLORS.accent}" d="M 477.3 583.9 Q 512 556.6 546.7 583.9"/>
<path stroke="${PRINT_COLORS.ink}" d="M 363.2 740.2 Q 437.6 688.1 512 725.3 Q 586.4 688.1 660.8 740.2"/>
</g>
</svg>`;

/** Escape text for safe interpolation into HTML content or attributes. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Replace `{{name}}` placeholders (values are inserted as given). */
export function fillTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/{{\s*(\w+)\s*}}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match,
  );
}

/**
 * Fill a template for HTML: the template text is escaped, the values are
 * inserted as given (escape them, or pass trusted markup).
 */
export function fillTemplateHtml(template: string, vars: Record<string, string | number>): string {
  return fillTemplate(escapeHtml(template), vars);
}
