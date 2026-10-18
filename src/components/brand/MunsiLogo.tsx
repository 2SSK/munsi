import Svg, { Circle, G, Path, Rect } from "react-native-svg";
import { useColorScheme } from "nativewind";

/**
 * Per-theme brand palettes (Tokyo Night tokens, docs/design-system.md). The
 * geometry below is the same one scripts/generate-brand-assets.sh exports to
 * src/assets/images — change both together.
 */
const PALETTES = {
  dark: { tile: "#1a1b26", ink: "#c0caf5", accent: "#7aa2f7" },
  light: { tile: "#ffffff", ink: "#1a1b26", accent: "#2a6fdb" },
} as const;

interface MunsiLogoProps {
  size?: number;
  /** Draw the rounded tile behind the mark (default true). */
  tile?: boolean;
  /** Force a palette; defaults to the active app theme. */
  scheme?: "light" | "dark";
}

/**
 * Munsi ji — the munshi who keeps the books — as line art: Gandhi topi,
 * reading spectacles in the accent (the eyes on the ledger), handlebar
 * mustache. One stroke weight with round caps, like the app's lucide icons.
 *
 * Reads the scheme from NativeWind (which ThemeProvider drives) rather than
 * useTheme(), so it also renders outside the provider tree (e.g. login tests).
 */
export function MunsiLogo({ size = 72, tile = true, scheme }: MunsiLogoProps) {
  const { colorScheme } = useColorScheme();
  const { tile: tileColor, ink, accent } =
    PALETTES[scheme ?? (colorScheme === "dark" ? "dark" : "light")];

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 1024 1024"
      accessibilityRole="image"
      accessibilityLabel="Munsi"
    >
      {tile ? <Rect width={1024} height={1024} rx={232} fill={tileColor} /> : null}
      {/* Coordinates are pre-scaled: react-native-svg on web ignores chained
          group transforms, so baking them keeps every platform identical. */}
      <G fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth={37.2}>
        {/* Gandhi topi and its centre fold */}
        <Path stroke={ink} d="M 249.1 395.4 C 348.3 264 675.7 264 774.9 395.4 L 745.1 457.4 C 621.1 437.6 402.9 437.6 278.9 457.4 Z" />
        <Path stroke={ink} d="M 512 298.7 C 499.6 343.4 499.6 388 512 435.1" />
        {/* Reading spectacles */}
        <Circle stroke={accent} cx={390.5} cy={591.4} r={86.8} />
        <Circle stroke={accent} cx={633.5} cy={591.4} r={86.8} />
        <Path stroke={accent} d="M 477.3 583.9 Q 512 556.6 546.7 583.9" />
        {/* Handlebar mustache, tips curled */}
        <Path stroke={ink} d="M 512 737.7 C 474.8 707.9 420.2 705.4 385.5 730.2 C 358.2 750.1 326 752.6 313.6 727.8 C 306.2 710.4 318.6 693 338.4 698" />
        <Path stroke={ink} d="M 512 737.7 C 549.2 707.9 603.8 705.4 638.5 730.2 C 665.8 750.1 698 752.6 710.4 727.8 C 717.8 710.4 705.4 693 685.6 698" />
      </G>
    </Svg>
  );
}
