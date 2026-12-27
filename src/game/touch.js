/**
 * On-screen controls for tablets / phones: a 4-way arrow pad (▲ ▼ ◀ ▶) plus
 * JUMP and SHOOT.
 *
 * Hard-won rules for multi-touch game input:
 *
 *  1. Fingers are handled with **touch events** (`touchstart` / `touchmove` /
 *     `touchend`), which always report every finger through `changedTouches`
 *     with a stable `identifier`. Pointer events are only used for mouse / pen.
 *  2. Which control was hit is decided from the touch **coordinates** against
 *     cached button boxes — never from `event.target`. When one finger is
 *     already down, mobile browsers can retarget a second finger's event to the
 *     first finger's element, which made a JUMP press while holding ▶ look like
 *     another ▶ press (Mario ran forward and never jumped).
 *  3. A jump press calls `engine.requestJump()` immediately inside the event —
 *     no waiting for a release, a frame, or a state change.
 *  4. Geometry is measured once (on show / resize / rotate) so the input path
 *     never forces a layout flush.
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

  // ------------------------------------------------------------------ state
  // id (touch identifier / pointerId) -> { kind: 'pad', dir } | { kind: 'jump' } | { kind: 'shoot' }
  const pointers = new Map();
  let jumpWasHeld = false;
  let shootTimer = null;

  const stopShooting = () => {
    if (shootTimer) {
      clearInterval(shootTimer);
      shootTimer = null;
    }
  };

  // ------------------------------------------------------- cached geometry
  let padRect = null;
  let arrowRects = null;
  let jumpRect = null;
  let shootRect = null;

  const measure = () => {
    padRect = dpad ? dpad.getBoundingClientRect() : null;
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
  // Mobile browsers shift the layout when the URL bar slides away
  window.addEventListener('scroll', invalidate, true);
  document.addEventListener('visibilitychange', invalidate);

  const inBox = (r, x, y, slack) =>
    !!r && x >= r.left - slack && x <= r.right + slack && y >= r.top - slack && y <= r.bottom + slack;

  /**
   * Arrow under a point. A fresh press snaps to the closest arrow; a held
   * finger only switches when it genuinely lands on another key, so thumb
   * jitter while running can never drop ▶ or turn it into ▲.
   */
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
    const m = 10; // hysteresis margin
    if (x >= best.l - m && x <= best.r + m && y >= best.t - m && y <= best.b + m) return best.dir;
    return currentDir;
  };

  /** Which control is under a screen point (pure geometry, never `event.target`). */
  const hitRole = (x, y) => {
    if (!jumpRect) measure();
    if (inBox(jumpRect, x, y, 16)) return { kind: 'jump' };
    if (inBox(shootRect, x, y, 16)) return { kind: 'shoot' };
    const dir = dirAtPoint(x, y, null);
    if (dir) return { kind: 'pad', dir };
    return null;
  };

  // ------------------------------------------------------------- transitions
  /** Mirrors the current pointer state onto the engine + button highlights. */
  const syncAll = () => {
    const dirs = new Set();
    let upArrowDown = false;
    let jumpButtonDown = false;
    for (const p of pointers.values()) {
      if (p.kind === 'jump') jumpButtonDown = true;
      else if (p.kind === 'pad' && p.dir === 'up') upArrowDown = true;
      else if (p.kind === 'pad' && p.dir) dirs.add(p.dir);
    }
    engine.setTouchDirection('left', dirs.has('left'));
    engine.setTouchDirection('right', dirs.has('right'));
    engine.setTouchDirection('down', dirs.has('down'));
    // Each control lights up only for its own finger: JUMP never flashes ▲
    for (const btn of arrows) {
      btn.classList.toggle('pressed', btn.dataset.dir === 'up' ? upArrowDown : dirs.has(btn.dataset.dir));
    }
    if (jumpBtn) jumpBtn.classList.toggle('pressed', jumpButtonDown);
    const jumping = jumpButtonDown || upArrowDown;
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

  /** A fresh finger went down somewhere on the overlay. */
  const down = (id, x, y, target) => {
    let hit = hitRole(x, y);
    if (!hit && target && target.closest) {
      // Geometry fallback only — the target is consulted last, never first,
      // because browsers may retarget a second finger's event.
      if (jumpBtn && target.closest('#touch-jump-btn')) hit = { kind: 'jump' };
      else if (shootBtn && target.closest('#touch-shoot-btn')) hit = { kind: 'shoot' };
      else {
        const b = target.closest('.dpad-btn');
        if (b && b.dataset.dir) hit = { kind: 'pad', dir: b.dataset.dir };
      }
    }
    if (!hit) return;
    if (hit.kind === 'jump') {
      // Jump on the press itself — never waits for a release or a frame
      pointers.set(id, { kind: 'jump' });
      engine.requestJump();
      syncAll();
      return;
    }
    if (hit.kind === 'shoot') {
      pressShoot(id);
      return;
    }
    pointers.set(id, { kind: 'pad', dir: hit.dir });
    if (hit.dir === 'up') engine.requestJump(); // ▲ is a jump key too
    syncAll();
  };

  /** A held finger moved: only pad fingers care (slide between arrows). */
  const moved = (id, x, y) => {
    const cur = pointers.get(id);
    if (!cur || cur.kind !== 'pad') return;
    const dir = dirAtPoint(x, y, cur.dir);
    if (dir === cur.dir) return;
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
  // Fingers -> touch events (reliable multi-touch, every finger in changedTouches)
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
  // Ends are caught on window so a finger lifted anywhere still releases
  window.addEventListener('touchend', endTouches, true);
  window.addEventListener('touchcancel', endTouches, true);

  // Mouse / pen (desktop with ?touch=1, or a stylus on a tablet)
  if (typeof window.PointerEvent === 'function') {
    root.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return; // fingers are handled above
      e.preventDefault();
      notify();
      down(e.pointerId, e.clientX, e.clientY, e.target);
    });
    root.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      if (!pointers.has(e.pointerId)) return;
      e.preventDefault();
      moved(e.pointerId, e.clientX, e.clientY);
    });
    window.addEventListener(
      'pointerup',
      (e) => {
        if (e.pointerType === 'touch') return;
        up(e.pointerId);
      },
      true
    );
    window.addEventListener(
      'pointercancel',
      (e) => {
        if (e.pointerType === 'touch') return;
        up(e.pointerId);
      },
      true
    );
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
    invalidate(); // re-measure on the next press (layout may have changed)
    if (!visible) releaseAll();
  };

  return { root, releaseAll, setVisible, hitRole };
}
