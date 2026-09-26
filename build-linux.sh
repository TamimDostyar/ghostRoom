#!/bin/sh
set -e
cd "$(dirname "$0")"

ICON_SOURCE=asset/icon.jpg

rm -rf build release
mkdir -p build

if command -v magick >/dev/null 2>&1; then
  IM="magick"
else
  IM="convert"
fi
"$IM" "$ICON_SOURCE" -resize 512x512^ -gravity center -extent 512x512 build/icon.png

pnpm exec electron-vite build
pnpm exec electron-builder --linux

echo "Done: $(ls release/*.AppImage release/*.deb 2>/dev/null)"
