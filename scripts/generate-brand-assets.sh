#!/usr/bin/env bash
# Regenerate every brand raster in src/assets/images from one geometry.
#
# The same geometry is drawn in-app by src/components/brand/MunsiLogo.tsx —
# change both together. Requires rsvg-convert (librsvg) and ImageMagick.
#
#   scripts/generate-brand-assets.sh
set -euo pipefail

OUT="$(cd "$(dirname "$0")/.." && pwd)/src/assets/images"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# Tokyo Night tokens (docs/design-system.md)
DARK_TILE="#1a1b26"; DARK_INK="#c0caf5"; DARK_ACCENT="#7aa2f7"
LIGHT_TILE="#ffffff"; LIGHT_INK="#1a1b26"; LIGHT_ACCENT="#2a6fdb"

# Munsi ji, line art on a 1024 grid: topi + fold, spectacles, handlebar
# mustache. One stroke weight, round caps — like the app's lucide icons.
mark() { # ink accent
  cat <<EOF
<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="37.2">
  <path stroke="$1" d="M 249.1 395.4 C 348.3 264 675.7 264 774.9 395.4 L 745.1 457.4 C 621.1 437.6 402.9 437.6 278.9 457.4 Z"/>
  <path stroke="$1" d="M 512 298.7 C 499.6 343.4 499.6 388 512 435.1"/>
  <circle stroke="$2" cx="390.5" cy="591.4" r="86.8"/>
  <circle stroke="$2" cx="633.5" cy="591.4" r="86.8"/>
  <path stroke="$2" d="M 477.3 583.9 Q 512 556.6 546.7 583.9"/>
  <path stroke="$1" d="M 512 737.7 C 474.8 707.9 420.2 705.4 385.5 730.2 C 358.2 750.1 326 752.6 313.6 727.8 C 306.2 710.4 318.6 693 338.4 698"/>
  <path stroke="$1" d="M 512 737.7 C 549.2 707.9 603.8 705.4 638.5 730.2 C 665.8 750.1 698 752.6 710.4 727.8 C 717.8 710.4 705.4 693 685.6 698"/>
</g>
EOF
}

svg() { # name background-element mark
  printf '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">%s%s</svg>' \
    "$2" "$3" > "$TMP/$1.svg"
}

full()  { echo "<rect width=\"1024\" height=\"1024\" fill=\"$1\"/>"; }           # OS masks the corners
tile()  { echo "<rect width=\"1024\" height=\"1024\" rx=\"232\" fill=\"$1\"/>"; } # pre-rounded

svg icon            "$(full "$LIGHT_TILE")" "$(mark "$LIGHT_INK" "$LIGHT_ACCENT")"   # iOS light / Android legacy
svg icon-dark       ""                      "$(mark "$DARK_INK" "$DARK_ACCENT")"     # iOS dark: transparent, OS adds the backdrop
svg icon-tinted     ""                      "$(mark "#ffffff" "#ffffff")"            # iOS tinted: grayscale source
svg adaptive-icon   ""                      "$(mark "$DARK_INK" "$DARK_ACCENT")"     # Android foreground (bg in app.json)
svg monochrome-icon ""                      "$(mark "#ffffff" "#ffffff")"            # Android 13+ themed icons
svg splash-icon     ""                      "$(mark "$LIGHT_INK" "$LIGHT_ACCENT")"   # splash, light
svg splash-icon-dark ""                     "$(mark "$DARK_INK" "$DARK_ACCENT")"     # splash, dark
svg favicon         "$(tile "$DARK_TILE")"  "$(mark "$DARK_INK" "$DARK_ACCENT")"

for name in icon icon-dark icon-tinted adaptive-icon monochrome-icon splash-icon splash-icon-dark; do
  rsvg-convert -w 1024 -h 1024 "$TMP/$name.svg" -o "$OUT/$name.png"
done
# App Store icons must be opaque.
magick "$OUT/icon.png" -background "$LIGHT_TILE" -alpha remove -alpha off "$OUT/icon.png"
rsvg-convert -w 48 -h 48 "$TMP/favicon.svg" -o "$OUT/favicon.png"

echo "brand assets written to $OUT"
