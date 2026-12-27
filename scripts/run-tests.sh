#!/usr/bin/env bash
# Runs the browser test suites headlessly (no test framework needed — the suites
# are plain ES modules served by Vite and report into <pre id="results">).
#
#   scripts/run-tests.sh            # engine + touch suites
#   scripts/run-tests.sh engine     # engine suite only
#   scripts/run-tests.sh touch      # touch suite only
#
# Exit code is non-zero when any assertion failed.
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PORT="${PORT:-5199}"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
which="${1:-all}"
cd "$ROOT" || exit 1

[ -x "$CHROME" ] || { echo "Chrome not found at: $CHROME (set CHROME=...)"; exit 1; }

npx vite --port "$PORT" --strictPort >/tmp/vite-test.log 2>&1 &
VITE_PID=$!
trap 'kill $VITE_PID 2>/dev/null' EXIT

for _ in $(seq 1 60); do
  if curl -sf "http://localhost:$PORT/tests/engine-test.html" >/dev/null 2>&1; then break; fi
  sleep 0.25
done

fail=0

run_suite() {
  local page="$1" label="$2"
  local dom out summary
  dom="$("$CHROME" --headless=new --disable-gpu --use-angle=swiftshader --enable-unsafe-swiftshader \
        --window-size=1024,768 --virtual-time-budget=60000 --dump-dom "http://localhost:$PORT/$page" 2>/dev/null)"
  out="$(printf '%s' "$dom" | python3 -c '
import sys, re, html
d = sys.stdin.read()
m = re.search(r"<pre id=\"results\">(.*?)</pre>", d, re.S)
t = re.search(r"<title>(.*?)</title>", d)
text = html.unescape(m.group(1)) if m else ""
lines = [l for l in text.splitlines() if l.strip()]
fails = [l for l in lines if l.startswith("FAIL")]
print("TITLE: " + (t.group(1) if t else "?"))
for f in fails[:20]:
    print(f)
print(lines[-1] if lines else "no results")
')"
  summary="$(printf '%s' "$out" | tail -1)"
  echo "== $label =="
  printf '%s\n' "$out"
  case "$summary" in
    *"ALL PASS"*) ;;
    *) fail=1 ;;
  esac
}

if [ "$which" = "all" ] || [ "$which" = "engine" ]; then run_suite "tests/engine-test.html" "engine-test"; fi
if [ "$which" = "all" ] || [ "$which" = "touch" ]; then run_suite "tests/touch-test.html" "touch-test"; fi

if [ "$fail" -eq 0 ]; then echo "✓ all suites passed"; else echo "✗ failures above"; fi
exit "$fail"
