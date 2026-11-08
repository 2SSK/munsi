/**
 * Motion tokens
 *
 * One curve, three durations — the same system as the desktop shell
 * (quickshell Theme.qml: quick/normal/slow, Easing.OutCubic) and sskbtw.xyz.
 * Motion stays small: rises of 8px, press scales of 0.95–0.98.
 */
import { Easing } from 'react-native';
import { Easing as ReanimatedEasing } from 'react-native-reanimated';

export const DURATION = {
  /** Presses, hovers, colour flips */
  quick: 120,
  /** Fades, sheets, indicator slides */
  normal: 220,
  /** Enter / reveal */
  slow: 400,
} as const;

/**
 * OutCubic: quick off the mark, settles gently. Same curve, two runtimes:
 * `EASE_OUT` for react-native `Animated`, `EASE_OUT_WORKLET` for Reanimated
 * (`withTiming` runs on the UI thread and rejects non-worklet easings).
 */
export const EASE_OUT = Easing.bezier(0.33, 1, 0.68, 1);
export const EASE_OUT_WORKLET = ReanimatedEasing.bezier(0.33, 1, 0.68, 1);

/** Enter animations rise this far (px) while fading in. */
export const RISE_DISTANCE = 8;

/** Delay between staggered siblings (ms). */
export const STAGGER = 60;

export const PRESS_SCALE = {
  /** Icon buttons, FAB */
  icon: 0.95,
  /** Rows, cards, full-width buttons */
  surface: 0.98,
} as const;
