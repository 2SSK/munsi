#!/usr/bin/env bash
# Regenerate every brand raster in src/assets/images from one geometry.
#
# mark() is the geometry drawn in-app by src/components/brand/MunsiLogo.tsx —
# change both together. bold_mark() is the launcher/splash variant. Requires rsvg-convert (librsvg) and ImageMagick.
#
#   scripts/generate-brand-assets.sh
set -euo pipefail

OUT="$(cd "$(dirname "$0")/.." && pwd)/src/assets/images"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# Tokyo Night tokens (docs/design-system.md)
DARK_TILE="#1a1b26"; DARK_INK="#c0caf5"; DARK_ACCENT="#7aa2f7"
LIGHT_TILE="#ffffff"; LIGHT_INK="#1a1b26"; LIGHT_ACCENT="#2a6fdb"
# App icon: Munsi ji in white with gold specs on the brand blue.
ICON_TILE="#2a6fdb"; ICON_INK="#ffffff"; ICON_SPECS="#ffd479"; DARK_SPECS="#e0af68"

# Munsi ji, line art on a 1024 grid: topi + fold, spectacles, gull-wing
# mustache. One stroke weight, round caps — like the app's lucide icons.
mark() { # ink accent
  cat <<EOF
<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="37.2">
  <path stroke="$1" d="M 249.1 395.4 C 348.3 264 675.7 264 774.9 395.4 L 745.1 457.4 C 621.1 437.6 402.9 437.6 278.9 457.4 Z"/>
  <path stroke="$1" d="M 512 298.7 C 499.6 343.4 499.6 388 512 435.1"/>
  <circle stroke="$2" cx="390.5" cy="591.4" r="86.8"/>
  <circle stroke="$2" cx="633.5" cy="591.4" r="86.8"/>
  <path stroke="$2" d="M 477.3 583.9 Q 512 556.6 546.7 583.9"/>
  <path stroke="$1" d="M 363.2 740.2 Q 437.6 688.1 512 725.3 Q 586.4 688.1 660.8 740.2"/>
</g>
EOF
}

# Launcher version of the same face: thicker stroke, scaled up around the
# face's centre, no topi fold, so it still reads at 48 px. Scale 1.16 for
# full tiles; 0.9 keeps Android's adaptive foreground inside its 61% safe circle.
bold_mark() { # ink specs scale
  cat <<EOF
<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="50" transform="translate(512 545) scale($3) translate(-512 -540)">
  <path stroke="$1" d="M 249.1 395.4 C 348.3 264 675.7 264 774.9 395.4 L 745.1 457.4 C 621.1 437.6 402.9 437.6 278.9 457.4 Z"/>
  <circle stroke="$2" cx="390.5" cy="591.4" r="86.8"/>
  <circle stroke="$2" cx="633.5" cy="591.4" r="86.8"/>
  <path stroke="$2" d="M 477.3 583.9 Q 512 556.6 546.7 583.9"/>
  <path stroke="$1" d="M 363.2 740.2 Q 437.6 688.1 512 725.3 Q 586.4 688.1 660.8 740.2"/>
</g>
EOF
}

svg() { # name background-element mark
  printf '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">%s%s</svg>' \
    "$2" "$3" > "$TMP/$1.svg"
}

full()  { echo "<rect width=\"1024\" height=\"1024\" fill=\"$1\"/>"; }           # OS masks the corners
tile()  { echo "<rect width=\"1024\" height=\"1024\" rx=\"232\" fill=\"$1\"/>"; } # pre-rounded

svg icon            "$(full "$ICON_TILE")"  "$(bold_mark "$ICON_INK" "$ICON_SPECS" 1.16)"  # iOS light / Android legacy
svg icon-dark       ""                      "$(bold_mark "$DARK_INK" "$DARK_SPECS" 1.16)"  # iOS dark: transparent, OS adds the backdrop
svg icon-tinted     ""                      "$(bold_mark "#ffffff" "#ffffff" 1.16)"        # iOS tinted: grayscale source
svg adaptive-icon   ""                      "$(bold_mark "$ICON_INK" "$ICON_SPECS" 0.9)"   # Android foreground (bg in app.json)
svg monochrome-icon ""                      "$(bold_mark "#ffffff" "#ffffff" 0.9)"         # Android 13+ themed icons
svg splash-icon     "$(tile "$ICON_TILE")"  "$(bold_mark "$ICON_INK" "$ICON_SPECS" 1.0)"  # splash, light (app-icon tile)
svg splash-icon-dark "$(tile "$ICON_TILE")" "$(bold_mark "$ICON_INK" "$ICON_SPECS" 1.0)"  # splash, dark
svg favicon         "$(tile "$ICON_TILE")"  "$(bold_mark "$ICON_INK" "$ICON_SPECS" 1.16)"

for name in icon icon-dark icon-tinted adaptive-icon monochrome-icon splash-icon splash-icon-dark; do
  rsvg-convert -w 1024 -h 1024 "$TMP/$name.svg" -o "$OUT/$name.png"
done
# App Store icons must be opaque.
magick "$OUT/icon.png" -background "$ICON_TILE" -alpha remove -alpha off "$OUT/icon.png"
rsvg-convert -w 48 -h 48 "$TMP/favicon.svg" -o "$OUT/favicon.png"

echo "brand assets written to $OUT"
