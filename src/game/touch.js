/**
 * On-screen controls for tablets / phones: a 4-way arrow pad (▲ ▼ ◀ ▶) plus
 * JUMP and SHOOT.
 *
 * Input model (chosen after chasing missed jumps on tablets):
 *
 *  1. **State, not transitions.** Every finger is tracked in one map and the
 *     whole control state is re-derived from it — after every touch event *and*
 *     once per animation frame. A dropped/retargeted event can therefore never
 *     leave the pad out of sync: the next event or frame corrects it.
 *  2. **`event.touches` reconciliation.** `touches` lists *all* active fingers
 *     (changedTouches only the ones that moved), so a finger whose `touchstart`
 *     never reached us is still discovered on the very next event from any
 *     other finger.
 *  3. **Coordinates decide the control**, never `event.target` (browsers may
 *     retarget a second finger's event to the first finger's element).
 *  4. **Jump fires on the press itself** (`engine.requestJump()`), once per
 *     finger press, with no waiting for a release or a frame.
 *  5. Listeners sit on `window` in the capture phase so retargeting cannot hide
 *     events from us; geometry is cached so the input path never forces layout.
 */

/** True when the device should show the touch overlay instead of key hints. */
export function detectTouchDevice(env = window) {
  const mq = (q) => (typeof env.matchMedia === 'function' ? !!env.matchMedia(q).matches : false);
  const nav = env.navigator || {};
  return mq('(pointer: coarse)') || mq('(hover: none)') || (nav.maxTouchPoints || 0) > 0;
}

