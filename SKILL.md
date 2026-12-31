# SKILL.md — Engineering playbook

Everything learned while building and polishing this game. Read this **before**
touching touch input, the HUD, level generation, or the test harness: most of the
rules below exist because their opposite shipped as a bug once.

> Project: **Super Mario Bros. 2D** — Vite + Three.js, single-file build, 300
> procedurally generated levels (20 worlds × 15 stages) + handcrafted 1‑1,
> keyboard/gamepad + touch controls, auto‑saving progress.

---

## 0. At a glance

| Item | Value |
|---|---|
| Entry | `index.html` → `src/main.js` |
| Engine | `src/game/engine.js` (MarioEngine: physics, enemies, camera, loop) |
| Levels | `src/game/levels.js` (generator + handcrafted 1‑1) |
| Sprites/textures | `src/game/textures.js` (canvas pixel art, `SPRITE_BOUNDS`) |
| Touch pad | `src/game/touch.js` |
| Viewport lock | `src/game/viewport.js` |
| HUD cache | `src/game/hud.js` |
| Build stamp | `src/game/version.js` (+ `define.__APP_VERSION__` in `vite.config.js`) |
| Audio / save | `src/game/audio.js`, `src/game/storage.js` |
| Output | `dist/index.html` (single file, ~647 kB / ~170 kB gzip) |

Layers: `#game-canvas` (WebGL) → `#hud` (z‑20) → `#floating-text-layer` (z‑15)
→ `#touch-controls` (z‑25, `pointer-events: none`, children `auto`).

---

## 1. Commands

```bash
npm run dev        # Vite dev server (needed for tests & screenshots: bare "three" import)
npm run build      # → dist/index.html (vite-plugin-singlefile)
scripts/run-tests.sh            # headless engine + touch suites (exit ≠ 0 on failure)
node scripts/check-levels.mjs   # level integrity over all 300 stages
scripts/run-tests.sh touch      # one suite
scripts/screenshot.sh "?level=0&touch=1" /tmp/hud.png 520,760
scripts/screenshot.sh "tests/view.html?level=0&x=41&y=0" /tmp/ramp.png 960,540
```

Always rebuild after changing `src/` or `index.html` — the running copy is
`dist/index.html`. The test runner uses a **1024×768** window, so tablet-only
assertions (e.g. kids‑sized arrow keys) actually run.

---

## 2. File map (where to change what)

| I want to change… | Edit |
|---|---|
| player physics / jump / water / vines | `engine.js` → `_updatePlayerPhysics`, `requestJump`, `_isStanding`, `_startJump` |
| enemy behaviour / new species | `engine.js` `_buildEnemies` + `_updateEnemies`, `levels.js` pools, `textures.js` grid + `SPRITE_BOUNDS` |
| level shape / obstacles / items | `levels.js` (`generateLevel`, post‑passes, `createHandcrafted1_1`) |
| HUD markup / layout | `index.html` + `src/style.css` + `main.js` (`onHUDUpdate`) |
| touch pad | `index.html` markup, `src/style.css` `.dpad*`/`.touch-*`, `src/game/touch.js` |
| zoom/gesture blocking | `src/game/viewport.js` + viewport meta + `touch-action` CSS |
| version stamp | `vite.config.js` (`buildVersion`) + `index.html` `#app-version` |

---

## 3. Test harness & how to add tests

Two browser suites, **no framework**: they are plain ES modules that push
`PASS/FAIL` lines into `<pre id="results">` and set `document.title` to
`ALLPASS` / `HASFAIL`.

| Suite | File | What it covers |
|---|---|---|
| Engine | `tests/engine-test.js` (223 assertions) | physics, jump feel, enemies, levels (spawn/patrol legality), items, ladders/walkways, secret room, HUD values, viewport/context recovery, perf budget |
| Touch | `tests/touch-test.js` (88 assertions) | pad layout/hit‑testing, multi‑touch, jump latency, viewport lock, HUD cache, pit jump, key sizes |
| Level integrity | `scripts/check-levels.mjs` | 300 levels: item counts/no overlap, enemy patrol legality, star coins, variation coverage |

Rules that keep them useful:

1. **Test the guarantee, not the implementation** — e.g. *“a retargeted second
   finger still jumps”*, *“holding JUMP fires exactly one impulse”*, *“pressing
   keys performs zero layout reads”*, *“tablet arrow keys are kids‑sized”*.
