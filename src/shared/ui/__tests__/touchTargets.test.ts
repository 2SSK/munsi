/**
 * Guards the tablet touch-target floor.
 *
 * The heights here come from shadcn's desktop-web table, where a wide viewport
 * means a mouse and shrinking controls is correct. In this app a wide viewport
 * means a tablet held in two hands, so the same `sm:` shrink pulled the touch
 * targets *down* to 32-40pt on exactly the largest screens. `md:` (768pt)
 * restores the 44pt floor and cannot bind on a portrait-locked phone, so the
 * phone sizes are meant to stay byte-identical to what they were.
 *
 * This reads the variant table as a class string and resolves it the way
 * NativeWind/Tailwind will — no rendering, deliberately, because this repo's
 * Jest setup mocks NativeWind out (see jest.config.js / jest.setup.js) so a
 * mounted tree would not exercise real class resolution. Resolving the class
 * strings by hand is the part that is worth asserting.
 */
import { readFileSync } from "fs";
import { join } from "path";

import { buttonVariants } from "@/shared/ui/button";

/** iOS HIG / Material both put the minimum at 44pt. */
const MIN_TOUCH_TARGET = 44;

/**
 * The subset of Tailwind's default spacing scale these components use, in
 * points. NativeWind treats 1rem as 16dp on native and does not scale it with
 * the OS font-size setting, so these are stable.
 */
const SPACING: Record<string, number> = {
  "1": 4,
  "1.5": 6,
  "2": 8,
  "2.5": 10,
  "3": 12,
  "3.5": 14,
  "4": 16,
};

/** Fixed heights, in points (2rem, 2.25rem, ... = 32, 36, ...). */
const HEIGHTS: Record<string, number> = {
  "8": 32,
  "9": 36,
  "10": 40,
  "11": 44,
  "12": 48,
  "14": 56,
};

const PHONE_WIDTH = 390; // iPhone 14/15 portrait
const TABLET_WIDTH = 834; // iPad Pro 11" portrait

/**
 * Resolve one utility (`h-*`, `min-h-*`) to the height it produces at `width`.
 *
 * Tailwind emits `sm:`/`md:` blocks in ascending breakpoint order, so at a width
 * where two variants both match, the later-defined (higher) breakpoint wins
 * regardless of where it sits in the class string. Within one breakpoint, the
 * last declaration in the class string wins. This mirrors both rules.
 */
function resolveHeight(className: string, utility: "h" | "min-h", width: number): number | null {
  const pattern = new RegExp(`(?:^|\\s)(?:(sm|md|md\\:lg):)?(${utility}-)(\\[?[\\w.\\-]+\\]?)`, "g");

  let best: { minWidth: number; order: number; value: number } | null = null;
  let order = 0;

  for (const match of className.matchAll(pattern)) {
    const [, variant, , raw] = match;
    const minWidth = variant === "sm" ? 640 : variant ? 768 : 0;
    if (minWidth > width) continue;

    const value = HEIGHTS[raw.replace(/[[\]]/g, "")];
    if (value === undefined) continue;

    // `min-h` never *lowers* a height, so it is a separate pass; here the two
    // are read independently and the caller takes the binding one.
    if (!best || minWidth >= best.minWidth) {
      best = { minWidth, order, value };
    }
    order += 1;
  }

  return best ? best.value : null;
}

/** Height a `flex` container ends up with, given its explicit height or floor. */
function renderedHeight(className: string, width: number): number {
  const h = resolveHeight(className, "h", width);
  const minH = resolveHeight(className, "min-h", width);
  if (h === null) return minH ?? 0;
  if (minH === null) return h;
  return Math.max(h, minH);
}

/** Vertical padding on one side, in points, at `width`. */
function resolvePadding(className: string, width: number): number {
  // `p-*` and `py-*` both set vertical padding, and this helper is only ever
  // asked for the vertical contribution — so both are accepted. Matching `py-`
  // alone silently measured every `p-*` class as 0.
  const pattern = new RegExp(`(?:^|\\s)(?:(sm|md):)?(?:p|py)-(\\[?[\\w.\\-]+\\]?)`, "g");

  let best: { minWidth: number; value: number } | null = null;

  for (const match of className.matchAll(pattern)) {
    const [, variant, raw] = match;
    const minWidth = variant === "sm" ? 640 : variant ? 768 : 0;
    if (minWidth > width) continue;

    const value = SPACING[raw.replace(/[[\]]/g, "")];
    if (value === undefined) continue;

    if (!best || minWidth >= best.minWidth) best = { minWidth, value };
  }

  return best ? best.value : 0;
}

describe("button touch targets", () => {
  /**
   * Exact rendered height per size, per width. Pinned as literals rather than
   * compared against the resolver's own output: the `md:` floor is a
   * tablet-only addition, so these are the numbers that must not drift. `lg` is
   * already 44pt on a phone, which is why the phone column is a table and not a
   * blanket `< 44` assertion.
   */
  const HEIGHT_BY_SIZE = {
    sm: { phone: 36, tablet: 44 },
    default: { phone: 40, tablet: 44 },
    lg: { phone: 44, tablet: 48 },
    icon: { phone: 40, tablet: 44 },
  } as const;

  const sizes = Object.keys(HEIGHT_BY_SIZE) as Array<keyof typeof HEIGHT_BY_SIZE>;

  it.each(sizes)("size=%s clears 44pt on a tablet", (size) => {
    const className = buttonVariants({ size });

    expect(renderedHeight(className, TABLET_WIDTH)).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
  });

  it.each(sizes)("size=%s keeps its phone height", (size) => {
    // A portrait-locked phone can never reach 768pt, so any change to the
    // phone column could only be a mistake leaking below the tablet rule.
    const className = buttonVariants({ size });

    expect(renderedHeight(className, PHONE_WIDTH)).toBe(HEIGHT_BY_SIZE[size].phone);
  });

  it.each(sizes)("size=%s only grows between phone and tablet", (size) => {
    const className = buttonVariants({ size });

    expect(renderedHeight(className, TABLET_WIDTH)).toBe(HEIGHT_BY_SIZE[size].tablet);
  });

  it("does not let the shadcn `sm:` shrink win at tablet width", () => {
    // `sm` (640pt) and `md` (768pt) both match a tablet. Tailwind emits them in
    // ascending order, so `md` has to be the one that lands.
    const className = buttonVariants({ size: "default" });

    expect(className).toContain("sm:h-9");
    expect(renderedHeight(className, TABLET_WIDTH)).toBe(44);
  });
});

