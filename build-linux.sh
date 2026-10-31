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

curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash && export NVM_DIR="$HOME/.nvm" && . "$NVM_DIR/nvm.sh" && nvm install 24 && nvm alias default 24 && node -v 
curl -fsSL https://get.pnpm.io | sh -

source ~/.bashrc
pnpm install
pnpm exec electron-vite build
pnpm exec electron-builder --linux

echo "Done: $(ls release/*.deb)"
