import './style.css';
import { LEVELS, WORLDS_META, STAGES_PER_WORLD } from './game/levels.js';
import { MarioEngine } from './game/engine.js';
import { detectTouchDevice, setupTouchControls } from './game/touch.js';
import { lockViewport } from './game/viewport.js';
import { appVersion } from './game/version.js';
import {
  createHudCache,
  setTextCached,
  setHtmlCached,
  setAttrCached,
  setStyleCached,
  setClassCached
} from './game/hud.js';
import { sound } from './game/audio.js';
import {
  loadProgress,
  saveProgress,
  resetProgress,
  hasSavedProgress,
  recordLevelCompletion,
  getTotalStars
} from './game/storage.js';

// State
const LEVEL_INDEX_BY_ID = new Map(LEVELS.map((lvl) => [lvl.id, lvl.index]));
let progress = loadProgress(LEVEL_INDEX_BY_ID);
let currentLevelIndex = Math.min(progress.lastPlayedLevel || 0, LEVELS.length - 1);
let selectedRoadmapIndex = currentLevelIndex;
let activeRoadmapWorld = Math.floor(currentLevelIndex / STAGES_PER_WORLD);
let returnOverlayFromRoadmap = 'title';
let toastTimer = null;

sound.setMuted(!!progress.muted);
sound.setMusicEnabled(progress.settings?.music !== false);

// Pinch / double-tap zoom would scale the canvas on phones & tablets: lock the viewport.
lockViewport();

// DOM Elements
const canvas = document.getElementById('game-canvas');
const floatingLayer = document.getElementById('floating-text-layer');
const hud = document.getElementById('hud');
const controlsHint = document.getElementById('controls-hint');
const touchControls = document.getElementById('touch-controls');

const hudScore = document.getElementById('hud-score');
const hudCoins = document.getElementById('hud-coins');
const hudWorld = document.getElementById('hud-world');
const hudTime = document.getElementById('hud-time');
const hudHearts = document.getElementById('hud-hearts');
const hudLives = document.getElementById('hud-lives');
const hudBullets = document.getElementById('hud-bullets');
const hudStars = document.getElementById('hud-stars');
const hudInvincible = document.getElementById('hud-invincible');
const hudInvincibleTime = document.getElementById('hud-invincible-time');
const hudBoss = document.getElementById('hud-boss');
const hudBossHp = document.getElementById('hud-boss-hp');
const btnMotion = document.getElementById('btn-motion');
const lpFill = document.getElementById('lp-fill');
const lpMario = document.getElementById('lp-mario');
const lpLabel = document.getElementById('lp-label');
const lpBar = document.getElementById('level-progress');
const sandTop = document.getElementById('sand-top');
const sandBottom = document.getElementById('sand-bottom');
const hudCache = createHudCache();
let lastProgressPct = -1;

const titleOverlay = document.getElementById('title-overlay');
const roadmapOverlay = document.getElementById('roadmap-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const completeOverlay = document.getElementById('complete-overlay');
const gameoverOverlay = document.getElementById('gameover-overlay');

const saveSummary = document.getElementById('save-summary');
const btnContinue = document.getElementById('btn-continue');
const btnStart = document.getElementById('btn-start');
const btnResetSave = document.getElementById('btn-reset-save');
const btnMute = document.getElementById('btn-mute');
const btnMusic = document.getElementById('btn-music');

// Non-desktop devices (tablet / phone) get the arrow-pad overlay instead of key hints.
// `?touch=1` forces it on (handy for testing on a desktop).
const forceTouchUI = new URLSearchParams(window.location.search).has('touch');
let isTouchDevice = forceTouchUI || detectTouchDevice();
let touchUI = null; // assigned right after the engine is created

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), 2600);
}

function showPopup(x, y, text, color) {
  const el = document.createElement('div');
  el.className = 'floating-popup';
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.color = color;
  floatingLayer.appendChild(el);
  setTimeout(() => el.remove(), 920);
}

function hideAllOverlays() {
  [titleOverlay, roadmapOverlay, pauseOverlay, completeOverlay, gameoverOverlay].forEach((el) =>
    el.classList.add('hidden')
  );
}