describe("settings button tablet floor", () => {
  it("carries the tablet floor in the settings button", () => {
    const src = readFileSync(
      join(process.cwd(), "src", "shared/components/settings/SettingsButton.tsx"),
      "utf8",
    );

    expect(src).toContain("md:min-h-11");
  });
});

describe("measured touch targets in the settings screens", () => {
  const read = (relative: string): string =>
    readFileSync(join(process.cwd(), "src", relative), "utf8");

  /**
   * These are the icon-only or small-pill targets measured during the audit.
   * Since the design-system restyle they carry a fixed height (`h-*`, with an
   * optional `md:` step) instead of padding around the glyph; `hitSlop` is the
   * padding the element adds on each side. The expectation is the floor on a
   * tablet.
   */
  const cases: Array<{
    file: string;
    match: string;
    hitSlop: number;
    label: string;
  }> = [
    { file: "app/setting/accounts.tsx", match: "h-11 px-3 items-center justify-center", hitSlop: 0, label: "Edit/Delete action" },
    { file: "app/setting/feedback.tsx", match: "w-11 h-11 items-center justify-center", hitSlop: 0, label: "rating star" },
    { file: "app/setting/categories/index.tsx", match: "w-9 h-9 rounded-full items-center justify-center", hitSlop: 4, label: "category pencil/trash" },
    { file: "app/setting/categories/index.tsx", match: "w-full h-11 flex-row items-center gap-3", hitSlop: 0, label: "Add subcategory" },
    { file: "app/setting/categories/index.tsx", match: "px-5 h-11 bg-primary rounded-full", hitSlop: 0, label: "Create Category" },
    { file: "app/setting/categories/index.tsx", match: "w-10 h-10 md:w-11 md:h-11 rounded-full", hitSlop: 0, label: "header back/add" },
    // Wave 2 audit (detail screens, form, sheets, primitives).
    { file: "app/people/[id].tsx", match: "w-8 h-8 rounded-full bg-secondary", hitSlop: 6, label: "person call/remind" },
    { file: "app/people/[id].tsx", match: "px-3.5 h-8 md:h-11 rounded-full", hitSlop: 0, label: "person entry type chip" },
    { file: "shared/ui/period-bar.tsx", match: "w-10 h-10 md:w-11 md:h-11 rounded-full", hitSlop: 0, label: "period arrows" },
    { file: "shared/ui/period-bar.tsx", match: "flex-1 h-8 md:h-11 rounded-full", hitSlop: 0, label: "period mode switch" },
    { file: "shared/ui/period-bar.tsx", match: "h-9 md:h-11 px-4 rounded-full", hitSlop: 8, label: "period label" },
    { file: "app/business/[id].tsx", match: "min-h-11 pb-2 border-b-2", hitSlop: 0, label: "hisaab tabs" },
    { file: "app/business/[id].tsx", match: "flex-1 h-9 md:h-11 rounded-full", hitSlop: 0, label: "hisaab in/out toggle" },
    { file: "app/create-transaction.tsx", match: "gap-1.5 h-8 md:h-11 px-3", hitSlop: 0, label: "form chip" },
    { file: "app/create-transaction.tsx", match: "w-10 h-10 md:w-11 md:h-11 rounded-full", hitSlop: 0, label: "form header button" },
    { file: "app/stats.tsx", match: "w-10 h-10 md:w-11 md:h-11 rounded-full", hitSlop: 0, label: "stats month switcher" },
    { file: "app/(tabs)/index.tsx", match: "px-4 py-2 md:min-h-11 md:justify-center", hitSlop: 0, label: "empty-state CTA" },
    { file: "features/personal/components/transaction-form/AttachmentRow.tsx", match: "w-10 h-10 md:w-11 md:h-11 rounded-lg", hitSlop: 0, label: "attachment thumb" },
    { file: "features/personal/components/transaction-form/CategorySheet.tsx", match: "gap-1.5 h-8 md:h-11 px-3", hitSlop: 0, label: "category type chip" },
    { file: "shared/ui/sheet.tsx", match: "ml-3 w-8 h-8 rounded-full", hitSlop: 10, label: "sheet close" },
    { file: "shared/ui/input.tsx", match: "flex h-10 w-full min-w-0 flex-row items-center rounded-md border px-3 py-1 text-base leading-5 shadow-sm shadow-black/5 sm:h-9 md:h-11", hitSlop: 0, label: "Input primitive" },
  ];

  it.each(cases)("$label clears 44pt on a tablet", ({ file, match, hitSlop }) => {
    const src = read(file);
    expect(src).toContain(match);

    expect(renderedHeight(match, TABLET_WIDTH) + hitSlop * 2).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
  });
});
