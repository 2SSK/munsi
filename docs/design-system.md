# Munsi design system

Source of truth: the sskbtw.xyz portfolio (`app/globals.css`) and the
sway/quickshell desktop (`~/dot-files/.config/quickshell/desktop/Theme.qml`).
Both are Tokyo Night. The reference screens already built this way are
`src/app/(tabs)/index.tsx`, `people.tsx`, `business.tsx` and `settings.tsx`.
When in doubt, copy what those do.

## Principles

1. **Calm, one accent.** `primary` (#7aa2f7 dark / #2a6fdb light) marks only
   the active/focused state and the single primary action on a screen.
2. **Colour only where it means something.** Transaction amounts in lists
   and forms use `text-success` (with `+`) for income / money received and
   `text-expense` (with `-`) for expenses / money sent. Negative balances,
   errors, destructive actions → `text-expense` / `text-destructive`. Plain
   `text-foreground` is for neutral totals (e.g. a "Spent" column, a
   non-negative net). Never use raw Tailwind palette colours
   (`green-500`, `red-500`, `blue-500`, `#hex`) in screens.
3. **Grouped lists, hairlines.** Related rows sit inside one card:
   `bg-card rounded-2xl border border-border overflow-hidden`, rows
   `px-4 py-3.5 flex-row items-center gap-3`, and every row after the first
   gets `border-t border-border`. No per-row cards, no drop shadows on cards.
4. **Numbers in mono.** Amounts, dates, counts, percentages:
   `font-mono tabular-nums` (JetBrains Mono). Prose stays in the system sans.
5. **Small type scale.**
   - Screen title: `text-[28px] font-semibold tracking-tight text-foreground`
   - Section micro-label: `text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground`
   - Row title: `text-[15px] font-medium text-foreground`
   - Row meta: `text-[13px] text-muted-foreground`
   - Amount in a row: `font-mono text-[14px] tabular-nums`
   - Hero amount: `font-mono text-[30px] tabular-nums text-foreground`
6. **Shape.** Cards `rounded-2xl`, inputs/tiles `rounded-xl`, chips and
   buttons `rounded-full`. Borders are always 1px `border-border`.
7. **Icon tiles.** `w-10 h-10 rounded-xl bg-secondary items-center justify-center`,
   icon 18px in `text-secondary-foreground` (or the semantic colour when it
   carries meaning). Lucide icons go through `<Icon as={X} className=... />`,
   never raw `<X className=...>` (className is ignored on native, so a raw
   icon renders black).
8. **Inputs.** `bg-secondary rounded-xl h-11 px-4 text-[15px] text-foreground`,
   placeholder via `placeholderClassName="text-muted-foreground"`.
9. **Buttons.** Primary: `bg-primary rounded-full h-12 items-center justify-center`
   with `text-primary-foreground font-semibold`. Secondary: `bg-secondary`
   with `text-foreground`. Destructive: `bg-secondary` with `text-expense`
   (red text, not a red slab).
10. **Motion.** Use the tokens in `src/shared/theme/motion.ts` only.
    `EASE_OUT` for react-native `Animated`; `EASE_OUT_WORKLET` for Reanimated
    (`withTiming`) — Reanimated rejects the non-worklet curve on device.
    Press feedback `activeOpacity={0.6}` on rows.

## Native pitfalls (found on device, invisible on web)

- `flex-1` text inside an auto-width parent collapses to zero width on
  native. Give the parent a width (`flex-1`/`self-stretch`) or drop `flex-1`.
- Selectors must not return a fresh `[]`/`{}` per call; use a module-level
  constant or `useShallow`.
- Android is edge-to-edge: anything pinned to the bottom must add
  `useSafeAreaInsets().bottom`; inside tabs use `useBottomTabBarHeight()`.
- `adjustsFontSizeToFit` does nothing on web.
