import Svg, { Path, Rect } from "react-native-svg";

/**
 * Brand colours are fixed (Tokyo Night), not theme tokens: the mark must read
 * the same on light and dark backgrounds, like the app icon it mirrors.
 * Source artwork: the 1024 viewBox below is the same geometry used to export
 * src/assets/images/{icon,adaptive-icon,splash-icon,favicon}.png.
 */
const NAVY = "#1a1b26";
const INK = "#c0caf5";
const ACCENT = "#7aa2f7";

interface MunsiLogoProps {
  size?: number;
  /** Draw the navy rounded tile behind the mark (default true). */
  tile?: boolean;
}

/**
 * Munsi mark: a monoline M — the munshi's ledger stroke — over the accent
 * pill that marks the active tab (after the quickshell workspace dots).
 */
export function MunsiLogo({ size = 72, tile = true }: MunsiLogoProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 1024 1024"
      accessibilityRole="image"
      accessibilityLabel="Munsi"
    >
      {tile ? <Rect width={1024} height={1024} rx={232} fill={NAVY} /> : null}
      <Path
        d="M340 616 V330 L512 502 L684 330 V616"
        fill="none"
        stroke={INK}
        strokeWidth={70}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Rect x={437} y={676} width={150} height={40} rx={20} fill={ACCENT} />
    </Svg>
  );
}
