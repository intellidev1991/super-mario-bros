#!/usr/bin/env bash
# Visual check helper: screenshots a page from the dev server.
#
#   scripts/screenshot.sh ""                                  /tmp/menu.png  700,760   (main menu)
#   scripts/screenshot.sh "?level=0&touch=1"                  /tmp/hud.png   520,760   (HUD + pad)
#   scripts/screenshot.sh "tests/view.html?level=0&x=41&y=0"  /tmp/ramp.png  960,540   (level, camera at x)
#
# View harness params: level=<index>&x=<camX>&y=<playerY>&secret=1&big=1&star=1&freeze=1
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PORT="${PORT:-5199}"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
path="${1:-}"
out="${2:-/tmp/shot.png}"
size="${3:-960,540}"
cd "$ROOT" || exit 1

npx vite --port "$PORT" --strictPort >/tmp/vite-shot.log 2>&1 &
VITE_PID=$!
trap 'kill $VITE_PID 2>/dev/null' EXIT

for _ in $(seq 1 60); do
  if curl -sf "http://localhost:$PORT/" >/dev/null 2>&1; then break; fi
  sleep 0.25
done

"$CHROME" --headless=new --disable-gpu --use-angle=swiftshader --enable-unsafe-swiftshader \
  --hide-scrollbars --window-size="$size" --virtual-time-budget=9000 \
  --screenshot="$out" "http://localhost:$PORT/$path" >/dev/null 2>&1

ls -la "$out"
