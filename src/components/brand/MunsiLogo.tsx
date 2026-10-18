import Svg, { Circle, G, Path, Rect } from "react-native-svg";

/**
 * Brand colours are fixed (Tokyo Night), not theme tokens: the mark must read
 * the same on light and dark backgrounds, like the app icon it mirrors.
 * The 1024 viewBox below is the same geometry exported to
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
 * Munsi ji — the munshi, the accountant who keeps the family's books: Gandhi
 * topi, handlebar mustache, and reading spectacles in the accent colour (the
 * eyes on the ledger).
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
      <G transform="translate(0 -28)">
        {/* Gandhi topi with its centre fold */}
        <Path
          d="M286 438 C372 326 652 326 738 438 L712 494 C604 476 420 476 312 494 Z"
          fill={INK}
        />
        <Path
          d="M512 352 C499 396 499 436 512 480"
          fill="none"
          stroke={NAVY}
          strokeWidth={16}
          strokeLinecap="round"
        />
        {/* Reading spectacles */}
        <Circle cx={412} cy={606} r={76} fill="none" stroke={ACCENT} strokeWidth={32} />
        <Circle cx={612} cy={606} r={76} fill="none" stroke={ACCENT} strokeWidth={32} />
        <Path
          d="M488 598 Q512 574 536 598"
          fill="none"
          stroke={ACCENT}
          strokeWidth={28}
          strokeLinecap="round"
        />
        {/* Handlebar mustache */}
        <Path
          d="M512 742 C486 714 446 706 410 722 C386 732 364 730 350 708 C344 744 376 770 420 768 C456 766 488 754 512 744 C536 754 568 766 604 768 C648 770 680 744 674 708 C660 730 638 732 614 722 C578 706 538 714 512 742 Z"
          fill={INK}
        />
      </G>
    </Svg>
  );
}
