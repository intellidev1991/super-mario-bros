import * as THREE from 'three';
import { createMaterialLibrary, createParallaxTexture, SPRITE_BOUNDS, GROUND_DARK } from './textures.js';
import { sound } from './audio.js';

function createSpritePlane(w, h, texture) {
  const geo = new THREE.PlaneGeometry(w, h);
  const mat = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.1,
    side: THREE.DoubleSide
  });
  const mesh = new THREE.Mesh(geo, mat);
  return mesh;
}

/** Multiplies two hex colours channel-wise (used to combine season / time / weather tints). */
function multiplyTint(a, b) {
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  return (
    (Math.round((ar * br) / 255) << 16) |
    (Math.round((ag * bg) / 255) << 8) |
    Math.round((ab * bb) / 255)
  );
}

/** Vertical offset that puts a sprite's art on the ground given its empty bottom padding. */
function footOffset(spriteH, padBottom) {
  return spriteH * (0.5 - padBottom);
}

function createClassicCloudMesh() {
  const g = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 24;
  const ctx = c.getContext('2d');
  // Classic NES white cloud with blue shadow line
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(14, 14, 8, 0, Math.PI * 2);
  ctx.arc(24, 10, 10, 0, Math.PI * 2);
  ctx.arc(34, 14, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(8, 13, 32, 8);
  ctx.fillStyle = '#8cc0ff';
  ctx.fillRect(10, 19, 28, 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 1.9),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true })
  );
  g.add(mesh);
  return g;
}

function createClassicHillMesh(size = 1) {
  const c = document.createElement('canvas');
  c.width = 80;
  c.height = 40;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#00a800';
  ctx.beginPath();
  ctx.moveTo(0, 40);
  ctx.quadraticCurveTo(40, -14, 80, 40);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#005800';
  ctx.stroke();

  // Classic NES hill spots
  ctx.fillStyle = '#005800';
  ctx.fillRect(28, 18, 5, 3);
  ctx.fillRect(46, 20, 5, 3);
  ctx.fillRect(38, 26, 5, 3);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(6.2 * size, 3.1 * size),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true })
  );
}

function createClassicBushMesh() {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 18;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#00a800';
  ctx.beginPath();
  ctx.arc(12, 12, 6, 0, Math.PI * 2);
  ctx.arc(24, 9, 8, 0, Math.PI * 2);
  ctx.arc(36, 12, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(8, 11, 32, 7);
  ctx.fillStyle = '#80d010';
  ctx.fillRect(18, 6, 5, 3);
  ctx.fillRect(29, 9, 4, 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 1.2),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true })
  );
}

function createClassicCastleMesh(theme = 'overworld') {
  const g = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 80;
  c.height = 80;
  const ctx = c.getContext('2d');
  const wall = theme === 'castle' ? '#7c7c7c' : '#c84c0c';
  const dark = '#000000';
  const mortar = theme === 'castle' ? '#3c3c3c' : '#702400';

  // Main base
  ctx.fillStyle = wall;
  ctx.fillRect(8, 36, 64, 44);
  // Tower
  ctx.fillRect(22, 14, 36, 24);
  // Battlements
  [8, 22, 36, 50, 64].forEach((bx) => ctx.fillRect(bx, 30, 8, 8));
  [22, 36, 50].forEach((bx) => ctx.fillRect(bx, 8, 8, 8));

  // Brick lines
  ctx.fillStyle = mortar;
  for (let y = 40; y < 80; y += 8) ctx.fillRect(8, y, 64, 1);
  for (let y = 18; y < 38; y += 8) ctx.fillRect(22, y, 36, 1);

  // Door arch
  ctx.fillStyle = dark;
  ctx.fillRect(32, 56, 16, 24);
  ctx.beginPath();
  ctx.arc(40, 56, 8, Math.PI, 0);
  ctx.fill();

  // Windows
  ctx.fillRect(28, 22, 6, 8);
  ctx.fillRect(46, 22, 6, 8);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 5.2),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true })
  );
  mesh.position.y = 2.6;
  g.add(mesh);
  return g;
}

