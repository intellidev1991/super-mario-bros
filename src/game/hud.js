/**
 * Cached DOM writers for the in-game HUD.
 *
 * The engine emits HUD data on every physics step (up to 60×/s). Writing the
 * same value into the DOM again still invalidates style/layout and forces a
 * repaint — on a tablet that eats the frame budget and shows up as *input
 * delay*. These helpers remember the last value written per key and only touch
 * the DOM when something really changed.
 */

export function createHudCache() {
  return Object.create(null);
}

/** el.textContent = value, but only when the value changed. Returns true if written. */
export function setTextCached(el, cache, key, value) {
  if (!el) return false;
  const text = String(value);
  if (cache[key] === text) return false;
  cache[key] = text;
  el.textContent = text;
  return true;
}

/** el.innerHTML = value, only when changed (used for the hearts row). */
export function setHtmlCached(el, cache, key, value) {
  if (!el) return false;
  const html = String(value);
  if (cache[key] === html) return false;
  cache[key] = html;
  el.innerHTML = html;
  return true;
}

/** el.setAttribute(attr, value), only when changed (SVG payloads, aria state). */
export function setAttrCached(el, cache, key, attr, value) {
  if (!el) return false;
  const text = String(value);
  if (cache[key] === text) return false;
  cache[key] = text;
  el.setAttribute(attr, text);
  return true;
}

/** el.style[prop] = value, only when changed (progress bar width / marker). */
export function setStyleCached(el, cache, key, prop, value) {
  if (!el || !el.style) return false;
  const text = String(value);
  if (cache[key] === text) return false;
  cache[key] = text;
  el.style[prop] = text;
  return true;
}

/** classList.toggle(cls, on), only when the state changed. */
export function setClassCached(el, cache, key, cls, on) {
  if (!el) return false;
  const state = !!on;
  if (cache[key] === state) return false;
  cache[key] = state;
  el.classList.toggle(cls, state);
  return true;
}