function setGameplayChrome(visible) {
  hud.classList.toggle('hidden', !visible);
  controlsHint.classList.toggle('hidden', !visible || isTouchDevice);
  if (touchUI) touchUI.setVisible(visible && isTouchDevice);
  else if (touchControls) touchControls.classList.toggle('hidden', !(visible && isTouchDevice));
}

function updateMuteIcon() {
  btnMute.textContent = sound.muted ? '🔇' : '🔊';
}

function updateMusicIcon() {
  if (!btnMusic) return;
  btnMusic.textContent = sound.musicEnabled ? '🎵' : '🔇';
  btnMusic.classList.toggle('off', sound.musicEnabled === false);
  btnMusic.setAttribute('aria-pressed', sound.musicEnabled ? 'true' : 'false');
}

/** Music-only toggle (sound effects keep playing). Saved with the profile. */
function toggleMusic() {
  const on = sound.toggleMusic();
  progress = saveProgress({
    ...progress,
    settings: { ...(progress.settings || {}), music: on }
  });
  updateMusicIcon();
  if (on && engine.state === 'playing') {
    sound.startBGM(LEVELS[currentLevelIndex].theme, engine.bgmVariant());
  }
  showToast(on ? 'Level music on' : 'Level music off');
}

/** Build stamp in the main-menu footer (injected by Vite at build time). */
function showBuildVersion() {
  const el = document.getElementById('app-version');
  if (el) el.textContent = `build ${appVersion()}`;
}

function updateTitleUI() {
  const saved = hasSavedProgress(progress);
  if (saved) {
    const completedCount = Object.keys(progress.completedLevels || {}).length;
    const totalStars = getTotalStars(progress);
    const nextLvl = LEVELS[Math.min(progress.unlockedLevel, LEVELS.length - 1)];
    saveSummary.textContent = `Saved: ${completedCount}/${LEVELS.length} levels • ★ ${totalStars}/${LEVELS.length * 3} • 🍄 ${progress.bullets ?? 3} bullets • Next: ${nextLvl.id}`;
    saveSummary.classList.remove('hidden');
    btnContinue.textContent = `▶ CONTINUE (WORLD ${nextLvl.id})`;
    btnContinue.classList.remove('hidden');
    btnStart.textContent = '▶ PLAY WORLD 1-1';
    btnStart.classList.remove('btn-primary');
    btnStart.classList.add('btn-secondary');
    btnResetSave.classList.remove('hidden');
  } else {
    saveSummary.classList.add('hidden');
    btnContinue.classList.add('hidden');
    btnStart.textContent = '▶ PLAY';
    btnStart.classList.add('btn-primary');
    btnStart.classList.remove('btn-secondary');
    btnResetSave.classList.add('hidden');
  }
}

