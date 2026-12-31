# super-mario-bros

Classic 2D platformer built with **Three.js + Vite** — 300 procedurally generated
levels across 20 worlds (plus a handcrafted 1‑1), keyboard/gamepad **and** touch
controls, power‑ups, secret rooms, auto‑saving progress, single‑file build.

## Quick start

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # → dist/index.html (one self-contained file)
```

Handy URL params: `?level=42` (jump to a stage), `?roadmap=1` (open the world
map), `?touch=1` (force the touch pad on desktop).

## Quality gates

```bash
scripts/run-tests.sh             # engine (223) + touch (88) suites, headless Chrome
node scripts/check-levels.mjs    # level integrity across all 300 stages
scripts/screenshot.sh "?level=0&touch=1" /tmp/hud.png 520,760
```

## Documentation

* **[SKILL.md](SKILL.md)** — the engineering playbook: architecture map, touch /
  mobile input rules, feel constants, performance & input‑latency rules, level
  generation conventions, test practices, workflow quirks and the pitfall
  history. **Read it before changing input, HUD or level generation.**
