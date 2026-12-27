/**
 * Build version, injected by Vite (`define.__APP_VERSION__` in vite.config.js)
 * as e.g. `v1.0.0 · d027112 · 2026-12-27`. Shown on the main menu so players
 * (and testers) can tell which build they are running.
 */
/* global __APP_VERSION__ */
export function appVersion() {
  try {
    if (typeof __APP_VERSION__ === 'string' && __APP_VERSION__.trim()) return __APP_VERSION__.trim();
  } catch {
    /* not defined in this environment */
  }
  return 'dev';
}