function renderRoadmap() {
  const tabsWrap = document.getElementById('roadmap-world-tabs');
  const svg = document.getElementById('roadmap-svg');
  const nodesWrap = document.getElementById('roadmap-nodes');
  tabsWrap.innerHTML = '';
  svg.innerHTML = '';
  nodesWrap.innerHTML = '';

  document.getElementById('roadmap-total-stars').textContent = getTotalStars(progress);
  document.getElementById('roadmap-total-coins').textContent = progress.totalCoins || 0;
  document.getElementById('roadmap-highscore').textContent = progress.highScore || 0;

  // Render W1–W10 tabs (5 levels per world = 50 total levels)
  WORLDS_META.forEach((meta, wIdx) => {
    const startIdx = wIdx * STAGES_PER_WORLD;
    const isUnlocked = startIdx <= progress.unlockedLevel;
    const btn = document.createElement('button');
    btn.className = 'world-tab';
    if (wIdx === activeRoadmapWorld) btn.classList.add('active');
    if (!isUnlocked) btn.classList.add('locked');
    btn.textContent = `${meta.icon} W${meta.world}`;
    btn.title = `World ${meta.world}: ${meta.name} (${meta.world}-1 to ${meta.world}-${STAGES_PER_WORLD})`;
    btn.addEventListener('click', () => {
      sound.ensureContext(true);
      sound.playSelect();
      activeRoadmapWorld = wIdx;
      renderRoadmap();
    });
    tabsWrap.appendChild(btn);
  });

  const worldLevels = LEVELS.slice(activeRoadmapWorld * STAGES_PER_WORLD, activeRoadmapWorld * STAGES_PER_WORLD + STAGES_PER_WORLD);

  // Draw connecting curved SVG paths across the 5 stages in this world
  for (let i = 0; i < worldLevels.length - 1; i++) {
    const a = worldLevels[i].roadmap;
    const b = worldLevels[i + 1].roadmap;
    const ax = a.x * 10;
    const ay = a.y * 4.2;
    const bx = b.x * 10;
    const by = b.y * 4.2;
    const cx = (ax + bx) / 2;
    const cy = Math.min(ay, by) - 24;

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', `M ${ax} ${ay} Q ${cx} ${cy} ${bx} ${by}`);
    path.setAttribute('fill', 'none');
    const unlockedPath = worldLevels[i + 1].index <= progress.unlockedLevel;
    path.setAttribute('stroke', unlockedPath ? '#facc15' : '#475569');
    path.setAttribute('stroke-width', unlockedPath ? '6' : '5');
    path.setAttribute('stroke-dasharray', unlockedPath ? '12 10' : '8 10');
    path.setAttribute('stroke-linecap', 'round');
    svg.appendChild(path);
  }

  // Clamp selected index to unlocked levels
  if (selectedRoadmapIndex > progress.unlockedLevel) {
    selectedRoadmapIndex = progress.unlockedLevel;
  }

  // Draw interactive level nodes for the active world
  worldLevels.forEach((lvl) => {
    const idx = lvl.index;
    const unlocked = idx <= progress.unlockedLevel;
    const comp = progress.completedLevels?.[lvl.id];
    const stars = comp?.stars || 0;
    const btn = document.createElement('button');
    btn.className = 'roadmap-node';
    if (unlocked) btn.classList.add('unlocked');
    else btn.classList.add('locked');
    if (comp) btn.classList.add('completed');
    if (idx === selectedRoadmapIndex) btn.classList.add('selected');

    btn.style.left = `${lvl.roadmap.x}%`;
    btn.style.top = `${lvl.roadmap.y}%`;
    btn.title = `${lvl.name} — ${comp ? `best ${comp.bestScore}` : unlocked ? 'ready to play' : 'locked'}`;
    btn.innerHTML = `
      <div class="node-head">
        <span class="node-icon">${unlocked ? lvl.roadmap.icon : '🔒'}</span>
        <span class="node-id">${lvl.id}</span>
      </div>
      <div class="node-name">${lvl.stageName || lvl.name}</div>
      <div class="node-stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
      ${comp ? `<div class="node-best">${comp.bestScore}</div>` : ''}
    `;

    if (unlocked) {
      btn.addEventListener('click', () => {
        sound.ensureContext(true);
        sound.playSelect();
        // Tapping / clicking the already-selected stage launches it (touch-friendly)
        if (selectedRoadmapIndex === idx) {
          startLevel(idx);
          return;
        }
        selectedRoadmapIndex = idx;
        renderRoadmap();
      });
      btn.addEventListener('dblclick', () => {
        startLevel(idx);
      });
    } else {
      btn.disabled = true;
    }

    nodesWrap.appendChild(btn);
  });

  const playBtn = document.getElementById('btn-roadmap-play');
  playBtn.textContent = `▶ PLAY WORLD ${LEVELS[selectedRoadmapIndex].id}`;
}

function openRoadmap(from = 'title') {
  returnOverlayFromRoadmap = from;
  selectedRoadmapIndex = Math.min(currentLevelIndex, progress.unlockedLevel);
  activeRoadmapWorld = Math.floor(selectedRoadmapIndex / STAGES_PER_WORLD);
  hideAllOverlays();
  setGameplayChrome(false);
  renderRoadmap();
  roadmapOverlay.classList.remove('hidden');
}

