#!/bin/sh
# Runs GhostRoom in Docker and shows its window on the Mac through XQuartz.
set -e
cd "$(dirname "$0")"

XQUARTZ=/Applications/Utilities/XQuartz.app
XAUTH=/opt/X11/bin/xauth

if [ ! -x "$XAUTH" ]; then
  echo "Installing XQuartz: brew install --cask xquartz"
  brew install --cask xquartz
fi

# Docker's VM reaches XQuartz over TCP, which XQuartz disables by default
if [ "$(defaults read org.xquartz.X11 nolisten_tcp 2>/dev/null)" != "0" ]; then
  defaults write org.xquartz.X11 nolisten_tcp -bool false
  osascript -e 'quit app "XQuartz"' 2>/dev/null || true
  sleep 1
fi

open "$XQUARTZ"
for i in $(seq 1 50); do
  DISPLAY=:0 /opt/X11/bin/xdpyinfo >/dev/null 2>&1 && break
  sleep 0.2
done

# Hand the container XQuartz's secret cookie instead of opening access by address,
# so only GhostRoom (not anything else on the network) can draw on the screen
COOKIE_FILE=$(mktemp)
trap 'rm -f "$COOKIE_FILE"' EXIT
"$XAUTH" nlist :0 | sed 's/^..../ffff/' | "$XAUTH" -f "$COOKIE_FILE" nmerge -
if [ ! -s "$COOKIE_FILE" ]; then
  echo "Could not get XQuartz's cookie. If you just installed XQuartz, log out and back in, then retry."
  exit 1
fi
XAUTH_DATA=$(base64 < "$COOKIE_FILE")
export XAUTH_DATA

docker compose up --build
