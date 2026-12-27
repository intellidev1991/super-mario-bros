const STORAGE_KEY = 'super_mario_3d_save_v1';
// v2 = 300-level campaign (20 worlds × 15 stages). Old saves stored a level
// *index* which meant something else in the 100-level (5 stages/world) layout,
// so v1 saves are re-mapped from their completed level ids.
export const SAVE_VERSION = 2;

export function createDefaultProgress(totalLevels = 4) {
  return {
    version: SAVE_VERSION,
    unlockedLevel: 0, // highest unlocked index (0-based)
    lastPlayedLevel: 0,
    completedLevels: {}, // { [levelId]: { stars: 1..3, bestScore: number, bestCoins: number } }
    highScore: 0,
    totalCoins: 0,
    bullets: 3, // Starter throwable mushroom bullets; crack level-end eggs for more!
    lives: 3,
    big: false, // Powered-up (mushroom) state carried between levels; cleared when lost
    muted: false,
    settings: { reducedMotion: false },
    updatedAt: null
  };
}

/**
 * @param {Map<string, number>|null} levelIndexById id → 0-based index map, used
 *        to migrate pre-300-level saves (v1) onto the new numbering.
 */
export function loadProgress(levelIndexById = null) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProgress();
    const parsed = JSON.parse(raw);
    const def = createDefaultProgress();
    const completed =
      parsed.completedLevels && typeof parsed.completedLevels === 'object'
        ? parsed.completedLevels
        : {};
    const next = {
      ...def,
      ...parsed,
      settings: { ...def.settings, ...(parsed.settings || {}) },
      completedLevels: completed
    };

    // Migrate v1 (100 levels / 5 per world) indices to the v2 (300 levels) layout
    if ((parsed.version || 1) < SAVE_VERSION && levelIndexById) {
      let maxCompleted = -1;
      for (const id of Object.keys(completed)) {
        const idx = levelIndexById.get(id);
        if (typeof idx === 'number' && idx > maxCompleted) maxCompleted = idx;
      }
      const unlocked = Math.max(0, maxCompleted + 1);
      next.unlockedLevel = unlocked;
      next.lastPlayedLevel = Math.min(unlocked, Math.max(0, unlocked));
      next.version = SAVE_VERSION;
    }
    return next;
  } catch {
    return createDefaultProgress();
  }
}

export function saveProgress(progress) {
  try {
    const next = {
      ...progress,
      updatedAt: new Date().toISOString()
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return progress;
  }
}

export function resetProgress() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage failures
  }
  return createDefaultProgress();
}

export function hasSavedProgress(progress) {
  return (
    progress.unlockedLevel > 0 ||
    Object.keys(progress.completedLevels || {}).length > 0 ||
    progress.highScore > 0 ||
    progress.totalCoins > 0
  );
}

export function recordLevelCompletion(progress, { levelIndex, levelId, score, coins, stars, bullets, totalLevels }) {
  const prev = progress.completedLevels[levelId] || { stars: 0, bestScore: 0, bestCoins: 0 };
  const isNewBestScore = score > prev.bestScore;
  const nextCompleted = {
    ...progress.completedLevels,
    [levelId]: {
      stars: Math.max(prev.stars, stars),
      bestScore: Math.max(prev.bestScore, score),
      bestCoins: Math.max(prev.bestCoins, coins)
    }
  };

  const nextUnlocked = Math.min(totalLevels - 1, Math.max(progress.unlockedLevel, levelIndex + 1));
  const nextLast = Math.min(totalLevels - 1, levelIndex + 1 <= totalLevels - 1 ? levelIndex + 1 : levelIndex);

  const nextProgress = {
    ...progress,
    unlockedLevel: nextUnlocked,
    lastPlayedLevel: nextLast,
    completedLevels: nextCompleted,
    highScore: Math.max(progress.highScore || 0, score),
    totalCoins: (progress.totalCoins || 0) + coins,
    bullets: typeof bullets === 'number' ? bullets : (progress.bullets ?? 3),
    lives: Math.max(3, progress.lives || 3)
  };

  return {
    progress: saveProgress(nextProgress),
    isNewBestScore
  };
}

export function getTotalStars(progress) {
  return Object.values(progress.completedLevels || {}).reduce(
    (sum, item) => sum + (item?.stars || 0),
    0
  );
}
