/**
 * On-screen controls for tablets / phones: a 4-way arrow pad (▲ ▼ ◀ ▶) plus
 * JUMP and SHOOT. Kept as its own module so the DOM wiring can be unit-tested
 * with synthetic pointer events (see tests/touch-test.html).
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

  // ------------------------------------------------------------------ arrow pad
  // Every finger on the pad is tracked on its own, so two thumbs (or a slide
  // from ◀ to ▶ without lifting) always resolve to the arrows under the fingers.
  const heldDirs = new Map(); // pointerId -> 'left' | 'right' | 'up' | 'down'
  let jumpButtonDown = false;
  let jumpState = false;

  /** Applies the union of every held arrow to the engine (smooth, no flicker). */
  const syncDirs = () => {
    const dirs = new Set(heldDirs.values());
    engine.setTouchDirection('left', dirs.has('left'));
    engine.setTouchDirection('right', dirs.has('right'));
    engine.setTouchDirection('down', dirs.has('down'));
    // ▲ shares the jump input with the JUMP button
    const wantJump = jumpButtonDown || dirs.has('up');
    if (wantJump !== jumpState) {
      jumpState = wantJump;
      engine.setTouchInput('jump', wantJump);
    }
    for (const btn of arrows) {
      btn.classList.toggle('pressed', dirs.has(btn.dataset.dir));
    }
  };

  /** Which arrow is under a screen point (null when the finger slid off the pad). */
  const dirAtPoint = (clientX, clientY, fallbackTarget) => {
    let el = null;
    if (typeof document.elementFromPoint === 'function') {
      el = document.elementFromPoint(clientX, clientY);
    }
    if (!el && fallbackTarget) el = fallbackTarget;
    const btn = el && el.closest ? el.closest('.dpad-btn') : null;
    return btn && btn.dataset.dir ? btn.dataset.dir : null;
  };

  if (dpad) {
    dpad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      notify();
      if (dpad.setPointerCapture) {
        try {
          dpad.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      }
      const dir = dirAtPoint(e.clientX, e.clientY, e.target);
      if (dir) {
        heldDirs.set(e.pointerId, dir);
        syncDirs();
      }
    });
    dpad.addEventListener('pointermove', (e) => {
      if (!heldDirs.has(e.pointerId)) return;
      e.preventDefault();
      // Sliding the thumb across the pad swaps direction without lifting
      const dir = dirAtPoint(e.clientX, e.clientY, null);
      if (dir) heldDirs.set(e.pointerId, dir);
      else heldDirs.delete(e.pointerId);
      syncDirs();
    });
    const releaseDir = (e) => {
      if (!heldDirs.has(e.pointerId)) return;
      heldDirs.delete(e.pointerId);
      syncDirs();
    };
    dpad.addEventListener('pointerup', releaseDir);
    dpad.addEventListener('pointercancel', releaseDir);
    dpad.addEventListener('lostpointercapture', releaseDir);
  }

  // -------------------------------------------------------------- action buttons
  /** Binds a press-and-hold button; keeps the pointer captured so sliding off
   *  the button does not cut the input short. */
  const bindHold = (btn, onDown, onUp) => {
    if (!btn) return;
    let pointerId = null;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      notify();
      pointerId = e.pointerId;
      btn.classList.add('pressed');
      if (btn.setPointerCapture) {
        try {
          btn.setPointerCapture(pointerId);
        } catch {
          /* ignore */
        }
      }
      onDown();
    });
    const end = (e) => {
      if (pointerId === null) return;
      if (e && e.pointerId !== undefined && e.pointerId !== pointerId) return;
      pointerId = null;
      btn.classList.remove('pressed');
      onUp();
    };
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointercancel', end);
    btn.addEventListener('lostpointercapture', end);
  };

  bindHold(
    jumpBtn,
    () => {
      jumpButtonDown = true;
      syncDirs();
    },
    () => {
      jumpButtonDown = false;
      syncDirs();
    }
  );

  let shootTimer = null;
  const stopShooting = () => {
    if (shootTimer) {
      clearInterval(shootTimer);
      shootTimer = null;
    }
  };
  bindHold(
    shootBtn,
    () => {
      engine.throwBullet();
      stopShooting();
      shootTimer = setInterval(() => engine.throwBullet(), 140);
    },
    stopShooting
  );

  // Block long-press menus / text selection on the overlay
  const block = (e) => e.preventDefault();
  root.addEventListener('contextmenu', block);
  root.addEventListener('selectstart', block);

  /** Release every input (window blur, pause, overlay change). */
  const releaseAll = () => {
    heldDirs.clear();
    jumpButtonDown = false;
    jumpState = false;
    stopShooting();
    if (jumpBtn) jumpBtn.classList.remove('pressed');
    if (shootBtn) shootBtn.classList.remove('pressed');
    for (const btn of arrows) btn.classList.remove('pressed');
    engine.setTouchDirection('left', false);
    engine.setTouchDirection('right', false);
    engine.setTouchDirection('down', false);
    engine.setTouchInput('jump', false);
  };
  window.addEventListener('blur', releaseAll);

  const setVisible = (visible) => {
    root.classList.toggle('hidden', !visible);
    if (!visible) releaseAll();
  };

  return { root, releaseAll, setVisible };
}
