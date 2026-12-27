import '../src/style.css';
import { MarioEngine } from '../src/game/engine.js';
import { LEVELS } from '../src/game/levels.js';
import { detectTouchDevice, setupTouchControls } from '../src/game/touch.js';
import { lockViewport } from '../src/game/viewport.js';
import { appVersion } from '../src/game/version.js';
import {
  createHudCache,
  setTextCached,
  setHtmlCached,
  setAttrCached,
  setStyleCached,
  setClassCached
} from '../src/game/hud.js';

const out = [];
let failed = 0;
const assert = (name, cond, info = '') => {
  out.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`);
  if (!cond) failed++;
};
const STEP = 1 / 60;

// ------------------------------------------------------------------ detection
{
  const coarse = { matchMedia: (q) => ({ matches: q === '(pointer: coarse)' }), navigator: { maxTouchPoints: 0 } };
  const noHover = { matchMedia: (q) => ({ matches: q === '(hover: none)' }), navigator: { maxTouchPoints: 0 } };
  const touchPoints = { matchMedia: () => ({ matches: false }), navigator: { maxTouchPoints: 5 } };
  const desktop = { matchMedia: () => ({ matches: false }), navigator: { maxTouchPoints: 0 } };

  assert('tablet/phone (coarse pointer) detected', detectTouchDevice(coarse) === true);
  assert('tablet/phone (no hover) detected', detectTouchDevice(noHover) === true);
  assert('touch-capable device (maxTouchPoints) detected', detectTouchDevice(touchPoints) === true);
  assert('desktop with mouse is NOT detected as touch', detectTouchDevice(desktop) === false);
}

// ------------------------------------------------------------------ engine + UI
const canvas = document.getElementById('game-canvas');
const engine = new MarioEngine(canvas, {
  onHUDUpdate: () => {},
  onBulletsChange: () => {},
  onPopup: () => {}
});
if (engine.rafId) cancelAnimationFrame(engine.rafId);
engine.renderer.dispose();
engine.loadLevel(LEVELS[0], {});
engine.state = 'playing';

let gestures = 0;
let touchDeviceHits = 0;
const ui = setupTouchControls(engine, {
  onFirstInput: () => gestures++,
  onTouchDevice: () => touchDeviceHits++
});
const root = document.getElementById('touch-controls');
const dpad = document.getElementById('dpad');
const btnUp = document.getElementById('dpad-up');
const btnDown = document.getElementById('dpad-down');
const btnLeft = document.getElementById('dpad-left');
const btnRight = document.getElementById('dpad-right');
const jumpBtn = document.getElementById('touch-jump-btn');
const shootBtn = document.getElementById('touch-shoot-btn');

assert('touch module wired up to the DOM', !!ui && !!dpad && !!btnUp && !!btnDown && !!btnLeft && !!btnRight && !!jumpBtn && !!shootBtn);

/** Synthetic pointer events — what a finger produces on a tablet. */
const TOUCH_TYPE = {
  pointerdown: 'touchstart',
  pointermove: 'touchmove',
  pointerup: 'touchend',
  pointercancel: 'touchcancel'
};

/**
 * Synthetic FINGER: a real TouchEvent, exactly what a tablet delivers for each
 * finger (identifier + client coords), including a realistic `touches` list of
 * *all* fingers currently down — that is what the game reconciles against.
 */
const activeTouches = new Map(); // identifier -> Touch

function pointer(el, type, { id = 1, x, y } = {}) {
  const isEl = el && el.nodeType === 1;
  const p = x === undefined || y === undefined ? (isEl ? centreOf(el) : { x: 0, y: 0 }) : { x, y };
  const ending = type === 'pointerup' || type === 'pointercancel';
  const t = new Touch({
    identifier: id,
    target: isEl ? el : document.body,
    clientX: p.x,
    clientY: p.y,
    pageX: p.x,
    pageY: p.y
  });
  if (ending) activeTouches.delete(id);
  else activeTouches.set(id, t);
  const all = [...activeTouches.values()];
  el.dispatchEvent(
    new TouchEvent(TOUCH_TYPE[type] || type, {
      bubbles: true,
      cancelable: true,
      touches: all,
      targetTouches: all,
      changedTouches: [t]
    })
  );
}

/** Synthetic mouse / pen press — still routed through pointer events. */
function mouse(el, type, { id = 1, x, y } = {}) {
  const isEl = el && el.nodeType === 1;
  const p = x === undefined || y === undefined ? (isEl ? centreOf(el) : { x: 0, y: 0 }) : { x, y };
  el.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      pointerType: 'mouse',
      isPrimary: id === 1,
      clientX: p.x,
      clientY: p.y
    })
  );
}

/** Centre of an element, so synthetic fingers land exactly on it. */
function centreOf(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

// ------------------------------------------------------------------ version
{
  const v = appVersion();
  assert('build version is available for the main menu', typeof v === 'string' && v.length > 0 && (v.charAt(0) === 'v' || v === 'dev'), v);
}

// ------------------------------------------------------------------ visibility
ui.setVisible(true);
assert('overlay becomes visible when the level starts', root.classList.contains('hidden') === false);
ui.setVisible(false);
assert('overlay hides (e.g. pause / menu)', root.classList.contains('hidden') === true);
ui.setVisible(true);

// Four separate arrow keys, each with a real tap target
const sizes = [btnUp, btnDown, btnLeft, btnRight].map((b) => b.getBoundingClientRect());
assert(
  'all four arrow keys have a real on-screen size',
  sizes.every((r) => r.width >= 48 && r.height >= 48),
  sizes.map((r) => `${Math.round(r.width)}x${Math.round(r.height)}`).join(' ')
);
if (window.innerWidth > 720 && window.innerHeight > 520) {
  // Tablet layout: keys must be big enough for a child's finger
  assert(
    'tablet arrow keys are kids-sized (>= 68 px each)',
    sizes.every((r) => r.width >= 68 && r.height >= 68),
    sizes.map((r) => `${Math.round(r.width)}x${Math.round(r.height)}`).join(' ')
  );
}
assert(
  'the pad lays the arrows out like a d-pad (up above, down below, left/right beside)',
  centreOf(btnUp).y < centreOf(btnRight).y &&
    centreOf(btnDown).y > centreOf(btnRight).y &&
    centreOf(btnLeft).x < centreOf(btnRight).x &&
    Math.abs(centreOf(btnUp).x - centreOf(btnDown).x) < 6
);

// ------------------------------------------------------------------ arrows
{
  const right = centreOf(btnRight);
  pointer(dpad, 'pointerdown', { id: 1, x: right.x, y: right.y });
  assert('pressing ▶ walks right', engine.keys.right === true && engine.keys.left === false);
  assert('touch steering never engages the keyboard sprint', engine.keys.run === false && engine.touchSpeedScale > 1);
  assert('pressed arrow lights up', btnRight.classList.contains('pressed'));
  assert('first touch unlocks audio', gestures >= 1, `gestures=${gestures}`);

  // Sliding the thumb from ▶ to ◀ without lifting swaps direction smoothly
  const left = centreOf(btnLeft);
  pointer(dpad, 'pointermove', { id: 1, x: left.x, y: left.y });
  assert('sliding across the pad swaps to ◀ without lifting', engine.keys.left === true && engine.keys.right === false);
  assert('only the arrow under the thumb is highlighted', btnLeft.classList.contains('pressed') && btnRight.classList.contains('pressed') === false);

  // Sliding off the pad releases movement entirely
  pointer(dpad, 'pointermove', { id: 1, x: 2, y: 2 });
  assert('sliding off the pad stops movement', engine.keys.left === false && engine.keys.right === false && engine.keys.run === false);
  pointer(window, 'pointerup', { id: 1, x: 2, y: 2 }); // finger lifted off the pad

  // ▼ = down (secret pipes / climbing down vines)
  const down = centreOf(btnDown);
  pointer(dpad, 'pointerdown', { id: 5, x: down.x, y: down.y });
  assert('▼ presses Down (secret pipes)', engine.keys.down === true && engine.keys.run === false);
  pointer(dpad, 'pointerup', { id: 5, x: down.x, y: down.y });
  assert('releasing ▼ clears Down', engine.keys.down === false);

  // A second finger on the opposite arrow is honoured (both keys pressed)
  pointer(dpad, 'pointerdown', { id: 6, x: right.x, y: right.y });
  pointer(dpad, 'pointerdown', { id: 7, x: left.x, y: left.y });
  assert('a second finger on ◀ adds left (both held)', engine.keys.right === true && engine.keys.left === true);
  pointer(dpad, 'pointerup', { id: 7, x: left.x, y: left.y });
  assert('lifting the second finger leaves ▶ held', engine.keys.right === true && engine.keys.left === false);
  pointer(dpad, 'pointerup', { id: 6, x: right.x, y: right.y });
  assert('releasing ▶ clears movement', engine.keys.right === false && engine.keys.run === false);
}

// ------------------------------------------------------------------ ▲ / JUMP
{
  for (let i = 0; i < 30; i++) engine._step(STEP); // settle on the ground
  const wasGrounded = engine.player.grounded;
  const up = centreOf(btnUp);
  pointer(dpad, 'pointerdown', { id: 8, x: up.x, y: up.y });
  assert('▲ is registered as jump', engine.keys.jump === true && btnUp.classList.contains('pressed'));
  for (let i = 0; i < 4; i++) engine._step(STEP);
  assert(
    '▲ actually launches Mario',
    wasGrounded === true && engine.player.grounded === false && engine.player.vy > 0,
    `vy=${engine.player.vy.toFixed(1)}`
  );
  pointer(dpad, 'pointerup', { id: 8, x: up.x, y: up.y });
  assert('releasing ▲ stops the jump hold', engine.keys.jump === false && btnUp.classList.contains('pressed') === false);
  for (let i = 0; i < 90; i++) engine._step(STEP);
  assert('Mario lands again after the ▲ jump', engine.player.grounded === true);
}

// ------------------------------------------------------------------ JUMP button
{
  const wasGrounded = engine.player.grounded;
  pointer(jumpBtn, 'pointerdown', { id: 2 });
  assert('JUMP press is registered', engine.keys.jump === true && jumpBtn.classList.contains('pressed'));
  for (let i = 0; i < 4; i++) engine._step(STEP);
  assert(
    'JUMP actually launches Mario',
    wasGrounded === true && engine.player.grounded === false && engine.player.vy > 0,
    `vy=${engine.player.vy.toFixed(1)}`
  );
  pointer(jumpBtn, 'pointerup', { id: 2 });
  assert('releasing JUMP stops the hold', engine.keys.jump === false && jumpBtn.classList.contains('pressed') === false);
  for (let i = 0; i < 90; i++) engine._step(STEP);
  assert('Mario lands again after the touch jump', engine.player.grounded === true);
}

// ---------------------------------------- thumb jitter while holding a key
{
  const right = centreOf(btnRight);
  pointer(dpad, 'pointerdown', { id: 61, x: right.x, y: right.y });
  assert('holding ▶ moves right at brisk-walk speed (no sprint)', engine.keys.right === true && engine.keys.run === false && engine.touchSpeedScale > 1);
  // A few pixels of thumb drift toward the middle of the pad must not drop it
  for (let i = 1; i <= 5; i++) pointer(dpad, 'pointermove', { id: 61, x: right.x - i * 3, y: right.y - i * 2 });
  assert('thumb jitter keeps ▶ held (no flicker)', engine.keys.right === true && engine.touchSpeedScale > 1, `right=${engine.keys.right}`);
  // Sliding the thumb clearly onto ◀ still switches keys
  const left = centreOf(btnLeft);
  pointer(dpad, 'pointermove', { id: 61, x: left.x, y: left.y });
  assert('sliding onto ◀ switches keys', engine.keys.left === true && engine.keys.right === false);
  pointer(window, 'pointerup', { id: 61, x: left.x, y: left.y });
  assert('releasing after the slide clears everything', engine.keys.left === false && engine.keys.right === false);
  for (let i = 0; i < 30; i++) engine._step(STEP);
}

// ------------------------------------------------- jump latency (regression)
{
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  for (let i = 0; i < 40; i++) engine._step(STEP); // settle on the ground
  const up = centreOf(btnUp);

  // 1. JUMP starts the jump on the very press event — no waiting for a frame
  pointer(jumpBtn, 'pointerdown', { id: 51 });
  assert(
    'JUMP starts the jump instantly (same tick, no frame delay)',
    engine.player.vy > 10 && engine.player.grounded === false,
    `vy=${engine.player.vy.toFixed(1)}`
  );
  pointer(window, 'pointerup', { id: 51 });
  for (let i = 0; i < 100; i++) engine._step(STEP);

  // 2. ▲ behaves exactly the same
  pointer(dpad, 'pointerdown', { id: 52, x: up.x, y: up.y });
  assert(
    '▲ starts the jump instantly too',
    engine.player.vy > 10 && engine.player.grounded === false,
    `vy=${engine.player.vy.toFixed(1)}`
  );
  pointer(window, 'pointerup', { id: 52, x: up.x, y: up.y });
  for (let i = 0; i < 100; i++) engine._step(STEP);

  // 3. A press is never swallowed, even when keys.jump was left stuck "held"
  engine.keys.jump = true; // e.g. a release that never arrived
  engine.jumpBufferTimer = 0;
  pointer(jumpBtn, 'pointerdown', { id: 53 });
  assert(
    'a stuck jump key cannot swallow the next press',
    engine.player.vy > 10 && engine.player.grounded === false,
    `vy=${engine.player.vy.toFixed(1)}`
  );
  pointer(window, 'pointerup', { id: 53 });
  assert('that press also releases cleanly', engine.keys.jump === false);
  for (let i = 0; i < 100; i++) engine._step(STEP);

  // 4. iOS fires lostpointercapture right after pointerdown: it must NOT end the hold
  pointer(jumpBtn, 'pointerdown', { id: 54 });
  jumpBtn.dispatchEvent(new PointerEvent('lostpointercapture', { bubbles: true, pointerId: 54 }));
  assert(
    'lostpointercapture does not cut the jump hold short',
    engine.keys.jump === true && jumpBtn.classList.contains('pressed'),
    `jump=${engine.keys.jump} pressed=${jumpBtn.classList.contains('pressed')}`
  );
  pointer(window, 'pointerup', { id: 54 });
  assert('lifting the finger anywhere ends the hold', engine.keys.jump === false && jumpBtn.classList.contains('pressed') === false);
  for (let i = 0; i < 100; i++) engine._step(STEP);

  // 5. No dead spots: touching between the arrows still snaps to the closest one
  const padMid = centreOf(dpad);
  pointer(dpad, 'pointerdown', { id: 55, x: padMid.x, y: padMid.y });
  const anyDir = engine.keys.left || engine.keys.right || engine.keys.down || engine.keys.jump;
  assert('the arrow pad has no dead spots between the keys', anyDir === true);
  pointer(window, 'pointerup', { id: 55, x: padMid.x, y: padMid.y });
  assert('release clears every direction again', engine.keys.left === false && engine.keys.right === false && engine.keys.down === false && engine.keys.jump === false);
  for (let i = 0; i < 60; i++) engine._step(STEP);

  // 6. Tapping while running still jumps (jump + move together, one tick)
  const right = centreOf(btnRight);
  pointer(dpad, 'pointerdown', { id: 56, x: right.x, y: right.y });
  for (let i = 0; i < 10; i++) engine._step(STEP);
  pointer(jumpBtn, 'pointerdown', { id: 57 });
  assert(
    'a JUMP tap while holding ▶ jumps on the same tick',
    engine.player.vy > 10 && engine.keys.right === true,
    `vy=${engine.player.vy.toFixed(1)} right=${engine.keys.right}`
  );
  pointer(window, 'pointerup', { id: 57 });
  pointer(window, 'pointerup', { id: 56, x: right.x, y: right.y });
  for (let i = 0; i < 120; i++) engine._step(STEP);

  // 7. THE TABLET BUG: with one finger already down, mobile browsers can deliver
  //    the second finger's event with `target` = the FIRST finger's element.
  //    A JUMP press must therefore be recognised from coordinates, not target.
  const jc = centreOf(jumpBtn);
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  for (let i = 0; i < 40; i++) engine._step(STEP);
  pointer(dpad, 'pointerdown', { id: 58, x: right.x, y: right.y }); // finger 1: hold ▶
  pointer(btnRight, 'pointerdown', { id: 59, x: jc.x, y: jc.y }); // finger 2: target=▶, point=JUMP
  assert(
    'a retargeted second finger still jumps (coordinates beat event.target)',
    engine.player.vy > 10 && engine.keys.right === true,
    `vy=${engine.player.vy.toFixed(1)} right=${engine.keys.right}`
  );
  assert('the JUMP button shows its pressed state', jumpBtn.classList.contains('pressed'));
  pointer(window, 'pointerup', { id: 59, x: jc.x, y: jc.y });
  pointer(window, 'pointerup', { id: 58, x: right.x, y: right.y });
  for (let i = 0; i < 140; i++) engine._step(STEP);

  // 8. Same guarantee for the SHOOT button
  engine.bullets = 3;
  engine.throwCooldown = 0;
  const sc = centreOf(shootBtn);
  const before8 = engine.projectiles.length;
  pointer(dpad, 'pointerdown', { id: 60, x: right.x, y: right.y });
  pointer(btnRight, 'pointerdown', { id: 62, x: sc.x, y: sc.y }); // retargeted, but over SHOOT
  assert('a retargeted second finger still shoots', engine.projectiles.length === before8 + 1, `shots=${engine.projectiles.length - before8}`);
  pointer(window, 'pointerup', { id: 62, x: sc.x, y: sc.y });
  pointer(window, 'pointerup', { id: 60, x: right.x, y: right.y });
  for (let i = 0; i < 60; i++) engine._step(STEP);

  // 9. JUMP must not light up the ▲ arrow (each key shows only its own presses)
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  for (let i = 0; i < 40; i++) engine._step(STEP);
  pointer(jumpBtn, 'pointerdown', { id: 63, x: jc.x, y: jc.y });
  assert(
    'pressing JUMP lights JUMP only (never the ▲ arrow)',
    jumpBtn.classList.contains('pressed') === true && btnUp.classList.contains('pressed') === false,
    `jump=${jumpBtn.classList.contains('pressed')} up=${btnUp.classList.contains('pressed')}`
  );
  pointer(window, 'pointerup', { id: 63, x: jc.x, y: jc.y });
  for (let i = 0; i < 100; i++) engine._step(STEP);
  const upC = centreOf(btnUp);
  pointer(dpad, 'pointerdown', { id: 64, x: upC.x, y: upC.y });
  assert(
    'pressing ▲ lights ▲ only (never the JUMP button)',
    btnUp.classList.contains('pressed') === true && jumpBtn.classList.contains('pressed') === false,
    `jump=${jumpBtn.classList.contains('pressed')} up=${btnUp.classList.contains('pressed')}`
  );
  pointer(window, 'pointerup', { id: 64, x: upC.x, y: upC.y });
  for (let i = 0; i < 100; i++) engine._step(STEP);

  // 10. THE RUNNING-JUMP FAILURE: hold ▶ at sprint speed, tap JUMP → Mario must
  //     actually leave the ground (not just buffer) within a couple of frames.
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  for (let i = 0; i < 30; i++) engine._step(STEP);
  pointer(dpad, 'pointerdown', { id: 65, x: right.x, y: right.y });
  for (let i = 0; i < 30; i++) engine._step(STEP); // build up to full sprint
  const yBefore = engine.player.y;
  pointer(jumpBtn, 'pointerdown', { id: 66, x: jc.x, y: jc.y });
  assert('running jump: velocity applied on the press', engine.player.vy > 10, `vy=${engine.player.vy.toFixed(1)}`);
  let peak = engine.player.y;
  for (let i = 0; i < 24; i++) {
    engine._step(STEP);
    peak = Math.max(peak, engine.player.y);
  }
  assert(
    'running jump: Mario really leaves the ground while sprinting',
    peak > yBefore + 1.5 && engine.keys.right === true,
    `peak=${peak.toFixed(2)} right=${engine.keys.right}`
  );
  pointer(window, 'pointerup', { id: 66, x: jc.x, y: jc.y });
  pointer(window, 'pointerup', { id: 65, x: right.x, y: right.y });
  for (let i = 0; i < 120; i++) engine._step(STEP);

  // 11. A ground probe (not the stale grounded flag) decides the instant jump
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  for (let i = 0; i < 30; i++) engine._step(STEP);
  engine.player.grounded = false; // simulate a stale flag
  engine.coyoteTimer = 0;
  engine.player.vy = 0;
  engine.requestJump();
  assert('a stale grounded flag cannot swallow the jump', engine.player.vy > 10, `vy=${engine.player.vy.toFixed(1)}`);
  for (let i = 0; i < 120; i++) engine._step(STEP);

  // 12. Mouse / pen (desktop with ?touch=1) still works through pointer events
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  for (let i = 0; i < 40; i++) engine._step(STEP);
  mouse(jumpBtn, 'pointerdown', { id: 90 });
  assert('a mouse press on JUMP jumps too', engine.player.vy > 10, `vy=${engine.player.vy.toFixed(1)}`);
  mouse(window, 'pointerup', { id: 90 });
  for (let i = 0; i < 100; i++) engine._step(STEP);
}

// ------------------------------------------------------------------ SHOOT
{
  engine.bullets = 3;
  engine.throwCooldown = 0;
  const before = engine.projectiles.length;
  pointer(shootBtn, 'pointerdown', { id: 3 });
  assert(
    'SHOOT press fires a mushroom bullet',
    engine.projectiles.length === before + 1 && engine.bullets === 2,
    `bullets=${engine.bullets} shots=${engine.projectiles.length - before}`
  );
  assert('SHOOT shows pressed state', shootBtn.classList.contains('pressed'));
  pointer(shootBtn, 'pointerup', { id: 3 });
  assert('releasing SHOOT stops firing', shootBtn.classList.contains('pressed') === false);
  for (let i = 0; i < 30; i++) engine._step(STEP);
  assert('no bullets leak after releasing SHOOT', engine.bullets === 2, `bullets=${engine.bullets}`);
}

// ------------------------------------------------------------------ multi-touch
{
  engine.bullets = 3;
  engine.throwCooldown = 0;
  for (let i = 0; i < 40; i++) engine._step(STEP);
  const right = centreOf(btnRight);
  pointer(dpad, 'pointerdown', { id: 11, x: right.x, y: right.y }); // finger 1: run right
  pointer(jumpBtn, 'pointerdown', { id: 12 }); // finger 2: jump
  for (let i = 0; i < 6; i++) engine._step(STEP);
  assert(
    'running right and jumping work at the same time',
    engine.keys.right === true && engine.keys.jump === true && engine.player.grounded === false,
    `right=${engine.keys.right} jump=${engine.keys.jump} grounded=${engine.player.grounded}`
  );
  pointer(jumpBtn, 'pointerup', { id: 12 });
  assert('lifting the jump finger keeps the arrow held', engine.keys.right === true && engine.keys.jump === false);

  // ▲ + ▶ together: jump while running with two fingers on the pad itself
  const up = centreOf(btnUp);
  pointer(dpad, 'pointerdown', { id: 13, x: up.x, y: up.y });
  for (let i = 0; i < 4; i++) engine._step(STEP);
  assert(
    'holding ▶ and ▲ together runs and jumps',
    engine.keys.right === true && engine.keys.jump === true,
    `right=${engine.keys.right} jump=${engine.keys.jump}`
  );
  pointer(dpad, 'pointerup', { id: 13, x: up.x, y: up.y });
  assert('releasing ▲ keeps ▶ held', engine.keys.right === true && engine.keys.jump === false);
  pointer(dpad, 'pointerup', { id: 11, x: right.x, y: right.y });
  assert('lifting the arrow clears movement', engine.keys.right === false && engine.keys.run === false);
}

// ------------------------------------------------------------------ safety rails
{
  const right = centreOf(btnRight);
  pointer(dpad, 'pointerdown', { id: 21, x: right.x, y: right.y });
  pointer(jumpBtn, 'pointerdown', { id: 22 });
  engine._step(STEP);
  ui.setVisible(false); // pausing / opening a menu
  assert('hiding the pad releases every held input', engine.keys.right === false && engine.keys.jump === false && engine.keys.run === false);

  ui.setVisible(true);
  pointer(dpad, 'pointerdown', { id: 31, x: right.x, y: right.y });
  window.dispatchEvent(new Event('blur'));
  assert('window blur releases the arrows', engine.keys.right === false && engine.keys.run === false);

  // The browser ends those fingers when the pad hides / the window blurs
  for (const id of [21, 22, 31]) pointer(window, 'pointerup', { id });

  const ctx = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
  root.dispatchEvent(ctx);
  assert('long-press context menu is suppressed on the pad', ctx.defaultPrevented === true);
}

// ------------------- zero-churn HUD writes + no forced layout on input
{
  // 1. Cached text writers skip every repeat of the same value
  const cache = createHudCache();
  let textSets = 0;
  const textEl = {};
  Object.defineProperty(textEl, 'textContent', {
    set() {
      textSets++;
    },
    get() {
      return '';
    }
  });
  setTextCached(textEl, cache, 'time', '300');
  setTextCached(textEl, cache, 'time', '300');
  setTextCached(textEl, cache, 'time', '300');
  assert('unchanged HUD text is never re-written', textSets === 1, 'writes=' + textSets);
  setTextCached(textEl, cache, 'time', '299');
  assert('changed HUD text is written once', textSets === 2, 'writes=' + textSets);

  // 2. The hearts row (innerHTML) is rebuilt only when it changes
  let htmlSets = 0;
  const htmlEl = {};
  Object.defineProperty(htmlEl, 'innerHTML', {
    set() {
      htmlSets++;
    },
    get() {
      return '';
    }
  });
  for (let i = 0; i < 60; i++) setHtmlCached(htmlEl, cache, 'hearts', '♥♥♥♥♥');
  assert('repeating the hearts row 60x writes the DOM once', htmlSets === 1, 'writes=' + htmlSets);

  // 3. SVG sand geometry, progress width and visibility toggles are cached too
  let attrSets = 0;
  const attrEl = { setAttribute: () => attrSets++ };
  for (let i = 0; i < 60; i++) setAttrCached(attrEl, cache, 'sand', 'points', '1,2 3,4');
  assert('unchanged SVG sand geometry is written once', attrSets === 1, 'writes=' + attrSets);

  let styleSets = 0;
  const styleEl = {
    style: {
      set width(v) {
        styleSets++;
      }
    }
  };
  for (let i = 0; i < 60; i++) setStyleCached(styleEl, cache, 'lpFill', 'width', '42%');
  assert('unchanged progress-bar width is written once', styleSets === 1, 'writes=' + styleSets);

  let classSets = 0;
  const classEl = { classList: { toggle: () => classSets++ } };
  for (let i = 0; i < 60; i++) setClassCached(classEl, cache, 'invVis', 'hidden', true);
  assert('unchanged HUD visibility is written once', classSets === 1, 'writes=' + classSets);

  // 4. The input path must not read layout (elementFromPoint / getBoundingClientRect)
  ui.setVisible(true);
  const warm = centreOf(btnRight);
  const jumpCentre = centreOf(jumpBtn);
  pointer(dpad, 'pointerdown', { id: 70, x: warm.x, y: warm.y }); // warms the cached rects
  pointer(window, 'pointerup', { id: 70, x: warm.x, y: warm.y });

  let layoutReads = 0;
  const realEfp = document.elementFromPoint.bind(document);
  const realRect = Element.prototype.getBoundingClientRect;
  document.elementFromPoint = function (...args) {
    layoutReads++;
    return realEfp(...args);
  };
  Element.prototype.getBoundingClientRect = function () {
    layoutReads++;
    return realRect.call(this);
  };
  pointer(dpad, 'pointerdown', { id: 71, x: warm.x, y: warm.y });
  pointer(dpad, 'pointermove', { id: 71, x: warm.x - 4, y: warm.y + 2 });
  pointer(window, 'pointerup', { id: 71, x: warm.x, y: warm.y });
  pointer(jumpBtn, 'pointerdown', { id: 72, x: jumpCentre.x, y: jumpCentre.y });
  pointer(window, 'pointerup', { id: 72, x: jumpCentre.x, y: jumpCentre.y });
  document.elementFromPoint = realEfp;
  Element.prototype.getBoundingClientRect = realRect;
  assert('pressing keys performs zero layout reads (no forced reflow)', layoutReads === 0, 'reads=' + layoutReads);
  for (let i = 0; i < 60; i++) engine._step(STEP);
}

// ------------------------- the puddle-jump failure, end to end (1-1 water pit)
{
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  engine.enemies.length = 0;
  engine.player.x = 47;
  engine.player.y = 0;
  engine.player.vx = 0;
  engine.player.vy = 0;
  engine.player.grounded = true;
  for (let i = 0; i < 20; i++) engine._step(STEP);

  const rc = centreOf(btnRight);
  const jc = centreOf(jumpBtn);
  pointer(dpad, 'pointerdown', { id: 80, x: rc.x, y: rc.y }); // hold ▶
  let guard = 0;
  while (engine.player.x < 50.4 && guard++ < 240) engine._step(STEP); // run to the pit lip (52)

  pointer(jumpBtn, 'pointerdown', { id: 81, x: jc.x, y: jc.y }); // tap JUMP
  assert('pit jump: lift-off is instant on the press', engine.player.vy > 10, `vy=${engine.player.vy.toFixed(1)}`);

  let crossed = false;
  for (let i = 0; i < 120; i++) {
    engine._step(STEP);
    if (engine.player.x > 56.4 && engine.player.grounded && engine.player.y >= -0.05) {
      crossed = true;
      break;
    }
  }
  pointer(window, 'pointerup', { id: 81, x: jc.x, y: jc.y });
  pointer(window, 'pointerup', { id: 80, x: rc.x, y: rc.y });
  assert(
    'pit jump: holding ▶ + tapping JUMP clears the water pit (never falls in)',
    crossed === true && engine.player.inWater === false,
    `x=${engine.player.x.toFixed(1)} y=${engine.player.y.toFixed(2)} inWater=${engine.player.inWater}`
  );
  for (let i = 0; i < 60; i++) engine._step(STEP);
}

// ----------------------------------------------- layout: arrows right, actions left
{
  const d = centreOf(dpad);
  const j = centreOf(jumpBtn);
  const s = centreOf(shootBtn);
  assert(
    'arrows sit on the RIGHT and JUMP/SHOOT on the LEFT',
    d.x > j.x && d.x > s.x && s.x < j.x,
    `dpad=${Math.round(d.x)} jump=${Math.round(j.x)} shoot=${Math.round(s.x)}`
  );
}

// ------------------------------- a finger whose touchstart never arrived
{
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  for (let i = 0; i < 30; i++) engine._step(STEP);

  const rc = centreOf(btnRight);
  const jc = centreOf(jumpBtn);
  pointer(dpad, 'pointerdown', { id: 91, x: rc.x, y: rc.y }); // finger A on ▶
  for (let i = 0; i < 20; i++) engine._step(STEP);

  // Finger B lands on JUMP but its touchstart never reaches us (browser quirk).
  // Finger A jitters -> its touchmove carries the full `touches` list, so B is
  // discovered and the jump fires on that very event.
  const moveA = new Touch({
    identifier: 91,
    target: dpad,
    clientX: rc.x - 2,
    clientY: rc.y + 1,
    pageX: rc.x - 2,
    pageY: rc.y + 1
  });
  const fingerB = new Touch({
    identifier: 92,
    target: jumpBtn,
    clientX: jc.x,
    clientY: jc.y,
    pageX: jc.x,
    pageY: jc.y
  });
  activeTouches.set(92, fingerB);
  dpad.dispatchEvent(
    new TouchEvent('touchmove', {
      bubbles: true,
      cancelable: true,
      touches: [moveA, fingerB],
      targetTouches: [moveA],
      changedTouches: [moveA]
    })
  );
  assert('a finger whose touchstart was lost is still picked up', engine.player.vy > 10, `vy=${engine.player.vy.toFixed(1)}`);
  assert('and the running arrow keeps working', engine.keys.right === true);
  pointer(window, 'pointerup', { id: 92, x: jc.x, y: jc.y });
  pointer(window, 'pointerup', { id: 91, x: rc.x, y: rc.y });
  for (let i = 0; i < 120; i++) engine._step(STEP);

  // Holding JUMP must not re-fire the impulse every frame (no rocket jumps)
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  for (let i = 0; i < 30; i++) engine._step(STEP);
  pointer(jumpBtn, 'pointerdown', { id: 93, x: jc.x, y: jc.y });
  const v1 = engine.player.vy;
  for (let i = 0; i < 12; i++) engine._step(STEP);
  const v2 = engine.player.vy;
  assert('holding JUMP fires exactly one impulse', v1 > 10 && v2 < v1, `v1=${v1.toFixed(1)} v2=${v2.toFixed(1)}`);
  pointer(window, 'pointerup', { id: 93, x: jc.x, y: jc.y });
  for (let i = 0; i < 120; i++) engine._step(STEP);
}

// ------------------------------------------------------------ viewport lock
{
  const unlock = lockViewport(window, document);

  const g = new Event('gesturestart', { bubbles: true, cancelable: true });
  document.dispatchEvent(g);
  assert('Safari pinch gesture is blocked (gesturestart)', g.defaultPrevented === true);

  const move = new Event('touchmove', { bubbles: true, cancelable: true });
  Object.defineProperty(move, 'touches', { value: [{}, {}] });
  document.dispatchEvent(move);
  assert('two-finger drags cannot zoom the page', move.defaultPrevented === true);

  const single = new Event('touchmove', { bubbles: true, cancelable: true });
  Object.defineProperty(single, 'touches', { value: [{}] });
  document.dispatchEvent(single);
  assert('one-finger drags are left alone', single.defaultPrevented === false, 'touches=' + JSON.stringify([...activeTouches.keys()]) + ' keys=' + JSON.stringify(engine.keys));

  const dbl = new MouseEvent('dblclick', { bubbles: true, cancelable: true });
  document.dispatchEvent(dbl);
  assert('double-tap zoom is blocked', dbl.defaultPrevented === true);

  const wheel = new WheelEvent('wheel', { bubbles: true, cancelable: true, ctrlKey: true });
  window.dispatchEvent(wheel);
  assert('trackpad pinch (ctrl + wheel) is blocked', wheel.defaultPrevented === true);

  const plainWheel = new WheelEvent('wheel', { bubbles: true, cancelable: true, ctrlKey: false });
  window.dispatchEvent(plainWheel);
  assert('ordinary wheel scrolling is not blocked', plainWheel.defaultPrevented === false);

  unlock();
  const after = new Event('gesturestart', { bubbles: true, cancelable: true });
  document.dispatchEvent(after);
  assert('unlock() removes every guard', after.defaultPrevented === false);
}

// -------------------------------------------- hybrid-device fallback (first touch)
{
  window.dispatchEvent(new Event('touchstart'));
  window.dispatchEvent(new Event('touchstart'));
  assert('first real touch flips the pad on (hybrid devices)', touchDeviceHits === 1, `hits=${touchDeviceHits}`);
}

// ------------------------------------------------------------------ smoke session
{
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  ui.setVisible(true);
  const startX = engine.player.x;
  const right = centreOf(btnRight);
  pointer(dpad, 'pointerdown', { id: 41, x: right.x, y: right.y });
  for (let i = 0; i < 70; i++) engine._step(STEP);
  const moved = engine.player.x - startX;
  pointer(dpad, 'pointerup', { id: 41, x: right.x, y: right.y });
  assert('holding ▶ walks Mario across the level', moved > 4, `dx=${moved.toFixed(2)}`);
  for (let i = 0; i < 20; i++) engine._step(STEP);
  assert('releasing ▶ stops Mario promptly', Math.abs(engine.player.vx) < 1.5, `vx=${engine.player.vx.toFixed(2)}`);
}

const resultsEl = document.getElementById('results');
resultsEl.textContent = out.join('\n') + `\n\n${failed === 0 ? 'ALL PASS' : failed + ' FAILED'} (${out.length} assertions)`;
document.title = failed === 0 ? 'ALLPASS' : 'HASFAIL';
