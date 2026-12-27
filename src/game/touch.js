/**
 * On-screen controls for tablets / phones: a 4-way arrow pad (▲ ▼ ◀ ▶) plus
 * JUMP and SHOOT.
 *
 * Jump latency matters, so:
 *  - a press fires `engine.requestJump()` on the very same event (no waiting for
 *    a state change, no pointer-capture round trip),
 *  - pointers are tracked by id on `window`, so sliding off a button never cuts
 *    the hold short and a missed `lostpointercapture` can never wedge a key,
 *  - the arrow pad snaps to the nearest arrow, so ▲ is easy to hit.
 *
 * Kept as its own module so the DOM wiring can be unit-tested with synthetic
 * pointer events (see tests/touch-test.html).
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
  const handleTouchStart = () => {
    if (touchSeen) return;
    touchSeen = true;
    if (onTouchDevice) onTouchDevice();
  };
  window.addEventListener('touchstart', handleTouchStart, { passive: true });

  // ------------------------------------------------------------------ pointers
  // pointerId -> { kind: 'pad', dir } | { kind: 'jump' } | { kind: 'shoot' }
  const pointers = new Map();
  let jumpWasHeld = false;
  let shootTimer = null;

  const stopShooting = () => {
    if (shootTimer) {
      clearInterval(shootTimer);
      shootTimer = null;
    }
  };

  /**
   * Arrow geometry is cached instead of calling getBoundingClientRect()/
   * elementFromPoint() on every touch: those force a synchronous style+layout
   * flush, which is a classic source of input delay (the HUD is animating at
   * the same time). The pad never moves while playing; we only re-measure when
   * it is shown, resized or rotated.
   */
  let padRect = null;
  let arrowRects = null;
  const measure = () => {
    if (!dpad) return;
    padRect = dpad.getBoundingClientRect();
    arrowRects = arrows.map((b) => {
      const r = b.getBoundingClientRect();
      return {
        dir: b.dataset.dir,
        cx: r.left + r.width / 2,
        cy: r.top + r.height / 2,
        l: r.left,
        t: r.top,
        r: r.right,
        b: r.bottom
      };
    });
  };

  /**
   * Which arrow is under a point. A fresh press snaps to the closest arrow; a
   * held finger only switches when it really lands on another key, so thumb
   * jitter while running can never drop ▶ or turn it into ▲.
   */
  const dirAtPoint = (clientX, clientY, fallbackTarget, currentDir = null) => {
    // Fast path: the event target already tells us the arrow (no geometry at all)
    const btn = fallbackTarget && fallbackTarget.closest ? fallbackTarget.closest('.dpad-btn') : null;
    if (btn && btn.dataset.dir && !currentDir) return btn.dataset.dir;
    if (!dpad) return null;
    if (!arrowRects) measure();
    const r = padRect;
    const slop = 26;
    if (clientX < r.left - slop || clientX > r.right + slop || clientY < r.top - slop || clientY > r.bottom + slop) {
      return null;
    }
    let best = null;
    let bestD = Infinity;
    for (const a of arrowRects) {
      const d = Math.hypot(clientX - a.cx, clientY - a.cy);
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    if (!best) return null;
    if (!currentDir || best.dir === currentDir) return best.dir;
    // Hysteresis: keep the held key unless the finger is genuinely over another one
    const m = 10;
    if (clientX >= best.l - m && clientX <= best.r + m && clientY >= best.t - m && clientY <= best.b + m) {
      return best.dir;
    }
    return currentDir;
  };

  window.addEventListener('resize', () => {
    arrowRects = null;
  });
  window.addEventListener('orientationchange', () => {
    arrowRects = null;
  });

  /** Mirrors the current pointer state onto the engine + button highlights. */
  const syncAll = () => {
    const dirs = new Set();
    let jumping = false;
    for (const p of pointers.values()) {
      if (p.kind === 'jump') jumping = true;
      else if (p.kind === 'pad' && p.dir === 'up') jumping = true;
      else if (p.kind === 'pad' && p.dir) dirs.add(p.dir);
    }
    engine.setTouchDirection('left', dirs.has('left'));
    engine.setTouchDirection('right', dirs.has('right'));
    engine.setTouchDirection('down', dirs.has('down'));
    for (const btn of arrows) {
      btn.classList.toggle('pressed', btn.dataset.dir === 'up' ? jumping : dirs.has(btn.dataset.dir));
    }
    if (jumpBtn) jumpBtn.classList.toggle('pressed', jumping);
    if (jumpWasHeld !== jumping) {
      jumpWasHeld = jumping;
      if (jumping === false) engine.setTouchInput('jump', false);
    }
  };

  const pressShoot = (id) => {
    pointers.set(id, { kind: 'shoot' });
    if (shootBtn) shootBtn.classList.add('pressed');
    engine.throwBullet();
    stopShooting();
    shootTimer = setInterval(() => engine.throwBullet(), 140);
  };

  /** A fresh pointer went down (on a button, an arrow, or anywhere on the pad). */
  const down = (id, x, y, target) => {
    const el = target && target.closest ? target : null;
    if (jumpBtn && el && (el === jumpBtn || jumpBtn.contains(el))) {
      pointers.set(id, { kind: 'jump' });
      engine.requestJump(); // instant: the jump starts on this very event
      syncAll();
      return;
    }
    if (shootBtn && el && (el === shootBtn || shootBtn.contains(el))) {
      pressShoot(id);
      return;
    }
    const dir = dirAtPoint(x, y, target);
    if (!dir) return;
    pointers.set(id, { kind: 'pad', dir });
    if (dir === 'up') engine.requestJump(); // ▲ is the jump key → same instant jump
    syncAll();
  };

  /** A held pointer moved: only pad pointers care (slide between arrows). */
  const moved = (id, x, y) => {
    const cur = pointers.get(id);
    if (!cur || cur.kind !== 'pad') return;
    const dir = dirAtPoint(x, y, null, cur.dir);
    if (dir === cur.dir) return;
    if (!dir) {
      // Slid off the pad: nothing stays pressed, but the finger is still tracked
      pointers.set(id, { kind: 'pad', dir: null });
      syncAll();
      return;
    }
    pointers.set(id, { kind: 'pad', dir });
    if (dir === 'up') engine.requestJump();
    syncAll();
  };

  const up = (id) => {
    const cur = pointers.get(id);
    if (!cur) return;
    pointers.delete(id);
    if (cur.kind === 'shoot') {
      stopShooting();
      if (shootBtn) shootBtn.classList.remove('pressed');
    }
    syncAll();
  };

  // ------------------------------------------------------------------ wiring
  // Pointer events where available; touch events as a fallback for old Safari.
  if (typeof window.PointerEvent === 'function') {
    root.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      notify();
      down(e.pointerId, e.clientX, e.clientY, e.target);
    });
    root.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) return;
      e.preventDefault();
      moved(e.pointerId, e.clientX, e.clientY);
    });
    // Released on window (capture) so a finger lifted anywhere still ends the press.
    // Note: `lostpointercapture` is intentionally NOT used — iOS fires it right
    // after pointerdown, which used to cut every tap-jump to a single frame.
    window.addEventListener('pointerup', (e) => up(e.pointerId), true);
    window.addEventListener('pointercancel', (e) => up(e.pointerId), true);
  } else {
    root.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        notify();
        for (const t of e.changedTouches) down(t.identifier, t.clientX, t.clientY, t.target);
      },
      { passive: false }
    );
    root.addEventListener(
      'touchmove',
      (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) {
          if (pointers.has(t.identifier)) moved(t.identifier, t.clientX, t.clientY);
        }
      },
      { passive: false }
    );
    const endTouches = (e) => {
      for (const t of e.changedTouches) up(t.identifier);
    };
    root.addEventListener('touchend', endTouches);
    root.addEventListener('touchcancel', endTouches);
  }

  // Block long-press menus / text selection on the overlay
  const block = (e) => e.preventDefault();
  root.addEventListener('contextmenu', block);
  root.addEventListener('selectstart', block);

  /** Release every input (window blur, pause, overlay change). */
  const releaseAll = () => {
    pointers.clear();
    jumpWasHeld = false;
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
    arrowRects = null; // re-measure on next press (layout may have changed)
    if (!visible) releaseAll();
  };

  return { root, releaseAll, setVisible };
}