function startLevel(index) {
  const safeIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
  currentLevelIndex = safeIndex;
  progress = saveProgress({ ...progress, lastPlayedLevel: safeIndex });
  lastProgressPct = -1; // force the progress bar to repaint on the new stage
  hudCache['sand'] = null; // and the hourglass

  hideAllOverlays();
  setGameplayChrome(true);

  engine.loadLevel(LEVELS[safeIndex], {
    lives: 3,
    bullets: typeof progress.bullets === 'number' ? progress.bullets : 3,
    // Mushroom power-up is preserved across levels; it is only lost in gameplay (on death)
    keepBig: !!progress.big
  });
  engine.setState('playing');
  sound.ensureContext();
}

function openTitle() {
  hideAllOverlays();
  setGameplayChrome(false);
  updateTitleUI();
  showBuildVersion();
  titleOverlay.classList.remove('hidden');
  engine.setState('menu');
}

function togglePause() {
  if (engine.state === 'playing') {
    engine.setState('paused');
    if (touchUI) touchUI.setVisible(false); // release held inputs, hide the pad
    document.getElementById('pause-level-label').textContent = `World ${LEVELS[currentLevelIndex].id} — ${LEVELS[currentLevelIndex].name}`;
    pauseOverlay.classList.remove('hidden');
  } else if (engine.state === 'paused') {
    pauseOverlay.classList.add('hidden');
    engine.setState('playing');
    if (touchUI) touchUI.setVisible(isTouchDevice);
  }
}

