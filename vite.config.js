import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

/** Human-readable build stamp shown on the main menu: v1.0.0 · d027112 · 2026-12-27 */
function buildVersion() {
  let hash = '';
  try {
    hash = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    hash = '';
  }
  const date = new Date().toISOString().slice(0, 10);
  return `v${pkg.version}${hash ? ` · ${hash}` : ''} · ${date}`;
}

export default defineConfig({
  base: './',
  // Replaced at build (and dev) time — see src/game/version.js
  define: {
    __APP_VERSION__: JSON.stringify(buildVersion())
  },
  plugins: [viteSingleFile()],
  server: {
    port: 5173,
    host: true
  },
  build: {
    outDir: 'dist',
    assetsInlineLimit: 100000000,
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        inlineDynamicImports: true
      }
    }
  }
});