export function setupTouchControls(
  engine,
  { root = document.getElementById('touch-controls'), onFirstInput = null, onTouchDevice = null } = {}
) {
  if (!root) return null;

  const dpad = root.querySelector('#dpad');
  const arrows = Array.from(root.querySelectorAll('.dpad-btn'));
  const jumpBtn = root.querySelector('#touch-jump-btn');
  const shootBtn = root.querySelector('#touch-shoot-btn');
  const notify = () => {
    if (onFirstInput) onFirstInput();
  };

  // Fallback for hybrid devices whose media queries claim "desktop":
  // the first real touch anywhere is proof enough to switch the pad on.
  let touchSeen = false;
  window.addEventListener(
    'touchstart',
    () => {
      if (touchSeen) return;
      touchSeen = true;
      if (onTouchDevice) onTouchDevice();
    },
    { passive: true }
  );

  // ------------------------------------------------------- cached geometry
  let padRect = null;
  let arrowRects = null;
  let jumpRect = null;
  let shootRect = null;

  const measure = () => {
    padRect = dpad ? dpad.getBoundingClientRect() : null;
    arrowRects = arrows.map((b) => {
      const r = b.getBoundingClientRect();
      return { dir: b.dataset.dir, cx: r.left + r.width / 2, cy: r.top + r.height / 2, l: r.left, t: r.top, r: r.right, b: r.bottom };
    });
    jumpRect = jumpBtn ? jumpBtn.getBoundingClientRect() : null;
    shootRect = shootBtn ? shootBtn.getBoundingClientRect() : null;
  };

  const invalidate = () => {
    padRect = null;
    arrowRects = null;
    jumpRect = null;
    shootRect = null;
  };

  window.addEventListener('resize', invalidate);
  window.addEventListener('orientationchange', invalidate);
  window.addEventListener('scroll', invalidate, true);
  document.addEventListener('visibilitychange', invalidate);

  const inBox = (r, x, y, slack) =>
    !!r && x >= r.left - slack && x <= r.right + slack && y >= r.top - slack && y <= r.bottom + slack;

  const dirAtPoint = (x, y, currentDir = null) => {
    if (!padRect) measure();
    if (!padRect) return null;
    const slack = 26;
    if (x < padRect.left - slack || x > padRect.right + slack || y < padRect.top - slack || y > padRect.bottom + slack) {
      return null;
    }
    let best = null;
    let bestD = Infinity;
    for (const a of arrowRects) {
      const d = Math.hypot(x - a.cx, y - a.cy);
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    if (!best) return null;
    if (!currentDir || best.dir === currentDir) return best.dir;
    const m = 10; // hysteresis: ignore thumb jitter between keys
    if (x >= best.l - m && x <= best.r + m && y >= best.t - m && y <= best.b + m) return best.dir;
    return currentDir;
  };

  /** Which control is under a screen point (pure geometry). */
  const hitRole = (x, y, currentDir = null) => {
    if (!jumpRect) measure();
    if (inBox(jumpRect, x, y, 16)) return { kind: 'jump' };
    if (inBox(shootRect, x, y, 16)) return { kind: 'shoot' };
    const dir = dirAtPoint(x, y, currentDir);
    if (dir) return { kind: 'pad', dir };
    return null;
  };

  // ------------------------------------------------------------------ state
  // id (touch identifier, or "p<pointerId>" for mouse/pen) -> finger record
  const fingers = new Map();
  let jumpWasHeld = false;
  let shootActive = false;
  let shootTimer = null;

  const stopShooting = () => {
    if (shootTimer) {
      clearInterval(shootTimer);
      shootTimer = null;
    }
  };

  /**
   * Rebuilds the tracked fingers from a touch event. Uses `event.touches`
   * (every finger currently down) so a finger whose own touchstart was dropped
   * or retargeted is still picked up on the next event of any other finger.
   */
  const trackTouches = (e) => {
    const live = new Set();
    for (const t of e.touches || []) live.add(t.identifier);
    for (const t of e.changedTouches || []) {
      if (e.type === 'touchend' || e.type === 'touchcancel') live.delete(t.identifier);
      else live.add(t.identifier);
    }
    for (const id of [...fingers.keys()]) {
      if (!live.has(id)) fingers.delete(id);
    }
    const all = [...(e.touches || []), ...(e.changedTouches || [])];
    for (const t of all) {
      if (!live.has(t.identifier)) continue;
      let f = fingers.get(t.identifier);
      if (!f) {
        f = { id: t.identifier, x: t.clientX, y: t.clientY, dir: null, jumpFired: false };
        fingers.set(t.identifier, f);
      } else {
        f.x = t.clientX;
        f.y = t.clientY;
      }
    }
  };

  /** Derives the whole control state from the tracked fingers (idempotent). */
  const evaluate = () => {
    const dirs = new Set();
    let jumpButtonDown = false;
    let upArrowDown = false;
    let shootDown = false;

    for (const f of fingers.values()) {
      const hit = hitRole(f.x, f.y, f.dir);
      if (!hit) {
        f.dir = null;
        f.jumpFired = false;
        continue;
      }
      if (hit.kind === 'jump') {
        jumpButtonDown = true;
        if (!f.jumpFired) {
          f.jumpFired = true;
          engine.requestJump(); // instant, once per press
        }
      } else if (hit.kind === 'pad' && hit.dir === 'up') {
        upArrowDown = true;
        if (!f.jumpFired) {
          f.jumpFired = true;
          engine.requestJump();
        }
      } else {
        f.jumpFired = false;
        if (hit.kind === 'shoot') shootDown = true;
        else if (hit.dir) dirs.add(hit.dir);
      }
      f.dir = hit.kind === 'pad' ? hit.dir : null;
    }

    engine.setTouchDirection('left', dirs.has('left'));
    engine.setTouchDirection('right', dirs.has('right'));
    engine.setTouchDirection('down', dirs.has('down'));

    for (const b of arrows) {
      b.classList.toggle('pressed', b.dataset.dir === 'up' ? upArrowDown : dirs.has(b.dataset.dir));
    }
    if (jumpBtn) jumpBtn.classList.toggle('pressed', jumpButtonDown);
    if (shootBtn) shootBtn.classList.toggle('pressed', shootDown);

    const jumping = jumpButtonDown || upArrowDown;
    if (jumpWasHeld !== jumping) {
      jumpWasHeld = jumping;
      if (jumping === false) engine.setTouchInput('jump', false);
    }

    if (shootDown !== shootActive) {
      shootActive = shootDown;
      if (shootDown) {
        engine.throwBullet();
        stopShooting();
        shootTimer = setInterval(() => engine.throwBullet(), 140);
      } else {
        stopShooting();
      }
    }
  };

  // ------------------------------------------------------------------ wiring
  const padOpen = () => root.classList.contains('hidden') === false;

  /** Any finger touching down on the pad buttons/arrows? */
  const isOurs = (e) => {
    for (const t of e.changedTouches || []) {
      if (hitRole(t.clientX, t.clientY)) return true;
    }
    return false;
  };

  const onTouch = (e) => {
    if (!padOpen() && fingers.size === 0) return; // overlay closed: let the UI work
    if (e.type === 'touchstart') {
      if (!isOurs(e)) return; // a tap somewhere else on screen
      notify();
    } else {
      // Only handle events that involve one of OUR tracked fingers (a move of
      // another finger still carries the full touch list, so it can reveal a
      // finger whose touchstart we missed).
      let ours = false;
      for (const t of e.changedTouches || []) {
        if (fingers.has(t.identifier)) {
          ours = true;
          break;
        }
      }
      if (!ours) return;
    }
    if (e.cancelable) e.preventDefault();
    trackTouches(e);
    evaluate();
  };

  window.addEventListener('touchstart', onTouch, { capture: true, passive: false });
  window.addEventListener('touchmove', onTouch, { capture: true, passive: false });
  window.addEventListener('touchend', onTouch, { capture: true, passive: false });
  window.addEventListener('touchcancel', onTouch, { capture: true, passive: false });

  // Mouse / pen (desktop with ?touch=1, or a stylus on a tablet)
  if (typeof window.PointerEvent === 'function') {
    const pid = (e) => `p${e.pointerId}`;
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType === 'touch') return; // fingers come through touch events
        if (!padOpen()) return;
        const hit = hitRole(e.clientX, e.clientY);
        if (!hit) return;
        e.preventDefault();
        notify();
        fingers.set(pid(e), { id: pid(e), x: e.clientX, y: e.clientY, dir: null, jumpFired: false });
        evaluate();
      },
      true
    );
    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType === 'touch') return;
        const f = fingers.get(pid(e));
        if (!f) return;
        e.preventDefault();
        f.x = e.clientX;
        f.y = e.clientY;
        evaluate();
      },
      true
    );
    const endPointer = (e) => {
      if (e.pointerType === 'touch') return;
      if (!fingers.delete(pid(e))) return;
      evaluate();
    };
    window.addEventListener('pointerup', endPointer, true);
    window.addEventListener('pointercancel', endPointer, true);
  }

  // Self-healing safety net: re-derive the state every frame while any finger is
  // down, so a lost event can never leave an arrow or the jump key stuck.
  let rafId = 0;
  const tick = () => {
    rafId = requestAnimationFrame(tick);
    if (fingers.size) evaluate();
  };
  rafId = requestAnimationFrame(tick);

  // Block long-press menus / text selection on the overlay
  const block = (e) => e.preventDefault();
  root.addEventListener('contextmenu', block);
  root.addEventListener('selectstart', block);

  /** Release every input (window blur, pause, overlay change). */
  const releaseAll = () => {
    fingers.clear();
    jumpWasHeld = false;
    shootActive = false;
    stopShooting();
    if (jumpBtn) jumpBtn.classList.remove('pressed');
    if (shootBtn) shootBtn.classList.remove('pressed');
    for (const btn of arrows) btn.classList.remove('pressed');
    engine.setTouchDirection('left', false);
    engine.setTouchDirection('right', false);
    engine.setTouchDirection('down', false);
    engine.setTouchInput('jump', false);
    engine.jumpBufferTimer = 0; // nothing queued from a hidden pad
  };
  window.addEventListener('blur', releaseAll);

  const setVisible = (visible) => {
    root.classList.toggle('hidden', !visible);
    invalidate(); // re-measure on the next press (layout may have changed)
    if (!visible) releaseAll();
  };

  const dispose = () => {
    if (rafId) cancelAnimationFrame(rafId);
    releaseAll();
  };

  return { root, releaseAll, setVisible, dispose, hitRole, evaluate };
}