// Engine Initialization
const engine = new MarioEngine(canvas, {
  reducedMotion: !!progress.settings?.reducedMotion,
  onHUDUpdate: (data) => {
    // Everything goes through cached writers: unchanged values never touch the
    // DOM, so the HUD stops forcing a relayout on every physics step.
    setTextCached(hudScore, hudCache, 'score', String(data.score).padStart(6, '0'));
    setTextCached(hudCoins, hudCache, 'coins', String(data.coins).padStart(2, '0'));
    setTextCached(hudWorld, hudCache, 'world', data.world);
    setTextCached(hudTime, hudCache, 'time', String(data.time).padStart(3, '0'));

    // Hourglass sand only changes once per second — cache on the second value
    const ratio = Math.max(0, Math.min(1, data.time / (data.timeLimit || 300)));
    if (hudCache['sand'] !== data.time) {
      hudCache['sand'] = data.time;
      const topY = 14 - 9 * ratio;
      const halfW = 6 * ratio;
      setAttrCached(sandTop, hudCache, 'sandTop', 'points', `${12 - halfW},${topY} ${12 + halfW},${topY} 12,14`);
      const botRatio = 1 - ratio;
      const botY = 25 - 9 * botRatio;
      const botW = 6 * Math.min(1, botRatio * 1.15);
      setAttrCached(sandBottom, hudCache, 'sandBottom', 'points', `${12 - botW},25 ${12 + botW},25 12,${botY}`);
    }

    setTextCached(hudLives, hudCache, 'lives', String(data.lives));
    setTextCached(hudBullets, hudCache, 'bullets', String(data.bullets ?? 0).padStart(2, '0'));
    setTextCached(hudStars, hudCache, 'stars', `${data.stars}/3`);

    // Level path progress bar (0-100 %) — only repaints when the % changes
    const pct = Math.round(Math.max(0, Math.min(1, data.progress || 0)) * 100);
    if (pct !== lastProgressPct) {
      lastProgressPct = pct;
      setStyleCached(lpFill, hudCache, 'lpFill', 'width', pct + '%');
      setStyleCached(lpMario, hudCache, 'lpMario', 'left', pct + '%');
      setTextCached(lpLabel, hudCache, 'lpLabel', pct + '%');
      setAttrCached(lpBar, hudCache, 'lpAria', 'aria-valuenow', pct);
    }

    const st = data.starTimer || 0;
    setClassCached(hudInvincible, hudCache, 'invVis', 'hidden', st <= 0);
    if (st > 0) setTextCached(hudInvincibleTime, hudCache, 'invTime', st.toFixed(1));

    const bp = data.bossHp || 0;
    setClassCached(hudBoss, hudCache, 'bossVis', 'hidden', bp <= 0);
    if (bp > 0) setTextCached(hudBossHp, hudCache, 'bossHp', `${bp}/${data.bossMax || 5}`);

    const maxH = data.maxHearts || 5;
    const h = Math.max(0, Math.min(maxH, data.hearts ?? maxH));
    setHtmlCached(hudHearts, hudCache, 'hearts', '♥'.repeat(h) + `<span class="heart-empty">${'♡'.repeat(maxH - h)}</span>`);
  },
  onBulletsChange: (count) => {
    progress = saveProgress({ ...progress, bullets: count });
  },
  // Keeps Mario's mushroom power-up between levels; cleared when the power-up is lost
  onPowerStateChange: (isBig) => {
    if (!!progress.big === !!isBig) return;
    progress = saveProgress({ ...progress, big: !!isBig });
  },
  onPopup: showPopup,
  onTogglePause: togglePause,
  onRestart: () => startLevel(currentLevelIndex),
  onToggleMute: () => {
    const muted = sound.toggleMute();
    progress = saveProgress({ ...progress, muted });
    updateMuteIcon();
    if (!muted && engine.state === 'playing') sound.startBGM(LEVELS[currentLevelIndex].theme, engine.bgmVariant());
    showToast(muted ? 'Audio muted' : 'Audio enabled');
  },
  onToggleMusic: () => toggleMusic(),
  onLevelComplete: ({ level, score, coins, bullets, stars, timeBonus, isBig }) => {
    const result = recordLevelCompletion(progress, {
      levelIndex: currentLevelIndex,
      levelId: level.id,
      score,
      coins,
      bullets,
      stars,
      totalLevels: LEVELS.length
    });
    progress = result.progress;
    // Carry the powered-up state into the next level
    if (typeof isBig === 'boolean' && !!progress.big !== isBig) {
      progress = saveProgress({ ...progress, big: isBig });
    }
    const bestScore = progress.completedLevels[level.id]?.bestScore || score;

    const isFinal = currentLevelIndex === LEVELS.length - 1;
    document.getElementById('complete-badge').textContent = isFinal ? '👑 CHAMPION!' : 'STAGE CLEAR!';
    document.getElementById('complete-title').textContent = `WORLD ${level.id} — ${level.name}`;
    document.getElementById('complete-stars').textContent = `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`;
    document.getElementById('complete-score').textContent = String(score);
    document.getElementById('complete-coins').textContent = String(coins);
    document.getElementById('complete-bonus').textContent = `+${timeBonus}`;
    document.getElementById('complete-best').textContent = String(bestScore);

    const nextBtn = document.getElementById('btn-next-level');
    if (isFinal) {
      nextBtn.textContent = '🗺️ VIEW ROADMAP';
    } else {
      nextBtn.textContent = `NEXT: WORLD ${LEVELS[currentLevelIndex + 1].id} →`;
    }

    setGameplayChrome(false);
    completeOverlay.classList.remove('hidden');
    showToast('Progress saved automatically ✓');
  },
  onGameOver: ({ level }) => {
    document.getElementById('gameover-info').textContent =
      `Out of lives on World ${level.id}. Your unlocked worlds & best scores are saved!`;
    setGameplayChrome(false);
    gameoverOverlay.classList.remove('hidden');
  }
});

// Load first level visually behind title overlay
engine.loadLevel(LEVELS[currentLevelIndex]);
engine.setState('menu');
updateTitleUI();
updateMuteIcon();
updateMusicIcon();
showBuildVersion();

// Deep links (handy for testing and for jumping straight into a stage):
//   ?level=42  → start that level        ?roadmap=1 → open the world map
{
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.has('roadmap')) {
    openRoadmap('title');
  } else if (urlParams.get('level') !== null) {
    const idx = Number(urlParams.get('level'));
    if (Number.isFinite(idx)) startLevel(Math.max(0, Math.min(LEVELS.length - 1, Math.floor(idx))));
  }
}

// Button wiring
btnContinue.addEventListener('click', () => {
  sound.playSelect();
  startLevel(Math.min(progress.unlockedLevel, LEVELS.length - 1));
});
btnStart.addEventListener('click', () => {
  sound.playSelect();
  startLevel(0);
});
document.getElementById('btn-roadmap').addEventListener('click', () => {
  sound.playSelect();
  openRoadmap('title');
});
btnResetSave.addEventListener('click', () => {
  if (window.confirm('Reset all saved progress, unlocked worlds, stars, and high scores?')) {
    progress = resetProgress();
    currentLevelIndex = 0;
    selectedRoadmapIndex = 0;
    updateTitleUI();
    showToast('Progress reset');
  }
});