2. **Synthetic fingers must be realistic**: the touch helper keeps a live
   `activeTouches` map and sends `touches` = **all** fingers, `changedTouches` =
   the one that moved (the game reconciles against `touches`).
3. **Clean up fingers** after a block: `pointer(window,'pointerup',{id})` for
   every id you pressed, or later blocks inherit phantom fingers.
4. **No flaky randomness**: when behaviour depends on `Math.random()` assert on a
   *signal that always happens* (e.g. the magic‑mushroom popup) instead of stats
   that may already be at max.
5. Suite entry points `tests/engine-test.html`, `tests/touch-test.html` mirror
   `index.html` markup — keep them in sync with layout changes.
6. `tests/view.html?level=..&x=..&y=..&secret=1` renders one level for
   screenshots; `tests/touch-preview.html` prints control rects/sizes.

---

## 4. Touch & mobile input — non‑negotiable rules

These came from a long bug hunt (“jump does nothing while holding ▶”). Every
rule maps to a real failure.

### 4.1 State, not events
`touch.js` keeps **one map of fingers** (`identifier → {x, y, dir, jumpFired}`)
and re‑derives the *entire* control state from it:
* after every touch event, **and**
* once per animation frame while any finger is down.

A dropped/retargeted event can therefore never leave an arrow or the jump key
stuck — the next event or frame corrects it.

### 4.2 Coordinates decide the control — never `event.target`
With one finger already down, mobile browsers can deliver the second finger’s
event with `target` = the **first** finger’s element. A JUMP press while holding
▶ was credited to ▶ and Mario just ran forward.
`hitRole(x, y)` resolves the control from cached button boxes only; `target` is a
last‑resort fallback at most.

### 4.3 Reconcile against `event.touches` (all fingers)
`changedTouches` only lists what moved. A finger whose `touchstart` never
arrived is discovered from `event.touches` on the **next event of any other
finger** (the running thumb jitters, so ≤1 frame) and the jump fires on that
event.

### 4.4 Listen on `window` in the **capture** phase
Capture/retargeting can hide events from a container listener. Capture on
`window` sees everything; handlers only react to events involving one of *our*
tracked fingers (or a touch that starts on the pad) and only then call
`preventDefault()` — menu taps and unrelated gestures stay untouched.

### 4.5 Never trust `lostpointercapture`
iOS Safari fires it right after `pointerdown`; wiring it to “release” cut every
tap‑jump to a single frame. Releases come from `touchend` / `pointerup` of
tracked ids only.

### 4.6 Jump must fire on the press itself
`engine.requestJump()` runs **inside** the touch handler:

1. always buffers (`jumpBufferTimer = 0.25`) and sets `keys.jump = true`;
2. if Mario is standing (`_isStanding(p)` — a geometry probe, *not* the cached
   `grounded` flag) or inside coyote time → `_startJump(p)` immediately
   (`vy = 18.8 / 19.6`, clears coyote/buffer, sets `jumpHoldTimer`);
3. in water it applies a swim stroke immediately (surface `12.6`, deep `9.6`);
4. one impulse **per finger press** (`jumpFired`), so holding JUMP never
   re‑fires while airborne.

`setTouchInput('jump', true)`, keyboard `Space/W/↑` and gamepad jump all route
through the same `requestJump()`.

### 4.7 Touch has no sprint
Keyboard Shift = sprint `11.2`. Auto‑sprint on touch made Mario overrun ledges
before a jump could be tapped, so `setTouchDirection` sets
`touchSpeedScale = 1.09` → **top speed 8.94**, and forces `keys.run = false`.
That still clears the widest gap in the game (8.09): airtime ≈0.99 s → reach 8.84.

### 4.8 Layout & sizing (kid‑friendly)
* **Actions (JUMP, 🍄 SHOOT) on the LEFT, arrow pad on the RIGHT** — DOM order in
  `index.html` decides it (`space-between`).
* Sized for children’s fingers:
  **tablet pad `clamp(250px, 34vmin, 330px)` → keys ≈73–99 px**
  (1024×768 → 72.7 px, 768×1024 → 76 px, 1366×1024 → 96 px), glyphs
  `clamp(30px, 4.4vmin, 46px)`, JUMP `clamp(96px, 12.5vmin, 124px)`;
  phone breakpoint `max-width:720px` **or** `max-height:520px` → pad
  `clamp(160px, 44vmin, 190px)` (keys ≈45–55 px); `max-width:380px` keeps the
  smallest phones from overlapping. The touch suite asserts ≥68 px per key on
  the tablet layout.