export class MarioEngine {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    // Retina tablets would render 4x the pixels for a nearest-neighbour pixel-art
    // game: capping the ratio keeps frames short, and short frames are what keeps
    // touch input responsive (a slow frame delays every pending tap).
    const coarse = typeof window.matchMedia === 'function' && !!window.matchMedia('(pointer: coarse)').matches;
    this._pixelRatioCap = coarse ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this._pixelRatioCap));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);

    this.scene = new THREE.Scene();

    // Pure 2D Orthographic camera showing classic NES-proportioned tiles
    this.viewHeight = 14.2;
    // Measured viewport (canvas box when available) — never trust a 0/NaN layout
    this.viewW = Math.max(1, this.canvas.clientWidth || window.innerWidth || 960);
    this.viewH = Math.max(1, this.canvas.clientHeight || window.innerHeight || 540);
    this._contextLost = false;
    this.camera = this._createOrthoCamera();

    this.mats = createMaterialLibrary();
    // Shared GPU assets must survive level switches (never disposed by _clearGroup)
    this._sharedAssets = new Set();
    const collectShared = (v) => {
      if (!v) return;
      if (v.isMaterial || v.isTexture || v.isGeometry || v.isBufferGeometry) {
        this._sharedAssets.add(v);
        if (v.map) this._sharedAssets.add(v.map);
        return;
      }
      if (typeof v === 'object') Object.values(v).forEach(collectShared);
    };
    Object.values(this.mats).forEach(collectShared);
    this._particleGeo = new THREE.PlaneGeometry(0.22, 0.22);
    this._particleMats = new Map();
    this._sharedAssets.add(this._particleGeo);
    this.solidCells = new Map();
    this._nearBuf = [];

    this.levelGroup = new THREE.Group();
    this.scene.add(this.levelGroup);

    // Sky layer (stars / moon) follows the camera so night skies stay visible
    this.skyGroup = new THREE.Group();
    this.scene.add(this.skyGroup);
    this.skyStarsA = null;
    this.skyStarsB = null;
    this.moonMesh = null;

    // Player sprite plane
    this.playerMesh = createSpritePlane(1.18, 1.18, this.mats.sprites.marioIdle);
    this.playerMesh.position.z = 1.0;
    this.scene.add(this.playerMesh);

    this.state = 'menu'; // menu | playing | paused | levelComplete | gameOver
    this.currentLevel = null;
    this.timeLeft = 300;
    this.elapsed = 0;
    this.score = 0;
    this.coins = 0;
    this.lives = 3;
    this.bullets = 3;
    this.starsCollected = 0;
    this.throwCooldown = 0;

    // Input state
    this.keys = { left: false, right: false, jump: false, run: false, down: false };
    // Touch pads have no analog tilt: they get a brisker walk, never the full sprint
    this.touchSpeedScale = 1;
    this.jumpBufferTimer = 0;
    this.jumpHoldTimer = 0;
    this.coyoteTimer = 0;

    // Player physics — tuned so Mario easily clears pipes & bonks y=4 blocks!
    this.player = {
      x: 2,
      y: 0.0,
      vx: 0,
      vy: 0,
      halfW: 0.34,
      height: 0.98,
      facing: 1,
      grounded: false,
      onPlatform: null,
      inWater: false,
      inSecret: false,
      onVine: null,
      isBig: false,
      starTimer: 0,
      maxHearts: 5,
      hearts: 5,
      invulnTimer: 0,
      walkCycle: 0,
      dead: false,
      deathTimer: 0,
      flagSlide: false
    };

    this.spawnPoint = { x: 2, y: 0.5 };

    // Dynamic arrays
    this.solids = [];
    this.blocks = [];
    this.movingPlatforms = [];
    this.platforms = [];
    this.enemyBlockers = [];
    this.coinsList = [];
    this.starCoinsList = [];
    this.enemies = [];
    this.mushrooms = [];
    this.snowmen = [];
    this.hazards = [];
    this.checkpoints = [];
    this.particles = [];
    this.clouds = [];
    this.ripples = [];
    this.fireflies = [];
    this.piranhas = [];
    this.parallaxLayers = [];
    this.secretRoom = null;
    this.secretMarkers = [];
    this.secretStars = [];
    this.secretSparkleTimer = 0;
    this._secretHinted = new Set();
    this._downPrev = false;
    this._warpCooldown = 0;
    this.foliage = [];
    this.trees = [];
    this.lanterns = [];
    this.waterfalls = [];
    this.critters = [];
    this.bouncePads = [];
    this.vines = [];
    this.ramps = [];
    this.landSquash = 0;
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this.victoryTimer = 0;
    this.rain = null;
    this.lightning = { timer: 6, flash: 0, active: false };
    this.baseSkyColor = new THREE.Color(0x5c94fc);
    this.flashColor = new THREE.Color(0xffffff);
    this.shake = { t: 0, dur: 1, amp: 0 };
    this.camBaseX = 10;
    this.fxFlash = 0;
    this.bubbleTimer = 0;
    this.reducedMotion = !!callbacks.reducedMotion;
    this.tractionScale = 1;
    this.windStrength = 0;
    this.windStreaks = [];
    this.flagpole = null;

    // Full-screen water tint (only visible while Mario is submerged)
    this.waterTint = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ color: 0x2fa8e0, transparent: true, opacity: 0.13, depthWrite: false })
    );
    this.waterTint.position.z = 1.6;
    this.waterTint.visible = false;
    this.scene.add(this.waterTint);

    this.rafId = null;
    this.lastFrame = 0;
    this.accumulator = 0;
    this.fixedDt = 1 / 60;

    this._bindEvents();
    this.startLoop();
  }

  _createOrthoCamera() {
    const aspect = this.viewW / this.viewH;
    const halfH = this.viewHeight / 2;
    const halfW = halfH * aspect;
    const cam = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, 0.1, 100);
    cam.position.set(10, 5.1, 10);
    return cam;
  }

  _updateOrthoFrustum() {
    const aspect = this.viewW / this.viewH;
    const halfH = this.viewHeight / 2;
    const halfW = halfH * aspect;
    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.updateProjectionMatrix();
  }

  /**
   * Re-measures the canvas and re-fits the renderer + camera frustum.
   * Tablets report a stale or zero layout viewport right after load (and again
   * whenever browser chrome, rotation or the on-screen keyboard changes the
   * page box). The old code trusted `window.innerWidth/Height` once and pinned
   * the canvas with inline pixel sizes, so a bad first measurement left the
   * camera with a broken aspect ratio — the world (road included) rendered
   * outside the view until the whole app was restarted.
   */
  _syncViewport() {
    const c = this.canvas;
    const w = Math.floor(c.clientWidth || window.innerWidth || 0);
    const h = Math.floor(c.clientHeight || window.innerHeight || 0);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w < 2 || h < 2) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, this._pixelRatioCap || 2);
    if (this.renderer.getPixelRatio() !== dpr) this.renderer.setPixelRatio(dpr);
    const size = this.renderer.getSize(new THREE.Vector2());
    if (size.x !== w || size.y !== h) this.renderer.setSize(w, h, false);
    this.viewW = w;
    this.viewH = h;
    this._updateOrthoFrustum();
    return true;
  }

  /**
   * Re-uploads every GPU texture. iOS/Android drop the WebGL context when the
   * tab is backgrounded or memory is tight; without this the level still
   * simulates but its textures (ground first) stay blank until a reload.
   */
  _refreshGraphics() {
    let refreshed = 0;
    for (const asset of this._sharedAssets) {
      if (asset && asset.isTexture) {
        asset.needsUpdate = true;
        refreshed++;
      }
    }
    if (this.levelGroup) {
      this.levelGroup.traverse((o) => {
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of mats) {
          for (const key of ['map', 'alphaMap']) {
            if (m[key] && m[key].isTexture) {
              m[key].needsUpdate = true;
              refreshed++;
            }
          }
        }
        if (o.isInstancedMesh && o.instanceMatrix) o.instanceMatrix.needsUpdate = true;
      });
    }
    return refreshed;
  }

  _bindEvents() {
    this._onResize = () => this._syncViewport();
    window.addEventListener('resize', this._onResize);
    window.addEventListener('orientationchange', this._onResize);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', this._onResize);
    window.addEventListener('pageshow', this._onResize);
    // Layout settles late on tablets: watch the canvas box itself
    if (typeof ResizeObserver === 'function') {
      this._resizeObserver = new ResizeObserver(() => this._onResize());
      this._resizeObserver.observe(this.canvas);
    }
    // Coming back from a background tab: refresh size and, if the GPU context
    // was dropped while hidden, re-upload the textures immediately.
    this._onVisibility = () => {
      if (document.hidden) return;
      this._syncViewport();
      if (this._contextLost || (this.renderer.getContext() && this.renderer.getContext().isContextLost())) {
        this._refreshGraphics();
      }
      this.lastFrame = performance.now();
      this.accumulator = 0;
    };
    document.addEventListener('visibilitychange', this._onVisibility);
    this._onContextLost = (e) => {
      e.preventDefault(); // allow the browser to restore the context
      this._contextLost = true;
    };
    this._onContextRestored = () => {
      this._contextLost = false;
      this._syncViewport();
      this._refreshGraphics();
    };
    this.canvas.addEventListener('webglcontextlost', this._onContextLost, false);
    this.canvas.addEventListener('webglcontextrestored', this._onContextRestored, false);
    this._syncViewport();

    this._onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = true;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') this.keys.down = true;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        if (!this.keys.run && this.state === 'playing') {
          this.throwBullet();
        }
        this.keys.run = true;
      }
      if ((e.code === 'MetaLeft' || e.code === 'MetaRight') && !e.repeat && this.state === 'playing') {
        this.throwBullet();
      }
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        if (!e.repeat && !this.keys.jump) this.requestJump();
        else this.keys.jump = true;
      }
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (this.callbacks.onTogglePause) this.callbacks.onTogglePause();
      }
      if (e.code === 'KeyR' && (this.state === 'playing' || this.state === 'paused')) {
        if (this.callbacks.onRestart) this.callbacks.onRestart();
      }
      if (e.code === 'KeyN') {
        if (this.callbacks.onToggleMusic) this.callbacks.onToggleMusic();
      }
      if (e.code === 'KeyM') {
        if (this.callbacks.onToggleMute) this.callbacks.onToggleMute();
      }
    };

    this._onKeyUp = (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = false;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') this.keys.down = false;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.keys.run = false;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') this.keys.jump = false;
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  /** Gamepad support: d-pad/stick move, A jumps, X/B/RB run + throw, Start pauses. */
  _pollGamepad() {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    let pad = null;
    for (const p of pads || []) {
      if (p && p.connected) {
        pad = p;
        break;
      }
    }
    if (!pad) {
      if (this._padOwned) {
        this._padOwned = false;
        this.keys.left = false;
        this.keys.right = false;
        this.keys.jump = false;
        this.keys.run = false;
      }
      return;
    }
    const btn = (i) => !!(pad.buttons[i] && pad.buttons[i].pressed);
    const ax = pad.axes[0] || 0;
    const left = ax < -0.4 || btn(14);
    const right = ax > 0.4 || btn(15);
    const jump = btn(0);
    const run = btn(1) || btn(2) || btn(5) || btn(7);
    const down = btn(13) || (pad.axes[1] || 0) > 0.5;
    const start = btn(9);
    const active = left || right || jump || run || start || down;
    if (!active && !this._padOwned) return;

    this._padOwned = active;
    this.keys.left = left;
    this.keys.right = right;
    this.keys.down = down;
    if (jump && !this.keys.jump) this.requestJump();
    else this.keys.jump = jump;
    if (run && !this.keys.run && this.state === 'playing') this.throwBullet();
    this.keys.run = run;
    if (start && !this._padStart && this.callbacks.onTogglePause) this.callbacks.onTogglePause();
    this._padStart = start;
  }

  /**
   * D-pad style touch input: every arrow is an independent on/off press, so
   * holding ◀ while tapping JUMP (or sliding from ◀ to ▶) never glitches.
   *
   * Touch does NOT auto-sprint: the keyboard sprint (11.2) was too fast to
   * control on a tablet — Mario overran ledges before the jump could be tapped.
   * Holding an arrow instead gives a 9 % brisker walk (8.9), which still clears
   * the widest gap in the game (8.1) with room to spare.
   */
  setTouchDirection(dir, active) {
    if (dir !== 'left' && dir !== 'right' && dir !== 'down') return;
    this.keys[dir] = !!active;
    if (dir === 'left' || dir === 'right') {
      this.keys.run = false;
      this.touchSpeedScale = this.keys.left || this.keys.right ? 1.09 : 1;
    }
  }

  /**
   * Is Mario standing on something right now? Deliberately tolerant: it probes
   * the ground instead of trusting only the per-frame `grounded` flag, so a jump
   * press can never be swallowed because the flag was a frame out of date.
   */
  _isStanding(p) {
    if (p.grounded) return true;
    if (p.vy > 1.5 || p.vy < -2.5) return false; // clearly rising / falling
    for (const s of this._solidsNear(p.x, p.halfW)) {
      if (s.blockRef?.broken) continue;
      const overlapX = Math.min(p.x + p.halfW, s.x2) - Math.max(p.x - p.halfW, s.x1);
      if (overlapX > 0.02 && p.y >= s.y2 - 0.16 && p.y <= s.y2 + 0.22) return true;
    }
    for (const pl of this.platforms) {
      if (p.x + p.halfW > pl.x1 && p.x - p.halfW < pl.x2 && p.y >= pl.y - 0.16 && p.y <= pl.y + 0.22) return true;
    }
    for (const rp of this.ramps) {
      const xa = Math.min(rp.x1, rp.x2);
      const xb = Math.max(rp.x1, rp.x2);
      if (p.x + p.halfW < xa || p.x - p.halfW > xb) continue;
      const t = Math.min(1, Math.max(0, (p.x - rp.x1) / (rp.x2 - rp.x1 || 1)));
      const surface = rp.y1 + (rp.y2 - rp.y1) * t;
      if (p.y >= surface - 0.16 && p.y <= surface + 0.25) return true;
    }
    for (const mp of this.movingPlatforms) {
      const top = mp.y + mp.h / 2;
      if (p.x + p.halfW > mp.x - mp.w / 2 && p.x - p.halfW < mp.x + mp.w / 2 && p.y >= top - 0.16 && p.y <= top + 0.25) {
        return true;
      }
    }
    return false;
  }

  /** Surface height of the water pool Mario is in (null when he is dry). */
  _waterTopAt(p) {
    for (const wz of this.waterZones) {
      if (p.x >= wz.x1 && p.x <= wz.x2 && p.y + 0.35 <= wz.yTop && p.y >= wz.yBottom - 1) return wz.yTop;
    }
    return null;
  }

  /** Launches the jump impulse (shared by the button press and the buffered path). */
  _startJump(p) {
    p.vy = p.isBig ? 19.6 : 18.8;
    p.grounded = false;
    p.onPlatform = null;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpHoldTimer = 0.07; // a tap still gets a readable hop
    sound.playJump(p.isBig);
  }

  /**
   * Instant jump request for a FRESH press (touch button, arrow pad, key, pad).
   * Always buffers — even when the previous jump state is still marked held, so
   * a press can never be swallowed — and applies the impulse on the same event
   * whenever Mario is standing on anything (probed, not just the cached flag).
   */
  requestJump() {
    this.jumpBufferTimer = 0.25;
    this.keys.jump = true;
    const p = this.player;
    if (!p || this.state !== 'playing' || p.dead || p.flagSlide || p.onVine) return;
    if (p.inWater) {
      // In water the jump is a swim stroke — give it immediately as well.
      // Close to the surface it becomes a proper leap so Mario can hop out of
      // a pool onto the bank instead of bobbing in it.
      const top = this._waterTopAt(p);
      const leap = top !== null && p.y + 0.35 >= top - 0.9;
      p.vy = Math.max(p.vy, leap ? 12.6 : 9.6);
      this.jumpBufferTimer = 0;
      this.jumpHoldTimer = 0.07;
      sound.playJump(false);
      return;
    }
    if (this.coyoteTimer > 0 || this._isStanding(p)) this._startJump(p);
  }

  setTouchInput(action, active) {
    if (action === 'jump') {
      // A press is always a fresh jump request; releasing just ends the hold
      if (active) this.requestJump();
      else this.keys.jump = false;
    } else if (action === 'run') {
      if (active && !this.keys.run && this.state === 'playing') {
        this.throwBullet();
      }
      this.keys.run = active;
    } else if (action in this.keys) {
      this.keys[action] = active;
    }
  }

  setBullets(count) {
    this.bullets = Math.max(0, count || 0);
    this._emitHUD();
  }

  /** Accessibility: disables camera shake, hit flashes and thins out particles. */
  setReducedMotion(enabled) {
    this.reducedMotion = !!enabled;
    if (this.reducedMotion) {
      this.shake.t = 0;
      this.shake.amp = 0;
      this.fxFlash = 0;
    }
  }

  throwBullet() {
    if (this.state !== 'playing' || this.player.dead || this.player.flagSlide) return;
    if (this.throwCooldown > 0 || this.bullets <= 0) return;

    this.throwCooldown = 0.22;
    this.bullets = Math.max(0, this.bullets - 1);
    if (this.callbacks.onBulletsChange) this.callbacks.onBulletsChange(this.bullets);

    const mesh = createSpritePlane(0.72, 0.72, this.mats.sprites.bullet);
    const px = this.player.x + this.player.facing * 0.6;
    const py = this.player.y + this.player.height * 0.55;
    mesh.position.set(px, py, 0.85);
    mesh.scale.x = this.player.facing;
    this.levelGroup.add(mesh);

    this.projectiles.push({
      x: px,
      y: py,
      vx: this.player.facing * 15.5,
      vy: 2.2,
      life: 2.4,
      mesh
    });
    sound.playThrowBullet();
    this._emitHUD();
  }

  /** Buckets solids into 4-unit columns so collision queries skip the whole list. */
  _indexSolids() {
    const CELL = 4;
    this.solidCells = new Map();
    for (const s of this.solids) {
      const c1 = Math.floor(s.x1 / CELL);
      const c2 = Math.floor(s.x2 / CELL);
      for (let c = c1; c <= c2; c++) {
        let bucket = this.solidCells.get(c);
        if (!bucket) {
          bucket = [];
          this.solidCells.set(c, bucket);
        }
        bucket.push(s);
      }
    }
  }

  /** Solids overlapping [x - halfW, x + halfW]. Reuses one scratch array. */
  _solidsNear(x, halfW = 0.4) {
    const CELL = 4;
    const c1 = Math.floor((x - halfW) / CELL);
    const c2 = Math.floor((x + halfW) / CELL);
    const out = this._nearBuf;
    out.length = 0;
    const a = this.solidCells.get(c1);
    if (a) for (let i = 0; i < a.length; i++) out.push(a[i]);
    if (c2 !== c1) {
      const b = this.solidCells.get(c2);
      if (b) for (let i = 0; i < b.length; i++) out.push(b[i]);
    }
    return out;
  }

  /** Releases per-level GPU memory (geometries / materials / textures) safely. */
  _disposeNode(node) {
    if (node.geometry && !this._sharedAssets.has(node.geometry)) node.geometry.dispose();
    const mats = Array.isArray(node.material) ? node.material : node.material ? [node.material] : [];
    for (const m of mats) {
      if (this._sharedAssets.has(m)) continue;
      if (m.map && !this._sharedAssets.has(m.map)) m.map.dispose();
      m.dispose();
    }
    for (const child of node.children) this._disposeNode(child);
  }

  _clearGroup(group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      if (!this._sharedAssets.has(child)) this._disposeNode(child);
    }
  }

  loadLevel(level, { lives = 3, bullets = null, keepBig = false } = {}) {
    this.currentLevel = level;
    this._clearGroup(this.levelGroup);
    this._clearGroup(this.skyGroup);

    this.solids = [];
    this.blocks = [];
    this.movingPlatforms = [];
    this.platforms = [];
    this.enemyBlockers = [];
    this.coinsList = [];
    this.starCoinsList = [];
    this.enemies = [];
    this.mushrooms = [];
    this.snowmen = [];
    this.hazards = [];
    this.checkpoints = [];
    this.particles = [];
    this.projectiles = [];
    this.eggs = [];
    this.giftVisuals = [];
    this.treasures = [];
    this.volcanoes = [];
    this.volcanoShots = [];
    this.waterZones = [];
    this.fireplaces = [];
    this.snowflakes = [];
    this.autumnLeaves = [];
    this.clouds = [];
    this.ripples = [];
    this.fireflies = [];
    this.piranhas = [];
    this.parallaxLayers = [];
    this.secretRoom = null;
    this.secretMarkers = [];
    this.secretStars = [];
    this.secretSparkleTimer = 0;
    this._secretHinted = new Set();
    this._downPrev = false;
    this._warpCooldown = 0;
    this.foliage = [];
    this.trees = [];
    this.lanterns = [];
    this.waterfalls = [];
    this.critters = [];
    this.bouncePads = [];
    this.vines = [];
    this.ramps = [];
    this.landSquash = 0;
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this.victoryTimer = 0;
    this.rain = null;
    this.shake = { t: 0, dur: 1, amp: 0 };
    this.fxFlash = 0;
    this.bubbleTimer = 0;
    if (this.waterTint) this.waterTint.visible = false;
    this.skyStarsA = null;
    this.skyStarsB = null;
    this.moonMesh = null;
    this.lightning = { timer: 5 + Math.random() * 6, flash: 0, active: false };
    this.flagpole = null;

    this.score = 0;
    this.coins = 0;
    this.starsCollected = 0;
    this.lives = lives;
    if (typeof bullets === 'number') this.bullets = Math.max(0, bullets);
    this.throwCooldown = 0;
    this.timeLeft = level.timeLimit;
    this.elapsed = 0;
    this.spawnPoint = { x: level.spawn.x, y: level.spawn.y };

    // Classic flat NES sky background
    this.baseSkyColor = new THREE.Color(level.skyColor);
    this.scene.background = level.skyGradient ? this._buildSkyGradient(level.skyGradient) : this.baseSkyColor.clone();
    this.scene.fog = null;

    const isNight = level.timeOfDay === 'night';
    const isRain = level.weather === 'rain';
    // Scenery tint combines time of day, weather and season without touching gameplay layers
    let sceneryTint = 0xffffff;
    if (isNight) sceneryTint = multiplyTint(sceneryTint, 0x8e9ecf);
    if (isRain) sceneryTint = multiplyTint(sceneryTint, 0xc9d8e6);
    if (level.season === 'autumn') sceneryTint = multiplyTint(sceneryTint, 0xffc98a);
    else if (level.season === 'snow') sceneryTint = multiplyTint(sceneryTint, 0xdcf0ff);
    this.sceneryTint = sceneryTint;

    const brickMat = this.mats.bricks[level.theme] || this.mats.bricks.overworld;
    const baseGroundTex = this.mats.groundTextures[level.theme] || this.mats.groundTextures.overworld;

    // Ground segments (tiled crisp NES pixel blocks)
    for (const seg of level.groundSegments) {
      const w = seg.x2 - seg.x1;
      const h = 4;
      const tex = baseGroundTex.clone();
      tex.needsUpdate = true;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(Math.max(1, w), h);
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;

      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      mesh.position.set((seg.x1 + seg.x2) / 2, seg.top - h / 2, 0);
      this.levelGroup.add(mesh);

      this.solids.push({ x1: seg.x1, x2: seg.x2, y1: seg.top - h, y2: seg.top, kind: 'ground' });
    }

    // Lava floor for castle
    if (level.hasLava) {
      const lava = new THREE.Mesh(new THREE.PlaneGeometry(160, 2.2), this.mats.lava);
      lava.position.set(58, -3.2, -0.1);
      this.levelGroup.add(lava);
    }

    // Swimmable Water Zones — readable water: deep body, scrolling surface, foam, reflections, ripples
    for (const wz of level.waterZones || []) {
      const w = wz.x2 - wz.x1;
      const h = wz.yTop - wz.yBottom;
      const cx = (wz.x1 + wz.x2) / 2;
      const cy = (wz.yBottom + wz.yTop) / 2;

      const body = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: 0x0b6fb8, transparent: true, opacity: 0.62 })
      );
      body.position.set(cx, cy, 0.70);
      this.levelGroup.add(body);

      // Darker deep band at the bottom so water never reads as an empty pit
      const deepH = Math.min(1.15, h * 0.34);
      const deep = new THREE.Mesh(
        new THREE.PlaneGeometry(w, deepH),
        new THREE.MeshBasicMaterial({ color: 0x063d6b, transparent: true, opacity: 0.6 })
      );
      deep.position.set(cx, wz.yBottom + deepH / 2, 0.71);
      this.levelGroup.add(deep);

      // Scrolling pixel wave surface band
      const surfTex = this.mats.sprites.waterTile.clone();
      surfTex.needsUpdate = true;
      surfTex.wrapS = THREE.RepeatWrapping;
      surfTex.repeat.set(Math.max(1, w / 1.8), 1);
      const surface = new THREE.Mesh(
        new THREE.PlaneGeometry(w, 0.95),
        new THREE.MeshBasicMaterial({ map: surfTex, transparent: true, depthWrite: false })
      );
      surface.position.set(cx, wz.yTop - 0.42, 0.74);
      this.levelGroup.add(surface);

      // Bright foam crest line on the surface
      const foam = new THREE.Mesh(
        new THREE.PlaneGeometry(w, 0.14),
        new THREE.MeshBasicMaterial({ color: 0xf0f9ff, transparent: true, opacity: 0.9 })
      );
      foam.position.set(cx, wz.yTop - 0.07, 0.76);
      this.levelGroup.add(foam);

      // Shimmering reflection streaks under the surface
      const reflections = [];
      const count = Math.max(2, Math.round(w / 1.5));
      for (let i = 0; i < count; i++) {
        const rh = Math.min(1.5, h * 0.45);
        const streak = new THREE.Mesh(
          new THREE.PlaneGeometry(0.16, rh),
          new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.3, depthWrite: false })
        );
        streak.position.set(wz.x1 + ((i + 0.5) / count) * w, wz.yTop - 0.25 - rh / 2, 0.72);
        this.levelGroup.add(streak);
        reflections.push({ mesh: streak, baseH: rh, phase: i * 0.9 });
      }

      this.waterZones.push({
        ...wz,
        surface,
        surfTex,
        foam,
        reflections,
        baseTop: wz.yTop - 0.07,
        baseSurfaceY: wz.yTop - 0.42,
        rippleTimer: Math.random() * 1.2
      });
    }

    // Reusable ripple pool (water surfaces + rain puddles)
    this._initRipplePool();

    // Classic NES green pipes
    for (const p of level.pipes) {
      const capH = 0.85;
      const bodyH = Math.max(0.4, p.height - capH);

      const body = new THREE.Mesh(new THREE.PlaneGeometry(1.55, bodyH), this.mats.pipeBody);
      body.position.set(p.x, bodyH / 2, 0.2);
      this.levelGroup.add(body);

      const cap = new THREE.Mesh(new THREE.PlaneGeometry(1.85, capH), this.mats.pipeCap);
      cap.position.set(p.x, p.height - capH / 2, 0.25);
      this.levelGroup.add(cap);

      this.solids.push({ x1: p.x - 0.82, x2: p.x + 0.82, y1: 0, y2: p.height, kind: 'pipe' });
    }

    // Piranha plants hiding in pipes: drawn behind the pipe so the stem stays hidden
    for (const pp of level.pipePlants || []) {
      const spriteH = 1.55;
      const mesh = createSpritePlane(1.15, spriteH, this.mats.sprites.piranha);
      mesh.position.set(pp.x, pp.rim - spriteH / 2, 0.12);
      this.levelGroup.add(mesh);
      this.piranhas.push({
        x: pp.x,
        rim: pp.rim,
        spriteH,
        mesh,
        state: 'hidden',
        emerge: 0,
        timer: 0.8 + Math.random() * 1.8,
        outTime: 1.2 + Math.random() * 0.7
      });
    }

    // Blocks (brick, question, solid, hidden secret)
    const blockGeo = new THREE.PlaneGeometry(1, 1);
    for (const b of level.blocks) {
      let mat = brickMat;
      if (b.type === 'question') mat = this.mats.question;
      if (b.type === 'solid') mat = this.mats.solid;
      if (b.type === 'hidden') mat = this.mats.question;
      const mesh = new THREE.Mesh(blockGeo, mat);
      mesh.position.set(b.x, b.y + 0.5, 0.2);
      if (b.type === 'hidden') mesh.visible = false; // discovered by bumping from below
      this.levelGroup.add(mesh);

      const blockObj = {
        x: b.x,
        y: b.y,
        baseY: b.y + 0.5,
        type: b.type,
        reward: b.reward || 'coin',
        used: b.type === 'solid',
        broken: false,
        coinsLeft: b.coins || 0,
        bumpTimer: 0,
        mesh,
        solid: { x1: b.x - 0.5, x2: b.x + 0.5, y1: b.y, y2: b.y + 1, kind: 'block', blockRef: null }
      };
      blockObj.solid.blockRef = blockObj;
      this.blocks.push(blockObj);
      this.solids.push(blockObj.solid);
    }

    // Moving platforms
    for (const mp of level.movingPlatforms) {
      const mpMat = level.theme === 'sky' ? this.mats.platformCloud : this.mats.wood;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(mp.w, mp.h), mpMat);
      mesh.position.set(mp.x, mp.y, 0.2);
      this.levelGroup.add(mesh);

      // Black NES border outline behind platform
      const border = new THREE.Mesh(
        new THREE.PlaneGeometry(mp.w + 0.12, mp.h + 0.12),
        new THREE.MeshBasicMaterial({ color: 0x000000 })
      );
      border.position.set(0, 0, -0.02);
      mesh.add(border);

      this.movingPlatforms.push({
        ...mp,
        originX: mp.x,
        originY: mp.y,
        prevX: mp.x,
        prevY: mp.y,
        dx: 0,
        dy: 0,
        phase: Math.random() * Math.PI * 2,
        mesh
      });
    }

    // Elevated one-way platforms (alternative routes above ground level)
    const platGeo = new THREE.PlaneGeometry(1, 1);
    const platMat = level.theme === 'castle' || level.theme === 'underground' ? this.mats.platformMetal : this.mats.wood;
    for (const pl of level.platforms || []) {
      const w = pl.x2 - pl.x1;
      const thickness = 0.42;
      const cx = (pl.x1 + pl.x2) / 2;
      const mesh = new THREE.Mesh(platGeo, platMat);
      mesh.scale.set(w, thickness, 1);
      mesh.position.set(cx, pl.y - thickness / 2, 0.2);
      this.levelGroup.add(mesh);

      const border = new THREE.Mesh(platGeo, this.mats.outline);
      border.scale.set((w + 0.14) / w, (thickness + 0.14) / thickness, 1);
      border.position.set(0, 0, -0.02);
      mesh.add(border);

      this.platforms.push({ x1: pl.x1, x2: pl.x2, y: pl.y, mesh });
    }

    // Coins
    for (const c of level.coins) {
      const mesh = createSpritePlane(0.75, 0.75, this.mats.sprites.coin);
      mesh.position.set(c.x, c.y, 0.3);
      this.levelGroup.add(mesh);
      this.coinsList.push({ x: c.x, y: c.y, collected: false, mesh, phase: c.x * 0.4 });
    }

    // Star Coins
    for (const sc of level.starCoins) {
      const mesh = createSpritePlane(1.05, 1.05, this.mats.sprites.star);
      mesh.position.set(sc.x, sc.y, 0.35);
      this.levelGroup.add(mesh);
      this.starCoinsList.push({ x: sc.x, y: sc.y, collected: false, mesh, phase: sc.x * 0.6 });
    }

    // Enemies (scaled speed by difficulty from level 1 to 100!)
    const speedScale = level.enemySpeedScale || 1.0;
    for (const e of level.enemies) {
      const spriteMap = {
        goomba: this.mats.sprites.goomba1,
        koopa: this.mats.sprites.koopa1,
        bug: this.mats.sprites.bug,
        bird: this.mats.sprites.bird,
        bee: this.mats.sprites.bee,
        spider: this.mats.sprites.spider,
        hedgehog: this.mats.sprites.hedgehog,
        lizard: this.mats.sprites.lizard,
        snake: this.mats.sprites.snake,
        cat: this.mats.sprites.cat,
        pigeon: this.mats.sprites.pigeon,
        boss: this.mats.sprites.boss
      };
      const tex = spriteMap[e.type] || this.mats.sprites.goomba1;
      const isBoss = e.type === 'boss';
      const w = isBoss
        ? 2.1
        : e.type === 'koopa'
          ? 1.1
          : e.type === 'bird' || e.type === 'pigeon'
            ? 1.15
            : e.type === 'cat'
              ? 1.05
              : 0.96;
      const h = isBoss ? 2.1 : e.type === 'koopa' ? 1.25 : 0.96;
      // Ground walkers sit flush on the terrain: compensate for empty sprite padding
      const walks =
        e.type === 'goomba' ||
        e.type === 'koopa' ||
        e.type === 'bug' ||
        e.type === 'hedgehog' ||
        e.type === 'lizard' ||
        e.type === 'snake' ||
        e.type === 'cat';
      const bounds = (walks && SPRITE_BOUNDS[e.type]) || { padBottom: 0, artHeight: 1 };
      const padBottom = bounds.padBottom;
      const mesh = createSpritePlane(w, h, tex);
      mesh.position.set(e.x, e.y + footOffset(h, padBottom), isBoss ? 0.55 : 0.5);
      this.levelGroup.add(mesh);

      // Silk thread for spiders
      let thread = null;
      if (e.type === 'spider') {
        thread = new THREE.Mesh(
          new THREE.PlaneGeometry(0.05, 1),
          new THREE.MeshBasicMaterial({ color: 0xf8fafc })
        );
        thread.position.set(e.x, (e.topY || 7.4), 0.35);
        this.levelGroup.add(thread);
      }

      // Patrolling speed per species (negative = starts heading left)
      const BASE_VX = {
        bird: -3.0,
        bee: -2.4,
        pigeon: -3.5,
        bug: -2.6,
        koopa: -2.2,
        lizard: -3.2,
        snake: -1.4,
        cat: -2.0,
        spider: 0,
        boss: -1.6
      };
      const baseVx = BASE_VX[e.type] === undefined ? -1.8 : BASE_VX[e.type];

      this.enemies.push({
        type: e.type,
        x: e.x,
        y: e.y,
        baseY: e.y,
        topY: e.topY || 7.4,
        bottomY: e.bottomY || 1.8,
        phase: e.x * 0.7,
        vy: 0,
        vx: baseVx * speedScale,
        minX: e.minX,
        maxX: e.maxX,
        halfW: isBoss
          ? 0.85
          : e.type === 'hedgehog' || e.type === 'bug' || e.type === 'snake'
            ? 0.36
            : e.type === 'lizard'
              ? 0.38
              : e.type === 'pigeon'
                ? 0.42
                : 0.4,
        // Collision height matches the visible art so hurt / stomp tests are accurate
        height: isBoss ? 1.9 : walks ? h * bounds.artHeight : 0.85,
        spriteH: h,
        padBottom,
        hp: isBoss ? e.hp || 5 : 1,
        maxHp: isBoss ? e.hp || 5 : 1,
        flashTimer: 0,
        shootTimer: 1.2 + Math.random(),
        hopTimer: 2.2 + Math.random() * 1.4,
        alive: true,
        squishTimer: 0,
        shelled: false,
        shellMoving: false,
        mesh,
        thread
      });
    }

    // Treasure Chests (2 per level with surprises!)
    for (const t of level.treasures || []) {
      const mesh = createSpritePlane(1.15, 1.15, this.mats.sprites.chestClosed);
      mesh.position.set(t.x, t.y + footOffset(1.15, SPRITE_BOUNDS.chest.padBottom), 0.42);
      this.levelGroup.add(mesh);
      this.treasures.push({
        x: t.x,
        y: t.y,
        opened: false,
        mesh
      });
    }

    // Winter snowmen (collectible, snow stages only)
    for (const sn of level.snowmen || []) {
      const mesh = createSpritePlane(1.0, 1.0, this.mats.sprites.snowman);
      mesh.position.set(sn.x, (sn.y || 0) + 0.5, 0.4);
      this.levelGroup.add(mesh);
      this.snowmen.push({ x: sn.x, y: sn.y || 0, collected: false, mesh, phase: sn.x * 0.9 });
    }

    // Volcano Fire Bullet vents (stage 5 of every world!)
    for (const v of level.volcanoes || []) {
      const vent = new THREE.Mesh(
        new THREE.PlaneGeometry(1.6, 1.3),
        new THREE.MeshBasicMaterial({ color: 0x7f1d1d })
      );
      vent.position.set(v.x, v.y + 0.4, 0.25);
      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.2, 0.35),
        new THREE.MeshBasicMaterial({ color: 0xf97316 })
      );
      glow.position.set(v.x, v.y + 1.05, 0.28);
      this.levelGroup.add(vent, glow);
      this.volcanoes.push({
        ...v,
        timer: v.timer || 1.0
      });
    }

    // Cozy animated Fireplaces at mid-level rest spots
    for (const fp of level.fireplaces || []) {
      const mesh = createSpritePlane(1.35, 1.35, this.mats.sprites.fireplace1);
      mesh.position.set(fp.x, fp.y + 0.66, 0.08);
      this.levelGroup.add(mesh);
      this.fireplaces.push({ mesh, phase: fp.x * 0.5 });
    }

    // Falling Snow / Autumn Leaves seasonal particles
    if (level.season === 'snow') {
      const flakeGeo = new THREE.PlaneGeometry(0.18, 0.18);
      const flakeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
      for (let i = 0; i < 65; i++) {
        const m = new THREE.Mesh(flakeGeo, flakeMat);
        m.position.set((Math.random() - 0.5) * 28 + 10, Math.random() * 14, 1.2);
        this.levelGroup.add(m);
        this.snowflakes.push({
          mesh: m,
          speedY: 1.4 + Math.random() * 1.8,
          driftX: (Math.random() - 0.5) * 0.8,
          phase: Math.random() * Math.PI * 2
        });
      }
    } else if (level.season === 'autumn' || level.season === 'spring') {
      // Warm leaves (autumn) or soft petals (spring) drifting across the level
      const leafGeo = new THREE.PlaneGeometry(0.34, 0.34);
      const leafColors =
        level.season === 'spring'
          ? [0xf9a8d4, 0xfbcfe8, 0xf472b6, 0xfef3c7]
          : [0xf97316, 0xfacc15, 0xdc2626, 0xfb923c];
      for (let i = 0; i < 58; i++) {
        const mat = new THREE.MeshBasicMaterial({
          map: this.mats.sprites.leaf,
          color: leafColors[i % leafColors.length],
          transparent: true,
          alphaTest: 0.15,
          opacity: 0.95
        });
        const m = new THREE.Mesh(leafGeo, mat);
        m.position.set((Math.random() - 0.5) * 28 + 10, Math.random() * 14, 1.2);
        this.levelGroup.add(m);
        this.autumnLeaves.push({
          mesh: m,
          speedY: 1.1 + Math.random() * 1.5,
          driftX: (Math.random() - 0.5) * 1.4,
          spin: 1.4 + Math.random() * 2.2,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    // Hazards: firebars, plus jumpable cacti & rotating saw blades
    for (const h of level.hazards) {
      if (h.type === 'firebar') {
        const group = new THREE.Group();
        group.position.set(h.x, h.y, 0.4);
        const pivot = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), this.mats.used);
        group.add(pivot);
        const arm = new THREE.Group();
        const balls = [];
        const fireMat = new THREE.MeshBasicMaterial({ color: 0xfc9838 });
        const coreMat = new THREE.MeshBasicMaterial({ color: 0xe52521 });
        for (let i = 1; i <= 4; i++) {
          const r = (h.radius / 4) * i;
          const ball = new THREE.Mesh(new THREE.CircleGeometry(0.26, 8), i % 2 === 0 ? fireMat : coreMat);
          ball.position.x = r;
          arm.add(ball);
          balls.push(r);
        }
        group.add(arm);
        this.levelGroup.add(group);
        this.hazards.push({ ...h, angle: 0, arm, balls });
      } else if (h.type === 'cactus') {
        const spriteH = 1.25;
        const mesh = createSpritePlane(0.95, spriteH, this.mats.sprites.cactus);
        mesh.position.set(h.x, h.y + footOffset(spriteH, SPRITE_BOUNDS.cactus.padBottom), 0.45);
        this.levelGroup.add(mesh);
        this.hazards.push({ ...h, height: h.height || 1.1, mesh, phase: 0 });
        // Enemies turn around at the cactus instead of walking through it
        this.enemyBlockers.push({ x1: h.x - 0.42, x2: h.x + 0.42, y1: h.y, y2: h.y + 1.05 });
      } else if (h.type === 'blade') {
        const mesh = createSpritePlane(1.25, 1.25, this.mats.sprites.blade);
        mesh.position.set(h.x, h.y, 0.5);
        this.levelGroup.add(mesh);
        this.hazards.push({ ...h, originX: h.x, phase: h.phase || 0, mesh });
        this.enemyBlockers.push({
          x1: h.x - (h.amp || 1.2) - 0.5,
          x2: h.x + (h.amp || 1.2) + 0.5,
          y1: h.y - 0.5,
          y2: h.y + 0.5
        });
      }
    }

    // Checkpoints
    for (const cp of level.checkpoints) {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(
        new THREE.PlaneGeometry(0.14, 2.8),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      pole.position.y = 1.4;
      const flagMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.65), flagMat);
      flag.position.set(0.6, 2.35, 0.02);
      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(0.46, 0.46),
        new THREE.MeshBasicMaterial({ map: this.mats.sprites.smiley, transparent: true })
      );
      face.position.set(0.6, 2.42, 0.05);
      g.add(pole, flag, face);
      g.position.set(cp.x, cp.y, 0.1);
      g.userData = { flagMat };
      this.levelGroup.add(g);
      this.checkpoints.push({ x: cp.x, y: cp.y, activated: false, mesh: g, face });
    }

    // Crackable 3-hit Mystery Gift Eggs (middle of level + before flagpole!)
    const eggDefs = level.eggs || (level.egg ? [level.egg] : []);
    for (const def of eggDefs) {
      const eggGroup = new THREE.Group();
      const eggMesh = createSpritePlane(1.45, 1.55, this.mats.sprites.egg0);
      eggMesh.position.y = footOffset(1.55, SPRITE_BOUNDS.egg.padBottom);
      eggGroup.add(eggMesh);

      // Visual crack progress bar (3 pips) floating above the egg
      const pipMeshes = [];
      const pipBg = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 0.24),
        new THREE.MeshBasicMaterial({ color: 0x0f172a })
      );
      pipBg.position.set(0, 1.92, 0.05);
      eggGroup.add(pipBg);

      for (let i = 0; i < 3; i++) {
        const pip = new THREE.Mesh(
          new THREE.PlaneGeometry(0.4, 0.14),
          new THREE.MeshBasicMaterial({ color: 0x475569 })
        );
        pip.position.set(-0.46 + i * 0.46, 1.92, 0.08);
        eggGroup.add(pip);
        pipMeshes.push(pip);
      }

      eggGroup.position.set(def.x, def.y, 0.45);
      this.levelGroup.add(eggGroup);
      this.eggs.push({
        x: def.x,
        y: def.y,
        halfW: 0.68,
        height: 1.45,
        hits: 0,
        maxHits: 3,
        cracked: false,
        wobbleTimer: 0,
        group: eggGroup,
        mesh: eggMesh,
        pips: pipMeshes
      });
    }

    // Flagpole & Castle
    const flagGroup = new THREE.Group();
    const poleBase = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), this.mats.solid);
    poleBase.position.y = 0.5;
    const pole = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 8.2),
      new THREE.MeshBasicMaterial({ color: 0x80d010 })
    );
    pole.position.y = 4.6;
    const ball = new THREE.Mesh(
      new THREE.CircleGeometry(0.28, 10),
      new THREE.MeshBasicMaterial({ color: 0x80d010 })
    );
    ball.position.y = 8.8;
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 1.0),
      new THREE.MeshBasicMaterial({ color: 0xe52521 })
    );
    flag.position.set(-0.78, 7.8, 0.02);
    flagGroup.add(poleBase, pole, ball, flag);
    flagGroup.position.set(level.flagX, 0, 0.15);
    flagGroup.userData = { flag };
    this.levelGroup.add(flagGroup);
    this.flagpole = { x: level.flagX, mesh: flagGroup, flagY: 7.8, reached: false };

    const castle = createClassicCastleMesh(level.theme);
    castle.position.set(level.castleX, 0, -0.2);
    this.levelGroup.add(castle);

    // Classic NES scenery (clouds, hills, bushes) — tinted by season / time / weather
    const tintScenery = (mesh) => {
      if (mesh.material && mesh.material.color) mesh.material.color.setHex(sceneryTint);
      return mesh;
    };
    if (level.theme === 'overworld' || level.theme === 'sky') {
      for (let x = -2; x < level.castleX + 16; x += 14) {
        const cloud = createClassicCloudMesh();
        cloud.position.set(x + (x % 5), 8.2 + (x % 3) * 0.9, -2);
        this.levelGroup.add(cloud);
        this.clouds.push({ mesh: cloud, speed: 0.25 });
        for (const child of cloud.children) tintScenery(child);
      }
    }
    if (level.theme === 'overworld') {
      for (let x = 2; x < level.castleX + 10; x += 19) {
        const hill = createClassicHillMesh(x % 38 === 2 ? 1.15 : 0.8);
        hill.position.set(x, 1.2, -1.5);
        this.levelGroup.add(hill);
        tintScenery(hill);
      }
      for (let x = 8; x < level.castleX; x += 17) {
        const bush = createClassicBushMesh();
        bush.position.set(x, 0.6, -1.0);
        this.levelGroup.add(bush);
        tintScenery(bush);
      }
    }

    // Trees & Flowers placed along grassy lands (snow-tipped in snow, golden in autumn!)
    if (level.theme !== 'castle' && level.theme !== 'underground') {
      const treeTex =
        level.season === 'snow'
          ? this.mats.sprites.snowTree
          : level.season === 'autumn'
            ? this.mats.sprites.autumnTree
            : level.season === 'spring'
              ? this.mats.sprites.springTree
              : this.mats.sprites.tree;
      for (const seg of level.groundSegments) {
        const startX = Math.max(0.5, seg.x1 + 2.5);
        const endX = Math.min(level.flagX - 5.5, seg.x2 - 2.5);
        for (let tx = startX; tx < endX; tx += 7.5) {
          const useBanana = level.theme === 'overworld' && level.season !== 'snow' && Math.abs(Math.floor(tx * 3)) % 4 === 0;
          const tree = createSpritePlane(2.3, 2.7, useBanana ? this.mats.sprites.bananaTree : treeTex);
          tree.position.set(tx, seg.top + 1.32, -0.45);
          this.levelGroup.add(tree);
          tintScenery(tree);
          this.trees.push({ x: tx, y: seg.top + 2.3, phase: tx * 0.5 });
        }
        for (let fx = startX + 1.5; fx < endX; fx += 3.2) {
          const fTex = Math.floor(fx) % 2 === 0 ? this.mats.sprites.flowerRed : this.mats.sprites.flowerPink;
          const flower = createSpritePlane(0.75, 0.75, fTex);
          flower.position.set(fx, seg.top + 0.34, -0.2);
          this.levelGroup.add(flower);
          tintScenery(flower);
          this.foliage.push({ mesh: flower, x: fx, baseY: seg.top + 0.34, phase: fx * 0.7 });
        }
      }
    }

    // Night atmosphere + rainy weather
    if (isNight) this._buildNightSky(level);
    if (level.timeOfDay === 'sunset') this._buildSunsetSky(level);
    if (isRain) this._buildRain(level);
    this._buildParallax(level, sceneryTint);
    this._buildWaterfalls(level);
    this._buildCritters(level);
    this._buildBouncePads(level);
    // Free-standing magic mushroom pickups placed by the level generator
    for (const ms of level.magicShrooms || []) this._spawnMagicShroom(ms.x, ms.y);
    this._buildVines(level);
    this._buildRamps(level);

    // Environmental physics: snow packs are slick, rain is slightly slick,
    // high sky stages get wind gusts.
    this.tractionScale = level.season === 'snow' ? 0.55 : isRain ? 0.82 : 1;
    this.windStrength =
      level.theme === 'sky' && (isNight || isRain) ? 1.6 : 0;
    this.windStreaks = [];
    if (this.windStrength > 0) this._buildWind();

    // Spatial index for collision queries
    this._buildSecretRoom(level);
    this._buildSecretMarkers(level);
    this._indexSolids();

    this._resetPlayerAtSpawn(keepBig);
    // A level build is the safest moment to re-fit the viewport (tablets may
    // have resized the page while the menu was open).
    this._syncViewport();
    this._emitHUD();
  }

  /**
   * Bonus room reachable from a secret pipe. It lives further right inside the
   * same level (no reload), so score, coins and power-ups stay intact.
   */
  _buildSecretRoom(level) {
    const secrets = level.secretPipes || [];
    if (!secrets.length) return;

    const roomX = Math.ceil(level.castleX + 55);
    const W = 20;
    const H = 4;
    const baseGroundTex = this.mats.groundTextures[level.theme] || this.mats.groundTextures.overworld;
    const tex = baseGroundTex.clone();
    tex.needsUpdate = true;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(W, H);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex }));
    floor.position.set(roomX + W / 2, -H / 2, 0);
    this.levelGroup.add(floor);
    this.solids.push({ x1: roomX, x2: roomX + W, y1: -H, y2: 0, kind: 'ground' });

    // --- Vault dressing: purple→gold backdrop, rainbow arch, gold floor trim ---
    const backdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 24, 20),
      new THREE.MeshBasicMaterial({ map: this.mats.bonusBackdrop })
    );
    backdrop.position.set(roomX + W / 2, 7, -1.6);
    this.levelGroup.add(backdrop);

    const rainbow = [0xef4444, 0xf97316, 0xfde047, 0x22c55e, 0x38bdf8, 0x818cf8, 0xa855f7];
    rainbow.forEach((color, i) => {
      const r = 7.1 - i * 0.3;
      const band = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.3, r, 40, 1, 0, Math.PI),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false })
      );
      band.position.set(roomX + W / 2, -0.5, -1.35 + i * 0.02);
      this.levelGroup.add(band);
    });

    // Glowing golden trim along the floor edge
    const trim = new THREE.Mesh(
      new THREE.PlaneGeometry(W, 0.16),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    trim.position.set(roomX + W / 2, 0.08, 0.05);
    this.levelGroup.add(trim);

    // Twinkling stars scattered across the vault
    let seed = 2027 + Math.round(roomX);
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    for (let i = 0; i < 16; i++) {
      const size = 0.3 + rnd() * 0.26;
      const star = createSpritePlane(size, size, this.mats.sprites.star);
      const sx = roomX + 1.2 + rnd() * (W - 2.4);
      const sy = 2.6 + rnd() * 5.2;
      star.position.set(sx, sy, -0.9 + rnd() * 0.35);
      this.levelGroup.add(star);
      this.secretStars.push({
        mesh: star,
        baseY: sy,
        phase: rnd() * Math.PI * 2,
        speed: 1.4 + rnd() * 1.8
      });
    }

    // Two swaying lanterns hanging from the ceiling
    for (const [lx, ly, ph] of [[roomX + 3.4, 6.6, 0.4], [roomX + W - 3.4, 6.6, 2.1]]) {
      const lantern = createSpritePlane(0.9, 0.9, this.mats.sprites.lantern);
      lantern.position.set(lx, ly, -0.45);
      this.levelGroup.add(lantern);
      this.secretStars.push({ mesh: lantern, baseY: ly, phase: ph, speed: 1.1, sway: true });
    }

    // Side walls so the room is self-contained
    const wallMat = this.mats.bricks[level.theme] || this.mats.bricks.overworld;
    for (const wx of [roomX - 0.5, roomX + W + 0.5]) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 9), wallMat);
      wall.position.set(wx, 4.5, 0.2);
      this.levelGroup.add(wall);
      this.solids.push({ x1: wx - 0.5, x2: wx + 0.5, y1: 0, y2: 9, kind: 'block' });
    }

    // Coin arch + a reward block
    const coinCount = 12;
    for (let i = 0; i < coinCount; i++) {
      const t = i / (coinCount - 1);
      const cx = roomX + 2.4 + t * 13.6;
      const cy = 1.15 + Math.sin(t * Math.PI) * 1.25;
      const mesh = createSpritePlane(0.75, 0.75, this.mats.sprites.coin);
      mesh.position.set(cx, cy, 0.3);
      this.levelGroup.add(mesh);
      this.coinsList.push({ x: cx, y: cy, collected: false, mesh, phase: cx * 0.4 });
    }
    const blockX = roomX + 9;
    const blockMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.mats.question);
    blockMesh.position.set(blockX, 4.5, 0.2);
    this.levelGroup.add(blockMesh);
    const rewardBlock = {
      x: blockX,
      y: 4,
      baseY: 4.5,
      type: 'question',
      reward: 'oneup',
      used: false,
      broken: false,
      coinsLeft: 0,
      bumpTimer: 0,
      mesh: blockMesh,
      solid: { x1: blockX - 0.5, x2: blockX + 0.5, y1: 4, y2: 5, kind: 'block', blockRef: null }
    };
    rewardBlock.solid.blockRef = rewardBlock;
    this.blocks.push(rewardBlock);
    this.solids.push(rewardBlock.solid);

    // Exit pipe on the right side of the room
    const exitX = roomX + W - 2.8;
    const exitH = 1.8;
    const capH = 0.85;
    const bodyH = exitH - capH;
    const body = new THREE.Mesh(new THREE.PlaneGeometry(1.55, bodyH), this.mats.pipeBody);
    body.position.set(exitX, bodyH / 2, 0.2);
    this.levelGroup.add(body);
    const cap = new THREE.Mesh(new THREE.PlaneGeometry(1.85, capH), this.mats.pipeCap);
    cap.position.set(exitX, exitH - capH / 2, 0.25);
    this.levelGroup.add(cap);
    this.solids.push({ x1: exitX - 0.82, x2: exitX + 0.82, y1: 0, y2: exitH, kind: 'pipe' });

    this.secretRoom = {
      x: roomX,
      w: W,
      exitX,
      exitRim: exitH,
      returnPipeX: secrets[0].x,
      returnRim: secrets[0].rim
    };
  }

  /**
   * Down on a secret pipe warps into the bonus room; Down on the exit pipe returns.
   * Requires a FRESH press (edge) plus a short cooldown, otherwise landing back on
   * the warp pipe with Down still held would bounce Mario straight back in.
   */
  _checkSecretWarp(dt) {
    const p = this.player;
    const sr = this.secretRoom;
    const pressedDown = this.keys.down && !this._downPrev;
    this._downPrev = this.keys.down;

    // Clue: the first time Mario walks up to a secret entrance, say so out loud
    if (!p.inSecret && p.grounded) {
      const near = (this.currentLevel.secretPipes || []).find((s) => Math.abs(p.x - s.x) < 2.6);
      if (near && !this._secretHinted.has(near.x)) {
        this._secretHinted.add(near.x);
        this._spawnPopup(near.x, near.rim + 1.1, 'PRESS ↓ FOR SECRET ROOM', '#fde047');
        sound.playPowerUpAppear();
      }
    }

    if (this._warpCooldown > 0) {
      this._warpCooldown = Math.max(0, this._warpCooldown - dt);
      return;
    }
    if (!sr || !p.grounded || !pressedDown) return;
    if (!p.inSecret) {
      const sp = (this.currentLevel.secretPipes || []).find(
        (s) => Math.abs(p.x - s.x) < 0.6 && Math.abs(p.y - s.rim) < 0.25
      );
      if (!sp) return;
      p.inSecret = true;
      p.x = sr.x + 2.2;
      p.y = 0.1;
      p.vx = 0;
      p.vy = 0;
      p.grounded = false;
      this._warpCooldown = 0.7;
      this.camBaseX = p.x + 3;
      sound.playEggHatch();
      for (const [i, c] of [0xfde047, 0xf472b6, 0x38bdf8, 0xa7f3d0, 0xfb923c, 0xa855f7].entries()) {
        this._spawnParticles(p.x + (i - 2.5) * 0.35, p.y + 1.2, c, 5, 6.5);
      }
      this._spawnPopup(p.x, p.y + 1.8, 'SECRET ROOM!', '#fde047');
    } else if (Math.abs(p.x - sr.exitX) < 0.6 && Math.abs(p.y - sr.exitRim) < 0.25) {
      p.inSecret = false;
      p.x = sr.returnPipeX;
      p.y = sr.returnRim + 0.05;
      p.vx = 0;
      p.vy = 0;
      p.grounded = false;
      this._warpCooldown = 0.7;
      this.camBaseX = p.x + 3;
      sound.playSelect();
      this._spawnParticles(p.x, p.y + 0.8, 0xa7f3d0, 10, 6);
      this._spawnPopup(p.x, p.y + 1.8, 'BACK TO THE COURSE', '#a7f3d0');
    }
  }

  /** Thin drifting streaks that visualise sky wind gusts. */
  _buildWind() {
    const streakGeo = new THREE.PlaneGeometry(1.6, 0.06);
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.18,
        depthWrite: false
      });
      const m = new THREE.Mesh(streakGeo, mat);
      m.position.set(Math.random() * 40 - 10, 2 + Math.random() * 8, -0.6);
      this.levelGroup.add(m);
      this.windStreaks.push({ mesh: m, mat, speed: 5 + Math.random() * 4, phase: Math.random() * 8 });
    }
  }

  /** Tileable silhouette layers that scroll slower than the camera (depth cue). */
  _buildParallax(level, tint) {
    const theme = level.theme;
    const sets = {
      overworld: [
        { kind: 'hills', y: 1.5, factor: 0.32, opacity: 0.5 },
        { kind: 'trees', y: 1.1, factor: 0.58, opacity: 0.7 },
        { kind: 'mountains', y: 1.5, factor: 0.2, opacity: 0.5 }
      ],
      sky: [
        { kind: 'clouds', y: 8.4, factor: 0.3, opacity: 0.45 },
        { kind: 'islands', y: 3.0, factor: 0.55, opacity: 0.55 }
      ],
      underground: [
        { kind: 'cave', y: 7.4, factor: 0.42, opacity: 0.6 }
      ],
      castle: [
        { kind: 'castle', y: 1.3, factor: 0.45, opacity: 0.55 }
      ]
    };
    const layers = sets[theme] || sets.overworld;
    const width = level.castleX + 80;
    const startX = -40;

    layers.forEach((def, i) => {
      const tileW = 6.4; // world width covered by one 128x40 tile
      const tex = createParallaxTexture(def.kind);
      tex.repeat.set(Math.max(1, width / tileW), 1);
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(width, 2.0),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: def.opacity, depthWrite: false })
      );
      mesh.position.set(startX + width / 2, def.y, -4.3 - i * 1.3);
      mesh.material.color.setHex(tint);
      this.levelGroup.add(mesh);
      this.parallaxLayers.push({ tex, tileW, factor: def.factor });
    });
  }

  /** Stars, pixel moon, fireflies and a subtle night tint over the background scenery. */
  _buildNightSky(level) {
    const starGeo = new THREE.PlaneGeometry(1, 1);
    const makeStars = (count, opacity) => {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity, depthWrite: false });
      const inst = new THREE.InstancedMesh(starGeo, mat, count);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < count; i++) {
        const size = 0.055 + Math.random() * 0.075;
        dummy.position.set((Math.random() - 0.5) * 46, -4 + Math.random() * 20, -3.2);
        dummy.scale.set(size, size, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      return inst;
    };
    this.skyStarsA = makeStars(95, 0.95);
    this.skyStarsB = makeStars(75, 0.55);
    this.skyGroup.add(this.skyStarsA, this.skyStarsB);

    if (level.theme !== 'underground') {
      const moon = new THREE.Mesh(
        new THREE.PlaneGeometry(2.7, 2.7),
        new THREE.MeshBasicMaterial({ map: this.mats.sprites.moon, transparent: true, depthWrite: false })
      );
      moon.position.set(5.6, 10.3, -3.0);
      this.skyGroup.add(moon);
      this.moonMesh = moon;
    }

    // Subtle darkening layer for background scenery only (keeps gameplay layers crisp)
    const tint = new THREE.Mesh(
      new THREE.PlaneGeometry(level.castleX + 70, 28),
      new THREE.MeshBasicMaterial({ color: 0x0a1024, transparent: true, opacity: 0.34, depthWrite: false })
    );
    tint.position.set((level.castleX + 70) / 2 - 26, 5, -0.35);
    this.levelGroup.add(tint);

    // Drifting fireflies for a living night sky
    const flyGeo = new THREE.PlaneGeometry(0.13, 0.13);
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.8, depthWrite: false });
      const m = new THREE.Mesh(flyGeo, mat);
      const x = 4 + Math.random() * Math.max(8, level.flagX - 6);
      const y = 1.1 + Math.random() * 3.4;
      m.position.set(x, y, 0.95);
      this.levelGroup.add(m);
      this.fireflies.push({
        mesh: m,
        mat,
        baseX: x,
        baseY: y,
        phase: Math.random() * Math.PI * 2,
        speed: 0.5 + Math.random() * 0.8
      });
    }

    // Warm lanterns drifting gently in the night sky
    for (let i = 0; i < 10; i++) {
      const lm = createSpritePlane(0.52, 0.72, this.mats.sprites.lantern);
      const lx = 6 + Math.random() * Math.max(8, level.flagX - 10);
      const ly = 1 + Math.random() * 5;
      lm.position.set(lx, ly, -0.45);
      this.levelGroup.add(lm);
      this.lanterns.push({ mesh: lm, x: lx, baseY: ly, phase: Math.random() * Math.PI * 2, speed: 0.2 + Math.random() * 0.3 });
    }
  }

  /** Instanced rain streaks with slanted fall, puddle ripples and occasional lightning. */
  _buildRain(level) {
    const count = level.theme === 'underground' ? 150 : 230;
    const dropGeo = new THREE.PlaneGeometry(0.05, 0.62);
    const dropMat = new THREE.MeshBasicMaterial({
      color: 0xcfe6ff,
      transparent: true,
      opacity: 0.36,
      depthWrite: false
    });
    const mesh = new THREE.InstancedMesh(dropGeo, dropMat, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    this.levelGroup.add(mesh);

    const drops = [];
    const camX = this.camera.position.x;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const d = {
        x: camX + (Math.random() - 0.5) * 42,
        y: Math.random() * 16 - 2,
        speed: 16 + Math.random() * 9,
        len: 0.85 + Math.random() * 0.7
      };
      drops.push(d);
      // Seed the instance matrix so nothing renders at the origin before the first step
      dummy.position.set(d.x, d.y, 0.86);
      dummy.rotation.z = 0.16;
      dummy.scale.set(1, d.len, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.rain = { mesh, drops, dummy: new THREE.Object3D(), splashTimer: 0 };
  }

  /** Small pool of expanding ripple rings reused by water surfaces and rain puddles. */
  _initRipplePool() {
    const geo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.mats.sprites.ripple,
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.position.z = 0.78;
      this.levelGroup.add(mesh);
      this.ripples.push({ mesh, mat, life: 0, maxLife: 1, s0: 1, s1: 2, peak: 0.7, active: false });
    }
  }

  _spawnRipple(x, y, s0, s1, life, peak = 0.75) {
    for (const r of this.ripples) {
      if (r.active) continue;
      r.active = true;
      r.life = life;
      r.maxLife = life;
      r.s0 = s0;
      r.s1 = s1;
      r.peak = peak;
      r.mesh.visible = true;
      r.mesh.position.set(x, y, 0.78);
      r.mesh.scale.set(s0, s0 * 0.5, 1);
      r.mat.opacity = peak;
      return;
    }
  }

  _updateRipples(dt) {
    for (const r of this.ripples) {
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      const s = r.s0 + (r.s1 - r.s0) * t;
      r.mesh.scale.set(s, s * 0.5, 1);
      r.mat.opacity = r.peak * (1 - t);
    }
  }

  _groundTopAt(x) {
    const lvl = this.currentLevel;
    if (!lvl) return null;
    for (const s of lvl.groundSegments) {
      if (x >= s.x1 && x <= s.x2) return s.top;
    }
    return null;
  }

  _resetPlayerAtSpawn(keepBig = false) {
    this.player.x = this.spawnPoint.x;
    this.player.y = this.spawnPoint.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.grounded = false;
    this.player.onPlatform = null;
    this.player.inWater = false;
    const wasBig = this.player.isBig;
    this.player.isBig = keepBig;
    this.player.hearts = this.player.maxHearts;
    this.player.height = keepBig ? 1.48 : 0.98;
    this.player.invulnTimer = 1.0;
    this.player.dead = false;
    this.player.deathTimer = 0;
    this.player.flagSlide = false;
    this.player.facing = 1;
    this.player.starTimer = 0;
    this.player.inWater = false;
    this.player.inSecret = false;
    this.player.onVine = null;
    this.fxFlash = 0;
    if (wasBig !== keepBig) this._notifyPowerState();
    this.playerMesh.visible = true;
    this._syncPlayerSpriteSize();
    this.playerMesh.position.set(this.player.x, this.player.y + this.player.height / 2, 1.0);
    this.playerMesh.rotation.z = 0;

    const minCamX = this.player.x + 1.5;
    this.camBaseX = Math.max(minCamX, this.player.x + 3.0);
    this.camera.position.set(this.camBaseX, 5.0, 10);
  }

  _syncPlayerSpriteSize() {
    const h = this.player.isBig ? 1.6 : 1.12;
    this.playerMesh.scale.set(this.player.facing * (h / 1.18), h / 1.18, 1);
  }

  setState(newState) {
    this.state = newState;
    if (newState === 'playing' && this.currentLevel) {
      sound.startBGM(this.currentLevel.theme, this.bgmVariant());
    } else if (newState === 'paused' || newState === 'menu' || newState === 'gameOver') {
      sound.stopBGM();
    }
  }

  /** Music variant for the current level: night / rain / day. */
  bgmVariant() {
    const lvl = this.currentLevel;
    if (!lvl) return 'day';
    if (lvl.timeOfDay === 'night') return 'night';
    if (lvl.weather === 'rain') return 'rain';
    return 'day';
  }

  _emitHUD() {
    if (!this.callbacks.onHUDUpdate || !this.currentLevel) return;
    const boss = this.enemies.find((e) => e.type === 'boss' && e.alive);
    this.callbacks.onHUDUpdate({
      score: this.score,
      coins: this.coins,
      world: this.currentLevel.id,
      progress: this._levelProgress(),
      time: Math.max(0, Math.ceil(this.timeLeft)),
      timeLimit: this.currentLevel.timeLimit || 300,
      lives: this.lives,
      bullets: this.bullets,
      hearts: this.player.hearts,
      maxHearts: this.player.maxHearts,
      stars: this.starsCollected,
      isBig: this.player.isBig,
      starTimer: this.player.starTimer,
      bossHp: boss ? boss.hp : 0,
      bossMax: boss ? boss.maxHp : 0
    });
  }

  /** How far through the stage Mario is (0..1) — drives the HUD progress bar. */
  _levelProgress() {
    const lvl = this.currentLevel;
    const p = this.player;
    if (!lvl || !p) return 0;
    if (p.inSecret) return 1; // the bonus room lives past the flag
    const startX = (lvl.spawn && lvl.spawn.x) || 0;
    const span = Math.max(1, (lvl.flagX || 1) - startX);
    return Math.max(0, Math.min(1, (p.x - startX) / span));
  }

  /** Lets the UI persist Mario's powered-up state (kept across levels, lost on death). */
  _notifyPowerState() {
    if (this.callbacks.onPowerStateChange) {
      this.callbacks.onPowerStateChange(!!this.player.isBig);
    }
  }

  _spawnPopup(worldX, worldY, text, color = '#fde047') {
    if (!this.callbacks.onPopup) return;
    const v = new THREE.Vector3(worldX, worldY, 0);
    v.project(this.camera);
    const sx = (v.x * 0.5 + 0.5) * this.viewW;
    const sy = (-v.y * 0.5 + 0.5) * this.viewH;
    this.callbacks.onPopup(sx, sy, text, color);
  }

  _spawnParticles(x, y, color = 0xfcd828, count = 8, speed = 6, gravity = 26, lift = 3.5) {
    // Reuse one geometry + one material per colour (no per-burst allocations)
    let mat = this._particleMats.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color });
      this._particleMats.set(color, mat);
      this._sharedAssets.add(mat);
    }
    const geo = this._particleGeo;
    const n = this.reducedMotion ? Math.max(1, Math.round(count * 0.5)) : count;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, 0.9);
      this.levelGroup.add(m);
      const angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.4;
      const spd = speed * (0.45 + Math.random() * 0.65);
      this.particles.push({
        mesh: m,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd + lift,
        gravity,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7
      });
    }
  }

  _step(dt) {
    if (!this.currentLevel) return;
    this.elapsed += dt;
    this._pollGamepad();

    // Snow Season gentle snowfall
    for (const sf of this.snowflakes) {
      sf.mesh.position.y -= sf.speedY * dt;
      sf.mesh.position.x += (Math.sin(this.elapsed * 1.4 + sf.phase) * 0.5 + sf.driftX) * dt;
      if (sf.mesh.position.y < -2) {
        sf.mesh.position.y = 12.5;
        sf.mesh.position.x = this.camera.position.x + (Math.random() - 0.5) * 30;
      }
    }

    // Autumn Season drifting leaves
    for (const lf of this.autumnLeaves) {
      lf.mesh.position.y -= lf.speedY * dt;
      lf.mesh.position.x += (Math.sin(this.elapsed * 2.1 + lf.phase) * 0.9 + lf.driftX) * dt;
      lf.mesh.rotation.z += dt * (lf.spin || 2.2);
      if (lf.mesh.position.y < -2) {
        lf.mesh.position.y = 12.5;
        lf.mesh.position.x = this.camera.position.x + (Math.random() - 0.5) * 30;
      }
    }

    // Flickering Fireplaces
    for (const fp of this.fireplaces) {
      fp.mesh.material.map =
        Math.floor(this.elapsed * 7 + fp.phase) % 2 === 0
          ? this.mats.sprites.fireplace1
          : this.mats.sprites.fireplace2;
    }

    // Gentle cloud drift
    for (const c of this.clouds) {
      c.mesh.position.x -= c.speed * dt;
      if (c.mesh.position.x < -12) c.mesh.position.x = this.currentLevel.castleX + 18;
    }

    // Parallax background layers scroll slower than the camera
    for (const pl of this.parallaxLayers) {
      pl.tex.offset.x = (-this.camera.position.x * pl.factor) / pl.tileW;
    }

    // Wind gust streaks drift with the current gust direction
    if (this.windStreaks.length) {
      const gust = Math.sin(this.elapsed * 0.85);
      const camXw = this.camera.position.x;
      for (const w of this.windStreaks) {
        w.mesh.position.x += gust * w.speed * dt;
        w.mesh.position.y = 2 + ((w.phase + this.elapsed * 0.25) % 8);
        w.mesh.scale.x = 0.7 + Math.abs(gust) * 0.8;
        w.mat.opacity = 0.06 + Math.abs(gust) * 0.2;
        if (w.mesh.position.x < camXw - 22) w.mesh.position.x = camXw + 22;
        else if (w.mesh.position.x > camXw + 22) w.mesh.position.x = camXw - 22;
      }
    }

    // Animated water: scrolling surface, bobbing foam, shimmering reflections, surface ripples
    for (const wz of this.waterZones) {
      wz.surfTex.offset.x += dt * 0.22;
      wz.foam.position.y = wz.baseTop + Math.sin(this.elapsed * 3.2 + wz.x1) * 0.05;
      wz.surface.position.y = wz.baseSurfaceY + Math.sin(this.elapsed * 2.6 + wz.x1) * 0.04;
      for (const r of wz.reflections) {
        r.mesh.scale.y = 0.78 + Math.sin(this.elapsed * 2.4 + r.phase) * 0.22;
        r.mesh.material.opacity = 0.22 + Math.sin(this.elapsed * 3.1 + r.phase) * 0.12;
      }
      wz.rippleTimer -= dt;
      if (wz.rippleTimer <= 0) {
        wz.rippleTimer = 0.8 + Math.random() * 0.9;
        const span = Math.max(0.2, wz.x2 - wz.x1 - 1.4);
        this._spawnRipple(wz.x1 + 0.7 + Math.random() * span, wz.yTop - 0.3, 0.5, 1.4, 1.15, 0.7);
      }
    }
    this._updateRipples(dt);

    // Night sky: parallax-free star layer, twinkle, slow moon drift, drifting fireflies
    if (this.skyStarsA || this.skyStarsB) {
      this.skyGroup.position.x = this.camera.position.x;
      if (this.skyStarsA) this.skyStarsA.material.opacity = 0.7 + Math.sin(this.elapsed * 2.1) * 0.28;
      if (this.skyStarsB) this.skyStarsB.material.opacity = 0.45 + Math.sin(this.elapsed * 1.4 + 1.9) * 0.33;
      if (this.moonMesh) this.moonMesh.position.x = 5.6 + Math.sin(this.elapsed * 0.22) * 0.9;
    }
    for (const f of this.fireflies) {
      f.mesh.position.x = f.baseX + Math.sin(this.elapsed * f.speed + f.phase) * 1.7;
      f.mesh.position.y = f.baseY + Math.sin(this.elapsed * f.speed * 1.7 + f.phase * 2) * 0.55;
      f.mat.opacity = 0.35 + Math.sin(this.elapsed * 3 * f.speed + f.phase) * 0.45;
    }

    // Lanterns, waterfalls and critters
    for (const ln of this.lanterns) {
      ln.mesh.position.y = ln.baseY + Math.sin(this.elapsed * ln.speed + ln.phase) * 0.5;
      ln.mesh.position.x = ln.x + Math.sin(this.elapsed * 0.35 + ln.phase) * 0.5;
    }
    for (const wf of this.waterfalls) {
      wf.tex.offset.y -= dt * 0.9;
      wf.mistTimer -= dt;
      if (wf.mistTimer <= 0) {
        wf.mistTimer = 0.16;
        if (Math.abs(wf.x - this.camera.position.x) < 16) {
          this._spawnParticles(wf.x + (Math.random() - 0.5) * 1.2, wf.bottom + 0.2, 0xe0f2fe, 1, 1.4, 4, 0.4);
          if (Math.random() < 0.3) this._spawnRipple(wf.x + (Math.random() - 0.5), wf.bottom + 0.12, 0.25, 0.7, 0.5, 0.5);
        }
      }
    }
    for (const cr of this.critters) {
      if (cr.type === 'fish') {
        cr.x += cr.vx * dt;
        if (cr.x < cr.minX) { cr.x = cr.minX; cr.vx = Math.abs(cr.vx); }
        else if (cr.x > cr.maxX) { cr.x = cr.maxX; cr.vx = -Math.abs(cr.vx); }
        cr.mesh.position.set(cr.x, cr.y + Math.sin(this.elapsed * 4 + cr.phase) * 0.12, 0.4);
        cr.mesh.scale.x = cr.vx >= 0 ? 1 : -1;
      } else if (cr.type === 'rabbit') {
        cr.x += cr.vx * dt;
        if (cr.x < cr.minX) { cr.x = cr.minX; cr.vx = Math.abs(cr.vx); }
        else if (cr.x > cr.maxX) { cr.x = cr.maxX; cr.vx = -Math.abs(cr.vx); }
        const hop = Math.abs(Math.sin(this.elapsed * 3.2 + cr.phase));
        cr.mesh.position.set(cr.x, cr.y + hop * 0.34, -0.3);
        cr.mesh.scale.x = cr.vx >= 0 ? 1 : -1;
      } else {
        const flap = Math.abs(Math.sin(this.elapsed * 12 + cr.phase));
        cr.mesh.position.set(cr.x + Math.sin(this.elapsed * 1.6 + cr.phase) * 0.9, cr.y + Math.sin(this.elapsed * 2.3 + cr.phase) * 0.45, -0.25);
        cr.mesh.scale.set(0.7 + flap * 0.5, 0.8 + flap * 0.3, 1);
      }
    }
    for (const bp of this.bouncePads) {
      if (bp.squash > 0) {
        bp.squash = Math.max(0, bp.squash - dt);
        bp.mesh.scale.y = 1 - 0.4 * (bp.squash / 0.2);
        bp.mesh.scale.x = 1 + 0.25 * (bp.squash / 0.2);
      } else {
        bp.mesh.scale.y = 1 + Math.sin(this.elapsed * 3 + bp.x) * 0.05;
        bp.mesh.scale.x = 1;
      }
    }
    for (const sm of this.secretMarkers) {
      sm.mesh.position.y = sm.baseY + Math.sin(this.elapsed * 3 + sm.phase) * 0.18;
      sm.mesh.material.opacity = 0.78 + Math.sin(this.elapsed * 5 + sm.phase) * 0.22;
      const sk = 0.85 + Math.sin(this.elapsed * 3 + sm.phase) * 0.15;
      sm.ring.scale.set(sk, 1, 1);
      sm.ring.material.opacity = 0.3 + Math.sin(this.elapsed * 3 + sm.phase) * 0.18;
    }

    // Secret vault: twinkling stars, swaying lanterns and drifting golden motes
    for (const st of this.secretStars) {
      st.mesh.position.y = st.baseY + Math.sin(this.elapsed * st.speed + st.phase) * 0.2;
      if (st.sway) {
        st.mesh.rotation.z = Math.sin(this.elapsed * st.speed + st.phase) * 0.14;
        st.mesh.material.opacity = 0.9 + Math.sin(this.elapsed * 4 + st.phase) * 0.1;
      } else {
        const tw = 0.72 + Math.abs(Math.sin(this.elapsed * st.speed + st.phase)) * 0.5;
        st.mesh.scale.set(tw, tw, 1);
        st.mesh.material.opacity = 0.5 + Math.abs(Math.sin(this.elapsed * st.speed * 1.6 + st.phase)) * 0.5;
      }
    }
    if (this.secretRoom && this.player.inSecret && this.state === 'playing') {
      this.secretSparkleTimer -= dt;
      if (this.secretSparkleTimer <= 0) {
        this.secretSparkleTimer = 0.1;
        const sx = this.secretRoom.x + 1 + Math.random() * (this.secretRoom.w - 2);
        const color = Math.random() > 0.5 ? 0xfde047 : 0xfef9c3;
        this._spawnParticles(sx, 0.3 + Math.random() * 2.6, color, 1, 0.7, -1.8, 0.5);
      }
    }

    // Rain: slanted instanced streaks, ground splashes and occasional lightning
    if (this.rain) {
      const camX = this.camera.position.x;
      const dummy = this.rain.dummy;
      for (let i = 0; i < this.rain.drops.length; i++) {
        const d = this.rain.drops[i];
        d.y -= d.speed * dt;
        d.x += 2.4 * dt;
        if (d.y < -3) {
          d.y = 13 + Math.random() * 2;
          d.x = camX + (Math.random() - 0.5) * 42;
        }
        dummy.position.set(d.x, d.y, 0.86);
        dummy.rotation.z = 0.16;
        dummy.scale.set(1, d.len, 1);
        dummy.updateMatrix();
        this.rain.mesh.setMatrixAt(i, dummy.matrix);
      }
      this.rain.mesh.instanceMatrix.needsUpdate = true;

      this.rain.splashTimer -= dt;
      if (this.rain.splashTimer <= 0) {
        this.rain.splashTimer = 0.075;
        const sx = camX + (Math.random() - 0.5) * 20;
        const groundTop = this._groundTopAt(sx);
        if (groundTop !== null) this._spawnRipple(sx, groundTop + 0.05, 0.2, 0.62, 0.42, 0.5);
      }
    }
    if (this.currentLevel.weather === 'rain' && this.currentLevel.theme !== 'underground') {
      this.lightning.timer -= dt;
      if (this.lightning.timer <= 0) {
        this.lightning.timer = 8 + Math.random() * 10;
        this.lightning.flash = 0.55;
        this.lightning.active = true;
        sound.playThunder();
      }
      if (this.lightning.flash > 0) {
        this.lightning.flash = Math.max(0, this.lightning.flash - dt * 3.2);
        if (this.scene.background && this.scene.background.copy) {
          this.scene.background.copy(this.baseSkyColor).lerp(this.flashColor, this.lightning.flash * 0.5);
        }
      } else if (this.lightning.active) {
        this.lightning.active = false;
        if (this.scene.background && this.scene.background.copy) {
          this.scene.background.copy(this.baseSkyColor);
        }
      }
    }

    // Coin shimmer bob
    for (const c of this.coinsList) {
      if (c.collected) continue;
      c.mesh.position.y = c.y + Math.sin(this.elapsed * 4.5 + c.phase) * 0.08;
    }
    for (const sc of this.starCoinsList) {
      if (sc.collected) continue;
      sc.mesh.position.y = sc.y + Math.sin(this.elapsed * 3.5 + sc.phase) * 0.14;
    }

    // Moving platforms
    for (const mp of this.movingPlatforms) {
      mp.prevX = mp.x;
      mp.prevY = mp.y;
      mp.phase += dt * mp.speed;
      if (mp.axis === 'x') mp.x = mp.originX + Math.sin(mp.phase) * mp.amp;
      else mp.y = mp.originY + Math.sin(mp.phase) * mp.amp;
      mp.dx = mp.x - mp.prevX;
      mp.dy = mp.y - mp.prevY;
      mp.mesh.position.set(mp.x, mp.y, 0.2);
    }

    // Firebars, rotating saw blades
    for (const h of this.hazards) {
      if (h.type === 'firebar') {
        h.angle += dt * h.speed;
        h.arm.rotation.z = h.angle;
      } else if (h.type === 'blade') {
        h.phase += dt * h.speed;
        h.x = h.originX + Math.sin(h.phase) * h.amp;
        h.mesh.position.x = h.x;
        h.mesh.rotation.z -= dt * 11;
      }
    }

    // Piranha plants
    this._updatePiranhas(dt);
    if (this.foliage.length || this.trees.length) this._updateFoliage(dt);
    if (this.coinComboTimer > 0) this.coinComboTimer = Math.max(0, this.coinComboTimer - dt);

    // Star power timer + sparkle trail
    if (this.state === 'playing' && this.player.starTimer > 0) {
      this.player.starTimer = Math.max(0, this.player.starTimer - dt);
      if (Math.random() < dt * 22) {
        this._spawnParticles(
          this.player.x + (Math.random() - 0.5) * 0.7,
          this.player.y + Math.random() * this.player.height,
          0xfde047,
          1,
          2.2
        );
      }
    }

    // Underwater: bubbles + viewport tint
    if (this.player.inWater && this.state === 'playing') {
      this.bubbleTimer -= dt;
      if (this.bubbleTimer <= 0) {
        this.bubbleTimer = 0.34;
        this._spawnParticles(
          this.player.x + (Math.random() - 0.5) * 0.5,
          this.player.y + this.player.height * 0.6,
          0xdff4ff,
          2,
          1.4,
          -7,
          1.2
        );
      }
    }
    if (this.waterTint) {
      const showTint = this.player.inWater && this.state === 'playing';
      this.waterTint.visible = showTint;
      if (showTint) {
        this.waterTint.position.x = this.camera.position.x;
        this.waterTint.position.y = this.camera.position.y;
        this.waterTint.scale.set(this.camera.right * 2.4, this.camera.top * 2.4, 1);
      }
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.levelGroup.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= (p.gravity ?? 26) * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
    }

    // Menu gentle camera framing
    if (this.state === 'menu') {
      const panX = 10 + Math.sin(this.elapsed * 0.2) * 3.5;
      this.camBaseX = panX;
      this.camera.position.set(panX, 5.0, 10);
      if (this.skyStarsA || this.skyStarsB) this.skyGroup.position.x = panX;
      return;
    }

    if (this.state !== 'playing') return;

    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft <= 0 && !this.player.dead && !this.player.flagSlide) {
      this._killPlayer();
    }

    // Bumped blocks animation
    for (const b of this.blocks) {
      if (b.bumpTimer > 0) {
        b.bumpTimer = Math.max(0, b.bumpTimer - dt);
        const offset = Math.sin((b.bumpTimer / 0.16) * Math.PI) * 0.34;
        b.mesh.position.y = b.baseY + offset;
      }
    }

    if (this.player.dead) {
      this.player.deathTimer += dt;
      this.player.vy -= 30 * dt;
      this.player.y += this.player.vy * dt;
      this.playerMesh.position.set(this.player.x, this.player.y + this.player.height / 2, 1.0);
      if (this.player.deathTimer > 1.4) {
        this._handleAfterDeath();
      }
      this._emitHUD();
      return;
    }

    if (this.player.flagSlide) {
      this.player.y = Math.max(0.0, this.player.y - 6.8 * dt);
      if (this.flagpole) {
        this.flagpole.flagY = Math.max(1.4, this.flagpole.flagY - 6.8 * dt);
        this.flagpole.mesh.userData.flag.position.y = this.flagpole.flagY;
      }
      this.playerMesh.position.set(this.player.x, this.player.y + this.player.height / 2, 1.0);
      this._updateCamera(dt);
      if (this.player.y <= 0.05) {
        this.player.flagSlide = false;
        this.player.vy = 9.6;
        this.victoryTimer = 1.0;
        this._spawnParticles(this.player.x + 1, 5.5, 0xfcd828, 16, 9);
        this._spawnParticles(this.player.x - 1, 6.2, 0xe52521, 12, 8);
      }
      this._emitHUD();
      return;
    }

    // Victory dance before the level-complete card
    if (this.victoryTimer > 0) {
      this.victoryTimer -= dt;
      const p = this.player;
      p.vy -= 38 * dt;
      p.y += p.vy * dt;
      if (p.y <= 0) {
        p.y = 0;
        p.vy = 9.6;
        this._spawnParticles(p.x, p.y + 0.1, 0xfde047, 5, 4);
      }
      this.playerMesh.position.set(p.x, p.y + p.height / 2, 1.0);
      this._syncPlayerSpriteSize();
      this.playerMesh.material.map =
        Math.floor(this.elapsed * 9) % 2 === 0 ? this.mats.sprites.marioJump : this.mats.sprites.marioWalk1;
      if (Math.random() < dt * 34) {
        const cols = [0xf87171, 0xfbbf24, 0x4ade80, 0x60a5fa];
        this._spawnParticles(p.x + (Math.random() - 0.5) * 4, 4.2 + Math.random() * 1.6, cols[Math.floor(Math.random() * 4)], 3, 4.2);
      }
      if (this.victoryTimer <= 0) this._completeLevel();
      this._updateCamera(dt);
      this._emitHUD();
      return;
    }

    if (this.throwCooldown > 0) this.throwCooldown = Math.max(0, this.throwCooldown - dt);

    this._updatePlayerPhysics(dt);
    this._checkSecretWarp(dt);
    this._updateProjectiles(dt);
    this._updateEggs(dt);
    this._updateGiftVisuals(dt);
    this._updateTreasures();
    this._updateVolcanoes(dt);
    this._updateMushrooms(dt);
    this._updateEnemies(dt);
    this._checkCollectibles();
    this._checkSnowmen();
    this._checkCheckpoints();
    this._checkHazards();
    this._checkFlagpole();
    this._updatePlayerAnimation(dt);
    this._updateCamera(dt);
    this._emitHUD();
  }

  _updatePlayerPhysics(dt) {
    const p = this.player;
    const gravity = this.currentLevel.gravity || 38;

    if (p.invulnTimer > 0) {
      p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      this.playerMesh.visible = Math.floor(p.invulnTimer * 18) % 2 === 0;
    } else {
      this.playerMesh.visible = true;
    }

    // --- Vines: grab, climb up/down, let go sideways ---
    if (this.vines.length) {
      const nearVine = this._vineAt(p.x, p.y, p.height);
      if (p.onVine) {
        if (nearVine === null) p.onVine = null;
      } else if (
        nearVine &&
        (this.keys.jump || this.keys.down) &&
        (p.grounded === false || nearVine.ladder) && // ladders can be taken from the ground
        this.jumpHoldTimer <= 0
      ) {
        p.onVine = nearVine;
        p.vx = 0;
        p.vy = 0;
      }
      if (p.onVine) {
        const v = p.onVine;
        const dirX = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
        if (dirX !== 0) {
          p.onVine = null;
          p.vx = dirX * 5.4;
          p.vy = 2.4;
        } else {
          p.vx = 0;
          p.x = v.x;
          p.vy = this.keys.jump ? 4.4 : this.keys.down ? -4.4 : 0;
          p.y = THREE.MathUtils.clamp(p.y + p.vy * dt, v.bottom - 0.1, v.top - 0.5);
          p.grounded = false;
          p.onPlatform = null;
          this.jumpBufferTimer = 0;
          this.coyoteTimer = 0;
          this.playerMesh.position.set(p.x, p.y + p.height / 2, 1.0);
          this._syncPlayerSpriteSize();
          return;
        }
      }
    }

    // Carry player on moving platform
    if (p.grounded && p.onPlatform) {
      p.x += p.onPlatform.dx;
      p.y += p.onPlatform.dy;
    }

    // Check if Mario is inside a swimmable water zone
    let inWater = false;
    for (const wz of this.waterZones) {
      if (p.x >= wz.x1 && p.x <= wz.x2 && p.y + 0.35 <= wz.yTop && p.y >= wz.yBottom - 1) {
        inWater = true;
        break;
      }
    }

    // Splash feedback when entering / leaving water
    if (inWater !== p.inWater) {
      if (inWater) {
        this._spawnParticles(p.x, p.y + 0.35, 0xcbeafe, 9, 5.5);
        this._spawnRipple(p.x, p.y + 0.3, 0.5, 1.5, 0.65, 0.85);
        sound.playSplash();
      } else {
        this._spawnParticles(p.x, p.y + 0.4, 0xe0f2fe, 6, 4.5);
      }
      p.inWater = inWater;
    }

    // Horizontal movement — crisp traction & air braking so descending pipes never slides into pits!
    // Snow packs are slick and rain is slightly slick (season / weather physics).
    const traction = inWater ? 1 : this.tractionScale;
    const maxSpeed = inWater ? 5.8 : this.keys.run ? 11.2 : 8.2 * this.touchSpeedScale;
    const accel = inWater ? 26 : (p.grounded ? 56 : 36) * (0.62 + 0.38 * traction);
    const friction = inWater ? 22 : (p.grounded ? 60 : 20) * traction;

    if (this.keys.left && !this.keys.right) {
      p.vx -= accel * dt;
      p.facing = -1;
    } else if (this.keys.right && !this.keys.left) {
      p.vx += accel * dt;
      p.facing = 1;
    } else {
      if (Math.abs(p.vx) <= friction * dt) p.vx = 0;
      else p.vx -= Math.sign(p.vx) * friction * dt;
    }

    // Sky wind gusts nudge airborne Mario
    if (!inWater && !p.grounded && this.windStrength > 0) {
      p.vx += Math.sin(this.elapsed * 0.85) * this.windStrength * dt;
    }

    p.vx = THREE.MathUtils.clamp(p.vx, -maxSpeed, maxSpeed);

    // Coyote time & jump buffer
    if (p.grounded) this.coyoteTimer = 0.16;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    if (inWater) {
      // Swim upward stroke anytime you press Jump in water! Near the surface it
      // turns into a leap that carries Mario out onto the bank.
      if (this.jumpBufferTimer > 0) {
        const top = this._waterTopAt(p);
        p.vy = top !== null && p.y + 0.35 >= top - 0.9 ? 12.6 : 9.2;
        this.jumpBufferTimer = 0;
        sound.playJump(false);
        this._spawnParticles(p.x, p.y + 0.5, 0xe0f2fe, 4, 2.2);
      }
      p.vy = Math.max(-5.2, p.vy - gravity * 0.24 * dt);
      // Soft floor at bottom of water pool so you can swim back up instead of dying!
      if (p.y < -2.6 && p.vy < 0) {
        p.y = -2.6;
        p.vy = 0;
      }
    } else {
      // High, snappy NES jump (4.65+ tiles high!)
      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) this._startJump(p);

      // Variable jump height gravity — a freshly started jump keeps full gravity
      // for a few frames, so even the quickest tap still reads as a real jump.
      if (this.jumpHoldTimer > 0) this.jumpHoldTimer = Math.max(0, this.jumpHoldTimer - dt);
      let g = gravity;
      if (p.vy > 0 && !this.keys.jump && this.jumpHoldTimer <= 0) g = gravity * 1.55;
      else if (p.vy < 0) g = gravity * 1.22;
      p.vy = Math.max(-26, p.vy - g * dt);
    }

    // --- X movement + solid collision ---
    p.x += p.vx * dt;
    if (p.x < -4.5) {
      p.x = -4.5;
      p.vx = 0;
    }

    for (const s of this._solidsNear(p.x, p.halfW)) {
      if (s.blockRef?.broken) continue;
      if (
        p.x + p.halfW > s.x1 &&
        p.x - p.halfW < s.x2 &&
        p.y + p.height > s.y1 + 0.08 &&
        p.y < s.y2 - 0.08
      ) {
        if (p.vx > 0) p.x = s.x1 - p.halfW;
        else if (p.vx < 0) p.x = s.x2 + p.halfW;
        p.vx = 0;
      }
    }

    // --- Y movement + solid/platform collision with corner-forgiveness ---
    const prevY = p.y;
    const wasGrounded = p.grounded;
    p.y += p.vy * dt;
    p.grounded = false;
    p.onPlatform = null;

    for (const s of this._solidsNear(p.x, p.halfW)) {
      if (s.blockRef?.broken) continue;
      const overlapX = Math.min(p.x + p.halfW, s.x2) - Math.max(p.x - p.halfW, s.x1);
      if (overlapX > 0.02) {
        // Landing on top (extra traction so stepping off pipes stops cleanly!)
        if (p.vy <= 0 && prevY >= s.y2 - 0.3 && p.y <= s.y2) {
          const hardLand = p.vy < -6.5;
          p.y = s.y2;
          p.vy = 0;
          p.grounded = true;
          if (hardLand) {
            // Landing dust puff
            this._spawnParticles(p.x, p.y + 0.12, 0xe2e8f0, 4, 2.4, 6, 1.1);
            this.landSquash = 0.14;
            if (!this.keys.left && !this.keys.right) {
              p.vx *= 0.35;
            }
          }
        } else if (p.vy > 0 && prevY + p.height <= s.y1 + 0.3 && p.y + p.height >= s.y1) {
          // Corner-forgiveness: if barely clipping the edge of an overhead block, nudge around it!
          if (s.kind === 'block' && overlapX < 0.24) {
            if (p.x < (s.x1 + s.x2) / 2) p.x = s.x1 - p.halfW - 0.02;
            else p.x = s.x2 + p.halfW + 0.02;
            continue;
          }
          p.y = s.y1 - p.height;
          p.vy = -1.8;
          if (s.blockRef) this._bonkBlock(s.blockRef);
          else sound.playBump();
        }
      }
    }

    // Moving platforms (one-way top landing)
    for (const mp of this.movingPlatforms) {
      const x1 = mp.x - mp.w / 2;
      const x2 = mp.x + mp.w / 2;
      const top = mp.y + mp.h / 2;
      if (p.x + p.halfW > x1 && p.x - p.halfW < x2) {
        if (p.vy <= 0 && prevY >= top - 0.4 && p.y <= top) {
          p.y = top;
          p.vy = 0;
          p.grounded = true;
          p.onPlatform = mp;
        }
      }
    }

    // Elevated one-way platforms (land from above, jump up through from below)
    for (const pl of this.platforms) {
      if (p.x + p.halfW > pl.x1 && p.x - p.halfW < pl.x2) {
        if (p.vy <= 0 && prevY >= pl.y - 0.35 && p.y <= pl.y) {
          p.y = pl.y;
          p.vy = 0;
          p.grounded = true;
        }
      }
    }

    // Ground ramps / hills: walk up and down the slope surface
    for (const rp of this.ramps) {
      const xa = Math.min(rp.x1, rp.x2);
      const xb = Math.max(rp.x1, rp.x2);
      if (p.x + p.halfW < xa || p.x - p.halfW > xb) continue;
      const t = Math.min(1, Math.max(0, (p.x - rp.x1) / (rp.x2 - rp.x1 || 1)));
      const surface = rp.y1 + (rp.y2 - rp.y1) * t;
      const climb = p.vy <= 0 && prevY >= surface - 0.7 && p.y <= surface + 0.04;
      const stick = wasGrounded && p.vy <= 0 && surface <= prevY + 0.02 && surface >= p.y - 0.5;
      if (climb || stick) {
        const hardLand = wasGrounded === false && p.vy < -6.5;
        p.y = surface;
        p.vy = 0;
        p.grounded = true;
        if (hardLand) {
          this._spawnParticles(p.x, p.y + 0.12, 0xe2e8f0, 4, 2.4, 6, 1.1);
          this.landSquash = 0.14;
          if (this.keys.left === false && this.keys.right === false) p.vx *= 0.35;
        }
      }
    }

    // Bouncy mushroom pads launch Mario upward
    for (const bp of this.bouncePads) {
      if (Math.abs(p.x - bp.x) < 0.66 && p.vy <= 0 && prevY >= bp.top - 0.3 && p.y <= bp.top + 0.06) {
        p.y = bp.top;
        p.vy = 21.5;
        p.grounded = false;
        p.onPlatform = null;
        bp.squash = 0.2;
        sound.playJump(true);
        this._spawnParticles(bp.x, bp.top, 0xfde68a, 7, 5.5);
        this._shake(0.06, 0.14);
      }
    }

    if (p.y < this.currentLevel.deathY) {
      this._killPlayer();
    }
  }

  _bonkBlock(block) {
    // Hidden blocks reveal themselves the first time they are bumped
    if (block.type === 'hidden') {
      block.type = 'question';
      block.mesh.visible = true;
      this._spawnParticles(block.x, block.y + 1.2, 0xfef08a, 9, 5.5);
      this._spawnPopup(block.x, block.y + 1.7, 'SECRET!', '#fde68a');
      sound.playPowerUpAppear();
    }
    if (block.used) {
      sound.playBump();
      return;
    }
    block.bumpTimer = 0.16;

    // Multi-coin brick: pops a coin per bump until it runs dry
    if (block.coinsLeft > 0) {
      block.coinsLeft -= 1;
      sound.playCoin();
      this.coins += 1;
      this.score += 100;
      this._spawnParticles(block.x, block.y + 1.4, 0xfcd828, 6, 4.6);
      this._spawnPopup(block.x, block.y + 1.5, '+100', '#fde047');
      if (block.coinsLeft === 0) {
        block.used = true;
        block.mesh.material = this.mats.used;
      }
      return;
    }

    if (block.type === 'question') {
      block.used = true;
      block.mesh.material = this.mats.used;
      if (block.reward === 'mushroom' || block.reward === 'star' || block.reward === 'oneup' || block.reward === 'magic') {
        this._spawnPowerUp(block.x, block.y + 1.0, block.reward);
      } else {
        sound.playCoin();
        this.coins += 1;
        this.score += 100;
        this._spawnParticles(block.x, block.y + 1.4, 0xfcd828, 7, 5);
        this._spawnPopup(block.x, block.y + 1.5, '+100', '#fde047');
      }
    } else if (block.type === 'brick') {
      if (this.player.isBig) {
        block.broken = true;
        this.levelGroup.remove(block.mesh);
        sound.playBreak();
        this._shake(0.09, 0.16);
        this.score += 50;
        this._spawnParticles(block.x, block.y + 0.5, 0xc84c0c, 10, 7.5);
      } else {
        sound.playBump();
      }
    }
  }

  /** Spawns a mushroom / 1-Up / Star / Magic power-up out of a block. */
  _spawnPowerUp(x, y, kind) {
    const tex =
      kind === 'oneup'
        ? this.mats.sprites.oneUp
        : kind === 'star'
          ? this.mats.sprites.star
          : kind === 'magic'
            ? this.mats.sprites.magicMushroom
            : this.mats.sprites.mushroom;
    sound.playPowerUpAppear();
    const size = kind === 'star' ? 0.86 : kind === 'magic' ? 1.0 : 0.95;
    const mesh = createSpritePlane(size, size, tex);
    mesh.position.set(x, y + 0.48, 0.45);
    this.levelGroup.add(mesh);
    this.mushrooms.push({
      kind,
      x,
      y,
      vx: kind === 'star' ? 3.6 : kind === 'magic' ? 2.2 : 2.8,
      vy: kind === 'star' ? 5.4 : kind === 'magic' ? 4.8 : 3.0,
      halfW: 0.4,
      height: 0.85,
      collected: false,
      mesh
    });
  }

  /** A free-standing magic mushroom pickup already resting on the ground. */
  _spawnMagicShroom(x, y) {
    const mesh = createSpritePlane(1.0, 1.0, this.mats.sprites.magicMushroom);
    mesh.position.set(x, (y || 0) + 0.48, 0.45);
    this.levelGroup.add(mesh);
    this.mushrooms.push({
      kind: 'magic',
      x,
      y: y || 0,
      vx: 0,
      vy: 0,
      halfW: 0.4,
      height: 0.85,
      collected: false,
      mesh
    });
  }

  /** Magic mushrooms grant a random arcane blessing. */
  _magicBoon(x, y) {
    const boons = ['star', 'oneup', 'coins', 'bullets', 'hearts'];
    const pick = boons[Math.floor(Math.random() * boons.length)];
    sound.playPowerUp();
    this._spawnParticles(x, y + 0.5, 0xa855f7, 16, 8.5);
    this._spawnParticles(x, y + 0.5, 0xfde047, 12, 6.5);
    this._shake(0.05, 0.12);
    if (pick === 'star') {
      this.player.starTimer = Math.max(this.player.starTimer, 7);
      this._spawnPopup(x, y + 1.3, '★ MAGIC STAR!', '#fde047');
      sound.playStarCoin();
    } else if (pick === 'oneup') {
      this.lives += 1;
      this._spawnPopup(x, y + 1.3, '1-UP!', '#4ade80');
    } else if (pick === 'coins') {
      this.coins += 10;
      this.score += 1000;
      this._spawnPopup(x, y + 1.3, '+10 COINS', '#fbbf24');
      sound.playCoin();
    } else if (pick === 'bullets') {
      this.setBullets(this.bullets + 5);
      this._spawnPopup(x, y + 1.3, '+5 🍄 BULLETS', '#f472b6');
    } else {
      this.player.hearts = Math.min(this.player.maxHearts, this.player.hearts + 2);
      this.player.isBig = true;
      this.player.height = 1.48;
      this._syncPlayerSpriteSize();
      this._notifyPowerState();
      this._spawnPopup(x, y + 1.3, 'FULL HEARTS!', '#4ade80');
    }
    this._emitHUD();
  }

  _updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.vy -= 26 * dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      let remove = pr.life <= 0;
      for (const s of this._solidsNear(pr.x, 0.3)) {
        if (s.blockRef?.broken) continue;
        if (pr.x > s.x1 && pr.x < s.x2) {
          if (pr.vy <= 0 && pr.y - 0.3 <= s.y2 && pr.y >= s.y2 - 0.7) {
            pr.y = s.y2 + 0.3;
            pr.vy = 8.2;
          } else if (pr.y > s.y1 && pr.y < s.y2 - 0.15) {
            remove = true;
            this._spawnParticles(pr.x, pr.y, 0xef4444, 6, 4.5);
            break;
          }
        }
      }

      if (!remove) {
        for (const e of this.enemies) {
          if (!e.alive) continue;
          const hitW = e.type === 'boss' ? 1.05 : 0.78;
          if (Math.abs(pr.x - e.x) < hitW && Math.abs(pr.y - (e.y + e.height * 0.5)) < 0.85) {
            if (e.type === 'boss') {
              this._damageBoss(e, 1, Math.sign(pr.vx) || 1);
              this._spawnParticles(pr.x, pr.y, 0xef4444, 6, 4.5);
              remove = true;
              break;
            }
            e.alive = false;
            e.squishTimer = 0.22;
            e.mesh.scale.y = 0.3;
            this.score += 250;
            sound.playStomp();
            this._spawnParticles(e.x, e.y + 0.5, 0xfacc15, 10, 6);
            this._spawnPopup(e.x, e.y + 1.1, '+250', '#fde047');
            remove = true;
            break;
          }
        }
      }

      if (remove) {
        this.levelGroup.remove(pr.mesh);
        this.projectiles.splice(i, 1);
      } else {
        pr.mesh.position.set(pr.x, pr.y, 0.85);
        pr.mesh.rotation.z -= dt * 12 * Math.sign(pr.vx);
      }
    }
  }

  _spawnGiftMushrooms(x, y, count) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.mats.sprites.bullet,
        transparent: true,
        opacity: 1,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.88), mat);
      const spread = (i - (count - 1) / 2) * 0.95;
      mesh.position.set(x + spread * 0.25, y + 1.0, 1.1);
      this.levelGroup.add(mesh);
      this.giftVisuals.push({
        mesh,
        mat,
        vx: spread * 1.4,
        vy: 3.8 + (i % 2) * 1.1,
        life: 1.65,
        maxLife: 1.65
      });
    }
  }

  _updateGiftVisuals(dt) {
    for (let i = this.giftVisuals.length - 1; i >= 0; i--) {
      const g = this.giftVisuals[i];
      g.life -= dt;
      if (g.life <= 0) {
        this.levelGroup.remove(g.mesh);
        g.mat.dispose();
        this.giftVisuals.splice(i, 1);
        continue;
      }
      g.vy -= 4.2 * dt;
      g.mesh.position.x += g.vx * dt;
      g.mesh.position.y += g.vy * dt;
      g.mesh.rotation.z += dt * 2.5;
      const t = g.life / g.maxLife;
      g.mat.opacity = Math.min(1, t * 1.6);
      g.mesh.scale.setScalar(0.95 + (1 - t) * 0.35);
    }
  }

  _updateEggs(dt) {
    const p = this.player;
    for (const egg of this.eggs) {
      if (egg.cracked) continue;

      if (egg.wobbleTimer > 0) {
        egg.wobbleTimer = Math.max(0, egg.wobbleTimer - dt);
        egg.mesh.rotation.z = Math.sin(egg.wobbleTimer * 36) * 0.22;
        egg.mesh.scale.y = 1 - Math.sin((egg.wobbleTimer / 0.35) * Math.PI) * 0.18;
      } else {
        egg.mesh.rotation.z = Math.sin(this.elapsed * 2.6 + egg.x) * 0.04;
        egg.mesh.scale.y = 1;
      }

      const dx = Math.abs(p.x - egg.x);
      const hitFromTop =
        p.vy < -0.5 &&
        dx < p.halfW + egg.halfW &&
        p.y <= egg.y + egg.height + 0.15 &&
        p.y >= egg.y + egg.height - 0.85;

      if (hitFromTop) {
        p.vy = 15.2;
        egg.hits += 1;
        egg.wobbleTimer = 0.35;

        for (let i = 0; i < 3; i++) {
          if (i < egg.hits) {
            egg.pips[i].material.color.setHex(i === 2 ? 0x22c55e : 0xfacc15);
          }
        }

        if (egg.hits === 1) {
          egg.mesh.material.map = this.mats.sprites.egg1;
          sound.playEggCrack(1);
          this._spawnParticles(egg.x, egg.y + 1.1, 0xfffdf2, 6, 4.5);
          this._spawnPopup(egg.x, egg.y + 2.3, 'CRACK 1/3', '#fde047');
        } else if (egg.hits === 2) {
          egg.mesh.material.map = this.mats.sprites.egg2;
          sound.playEggCrack(2);
          this._spawnParticles(egg.x, egg.y + 1.1, 0xfffdf2, 10, 5.5);
          this._spawnPopup(egg.x, egg.y + 2.3, 'CRACK 2/3', '#fb923c');
        } else if (egg.hits >= egg.maxHits) {
          egg.cracked = true;
          this.levelGroup.remove(egg.group);
          sound.playEggHatch();

          // Random surprise gift between 3 and 5 extra mushroom bullets!
          const gift = 3 + Math.floor(Math.random() * 3);
          this.bullets += gift;
          this.score += 500;
          p.hearts = Math.min(p.maxHearts, p.hearts + 1);
          if (this.callbacks.onBulletsChange) this.callbacks.onBulletsChange(this.bullets);

          this._spawnGiftMushrooms(egg.x, egg.y + 0.8, gift);
          this._spawnParticles(egg.x, egg.y + 0.9, 0xfffdf2, 16, 7.5);
          this._spawnParticles(egg.x, egg.y + 1.0, 0xef4444, 14, 8.2);
          this._spawnParticles(egg.x, egg.y + 1.0, 0xfacc15, 14, 8.8);
          this._spawnPopup(egg.x, egg.y + 2.7, `+${gift} 🍄 EXTRA!`, '#4ade80');
          this._emitHUD();
        }
      }
    }
  }

  _updateTreasures() {
    const p = this.player;
    for (const t of this.treasures) {
      if (t.opened) continue;
      if (Math.abs(p.x - t.x) < 1.0 && Math.abs(p.y - t.y) < 1.4) {
        t.opened = true;
        t.mesh.material.map = this.mats.sprites.chestOpen;
        sound.playEggHatch();
        this._spawnParticles(t.x, t.y + 0.8, 0xfacc15, 14, 7);

        const roll = Math.floor(Math.random() * 4);
        if (roll === 0) {
          const gift = 4;
          this.bullets += gift;
          if (this.callbacks.onBulletsChange) this.callbacks.onBulletsChange(this.bullets);
          this._spawnGiftMushrooms(t.x, t.y + 0.6, gift);
          this._spawnPopup(t.x, t.y + 1.8, 'TREASURE: +4 🍄!', '#fde047');
        } else if (roll === 1) {
          p.hearts = Math.min(p.maxHearts, p.hearts + 2);
          this._spawnPopup(t.x, t.y + 1.8, 'TREASURE: +2 ♥!', '#fb7185');
        } else if (roll === 2) {
          this.coins += 10;
          this.score += 800;
          this._spawnPopup(t.x, t.y + 1.8, 'JACKPOT: +10 ●!', '#fde047');
        } else {
          p.isBig = true;
          p.height = 1.48;
          this._syncPlayerSpriteSize();
          this._notifyPowerState();
          this.score += 600;
          this._spawnPopup(t.x, t.y + 1.8, 'TREASURE: SUPER!', '#4ade80');
        }
        this._emitHUD();
      }
    }
  }

  _updateVolcanoes(dt) {
    for (const v of this.volcanoes) {
      v.timer -= dt;
      if (v.timer <= 0) {
        v.timer = v.interval;
        const mesh = createSpritePlane(0.95, 1.1, this.mats.sprites.volcanoShot);
        mesh.position.set(v.x, v.y + 1.0, 0.65);
        this.levelGroup.add(mesh);
        this.volcanoShots.push({
          x: v.x,
          y: v.y + 1.0,
          vy: 14.5 + Math.random() * 2.5,
          life: 2.8,
          mesh
        });
      }
    }

    const p = this.player;
    for (let i = this.volcanoShots.length - 1; i >= 0; i--) {
      const s = this.volcanoShots[i];
      s.life -= dt;
      s.vy -= 14.5 * dt;
      s.y += s.vy * dt;
      s.x += (s.vx || 0) * dt;
      s.mesh.position.set(s.x, s.y, 0.65);
      s.mesh.scale.y = s.vy >= 0 ? 1 : -1;

      if (p.invulnTimer <= 0 && Math.hypot(p.x - s.x, p.y + p.height * 0.5 - s.y) < 0.72) {
        this._hurtPlayer();
      }

      if (s.life <= 0 || s.y < -5) {
        this.levelGroup.remove(s.mesh);
        this.volcanoShots.splice(i, 1);
      }
    }
  }

  _updateMushrooms(dt) {
    const gravity = this.currentLevel.gravity || 38;
    for (const m of this.mushrooms) {
      if (m.collected) continue;
      m.vy -= gravity * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;

      const isStar = m.kind === 'star';
      const isMagic = m.kind === 'magic';
      for (const s of this._solidsNear(m.x, m.halfW)) {
        if (s.blockRef?.broken) continue;
        if (m.x + m.halfW > s.x1 && m.x - m.halfW < s.x2) {
          if (m.vy <= 0 && m.y <= s.y2 && m.y >= s.y2 - 0.8) {
            m.y = s.y2;
            m.vy = isStar ? 7.2 : isMagic ? 6.4 : 0; // Star and Magic mushrooms keep bouncing
          } else if (m.y + 0.4 > s.y1 && m.y + 0.2 < s.y2) {
            m.vx *= -1;
            break;
          }
        }
      }
      if (isStar) {
        m.mesh.position.set(m.x, m.y + 0.48, 0.75);
      } else {
        m.mesh.position.set(m.x, m.y + 0.48 + Math.sin(this.elapsed * 3.4 + m.x) * 0.07, 0.45);
        const sparkColor = isMagic ? 0xa855f7 : 0xfef08a;
        if (Math.random() < dt * (isMagic ? 6 : 2.2)) {
          this._spawnParticles(m.x, m.y + 0.6, sparkColor, 1, 1.1, 2, 0.5);
        }
      }
      if (isMagic) {
        m.mesh.rotation.z = Math.sin(this.elapsed * 2.6 + m.x) * 0.14;
      }
      if (isStar) {
        m.mesh.rotation.z += dt * 7;
        m.mesh.material.color.setHSL((this.elapsed * 1.6) % 1, 0.95, 0.62);
      }
      // Power-ups rest on elevated platforms instead of falling through them
      for (const pl of this.platforms) {
        if (m.x + m.halfW > pl.x1 && m.x - m.halfW < pl.x2 && m.vy <= 0 && m.y <= pl.y && m.y >= pl.y - 0.8) {
          m.y = pl.y;
          m.vy = isStar ? 7.2 : isMagic ? 6.4 : 0;
        }
      }

      if (
        Math.abs(this.player.x - m.x) < 0.78 &&
        this.player.y < m.y + 0.9 &&
        this.player.y + this.player.height > m.y
      ) {
        m.collected = true;
        this.levelGroup.remove(m.mesh);
        if (isStar) {
          sound.playStarCoin();
          this.score += 1000;
          this.player.starTimer = 8;
          this._shake(0.06, 0.14);
          this._spawnParticles(m.x, m.y + 0.5, 0xfde047, 14, 8);
          this._spawnPopup(m.x, m.y + 1.2, '★ INVINCIBLE!', '#fef08a');
        } else if (isMagic) {
          this._magicBoon(m.x, m.y);
        } else if (m.kind === 'oneup') {
          sound.playPowerUp();
          this.lives += 1;
          this._spawnParticles(m.x, m.y + 0.5, 0x22c55e, 12, 7.5);
          this._spawnPopup(m.x, m.y + 1.2, '1-UP!', '#4ade80');
        } else {
          sound.playPowerUp();
          this.score += 1000;
          this.player.isBig = true;
          this.player.hearts = Math.min(this.player.maxHearts, this.player.hearts + 1);
          this.player.height = 1.48;
          this._syncPlayerSpriteSize();
          this._notifyPowerState();
          this._spawnParticles(m.x, m.y + 0.5, 0xe52521, 10, 7);
          this._spawnPopup(m.x, m.y + 1.2, 'SUPER +1♥', '#4ade80');
        }
      }
    }
  }

  /** Vertical gradient sky for sunset stages (scene.background accepts a texture). */
  _buildSkyGradient(colors) {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 128;
    const ctx = c.getContext('2d');
    const hex = (v) => '#' + ('000000' + v.toString(16)).slice(-6);
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, hex(colors[0]));
    g.addColorStop(0.62, hex(colors[1]));
    g.addColorStop(1, hex(colors[1]));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /** Low sun disc with a warm halo for sunset stages. */
  _buildSunsetSky(level) {
    const sun = new THREE.Mesh(
      new THREE.PlaneGeometry(7.5, 7.5),
      new THREE.MeshBasicMaterial({ map: this.mats.sprites.sun, transparent: true, depthWrite: false })
    );
    sun.position.set(6.5, 3.6, -3.1);
    this.skyGroup.add(sun);
    this.sunMesh = sun;
  }

  /** Decorative waterfalls: scrolling flow texture plus mist and ripples at the base. */
  _buildWaterfalls(level) {
    for (const wf of level.waterfalls || []) {
      const h = Math.max(0.6, wf.top - wf.bottom);
      const tex = this.mats.sprites.waterfall.clone();
      tex.needsUpdate = true;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(Math.max(1, Math.round((wf.w || 1.8) / 1.2)), Math.max(1, h / 1.6));
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(wf.w || 1.8, h),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: wf.backdrop ? 0.55 : 0.82, depthWrite: false })
      );
      mesh.position.set(wf.x, wf.bottom + h / 2, wf.backdrop ? -0.85 : -0.15);
      this.levelGroup.add(mesh);
      this.waterfalls.push({ x: wf.x, bottom: wf.bottom, top: wf.top, tex, mesh, mistTimer: Math.random() * 0.2 });
    }
  }

  /** Decorative critters: butterflies over flowers, fish in pools, rabbits on grass. */
  _buildCritters(level) {
    for (const f of this.foliage.slice(0, 14)) {
      const m = createSpritePlane(0.42, 0.42, this.mats.sprites.butterfly);
      m.position.set(f.x, f.baseY + 1.1, -0.25);
      this.levelGroup.add(m);
      this.critters.push({ type: 'butterfly', mesh: m, x: f.x, y: f.baseY + 1.15, phase: Math.random() * Math.PI * 2 });
    }
    for (const wz of level.waterZones || []) {
      const count = Math.max(1, Math.round((wz.x2 - wz.x1) / 2.4));
      for (let i = 0; i < count; i++) {
        const m = createSpritePlane(0.5, 0.34, this.mats.sprites.fish);
        const fx = wz.x1 + ((i + 0.5) / count) * (wz.x2 - wz.x1);
        const fy = wz.yBottom + 1.0 + Math.random() * Math.max(0.4, wz.yTop - wz.yBottom - 2.0);
        m.position.set(fx, fy, 0.4);
        this.levelGroup.add(m);
        this.critters.push({
          type: 'fish',
          mesh: m,
          x: fx,
          y: fy,
          vx: (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 0.5),
          minX: wz.x1 + 0.6,
          maxX: wz.x2 - 0.6,
          phase: Math.random() * Math.PI * 2
        });
      }
    }
    for (const seg of level.groundSegments.filter((sg) => sg.x2 - sg.x1 > 10).slice(0, 4)) {
      const rx = seg.x1 + 4 + Math.random() * Math.max(1, seg.x2 - seg.x1 - 8);
      const m = createSpritePlane(0.6, 0.6, this.mats.sprites.rabbit);
      m.position.set(rx, seg.top, -0.3);
      this.levelGroup.add(m);
      this.critters.push({
        type: 'rabbit',
        mesh: m,
        x: rx,
        y: seg.top,
        vx: (Math.random() < 0.5 ? -1 : 1) * (0.8 + Math.random() * 0.6),
        minX: seg.x1 + 2.5,
        maxX: seg.x2 - 2.5,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  /** Golden key + down arrow + glow ring marking secret room entrances so they are findable. */
  _buildSecretMarkers(level) {
    const add = (x, y) => {
      const key = createSpritePlane(1.1, 1.54, this.mats.sprites.secretKey);
      key.position.set(x, y, 0.58);
      this.levelGroup.add(key);
      const ring = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 0.55),
        new THREE.MeshBasicMaterial({ map: this.mats.sprites.ripple, transparent: true, opacity: 0.5, depthWrite: false })
      );
      ring.position.set(x, y - 2.1, 0.6);
      this.levelGroup.add(ring);
      this.secretMarkers.push({ mesh: key, ring, x, baseY: y, phase: x * 0.7 });
    };
    for (const sp of level.secretPipes || []) add(sp.x, sp.rim + 2.4);
    if (this.secretRoom) add(this.secretRoom.exitX, this.secretRoom.exitRim + 2.4);
  }

  /** Bouncy mushroom pads. */
  _buildBouncePads(level) {
    for (const bp of level.bouncePads || []) {
      const top = (bp.y || 0) + 0.5;
      const mesh = createSpritePlane(1.25, 1.25, this.mats.sprites.bouncePad);
      mesh.position.set(bp.x, top - 0.25, 0.35);
      this.levelGroup.add(mesh);
      this.bouncePads.push({ x: bp.x, top, mesh, squash: 0 });
    }
  }

  /**
   * Sloped grass hills: a wedge whose top edge is the walkable ramp surface.
   * UVs are world-aligned so the ground tile keeps its normal pattern.
   */
  _buildRamps(level) {
    const baseTex = this.mats.groundTextures[level.theme] || this.mats.groundTextures.overworld;
    for (const r of level.ramps || []) {
      const x1 = Math.min(r.x1, r.x2);
      const x2 = Math.max(r.x1, r.x2);
      const yA = r.x1 <= r.x2 ? r.y1 : r.y2;
      const yB = r.x1 <= r.x2 ? r.y2 : r.y1;
      const yBase = Math.min(yA, yB) - 0.7;
      const tex = baseTex.clone();
      tex.needsUpdate = true;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(1, 1);
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      const geo = new THREE.BufferGeometry();
      // bottom-left, bottom-right, top-right, top-left (counter-clockwise, facing +z)
      geo.setAttribute('position', new THREE.Float32BufferAttribute([
        x1, yBase, 0,
        x2, yBase, 0,
        x2, yB, 0,
        x1, yA, 0
      ], 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute([
        0, 0,
        x2 - x1, 0,
        x2 - x1, yB - yBase,
        0, yA - yBase
      ], 2));
      geo.setIndex([0, 1, 2, 0, 2, 3]);
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex }));
      mesh.position.z = 0.03;
      mesh.userData.ramp = true;

      // Dark grass edge along the slope so the ramp silhouette reads clearly
      const angle = Math.atan2(yB - yA, x2 - x1);
      const len = Math.hypot(x2 - x1, yB - yA);
      const edge = new THREE.Mesh(
        new THREE.PlaneGeometry(len, 0.15),
        new THREE.MeshBasicMaterial({ color: GROUND_DARK[level.theme] || '#000000' })
      );
      edge.position.set(
        (x1 + x2) / 2 - Math.sin(angle) * 0.075,
        (yA + yB) / 2 + Math.cos(angle) * 0.075,
        0.04
      );
      edge.rotation.z = angle;
      this.levelGroup.add(edge);
      this.levelGroup.add(mesh);
      this.ramps.push({ x1: r.x1, x2: r.x2, y1: r.y1, y2: r.y2 });
    }
  }

  /** Hanging vines and ladders — both are climbable "upper road" accesses. */
  _buildVines(level) {
    for (const v of level.vines || []) {
      const h = Math.max(1, v.top - v.bottom);
      const tex = this.mats.sprites.vine.clone();
      tex.needsUpdate = true;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(1, Math.max(1, h / 1.2));
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.34, h),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
      );
      mesh.position.set(v.x, v.bottom + h / 2, -0.1);
      this.levelGroup.add(mesh);
      this.vines.push({ x: v.x, top: v.top, bottom: v.bottom, mesh });
    }
    // Wooden ladders leading from the road up to the raised walkways
    for (const ld of level.ladders || []) {
      // The climb range reaches just past the deck so Mario can step off onto
      // it, but the sprite itself stops at the deck (no ladder through the floor).
      const visTop = ld.deckY != null ? Math.min(ld.top, ld.deckY + 0.05) : ld.top;
      const h = Math.max(1, visTop - ld.bottom);
      const tex = this.mats.sprites.ladder.clone();
      tex.needsUpdate = true;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(1, Math.max(1, h / 1.05));
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.62, h),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
      );
      mesh.position.set(ld.x, ld.bottom + h / 2, -0.06);
      this.levelGroup.add(mesh);
      this.vines.push({ x: ld.x, top: ld.top, bottom: ld.bottom, ladder: true, mesh });
    }
  }

  /** The vine overlapping Mario's box, if any. */
  _vineAt(x, y, h) {
    for (const v of this.vines) {
      if (Math.abs(x - v.x) < 0.55 && y + h > v.bottom - 0.35 && y < v.top) return v;
    }
    return null;
  }

  /** Finishes the level once the victory dance is over. */
  _completeLevel() {
    this.state = 'levelComplete';
    const timeBonus = Math.ceil(this.timeLeft) * 10;
    this.score += timeBonus;
    this._spawnParticles(this.player.x + 1, 5.5, 0xfcd828, 16, 9);
    this._spawnParticles(this.player.x - 1, 6.2, 0xe52521, 12, 8);
    if (this.callbacks.onLevelComplete) {
      this.callbacks.onLevelComplete({
        level: this.currentLevel,
        score: this.score,
        coins: this.coins,
        bullets: this.bullets,
        stars: Math.max(1, this.starsCollected),
        timeBonus,
        isBig: this.player.isBig
      });
    }
  }

  /** Piranha plants pop out of pipes and duck back in on a timer. */
  _updatePiranhas(dt) {
    const p = this.player;
    for (const ph of this.piranhas) {
      // Classic rule: never rise while Mario is standing on / right next to the pipe
      const occupied =
        Math.abs(p.x - ph.x) < 1.05 && p.y < ph.rim + 1.5 && p.y > ph.rim - 6;
      ph.timer -= dt;
      if (ph.state === 'hidden') {
        if (ph.timer <= 0 && !occupied) ph.state = 'rising';
      } else if (ph.state === 'rising') {
        ph.emerge = Math.min(1, ph.emerge + dt * 3.4);
        if (ph.emerge >= 1) {
          ph.state = 'out';
          ph.timer = ph.outTime;
        }
      } else if (ph.state === 'out') {
        if (ph.timer <= 0) ph.state = 'lowering';
      } else if (ph.state === 'lowering') {
        ph.emerge = Math.max(0, ph.emerge - dt * 3.4);
        if (ph.emerge <= 0) {
          ph.state = 'hidden';
          ph.timer = 1.2 + Math.random() * 1.7;
        }
      }
      ph.mesh.position.y = ph.rim - ph.spriteH / 2 + ph.emerge * ph.spriteH;
    }
  }

  /** Boss AI: hops, breathes fire toward Mario and flashes when hit. */
  _updateBossAI(e, dt) {
    if (e.flashTimer > 0) {
      e.flashTimer = Math.max(0, e.flashTimer - dt);
      e.mesh.material.color.setHex(Math.floor(e.flashTimer * 30) % 2 === 0 ? 0xffffff : 0xff8080);
      if (e.flashTimer <= 0) e.mesh.material.color.setHex(0xffffff);
    }

    e.hopTimer -= dt;
    if (e.hopTimer <= 0 && e.y <= 0.06) {
      e.hopTimer = 2.4 + Math.random() * 1.5;
      e.vy = 8.4;
    }

    e.shootTimer -= dt;
    if (e.shootTimer <= 0) {
      e.shootTimer = 1.7 + Math.random() * 1.0;
      const dir = this.player.x < e.x ? -1 : 1;
      const mesh = createSpritePlane(0.8, 0.9, this.mats.sprites.volcanoShot);
      mesh.position.set(e.x + dir * 0.9, e.y + 1.1, 0.65);
      this.levelGroup.add(mesh);
      this.volcanoShots.push({
        x: e.x + dir * 0.9,
        y: e.y + 1.1,
        vx: dir * 6.4,
        vy: 3.4,
        life: 3.0,
        mesh
      });
      sound.playThrowBullet();
    }
  }

  /** Applies damage to a boss (stomp / star / mushroom bullet). */
  _damageBoss(e, dmg = 1, dir = 1) {
    e.hp -= dmg;
    e.flashTimer = 0.3;
    e.x = Math.min(e.maxX, Math.max(e.minX, e.x + dir * 0.9));
    this.score += 500;
    this._shake(0.1, 0.18);
    this._spawnParticles(e.x, e.y + 1.1, 0xf97316, 10, 7);
    this._spawnPopup(e.x, e.y + e.height + 0.3, `HIT ${e.maxHp - e.hp}/${e.maxHp}`, '#fca5a5');
    if (e.hp > 0) return;
    e.alive = false;
    e.squishTimer = 0;
    e.mesh.visible = false;
    this.score += 2000;
    this._shake(0.22, 0.42);
    this._spawnParticles(e.x, e.y + 1.1, 0xf97316, 22, 10);
    this._spawnParticles(e.x, e.y + 1.1, 0xfde047, 18, 9);
    this._spawnPopup(e.x, e.y + 2.4, 'BOSS DOWN! +2000', '#fde047');
    sound.playEggHatch();
  }

  /** Flowers sway in the breeze and bounce when Mario brushes past; trees shed leaves. */
  _updateFoliage(dt) {
    const p = this.player;
    for (const f of this.foliage) {
      const sway = Math.sin(this.elapsed * 2.1 + f.phase) * 0.06;
      const d = Math.abs(p.x - f.x);
      let bounce = 0;
      if (d < 1.3 && p.y < f.baseY + 2.4) {
        bounce = (1 - d / 1.3) * (0.55 + 0.45 * Math.sin(this.elapsed * 13 + f.phase));
      }
      f.mesh.rotation.z = sway - bounce * 0.24;
      f.mesh.scale.y = 1 + bounce * 0.14;
      f.mesh.scale.x = 1 - bounce * 0.06;
    }
    if (this.trees.length && p.grounded && Math.abs(p.vx) > 4) {
      this.leafTimer = (this.leafTimer || 0) - dt;
      if (this.leafTimer <= 0) {
        this.leafTimer = 0.2;
        const season = this.currentLevel.season;
        const color = season === 'autumn' ? 0xf97316 : season === 'snow' ? 0xe2e8f0 : season === 'spring' ? 0xf9a8d4 : 0x4ade80;
        for (const t of this.trees) {
          if (Math.abs(t.x - p.x) < 2.2) {
            this._spawnParticles(t.x + (Math.random() - 0.5) * 1.2, t.y, color, 2, 1.1, 3.5, 0.4);
            break;
          }
        }
      }
    }
  }

  /** Brief camera shake (skipped in reduced-motion mode). */
  _shake(amp, dur) {
    if (this.reducedMotion) return;
    if (this.shake.t > 0 && this.shake.amp > amp) return;
    this.shake.amp = amp;
    this.shake.dur = dur;
    this.shake.t = dur;
  }

  /** Shared enemy defeat handling (stomp / star power / shell). */
  _killEnemy(e, points = 200, color = '#fde047') {
    e.alive = false;
    e.squishTimer = 0.3;
    if (e.type === 'goomba') e.mesh.material.map = this.mats.sprites.goombaSquish;
    else e.mesh.scale.y = 0.35;
    this.score += points;
    this._spawnParticles(e.x, e.y + 0.5, 0xfacc15, 8, 5.5);
    this._spawnPopup(e.x, e.y + 1.0, `+${points}`, color);
    sound.playStomp();
  }

  _updateEnemies(dt) {
    const gravity = this.currentLevel.gravity || 38;
    for (const e of this.enemies) {
      if (!e.alive) {
        if (e.squishTimer > 0) {
          e.squishTimer -= dt;
          if (e.squishTimer <= 0) this.levelGroup.remove(e.mesh);
        }
        continue;
      }

      if (e.type === 'boss') this._updateBossAI(e, dt);

      if (e.type === 'spider') {
        const mid = (e.topY + e.bottomY) / 2;
        const amp = (e.topY - e.bottomY) / 2;
        e.y = mid + Math.sin(this.elapsed * 2.0 + e.phase) * amp;
        if (e.thread) {
          const len = Math.max(0.2, e.topY - e.y);
          e.thread.scale.y = len;
          e.thread.position.set(e.x, e.y + len / 2, 0.35);
        }
      } else if (e.type === 'bird' || e.type === 'bee' || e.type === 'pigeon') {
        e.x += e.vx * dt;
        if (e.x < e.minX) {
          e.x = e.minX;
          e.vx = Math.abs(e.vx);
        } else if (e.x > e.maxX) {
          e.x = e.maxX;
          e.vx = -Math.abs(e.vx);
        }
        // Pigeons swoop in wide lazy arcs, bees hover in tight jitters
        const freq = e.type === 'bee' ? 5.0 : e.type === 'pigeon' ? 2.4 : 3.0;
        const amp = e.type === 'pigeon' ? 1.05 : 0.7;
        e.y = e.baseY + Math.sin(this.elapsed * freq + e.phase) * amp;
      } else {
        // Species quirks: snakes lunge in bursts, cats hop along, lizards skitter fast
        let moveScale = 1;
        if (e.type === 'snake') {
          e.lungeCooldown = (e.lungeCooldown ?? 0.8 + Math.random()) - dt;
          if (e.lungeCooldown <= 0) {
            e.lungeCooldown = 1.5 + Math.random() * 1.2;
            e.lunge = 0.45;
          }
          if (e.lunge > 0) {
            e.lunge -= dt;
            moveScale = 2.7;
          }
        }
        const prevX = e.x;
        e.x += e.vx * moveScale * dt;
        if (!e.shellMoving) {
          if (e.x < e.minX) {
            e.x = e.minX;
            e.vx = Math.abs(e.vx);
          } else if (e.x > e.maxX) {
            e.x = e.maxX;
            e.vx = -Math.abs(e.vx);
          }
        } else if (e.x < e.minX - 6 || e.x > e.maxX + 6) {
          e.vx *= -1;
        }

        // Turn around when bumping into walls, pipes, blocks, cacti or saw blades.
        // Resolve at most one face per frame and never let the patrol bounce push
        // the walker back into the geometry it just hit.
        const eBottom = e.y + 0.1;
        const eTop = e.y + Math.max(0.5, e.height);
        let bumped = false;
        for (let pass = 0; pass < 2 && bumped === false; pass++) {
          const list = pass === 0 ? this._solidsNear(e.x, e.halfW) : this.enemyBlockers;
          for (const s of list) {
            if (s.kind === 'ground' || s.blockRef?.broken) continue;
            if (eTop <= s.y1 || eBottom >= s.y2) continue;
            if (e.x + e.halfW <= s.x1 || e.x - e.halfW >= s.x2) continue;
            const cameFromLeft = prevX + e.halfW <= s.x1 + 0.02;
            const cameFromRight = prevX - e.halfW >= s.x2 - 0.02;
            if (cameFromLeft || (!cameFromRight && e.x < (s.x1 + s.x2) / 2)) {
              e.x = s.x1 - e.halfW;
              e.vx = -Math.abs(e.vx);
              e.maxX = Math.max(e.minX, Math.min(e.maxX, e.x));
            } else {
              e.x = s.x2 + e.halfW;
              e.vx = Math.abs(e.vx);
              e.minX = Math.min(e.maxX, Math.max(e.minX, e.x));
            }
            bumped = true;
            break;
          }
        }

        e.vy -= gravity * dt;
        e.y += e.vy * dt;
        for (const s of this._solidsNear(e.x, e.halfW)) {
          if (s.blockRef?.broken) continue;
          if (e.x + e.halfW > s.x1 && e.x - e.halfW < s.x2 && e.vy <= 0 && e.y <= s.y2 && e.y >= s.y2 - 0.8) {
            e.y = s.y2;
            e.vy = 0;
          }
        }

        // Cats pounce: a springy hop every second or so
        if (e.type === 'cat') {
          e.hopCooldown = (e.hopCooldown ?? 0.5 + Math.random()) - dt;
          if (e.hopCooldown <= 0 && e.vy === 0) {
            e.hopCooldown = 1.2 + Math.random() * 0.8;
            e.vy = 9.4;
          }
        }
      }

      // Sprite placement uses the art's real bounds so feet touch the ground
      e.mesh.position.set(e.x, e.y + footOffset(e.spriteH, e.padBottom), 0.5);

      // Classic animations / facing
      if (e.type === 'goomba' && !e.squishTimer) {
        e.mesh.material.map =
          Math.floor(this.elapsed * 6 + e.x) % 2 === 0
            ? this.mats.sprites.goomba1
            : this.mats.sprites.goomba2;
      } else if (
        e.type === 'koopa' ||
        e.type === 'bird' ||
        e.type === 'bee' ||
        e.type === 'bug' ||
        e.type === 'hedgehog' ||
        e.type === 'lizard' ||
        e.type === 'snake' ||
        e.type === 'cat' ||
        e.type === 'pigeon'
      ) {
        e.mesh.scale.x = e.vx >= 0 ? 1 : -1;
      }
      // Snakes wiggle as they slither
      if (e.type === 'snake' && e.alive) {
        e.mesh.rotation.z = Math.sin(this.elapsed * 9 + e.phase) * 0.1;
      }

      // Collision with player
      const p = this.player;
      const dx = Math.abs(p.x - e.x);
      const overlapY = p.y < e.y + e.height && p.y + p.height > e.y;
      if (dx < p.halfW + e.halfW && overlapY) {
        const isStomp =
          e.type === 'boss'
            ? p.vy < -0.8 && p.y > e.y + e.height - 0.85
            : e.type !== 'hedgehog' && p.vy < -0.8 && p.y > e.y + 0.32;
        if (p.starTimer > 0) {
          // Star power: plow straight through enemies (and hurt the boss)
          p.vy = 12.0;
          if (e.type === 'boss') this._damageBoss(e, 1, p.x < e.x ? 1 : -1);
          else this._killEnemy(e, 400, '#fef08a');
        } else if (isStomp) {
          p.vy = 13.0;
          sound.playStomp();
          this._shake(0.055, 0.12);
          if (e.type === 'boss') {
            this._damageBoss(e, 1, p.x < e.x ? 1 : -1);
          } else if (e.type === 'koopa' && !e.shelled) {
            e.shelled = true;
            e.shellMoving = false;
            e.vx = 0;
            e.height = 0.55;
            e.padBottom = SPRITE_BOUNDS.koopaShell.padBottom;
            e.mesh.material.map = this.mats.sprites.koopaShell;
            this.score += 200;
            this._spawnPopup(e.x, e.y + 1.0, '+200', '#4ade80');
          } else {
            e.alive = false;
            e.squishTimer = 0.35;
            if (e.type === 'goomba') e.mesh.material.map = this.mats.sprites.goombaSquish;
            else e.mesh.scale.y = 0.35;
            this.score += 200;
            this._spawnPopup(e.x, e.y + 1.0, '+200', '#fde047');
          }
        } else if (e.shelled && !e.shellMoving) {
          e.shellMoving = true;
          e.vx = p.x < e.x ? 9.5 : -9.5;
          p.invulnTimer = Math.max(p.invulnTimer, 0.25);
          sound.playBump();
          this._spawnPopup(e.x, e.y + 1.0, 'KICK!', '#38bdf8');
        } else if (p.invulnTimer <= 0) {
          this._hurtPlayer();
        }
      }

      if (e.shellMoving) {
        for (const other of this.enemies) {
          if (other === e || !other.alive) continue;
          if (Math.abs(other.x - e.x) < 0.75 && Math.abs(other.y - e.y) < 0.8) {
            other.alive = false;
            other.squishTimer = 0.2;
            other.mesh.scale.y = 0.3;
            this.score += 400;
            sound.playStomp();
          }
        }
      }
    }
  }

  /** Winter snowman pickups: touch one for a snowy bonus. */
  _checkSnowmen() {
    if (!this.snowmen.length) return;
    const p = this.player;
    for (const s of this.snowmen) {
      if (s.collected) continue;
      s.mesh.position.y = s.y + 0.5 + Math.sin(this.elapsed * 2.2 + s.phase) * 0.07;
      if (Math.abs(p.x - s.x) < 0.8 && p.y < s.y + 1.15 && p.y + p.height > s.y) {
        s.collected = true;
        this.levelGroup.remove(s.mesh);
        this.score += 500;
        this.coins += 1;
        sound.playStarCoin();
        this._spawnParticles(s.x, s.y + 0.7, 0xe2e8f0, 12, 6.5);
        this._spawnParticles(s.x, s.y + 0.7, 0x93c5fd, 8, 5.5);
        this._spawnPopup(s.x, s.y + 1.4, '⛄ SNOWMAN +500', '#bae6fd');
        this._emitHUD();
      }
    }
  }

  _checkCollectibles() {
    const p = this.player;
    const pyCenter = p.y + p.height * 0.5;

    for (const c of this.coinsList) {
      if (c.collected) continue;
      if (Math.hypot(p.x - c.x, pyCenter - c.y) < 0.92) {
        c.collected = true;
        this.levelGroup.remove(c.mesh);
        this.coins += 1;
        this.score += 100;
        sound.playCoin();
        this._spawnParticles(c.x, c.y, 0xfcd828, 6, 4.5);
        this._spawnPopup(c.x, c.y + 0.5, '+100', '#fde047');
        this.coinCombo = (this.coinComboTimer > 0 ? this.coinCombo : 0) + 1;
        this.coinComboTimer = 1.1;
        if (this.coinCombo === 3 || this.coinCombo === 5 || this.coinCombo === 8) {
          for (const col of [0xf87171, 0xfbbf24, 0x4ade80, 0x60a5fa]) this._spawnParticles(c.x, c.y, col, 4, 4.6);
          this._spawnPopup(c.x, c.y + 1.1, 'COMBO x' + this.coinCombo, '#a5f3fc');
          this._shake(0.04, 0.1);
        }
      }
    }

    for (const sc of this.starCoinsList) {
      if (sc.collected) continue;
      if (Math.hypot(p.x - sc.x, pyCenter - sc.y) < 1.15) {
        sc.collected = true;
        this.levelGroup.remove(sc.mesh);
        this.starsCollected += 1;
        this.coins += 5;
        this.score += 500;
        sound.playStarCoin();
        this._spawnParticles(sc.x, sc.y, 0xffe030, 12, 7.5);
        this._spawnPopup(sc.x, sc.y + 0.7, '★ STAR!', '#fef08a');
      }
    }
  }

  _checkCheckpoints() {
    for (const cp of this.checkpoints) {
      if (cp.activated) continue;
      if (Math.abs(this.player.x - cp.x) < 1.2 && Math.abs(this.player.y - cp.y) < 3.0) {
        cp.activated = true;
        this.spawnPoint = { x: cp.x, y: cp.y + 0.5 };
        cp.mesh.userData.flagMat.color.setHex(0x00a800);
        if (cp.face) cp.face.material.map = this.mats.sprites.smileyHappy;
        sound.playCheckpoint();
        this._spawnPopup(cp.x, cp.y + 2.8, 'CHECKPOINT!', '#4ade80');
      }
    }
  }

  _checkHazards() {
    const p = this.player;
    if (p.invulnTimer > 0 || p.starTimer > 0) return;
    const pyCenter = p.y + p.height * 0.5;
    for (const ph of this.piranhas) {
      if (ph.emerge <= 0.22) continue;
      const top = ph.rim + ph.emerge * ph.spriteH - 0.12;
      if (Math.abs(p.x - ph.x) < p.halfW + 0.32 && p.y + p.height > ph.rim + 0.03 && p.y < top) {
        this._hurtPlayer();
        return;
      }
    }
    for (const h of this.hazards) {
      if (h.type === 'firebar') {
        for (const r of h.balls) {
          const bx = h.x + Math.cos(h.angle) * r;
          const by = h.y + Math.sin(h.angle) * r;
          if (Math.hypot(p.x - bx, pyCenter - by) < 0.62) {
            this._hurtPlayer();
            return;
          }
        }
      } else if (h.type === 'cactus') {
        // Jumpable box hazard
        if (
          Math.abs(p.x - h.x) < p.halfW + 0.34 &&
          p.y < h.y + (h.height || 1.1) &&
          p.y + p.height > h.y
        ) {
          this._hurtPlayer();
          return;
        }
      } else if (h.type === 'blade') {
        // Circle vs player box for accurate spinning saw contact
        const nearestX = THREE.MathUtils.clamp(h.x, p.x - p.halfW, p.x + p.halfW);
        const nearestY = THREE.MathUtils.clamp(h.y, p.y, p.y + p.height);
        if (Math.hypot(h.x - nearestX, h.y - nearestY) < 0.46) {
          this._hurtPlayer();
          return;
        }
      }
    }
  }

  _checkFlagpole() {
    if (!this.flagpole || this.flagpole.reached || this.player.inSecret) return;
    if (this.player.x >= this.flagpole.x - 0.55) {
      this.flagpole.reached = true;
      this.player.flagSlide = true;
      this.player.x = this.flagpole.x - 0.25;
      this.player.vx = 0;
      this.player.vy = 0;
      this.score += Math.round(Math.max(100, this.player.y * 120));
      sound.playFlagpole();
      this._spawnPopup(this.flagpole.x, this.player.y + 1.4, 'CLEAR!', '#4ade80');
    }
  }

  _hurtPlayer() {
    const p = this.player;
    if (p.invulnTimer > 0 || p.dead || p.starTimer > 0) return;
    p.hearts = Math.max(0, p.hearts - 1);
    if (p.hearts > 0) {
      p.invulnTimer = 1.35;
      p.vy = 8.2;
      p.vx = -p.facing * 4.2;
      this.fxFlash = 0.14;
      this._shake(0.1, 0.2);
      sound.playHurt();
      this._spawnParticles(p.x, p.y + 0.6, 0xef4444, 7, 5);
      this._spawnPopup(p.x, p.y + 1.4, `-1 ♥ (${p.hearts}/${p.maxHearts})`, '#f87171');
      this._emitHUD();
    } else {
      this._killPlayer();
    }
  }

  _killPlayer() {
    if (this.player.dead) return;
    this.player.dead = true;
    this.player.deathTimer = 0;
    this.player.vy = 15.0;
    this.player.vx = 0;
    this.lives = Math.max(0, this.lives - 1);
    sound.playDeath();
  }

  _handleAfterDeath() {
    if (this.lives > 0) {
      this.timeLeft = this.currentLevel.timeLimit;
      this._resetPlayerAtSpawn(false);
      sound.startBGM(this.currentLevel.theme, this.bgmVariant());
    } else {
      this.state = 'gameOver';
      sound.stopBGM();
      if (this.callbacks.onGameOver) {
        this.callbacks.onGameOver({ level: this.currentLevel, score: this.score });
      }
    }
  }

  _updatePlayerAnimation(dt) {
    const p = this.player;
    this.playerMesh.position.set(p.x, p.y + p.height / 2, 1.0);
    this._syncPlayerSpriteSize();
    if (this.landSquash > 0) {
      this.landSquash = Math.max(0, this.landSquash - dt);
      const k = this.landSquash / 0.14;
      this.playerMesh.scale.y *= 1 - 0.16 * k;
      this.playerMesh.scale.x *= 1 + 0.1 * k;
    }

    if (p.inWater) {
      // Swimming stroke cycle
      p.walkCycle += dt * 5.5;
      this.playerMesh.material.map =
        Math.floor(p.walkCycle) % 2 === 0 ? this.mats.sprites.marioJump : this.mats.sprites.marioWalk1;
      this.playerMesh.rotation.z = Math.sin(this.elapsed * 6) * 0.12;
    } else if (!p.grounded) {
      this.playerMesh.rotation.z = 0;
      this.playerMesh.material.map = this.mats.sprites.marioJump;
    } else if (Math.abs(p.vx) > 0.35) {
      this.playerMesh.rotation.z = 0;
      p.walkCycle += dt * (Math.abs(p.vx) * 1.65);
      this.playerMesh.material.map =
        Math.floor(p.walkCycle) % 2 === 0
          ? this.mats.sprites.marioWalk1
          : this.mats.sprites.marioWalk2;
    } else {
      this.playerMesh.rotation.z = 0;
      this.playerMesh.material.map = this.mats.sprites.marioIdle;
    }

    // Star power rainbow / hurt flash tinting
    if (p.starTimer > 0) {
      this.playerMesh.material.color.setHSL((this.elapsed * 3) % 1, 0.9, 0.68);
    } else if (this.fxFlash > 0) {
      this.fxFlash = Math.max(0, this.fxFlash - dt);
      this.playerMesh.material.color.setHex(0xff8080);
      if (this.fxFlash <= 0) this.playerMesh.material.color.setHex(0xffffff);
    } else {
      this.playerMesh.material.color.setHex(0xffffff);
    }
  }

  _updateCamera(dt) {
    const viewHalfW = this.camera.right || 8;
    const minCamX = Math.max(-4.5 + viewHalfW, this.player.x - viewHalfW + 2.2);
    const camLimit =
      this.player.inSecret && this.secretRoom
        ? this.secretRoom.x + this.secretRoom.w + 8
        : this.currentLevel.castleX - 2;
    const desired = Math.min(camLimit, this.player.x + this.player.facing * 2.0);
    const targetX = Math.max(minCamX, desired);
    this.camBaseX = THREE.MathUtils.lerp(this.camBaseX, targetX, Math.min(1, dt * 6.5));

    // Short impact shake, decaying to zero
    let shakeX = 0;
    let shakeY = 0;
    if (this.shake.t > 0) {
      this.shake.t = Math.max(0, this.shake.t - dt);
      const k = this.shake.amp * (this.shake.t / Math.max(0.001, this.shake.dur));
      shakeX = Math.sin(this.elapsed * 96) * k;
      shakeY = Math.cos(this.elapsed * 73) * k * 0.7;
      if (this.shake.t <= 0) this.shake.amp = 0;
    }

    this.camera.position.x = this.camBaseX + shakeX;
    this.camera.position.y = 5.0 + shakeY;
    this.camera.position.z = 10;
    if (this.skyStarsA || this.skyStarsB) this.skyGroup.position.x = this.camera.position.x;
  }

  startLoop() {
    this.lastFrame = performance.now();
    const tick = (now) => {
      this.rafId = requestAnimationFrame(tick);
      const rawDt = Math.min(0.05, (now - this.lastFrame) / 1000);
      this.lastFrame = now;
      this.accumulator += rawDt;

      while (this.accumulator >= this.fixedDt) {
        this._step(this.fixedDt);
        this.accumulator -= this.fixedDt;
      }

      if (!this._contextLost) this.renderer.render(this.scene, this.camera);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  dispose() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('orientationchange', this._onResize);
    if (window.visualViewport) window.visualViewport.removeEventListener('resize', this._onResize);
    window.removeEventListener('pageshow', this._onResize);
    document.removeEventListener('visibilitychange', this._onVisibility);
    if (this._resizeObserver) this._resizeObserver.disconnect();
    this.canvas.removeEventListener('webglcontextlost', this._onContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this._onContextRestored);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    sound.stopBGM();
    this.renderer.dispose();
  }
}