document.getElementById('btn-roadmap-back').addEventListener('click', () => {
  sound.playSelect();
  if (returnOverlayFromRoadmap === 'pause') {
    roadmapOverlay.classList.add('hidden');
    pauseOverlay.classList.remove('hidden');
    setGameplayChrome(true);
  } else {
    openTitle();
  }
});
document.getElementById('btn-roadmap-play').addEventListener('click', () => {
  sound.playSelect();
  startLevel(selectedRoadmapIndex);
});

// HUD buttons
function updateMotionLabel() {
  if (!btnMotion) return;
  const on = !!progress.settings?.reducedMotion;
  btnMotion.textContent = `🎬 REDUCED MOTION: ${on ? 'ON' : 'OFF'}`;
}
updateMotionLabel();
if (btnMotion) {
  btnMotion.addEventListener('click', () => {
    sound.playSelect();
    const reducedMotion = !(progress.settings?.reducedMotion);
    progress = saveProgress({ ...progress, settings: { ...(progress.settings || {}), reducedMotion } });
    engine.setReducedMotion(reducedMotion);
    updateMotionLabel();
    showToast(reducedMotion ? 'Reduced motion enabled' : 'Reduced motion disabled');
  });
}

btnMute.addEventListener('click', () => {
  const muted = sound.toggleMute();
  progress = saveProgress({ ...progress, muted });
  updateMuteIcon();
  if (!muted && engine.state === 'playing') sound.startBGM(LEVELS[currentLevelIndex].theme, engine.bgmVariant());
});
if (btnMusic) btnMusic.addEventListener('click', () => toggleMusic());
document.getElementById('btn-roadmap-hud').addEventListener('click', () => {
  sound.playSelect();
  engine.setState('paused');
  openRoadmap('pause');
});
document.getElementById('btn-restart-hud').addEventListener('click', () => {
  sound.playSelect();
  startLevel(currentLevelIndex);
});
document.getElementById('btn-pause').addEventListener('click', togglePause);

// Pause buttons
document.getElementById('btn-resume').addEventListener('click', togglePause);
document.getElementById('btn-pause-restart').addEventListener('click', () => startLevel(currentLevelIndex));
document.getElementById('btn-pause-roadmap').addEventListener('click', () => openRoadmap('pause'));
document.getElementById('btn-pause-menu').addEventListener('click', openTitle);

// Complete buttons
document.getElementById('btn-next-level').addEventListener('click', () => {
  sound.playSelect();
  if (currentLevelIndex < LEVELS.length - 1) startLevel(currentLevelIndex + 1);
  else openRoadmap('title');
});
document.getElementById('btn-complete-retry').addEventListener('click', () => startLevel(currentLevelIndex));
document.getElementById('btn-complete-roadmap').addEventListener('click', () => openRoadmap('title'));

// Game Over buttons
document.getElementById('btn-gameover-retry').addEventListener('click', () => startLevel(currentLevelIndex));
document.getElementById('btn-gameover-roadmap').addEventListener('click', () => openRoadmap('title'));
document.getElementById('btn-gameover-menu').addEventListener('click', openTitle);

// ---------------------------------------------------------------- touch controls
// 4-way arrow pad (left) + JUMP + SHOOT (right) for tablets / phones.
touchUI = setupTouchControls(engine, {
  onFirstInput: () => sound.ensureContext(),
  // A real touch anywhere switches the pad on, even if the media queries said "desktop"
  onTouchDevice: () => {
    if (isTouchDevice) return;
    isTouchDevice = true;
    controlsHint.classList.add('hidden');
    if (engine.state === 'playing') setGameplayChrome(true);
  }
});
// Sync with whatever is on screen right now (a deep link may already have started a level)
if (touchUI) touchUI.setVisible(isTouchDevice && engine.state === 'playing');