* Forgiving hit boxes: ±26 px around the pad, ±16 px around JUMP/SHOOT, plus
  hysteresis (a held arrow only switches when the finger really lands on another
  key — thumb jitter must never flicker ▶).

### 4.9 No zoom, ever
* viewport meta: `width=device-width, initial-scale=1, minimum-scale=1,
  maximum-scale=1, user-scalable=no, viewport-fit=cover`.
* CSS: `touch-action: none` + `-webkit-text-size-adjust: 100%` on
  `html, body, #app`, canvas and every control.
* JS (`viewport.js` `lockViewport()`): blocks iOS `gesturestart/change/end`, any
  `touchmove` with >1 touches, double‑tap zoom (`touchend`/`dblclick`) and
  ctrl+wheel pinch — leaving single‑finger drags and normal wheel scrolling
  alone.

---

## 5. Feel constants (single source of truth)

| Thing | Value | Where |
|---|---|---|
| Jump impulse | `18.8` (big `19.6`), gravity `38` → ~4.65 tiles, airtime ≈0.99 s | `_startJump` |
| Variable jump | gravity ×1.55 when jump released (after the hold window) | `_updatePlayerPhysics` |
| Jump hold (tap still hops) | `jumpHoldTimer = 0.07 s` | `_startJump` |
| Jump buffer | `0.25 s` | `requestJump` |
| Coyote time | `0.16 s` | `_updatePlayerPhysics` |
| Walk / sprint / touch | `8.2` / `11.2` / `8.2 × 1.09 = 8.94` | `setTouchDirection` + physics |
| Water | swim `9.6` (deep) / leap `12.6` (surface), gravity ×0.24, max speed 5.8 | `requestJump`, physics |
| Bounce pads | `vy = 21.5` | physics |
| Ramps | snap to the slope, `stick` when descending | `_buildRamps` + physics |
| Widest gap in all levels | `8.09` | level data |
| Renderer pixel ratio | `min(dpr, 1.5)` on coarse pointers, `2` on desktop | constructor |

**Rule:** when tuning anything that affects jump reach, re‑check the widest gap
(`tests/engine-test.js` asserts the clearance arithmetic) and re‑run the pit test.

---

## 6. Performance = input latency

web.dev’s “Optimize input delay” mindset: a touch is only handled when the main
thread is free, so **every per‑frame cost is input lag**.

1. **No per‑frame DOM writes.** `_emitHUD()` runs on every physics step (up to
   60×/s); `main.js` writes through `src/game/hud.js` cached writers
   (`setTextCached`, `setHtmlCached`, `setAttrCached`, `setStyleCached`,
   `setClassCached`) so identical values never touch the DOM. The hourglass SVG
   updates once per second, the hearts row only on change.
2. **No forced layout in the input path.** Never call `elementFromPoint()` /
   `getBoundingClientRect()` inside a touch handler: cache control boxes
   (`measure()`), invalidate on `resize`, `orientationchange`, `scroll`,
   `visibilitychange`, `setVisible()`. The touch suite asserts *zero layout reads*
   while pressing keys.
3. **`backdrop-filter: blur()` over a live WebGL canvas is poison on mobile
   GPUs.** `@media (pointer: coarse)` drops it (and box‑shadows) for HUD pills,
   progress bar, icon buttons, pad and buttons.
4. **No press transitions** on the pad (`transition: none`) — instant feedback.
5. **Cap the pixel ratio on touch** (1.5): retina tablets would render 4× the
   pixels of a nearest‑neighbour pixel‑art game.
6. Engine physics is cheap (~0.02–0.03 ms/step, asserted in tests); slow frames
   are rendering or DOM.

---

## 7. Level generation rules (`levels.js`)

* Deterministic RNG (`makeRng(world*7919 + stage*104729 + 1337)`).
* Post‑pass order matters:
  `addHills → addBouncePads → addElevatedPlatforms → placeSpecialItems →
   fitEnemyPatrols → addMagicShrooms → addVines → addGroundHazards →
   addHiddenBlocks → addWaterfalls`, then star coins. Later passes add their
   blockers to earlier ones’ `blocked` lists.
