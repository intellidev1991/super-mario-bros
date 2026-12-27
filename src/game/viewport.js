/**
 * Locks the page against pinch-zoom / double-tap zoom so multi-finger play on
 * touch screens (iOS Safari especially) never scales the game canvas.
 *
 * The CSS (`touch-action: none`) + viewport meta cover modern browsers; this
 * module adds the Safari-only `gesture*` events, multi-touch `touchmove`
 * blocking, double-tap and ctrl+wheel zoom guards on top.
 */
export function lockViewport(win = window, doc = document) {
  const prevent = (e) => {
    if (e.cancelable) e.preventDefault();
    return false;
  };

  // iOS Safari fires non-standard gesture events for pinch/rotate
  const gestureEvents = ['gesturestart', 'gesturechange', 'gestureend'];
  for (const name of gestureEvents) {
    doc.addEventListener(name, prevent, { passive: false });
    win.addEventListener(name, prevent, { passive: false });
  }

  // Any two-finger (or more) drag is a zoom/pan gesture for the browser: block it
  const onTouchMove = (e) => {
    if (e.touches && e.touches.length > 1) {
      if (e.cancelable) e.preventDefault();
    }
  };
  doc.addEventListener('touchmove', onTouchMove, { passive: false });

  // Double-tap zoom (iOS Safari still does this on some versions)
  let lastTouchEnd = 0;
  const onTouchEnd = (e) => {
    const now = Date.now();
    if (now - lastTouchEnd <= 320 && e.cancelable) e.preventDefault();
    lastTouchEnd = now;
  };
  doc.addEventListener('touchend', onTouchEnd, { passive: false });
  doc.addEventListener('dblclick', prevent, { passive: false });

  // Desktop trackpad pinch (ctrl + wheel) also zooms the page
  const onWheel = (e) => {
    if (e.ctrlKey && e.cancelable) e.preventDefault();
  };
  win.addEventListener('wheel', onWheel, { passive: false });

  return () => {
    for (const name of gestureEvents) {
      doc.removeEventListener(name, prevent);
      win.removeEventListener(name, prevent);
    }
    doc.removeEventListener('touchmove', onTouchMove);
    doc.removeEventListener('touchend', onTouchEnd);
    doc.removeEventListener('dblclick', prevent);
    win.removeEventListener('wheel', onWheel);
  };
}
