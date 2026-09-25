#!/bin/sh
set -e
cd "$(dirname "$0")"

ICON_SOURCE=asset/icon.jpg
ICONSET=build/icon.iconset

rm -rf build release
mkdir -p "$ICONSET"

sips -s format png --cropToHeightWidth 700 700 "$ICON_SOURCE" --out build/icon.png >/dev/null
for size in 16 32 128 256 512; do
  sips -z $size $size build/icon.png --out "$ICONSET/icon_${size}x${size}.png" >/dev/null
  sips -z $((size * 2)) $((size * 2)) build/icon.png --out "$ICONSET/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns "$ICONSET" -o build/icon.icns

pnpm exec electron-vite build
pnpm exec electron-builder --mac

echo "Done: $(ls -d release/mac*/*.app)"