* **Free‑space search**: `freeIntervalsInSegment(lo, hi, blocked, pad)`. Every
  generator that failed to find room (hills, magic mushrooms) was fixed by
  shrinking margins / blocking fewer things — never by hard‑coding positions.
* **Items**: 3 eggs + 2 chests, per‑pair spacing (`halfW + halfW + pad`, pads
  2.8 / 1.0 / 0.62) plus two last‑resort fallbacks (ignore ramp boxes; shave 0.4
  off obstacle padding). Never drop an item.
* **Enemies**: `fitEnemyPatrols` clamps spawn + patrol to free ground runs
  (`WALKER_HALF_W` must match the engine’s `halfW` exactly, +0.04 clearance);
  hills act as walls for walkers.
* **Length**: 5–11 segments (5 + ⌊difficulty·4⌋ + sometimes 1), middle segments
  18–26, first 24, last 32; handcrafted 1‑1 flag at 122.
* **Variation cycle** (`stageNum % 5`, 15 stages per world): 1 = clear day,
  2 = autumn, 3 = winter (snow + 3 snowmen), **4 = evening (sunset)**,
  5 = rain + volcano + boss; plus stage 6 = evening, stage 11 = spring, and
  **night only on stages 9 and 14** (2 per world, hard cap 3 — night is kept
  rare for young players).
* **Brightness rule (player‑facing, do not regress):** most of every world must
  read as *daytime*. That means no dark palette may be "the theme":
  rainy skies are light blue‑grey (`RAIN_SKY.overworld 0x9cb8d4`), and the
  underground / castle / dusky‑sky worlds have lit palettes (`0x263554`…
  `0x3f2b66`) instead of near‑black `0x000000`. Only stages 9/14 are dark.
* **Upper‑road walkways** (`addWalkways`): 1‑3 long decks (8.4‑11 tiles) about
  5 tiles above the road, each with a **ladder** (`level.ladders`, 563 across
  290/300 levels) and a coin line + star‑coin slot. The deck must not cut a
  block row (blocks are 1 unit tall: `y..y+1`) or another platform, and the
  ladder column must be free of pipes/bricks/pads/ramps.
* **Hills & mountains** (`addHills`): 2‑4 ramps per level (515 hills in 288/300
  levels, ~1.2‑2.2 tiles tall, up to 8.4 wide) so every level gets at least one
  jumping hill; the overworld background has a snow‑capped `mountains` parallax
  layer behind hills/trees.
* Re‑run `node scripts/check-levels.mjs` after any generator change (it now
  validates walkways/ladders too).

---

## 8. Content rules (enemies, power‑ups, secret room)

**Adding an enemy species**
1. `textures.js`: 16×16 grid + palette → `mats.sprites`, plus
   `SPRITE_BOUNDS[type] = spriteVerticalBounds(GRID)` for ground walkers.
2. `engine.js`: `spriteMap`, `walks` list (foot padding), `BASE_VX`, `halfW`,
   `height`, behaviour branch in `_updateEnemies`, facing flip in the animation
   list.
3. `levels.js`: `WALKER_HALF_W` (if it walks), theme pools, and every
   “airborne” skip list (`addGroundHazards`, bounce pads, hills…).
4. Species: `goomba/koopa/bug/hedgehog` (classic), **lizard** (fast), **snake**
   (slow + burst lunge + wiggle), **cat** (hops), **pigeon** (swooping flyer).

**Power‑ups** — `?` blocks give `coin`, `mushroom`, `oneup`, `star`, `magic`.
*Magic mushrooms* are also free‑standing pickups (`addMagicShrooms`: 297 across
254 of 300 stages) and grant a random boon via `_magicBoon()` (star / 1‑UP /
+10 coins / +5 bullets / full hearts) — always with popup, particles and sound.

**Ladders & walkways** — `level.ladders = [{x, top, bottom, deckY}]` are pushed
into `this.vines` by `_buildVines` with `ladder: true`, so the **vine climb
physics is reused** (`_vineAt`, `p.onVine`). Differences: a ladder can be taken
while standing on the ground, `top = deckY + 0.9` so releasing sideways lands on
the deck, and the sprite is clipped at `deckY` (no ladder through the floor).
Sprite: `mats.sprites.ladder` (`createLadderTexture`, tiles vertically).

**Winter snowmen** — every snow stage places exactly 3 collectible snowmen
(`addSnowmen`, 180 total, always ahead of the spawn point x ≥ 8). Touching one
gives **+500 score and +1 coin** with an icy burst (`_checkSnowmen`). Placement
uses three passes (generous → tight margins) so no winter stage ever ships short.

**Music** — each theme has its own melody + bass (`audio.js _startBgmLoop`), with
night/rain variants. `sound.setMusicEnabled(on)` is a **music‑only** switch
independent of the master mute: it stops/restarts the BGM loop, is persisted as
`progress.settings.music`, and is exposed as the HUD 🎵 button + `N` key
(`callbacks.onToggleMusic`).

**Secret room** — `_buildSecretRoom()` behind the level; entrances are secret
pipes marked with a bobbing golden key + ↓ arrow, a glow ring and a one‑time
“PRESS ↓ FOR SECRET ROOM” popup. Inside: purple→gold vault, rainbow arch,
twinkling stars, swaying lanterns, a 12‑coin arch and a 1‑UP block.

---

## 9. Visual verification

Screenshots are part of the definition of done for any visual change:

```bash
scripts/screenshot.sh ""                                 /tmp/menu.png 700,760  # main menu + build stamp
scripts/screenshot.sh "?level=0&touch=1"                 /tmp/pad.png  1024,700 # HUD + touch pad
scripts/screenshot.sh "tests/view.html?level=0&x=41&y=0" /tmp/ramp.png 960,540  # level camera at x
```

* Headless Chrome enforces a minimum window width (~500 px) — sizes below that
  render at 500 and get cropped; check `tests/touch-preview.html` metrics instead.
* `(pointer: coarse)` is **false** in headless desktop Chrome, so touch media
  queries don’t show there; use `?touch=1` to force the pad UI.
* The built file is worth a look too:
  `chrome --headless=new --screenshot=… file://$PWD/dist/index.html`.

---

## 10. Environment & tooling quirks (this workspace)

* **The shell eats `!` inside double quotes** (zsh history expansion) and
  multi‑line heredocs get mangled by the shell integration. Prefer the `editor`
  tool for non‑trivial edits; for one‑liners use `python3 -c '…'` with **no `!`**
  (write `=== false` instead of `!x`).
* **Backticks inside a double‑quoted shell string are command substitution** —
  never embed markdown inline code in `bash -c "…"`; use the editor instead.
* **Never read and write a file in one expression**:
  `open(f,'w').write(open(f).read())` truncates the file first and wipes it
  (happened to `SKILL.md`!). Read to a variable, close, then write.
* `node --check <file>` before running anything — it catches missing‑brace
  patch accidents.
* Chrome: `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` with
  `--headless=new --use-angle=swiftshader --enable-unsafe-swiftshader`.
* Tests need the dev server (bare `three` import) — `scripts/*.sh` start and
  stop it on port 5199.
* Background long commands (`> log 2>&1 &`) and poll the log instead of blocking.

---

## 11. Pitfall history (what broke, and the rule it produced)

| Symptom | Root cause | Rule now |
|---|---|---|
| Jump ignored while holding ▶ | browser retargeted the 2nd finger’s event to the 1st finger’s element; handler trusted `event.target` | 4.2 coordinates only |
| Tap‑jump cut to one frame | `lostpointercapture` used as release (iOS fires it immediately) | 4.5 |
| Jump swallowed after a lost release | jump only buffered `if (!keys.jump)`; state mirror in `touch.js` | 4.1 + 4.6 |
| Jump only buffered while running | `requestJump` trusted the stale `grounded` flag | `_isStanding()` probe |
| Running jumps fell into pits | touch auto‑sprint `11.2` | 4.7 (`8.94`) |
| Vine grabbed Mario instead of jumping | vine grab tested `grounded === false` right after the impulse | `jumpHoldTimer <= 0` guard |
| Stuck in water pools | swim stroke only next frame, weak near the surface | instant stroke + surface leap |
| JUMP lit up the ▲ arrow | one shared `jumping` boolean for highlights | highlight per source |
| Touch felt laggy | 13 DOM writes/frame + `backdrop-filter: blur()` + 2× DPR | §6 |
| Wrong key after URL bar hid | cached rects stale after layout shift | invalidate on `scroll` / `visibilitychange` |
| Items dropped in late levels | hills took the last free slot | per‑pair item spacing + fallbacks |
| Arrow keys too small for kids | pad fixed at 216 px | tablet pad `clamp(250px, 34vmin, 330px)` |
| **Tablet: "the road is gone" until restart** | viewport measured once with `window.innerWidth/Height`, then `setSize()` pinned inline pixel styles; a 0/stale layout box on load (or a dropped WebGL context after backgrounding) left a broken frustum / un‑uploaded ground texture | `_syncViewport()` measures the **canvas box** (never inline styles — `setSize(w,h,false)`), re‑fits on `resize` / `orientationchange` / `visualViewport` / `ResizeObserver` / `visibilitychange` / `pageshow` and on every level load; `webglcontextlost`→`preventDefault` + `webglcontextrestored` → `_refreshGraphics()` (re‑`needsUpdate` every texture) |
| Pickups clumped after new content | extra hills/walkways changed the rng stream and squeezed the 5 pickups | `placeSpecialItems` final "spread repair" pass pushes the outermost pickups to the extreme free spots |
| Walkway cut through a brick row | blocks are 1 unit tall (`y..y+1`), only `b.y` was tested | walkway/checker test `b.y + 1 > deckY - 0.45` |

---

## 12. Definition of done (checklist)

1. `scripts/run-tests.sh` → engine **and** touch suites ALL PASS.
2. `node scripts/check-levels.mjs` (300 stages) → “No issues found”.
3. `npm run build` → `dist/index.html` rebuilt, size in the summary.
4. Visual change → screenshot (menu / pad / level view) actually looked at.
5. New behaviour → at least one assertion that would fail if it regressed.
6. Numbers that changed → §5 table updated, gap/jump reach re‑checked.
7. Bump `package.json` version when the user asks; the menu shows
   `build v<version> · <commit> · <date>`.

---

## 13. Idea assessment (kept for planning)

Evaluated against the current engine; all are *possible*, they differ in risk.

| Idea | Verdict | Effort | Where it would hook in | Risk |
|---|---|---|---|---|
| **Bounce Boots** (every landing bounces) | ✅ **Recommended next** | S (~60 lines) | new power‑up kind in `_spawnPowerUp`/`_magicBoon`, landing branch in `_updatePlayerPhysics` (`if (hasBoots) p.vy = 9.4`), HUD timer | Low — it's a buff, no new systems |
| **One‑screen shrines** (20 s, fixed star) | ✅ Recommended | M (~200 lines) | reuse the secret‑room builder + `player.inSecret` camera clamp; add a countdown and a star reward | Low‑medium; rooms are isolated |
| **Enemy taming** (stomp ×3 → follower platform) | ✅ Possible | M (~150 lines) | per‑enemy `tameCount`, follow AI in `_updateEnemies`, reuse moving‑platform landing code | Medium — AI/camera edge cases |
| **Weather: wind pushes flight** | ✅ **Already in** | — | `windStrength` + wind streaks in sky levels (`_updatePlayerPhysics` air push) | — |
| **Weather: rain floods the bottom third** | ⚠️ Possible but risky | M | raise `waterZones[].yTop` over time; `inWater` swim + drown rules already exist | Medium‑high — unfair deaths for kids; prefer cosmetic puddles + slick traction (already 0.82) |
| **Shrink Bell** (half size, 1‑hit death, cracks) | ⚠️ Needs level support | M | `player.height/halfW` + sprite scale, hearts override | Medium — “slip into cracks” needs 1‑tile gaps the generator doesn’t make yet |
| **Reverse level** (mirrored replay) | ⚠️ Bigger sprint | L (~250 lines) | mirror every array in `generateLevel` (segments, pipes, blocks, platforms, ramps, items, enemies, flag) before post‑passes; render/camera flip | Medium‑high — handcrafted 1‑1 and camera limits need care |
| **Coin economy pressure** (coins decay if idle) | ❌ Not for this audience | S | a timer in `_step` | High — punishes exploring (eggs, chests, secret rooms); prefer the existing positive **time bonus** |
| **Magnet Hands** (move loose blocks) | ❌ Too invasive now | XL (~400 lines) | drag/place system + `_indexSolids()` rebuild + crush safety | High — physics + solvability guarantees |





