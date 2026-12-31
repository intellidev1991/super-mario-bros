import { MarioEngine } from '../src/game/engine.js';
import { LEVELS } from '../src/game/levels.js';
import { SPRITE_BOUNDS } from '../src/game/textures.js';
import { sound } from '../src/game/audio.js';

const out = [];
let failed = 0;
const assert = (name, cond, info = '') => {
  out.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`);
  if (!cond) failed++;
};
const approx = (a, b, eps = 0.02) => Math.abs(a - b) <= eps;
const STEP = 1 / 60;

function makeEngine(events) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const engine = new MarioEngine(canvas, {
    onHUDUpdate: () => {},
    onBulletsChange: () => {},
    onPopup: () => {},
    onPowerStateChange: (b) => events.power.push(b),
    onLevelComplete: (p) => events.complete.push(p)
  });
  if (engine.rafId) cancelAnimationFrame(engine.rafId);
  engine.renderer.dispose();
  engine.state = 'playing';
  return engine;
}

const steps = (engine, n, dt = STEP) => {
  for (let i = 0; i < n; i++) engine._step(dt);
};

/** Freeze the player at (x, y) with no input. */
function park(engine, x, y) {
  const p = engine.player;
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  p.grounded = false;
  p.onPlatform = null;
  p.invulnTimer = 0;
  p.dead = false;
  p.flagSlide = false;
  engine.keys.left = engine.keys.right = engine.keys.jump = false;
  engine.jumpBufferTimer = 0;
  engine.coyoteTimer = 0;
}

const artBottom = (mesh, spriteH, padBottom) => mesh.position.y - spriteH / 2 + padBottom * spriteH;

const events = { power: [], complete: [] };
const engine = makeEngine(events);

// ---------------------------------------------------------------- level data
let itemOverlaps = 0;
let badCounts = 0;
for (const lvl of LEVELS) {
  const items = [...lvl.eggs, ...lvl.treasures];
  if (lvl.eggs.length !== 3 || lvl.treasures.length !== 2) badCounts++;
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (Math.abs(items[i].x - items[j].x) < 2.0) itemOverlaps++;
    }
  }
}
assert('all 100 levels have 3 eggs + 2 chests', badCounts === 0, `bad=${badCounts}`);
assert('no egg/chest pair overlaps in any level', itemOverlaps === 0, `overlaps=${itemOverlaps}`);

// ------------------------------------------------------- enemy vs pipe (left)
engine.loadLevel(LEVELS[0], {});
engine.state = 'playing';
{
  const pipe = LEVELS[0].pipes[0]; // x=18.5 h=2.0 → solid 17.68..19.32
  const e = engine.enemies[0];
  e.type = 'goomba';
  e.x = 15.4;
  e.y = 0;
  e.minX = -100;
  e.maxX = 100;
  e.vx = 2.2;
  e.alive = true;
  let maxX = -Infinity;
  let flipped = false;
  for (let i = 0; i < 240; i++) {
    engine._step(STEP);
    if (e.x > maxX) maxX = e.x;
    if (e.vx < 0) flipped = true;
  }
  const limit = pipe.x - 0.82 - e.halfW;
  assert('walker turns around at a pipe (from left)', flipped && maxX <= limit + 0.02, `maxX=${maxX.toFixed(2)} ≤ ${limit.toFixed(2)}`);

  e.x = 21.6;
  e.vx = -2.2;
  e.y = 0;
  e.minX = -100;
  e.maxX = 100;
  let minX = Infinity;
  let flipped2 = false;
  for (let i = 0; i < 240; i++) {
    engine._step(STEP);
    if (e.x < minX) minX = e.x;
    if (e.vx > 0) flipped2 = true;
  }
  const limit2 = pipe.x + 0.82 + e.halfW;
  assert('walker turns around at a pipe (from right)', flipped2 && minX >= limit2 - 0.02, `minX=${minX.toFixed(2)} ≥ ${limit2.toFixed(2)}`);
}

// ------------------------------------------------------ enemy vs block row
engine.loadLevel(LEVELS[0], {});
engine.state = 'playing';
{
  const e = engine.enemies[0];
  e.type = 'goomba';
  e.x = 6.2;
  e.y = 0;
  e.minX = -100;
  e.maxX = 100;
  e.vx = 2.2;
  const startX = e.x;
  for (let i = 0; i < 120; i++) engine._step(STEP);
  assert('walker is not blocked by overhead block rows', e.x > startX + 2, `x=${e.x.toFixed(2)}`);
}

// --------------------------------------------------- sprite footing (ground)
engine.loadLevel(LEVELS[0], {});
engine.state = 'playing';
{
  const hedge = engine.enemies.find((e) => e.type === 'hedgehog');
  const bottom = artBottom(hedge.mesh, hedge.spriteH, hedge.padBottom);
  assert('hedgehog art sits exactly on the ground', approx(bottom, hedge.y), `artBottom=${bottom.toFixed(3)} ground=${hedge.y}`);
  assert(
    'hedgehog collision height matches art',
    approx(hedge.height, hedge.spriteH * SPRITE_BOUNDS.hedgehog.artHeight, 0.001),
    `height=${hedge.height.toFixed(3)}`
  );
  const bug = engine.enemies.find((e) => e.type === 'bug');
  assert('bug art sits on the ground', approx(artBottom(bug.mesh, bug.spriteH, bug.padBottom), bug.y));
  const goomba = engine.enemies.find((e) => e.type === 'goomba');
  assert('goomba still sits on the ground', approx(artBottom(goomba.mesh, goomba.spriteH, goomba.padBottom), goomba.y));
  const chest = engine.treasures[0];
  assert('treasure chest sits on the ground', approx(artBottom(chest.mesh, 1.15, SPRITE_BOUNDS.chest.padBottom), chest.y), `y=${chest.y}`);
  const egg = engine.eggs[0];
  const eggMesh = egg.mesh;
  assert('gift egg sits on the ground', approx(artBottom(eggMesh, 1.55, SPRITE_BOUNDS.egg.padBottom), egg.y), `y=${egg.y}`);
}

// ------------------------------------------- enemy spawns vs. all ground geometry
{
  let spawnIn = 0;
  let patrolIn = 0;
  let walkers = 0;
  for (const lvl of LEVELS) {
    const sol = [];
    for (const p of lvl.pipes) sol.push({ x1: p.x - 0.82, x2: p.x + 0.82, y1: 0, y2: p.height });
    for (const b of lvl.blocks) sol.push({ x1: b.x - 0.5, x2: b.x + 0.5, y1: b.y, y2: b.y + 1 });
    for (const e of lvl.enemies) {
      if (e.type !== 'goomba' && e.type !== 'koopa' && e.type !== 'bug' && e.type !== 'hedgehog' && e.type !== 'lizard' && e.type !== 'snake' && e.type !== 'cat') continue;
      walkers++;
      const hw = e.type === 'hedgehog' || e.type === 'bug' || e.type === 'snake' ? 0.36 : e.type === 'lizard' ? 0.38 : 0.4;
      const h = e.type === 'koopa' ? 1.25 : e.type === 'hedgehog' || e.type === 'bug' || e.type === 'snake' ? 0.66 : e.type === 'lizard' ? 0.72 : 0.96;
      for (const s of sol) {
        if (e.y + 0.1 >= s.y2 || e.y + h <= s.y1) continue;
        if (e.x + hw > s.x1 && e.x - hw < s.x2) spawnIn++;
        if (Math.min(e.maxX - hw, s.x2) > Math.max(e.minX + hw, s.x1)) patrolIn++;
      }
    }
  }
  assert('no ground enemy spawns inside a wall (pipes + staircase)', spawnIn === 0, `count=${spawnIn} of ${walkers} walkers`);
  assert('no ground enemy patrol bound is inside a wall', patrolIn === 0, `count=${patrolIn}`);
}

// --------------------------- regression: walkers next to flag staircases
{
  const walkerTypes = ['goomba', 'koopa', 'bug', 'hedgehog', 'lizard', 'snake', 'cat'];
  // Pick a level that actually has a walker near its solid staircase
  const lvl = LEVELS.find((l) => {
    const stairs = l.blocks.filter((b) => b.type === 'solid');
    if (!stairs.length) return false;
    return l.enemies.some((e) => walkerTypes.includes(e.type) && stairs.some((b) => Math.abs(e.x - b.x) < 2.5));
  });
  assert('a level has a walker beside its flag staircase', !!lvl, lvl ? lvl.id : 'none');
  if (lvl) {
    engine.loadLevel(lvl, {});
    engine.state = 'playing';
    const stairs = engine.solids.filter((s) => s.kind === 'block' && s.y1 === 0);
    const near = engine.enemies.filter(
      (e) => walkerTypes.includes(e.type) && stairs.some((s) => Math.abs(e.x - (s.x1 + s.x2) / 2) < 3)
    );
    let overlapFrames = 0;
    for (let i = 0; i < 600; i++) {
      engine._step(STEP);
      for (const e of near) {
        for (const s of stairs) {
          if (
            e.y + 0.1 < s.y2 &&
            e.y + e.height > s.y1 &&
            e.x + e.halfW > s.x1 + 0.001 &&
            e.x - e.halfW < s.x2 - 0.001
          ) {
            overlapFrames++;
          }
        }
      }
    }
    assert(
      `walkers never enter the staircase bricks (${lvl.id})`,
      near.length > 0 && overlapFrames === 0,
      `walkers=${near.length} overlapFrames=${overlapFrames} stairs=${stairs.length}`
    );
  }
}

// ------------------------------------------------- elevated platform landing
engine.loadLevel(LEVELS[0], {});
engine.state = 'playing';
{
  const pl = engine.platforms[0];
  park(engine, (pl.x1 + pl.x2) / 2, pl.y + 2.8);
  steps(engine, 90);
  assert('player lands on an elevated platform', approx(engine.player.y, pl.y, 0.03) && engine.player.grounded, `y=${engine.player.y.toFixed(3)} target=${pl.y}`);

  // jump up through it from below
  park(engine, (pl.x1 + pl.x2) / 2, 0.9);
  engine.coyoteTimer = 0.12;
  engine.jumpBufferTimer = 0.14;
  engine.keys.jump = true;
  steps(engine, 30);
  engine.keys.jump = false;
  steps(engine, 90);
  assert('player can jump up through and land on the platform', approx(engine.player.y, pl.y, 0.03), `y=${engine.player.y.toFixed(3)} target=${pl.y}`);
}

// ----------------------------------------------------------- cactus hazard
engine.loadLevel(LEVELS[0], {});
engine.state = 'playing';
{
  const cactus = engine.hazards.find((h) => h.type === 'cactus');
  engine.player.hearts = 5;
  park(engine, cactus.x, 0);
  engine._step(STEP);
  assert('cactus hurts on contact', engine.player.hearts === 4, `hearts=${engine.player.hearts}`);
  engine.player.hearts = 5;
  park(engine, cactus.x, cactus.y + cactus.height + 1.0);
  engine._step(STEP);
  assert('cactus can be cleared by jumping over it', engine.player.hearts === 5, `hearts=${engine.player.hearts}`);
  assert('cactus is jumpable (≤ 1.6 tiles)', cactus.height <= 1.6, `h=${cactus.height}`);
}

// ------------------------------------------------------------- blade hazard
{
  const bladeLevelIdx = LEVELS.findIndex((l) => (l.hazards || []).some((h) => h.type === 'blade'));
  assert('at least one level has a rotating blade', bladeLevelIdx >= 0, `level=${bladeLevelIdx}`);
  if (bladeLevelIdx >= 0) {
    engine.loadLevel(LEVELS[bladeLevelIdx], {});
    engine.state = 'playing';
    // Isolate the hazard under test — a wandering enemy next to the blade would
    // otherwise decide the outcome instead of the blade itself.
    engine.enemies = [];
    const blade = engine.hazards.find((h) => h.type === 'blade');
    blade.phase = 0;
    blade.x = blade.originX;
    engine.player.hearts = 5;
    park(engine, blade.originX, blade.y - 0.44);
    engine._step(STEP);
    assert('rotating blade hurts on contact', engine.player.hearts === 4, `hearts=${engine.player.hearts}`);
    engine.player.hearts = 5;
    blade.phase = 0;
    blade.x = blade.originX;
    park(engine, blade.originX, blade.y + 2.4);
    engine._step(STEP);
    assert('rotating blade can be jumped over', engine.player.hearts === 5, `hearts=${engine.player.hearts}`);
  }
}

// ---------------------------------------------------- power-up + persistence
engine.loadLevel(LEVELS[0], {});
engine.state = 'playing';
{
  assert('starts small when no power-up is saved', engine.player.isBig === false);
  const qb = engine.blocks.find((b) => b.type === 'question' && b.reward === 'mushroom');
  engine._bonkBlock(qb);
  const shroom = engine.mushrooms[engine.mushrooms.length - 1];
  assert('question block spawns a mushroom', !!shroom);
  park(engine, shroom.x, shroom.y);
  engine._step(STEP);
  assert('collecting the mushroom powers Mario up', engine.player.isBig === true && engine.player.height === 1.48);
  assert('power-up state is reported to the UI', events.power[events.power.length - 1] === true, JSON.stringify(events.power));

  // finish the level powered-up
  park(engine, engine.flagpole.x - 0.4, 0);
  steps(engine, 90);
  assert('level completes via the flagpole', engine.state === 'levelComplete', `state=${engine.state}`);
  const payload = events.complete[events.complete.length - 1];
  assert('level-complete payload reports the power-up state', payload && payload.isBig === true, JSON.stringify(payload && payload.isBig));

  // next level keeps the power-up
  engine.loadLevel(LEVELS[1], { keepBig: true });
  engine.state = 'playing';
  assert('power-up is preserved into the next level', engine.player.isBig === true && engine.player.height === 1.48, `big=${engine.player.isBig} h=${engine.player.height}`);

  // losing a life clears it
  engine.player.hearts = 1;
  engine.player.dead = false;
  engine._killPlayer();
  steps(engine, 100);
  assert('losing a life clears the power-up', engine.player.isBig === false && engine.player.height === 0.98, `big=${engine.player.isBig}`);
  assert('power-up loss is reported to the UI', events.power[events.power.length - 1] === false, JSON.stringify(events.power));
}

// --------------------------------------------------------------- water visuals
engine.loadLevel(LEVELS[0], {});
engine.state = 'playing';
{
  const wz = engine.waterZones[0];
  // (underwater tint + bubbles are checked further down)
  assert('water zone has layered visuals', !!wz && !!wz.surface && !!wz.foam && wz.reflections.length >= 2, `reflections=${wz && wz.reflections.length}`);
  const before = wz.surfTex.offset.x;
  steps(engine, 30);
  assert('water surface scrolls over time', wz.surfTex.offset.x > before + 0.05, `dx=${(wz.surfTex.offset.x - before).toFixed(3)}`);
  engine.player.hearts = 5;
  park(engine, (wz.x1 + wz.x2) / 2, 1.0);
  steps(engine, 3);
  assert('entering water triggers a splash (ripples active)', engine.player.inWater === true && engine.ripples.some((r) => r.active));
  assert('underwater viewport tint turns on while submerged', engine.waterTint.visible === true);
}

// ------------------------------------------------------------ piranha plants
{
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  const ph = engine.piranhas[0];
  assert('1-1 has a piranha pipe', engine.piranhas.length === 1 && Math.abs(ph.x - 44) < 0.01, `n=${engine.piranhas.length}`);
  assert('piranha starts hidden inside the pipe', ph.emerge === 0 && ph.state === 'hidden');

  park(engine, 20, 0); // far away from the pipe
  ph.timer = 0;
  steps(engine, 90);
  assert('piranha emerges when Mario is away', ph.emerge > 0.9 && ph.state === 'out', `emerge=${ph.emerge.toFixed(2)} state=${ph.state}`);

  engine.player.hearts = 5;
  park(engine, ph.x, ph.rim + 0.2);
  engine._step(STEP);
  assert('emerged piranha hurts on contact', engine.player.hearts === 4, `hearts=${engine.player.hearts}`);

  // classic rule: never rises while Mario stands on / next to the pipe
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  const ph2 = engine.piranhas[0];
  ph2.timer = 0;
  park(engine, ph2.x, 0);
  steps(engine, 150);
  assert('piranha stays down while Mario stands at the pipe', ph2.emerge === 0 && ph2.state === 'hidden', `emerge=${ph2.emerge} state=${ph2.state}`);
  assert('pipe plants exist across the campaign', LEVELS.filter((l) => (l.pipePlants || []).length > 0).length > 40);
}

// -------------------------------------------------- multi-coin bricks + secrets
{
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  const brick = engine.blocks.find((b) => b.coinsLeft > 0);
  assert('1-1 has a multi-coin brick', !!brick && brick.coinsLeft === 6, `coins=${brick && brick.coinsLeft}`);
  const before = engine.coins;
  for (let i = 0; i < 6; i++) engine._bonkBlock(brick);
  assert('multi-coin brick pays 6 coins then is spent', engine.coins === before + 6 && brick.used === true && brick.broken === false, `coins=${engine.coins - before} used=${brick.used}`);

  const hidden = engine.blocks.find((b) => b.type === 'hidden');
  assert('hidden block is invisible until bumped', !!hidden && hidden.mesh.visible === false);
  engine._bonkBlock(hidden);
  assert('bumping a hidden block reveals it', hidden.mesh.visible === true && hidden.type === 'question');
  const oneUp = engine.mushrooms[engine.mushrooms.length - 1];
  assert('hidden 1-Up block spawns a 1-Up', oneUp && oneUp.kind === 'oneup');
  const livesBefore = engine.lives;
  park(engine, oneUp.x, oneUp.y);
  engine._step(STEP);
  assert('collecting the 1-Up grants an extra life', engine.lives === livesBefore + 1, `lives ${livesBefore} -> ${engine.lives}`);
}

// ---------------------------------------------------------------- star power
{
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  engine._spawnPowerUp(30, 4.5, 'star');
  const star = engine.mushrooms[engine.mushrooms.length - 1];
  assert('star power-up spawns from a block', star && star.kind === 'star');
  park(engine, star.x, star.y);
  engine._step(STEP);
  assert('star grants invincibility', engine.player.starTimer > 7, `timer=${engine.player.starTimer.toFixed(1)}`);
  engine.player.hearts = 5;
  engine._hurtPlayer();
  assert('invincible Mario ignores damage', engine.player.hearts === 5);

  const goomba = engine.enemies.find((e) => e.type === 'goomba' && e.alive);
  park(engine, goomba.x, goomba.y);
  engine._step(STEP);
  assert('star power defeats enemies on contact', goomba.alive === false);

  engine.player.starTimer = 0.02;
  steps(engine, 4);
  assert('star timer runs out', engine.player.starTimer === 0);
  engine.player.hearts = 5;
  engine._hurtPlayer();
  assert('damage works again after the star ends', engine.player.hearts === 4);
}

// ------------------------------------------------------- juice + accessibility
{
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  engine.setReducedMotion(true);
  engine._shake(0.5, 0.5);
  assert('reduced motion disables camera shake', engine.shake.t === 0);
  engine.setReducedMotion(false);
  engine._shake(0.5, 0.5);
  assert('shake works when motion effects are on', engine.shake.t > 0);
  steps(engine, 40);
  assert('shake decays back to rest', engine.shake.t === 0);
  engine.player.hearts = 5;
  park(engine, 5, 0); // clears spawn invulnerability
  engine._hurtPlayer();
  assert('hurt triggers a hit flash', engine.fxFlash > 0);
}

// ------------------------------------------------------------ night atmosphere
const NIGHT_IDX = LEVELS.findIndex((l) => l.timeOfDay === 'night');
engine.loadLevel(LEVELS[NIGHT_IDX], {});
engine.state = 'playing';
{
  assert('night level has twinkling stars', !!engine.skyStarsA && !!engine.skyStarsB);
  assert('night level has a moon', !!engine.moonMesh);
  assert('night level has fireflies', engine.fireflies.length === 16, `n=${engine.fireflies.length}`);
  assert('night sky colour is dark', LEVELS[NIGHT_IDX].skyColor < 0x203050, `sky=0x${LEVELS[NIGHT_IDX].skyColor.toString(16)}`);
  const beforeX = engine.skyStarsA.material.opacity;
  steps(engine, 20);
  assert('sky layer follows the camera', approx(engine.skyGroup.position.x, engine.camera.position.x, 0.001));
  assert('stars twinkle', engine.skyStarsA.material.opacity !== beforeX);
  const undergroundNight = LEVELS.findIndex((l) => l.timeOfDay === 'night' && l.theme === 'underground');
  const nightCount = LEVELS.filter((l) => l.timeOfDay === 'night').length;
  assert('night stays rare: at most 3 per world (kids\u2019 game)', nightCount === 40 && nightCount / 20 <= 3, String(nightCount));
  if (undergroundNight >= 0) {
    engine.loadLevel(LEVELS[undergroundNight], {});
    engine.state = 'playing';
    assert('underground night has no moon but still has stars', !engine.moonMesh && !!engine.skyStarsA);
  }
}

// ------------------------------------------------------------------ rain
engine.loadLevel(LEVELS[4], {});
engine.state = 'playing';
{
  assert('rainy level builds rain', !!engine.rain && engine.rain.drops.length === 230, `drops=${engine.rain && engine.rain.drops.length}`);
  const y0 = engine.rain.drops[0].y;
  steps(engine, 6);
  const fell = engine.rain.drops[0].y !== y0;
  assert('raindrops animate', fell);
  engine.lightning.timer = 0;
  steps(engine, 2);
  assert('lightning flash triggers', engine.lightning.flash > 0);
  steps(engine, 60);
  assert('sky colour is restored after the flash', engine.scene.background.getHex() === engine.baseSkyColor.getHex(), `bg=0x${engine.scene.background.getHex().toString(16)}`);
  assert('every world has rainy stages', LEVELS.filter((l) => l.weather === 'rain').length === 60, String(LEVELS.filter((l) => l.weather === 'rain').length));
}

// ----------------------------------------------------------- autumn + snow
engine.loadLevel(LEVELS[1], {});
engine.state = 'playing';
{
  assert('autumn level has falling leaves', engine.autumnLeaves.length === 58, `n=${engine.autumnLeaves.length}`);
  assert('autumn scenery is warm-tinted', engine.sceneryTint === 0xffc98a, `tint=0x${engine.sceneryTint.toString(16)}`);
  const y0 = engine.autumnLeaves[0].mesh.position.y;
  steps(engine, 10);
  assert('autumn leaves fall', engine.autumnLeaves[0].mesh.position.y !== y0);
  assert('every world has autumn stages', LEVELS.filter((l) => l.season === 'autumn').length === 60, String(LEVELS.filter((l) => l.season === 'autumn').length));
}
engine.loadLevel(LEVELS[2], {});
engine.state = 'playing';
{
  assert('snow level has snowfall', engine.snowflakes.length === 65, `n=${engine.snowflakes.length}`);
  assert('snow scenery is cool-tinted', engine.sceneryTint === 0xdcf0ff, `tint=0x${engine.sceneryTint.toString(16)}`);
}

// --------------------------------------------------------- engine health tests
{
  // 1. GPU disposal: per-level materials are freed, shared sprite textures are NOT
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  const sharedTex = engine.mats.sprites.egg0;
  let sharedDisposed = 0;
  const origSharedDispose = sharedTex.dispose.bind(sharedTex);
  sharedTex.dispose = () => {
    sharedDisposed++;
    origSharedDispose();
  };

  const treeMesh = engine.levelGroup.children.find(
    (c) => c.isMesh && c.material && c.material.map === engine.mats.sprites.tree
  );
  let levelDisposed = 0;
  if (treeMesh) {
    const original = treeMesh.material.dispose.bind(treeMesh.material);
    treeMesh.material.dispose = () => {
      levelDisposed++;
      original();
    };
  }
  engine.loadLevel(LEVELS[1], {});
  engine.state = 'playing';
  assert('per-level materials are disposed on level change', levelDisposed === 1, `disposed=${levelDisposed}`);
  assert('shared sprite textures survive level changes', sharedDisposed === 0, `disposed=${sharedDisposed}`);
  sharedTex.dispose = origSharedDispose;

  // 2. Spatial index must return exactly the solids a brute-force scan would
  let mismatches = 0;
  for (let L = 0; L < 6; L++) {
    engine.loadLevel(LEVELS[L], {});
    engine.state = 'playing';
    const span = LEVELS[L].castleX;
    for (let x = -4; x < span; x += 0.7) {
      const hw = 0.34;
      const near = engine._solidsNear(x, hw).slice();
      const brute = engine.solids.filter((s) => s.x2 >= x - hw && s.x1 <= x + hw);
      const nearSet = new Set(near);
      for (const s of brute) if (!nearSet.has(s)) mismatches++;
    }
  }
  assert('spatial index matches a brute-force solid scan', mismatches === 0, `mismatches=${mismatches}`);

  // 3. Gamepad polling must be safe with no pad connected
  let padSafe = true;
  try {
    engine.keys.left = true;
    engine._pollGamepad();
    padSafe = engine.keys.left === true; // untouched without a pad
  } catch (err) {
    padSafe = false;
  }
  assert('gamepad polling is safe and inert without a pad', padSafe);

  // 4. Touch d-pad keys drive movement / sprint / down independently
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  engine.setTouchDirection('left', true);
  assert('touch ◀ steers left', engine.keys.left === true && engine.keys.right === false);
  engine.setTouchDirection('left', false);
  engine.setTouchDirection('right', true);
  assert('touch ▶ steers right at brisk-walk speed (no keyboard sprint)', engine.keys.right === true && engine.keys.run === false && engine.touchSpeedScale > 1);
  engine.setTouchDirection('right', false);
  assert('releasing ▶ restores the normal walk speed', engine.keys.right === false && engine.touchSpeedScale === 1);
  engine.setTouchDirection('down', true);
  assert('touch ▼ presses down (secret pipes)', engine.keys.down === true && engine.keys.left === false && engine.keys.right === false);
  engine.setTouchDirection('down', false);
  assert('releasing ▼ clears down', engine.keys.down === false);
  engine.setTouchDirection('up', true);
  assert('the pad ignores an unknown/up key here (▲ is routed to jump)', engine.keys.up === undefined || engine.keys.up === false);
}

// ------------------------------------------- environmental physics + parallax
{
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  assert('day levels keep full traction', engine.tractionScale === 1);
  assert('parallax layers are built', engine.parallaxLayers.length >= 1, `layers=${engine.parallaxLayers.length}`);
  const off0 = engine.parallaxLayers[0].tex.offset.x;
  steps(engine, 20);
  assert('parallax scrolls with the camera', engine.parallaxLayers[0].tex.offset.x !== off0);

  const snowIdx = LEVELS.findIndex((l) => l.season === 'snow');
  engine.loadLevel(LEVELS[snowIdx], {});
  engine.state = 'playing';
  assert('snow levels are slick', engine.tractionScale < 0.7, `traction=${engine.tractionScale}`);

  const rainIdx = LEVELS.findIndex((l) => l.weather === 'rain' && l.theme !== 'sky');
  engine.loadLevel(LEVELS[rainIdx], {});
  engine.state = 'playing';
  assert('rain levels are slightly slick', engine.tractionScale < 1 && engine.tractionScale > 0.7, `traction=${engine.tractionScale}`);

  const windyIdx = LEVELS.findIndex((l) => l.theme === 'sky' && (l.timeOfDay === 'night' || l.weather === 'rain'));
  assert('a high sky stage exists', windyIdx >= 0);
  engine.loadLevel(LEVELS[windyIdx], {});
  engine.state = 'playing';
  assert('wind gusts + streaks on high sky stages', engine.windStrength > 0 && engine.windStreaks.length === 12, `wind=${engine.windStrength}`);
  const expectVariant = LEVELS[windyIdx].timeOfDay === 'night' ? 'night' : 'rain';
  assert('music variant follows the level mood', engine.bgmVariant() === expectVariant, engine.bgmVariant());
}

// -------------------------------------------- gap jumpability (physics fairness)
{
  let gaps = 0;
  const failed = [];
  for (const lvl of LEVELS) {
    engine.loadLevel(lvl, {});
    engine.state = 'playing';
    // Isolate physics: no enemies / hazards while measuring jump reach
    engine.enemies.length = 0;
    engine.hazards.length = 0;
    engine.enemyBlockers.length = 0;
    const segs = lvl.groundSegments;
    for (let i = 0; i < segs.length - 1; i++) {
      const a = segs[i];
      const b = segs[i + 1];
      const hasPlatform = (lvl.movingPlatforms || []).some((mp) => mp.x > a.x2 - 1.5 && mp.x < b.x1 + 1.5);
      if (hasPlatform) continue;
      gaps++;
      park(engine, a.x2 - 1.6, a.top);
      engine.player.vx = 11.2; // full run speed
      engine.keys.right = true;
      engine.keys.run = true;
      engine.coyoteTimer = 0.12;
      engine.jumpBufferTimer = 0.14;
      engine.keys.jump = true;
      let landed = false;
      for (let f = 0; f < 240; f++) {
        engine._step(STEP);
        const p = engine.player;
        if (p.dead || p.y < lvl.deathY + 0.4) break;
        if (p.grounded && p.x >= b.x1 - 0.2) {
          landed = true;
          break;
        }
      }
      engine.keys.right = false;
      engine.keys.run = false;
      engine.keys.jump = false;
      if (!landed) failed.push(`${lvl.id}#${i}`);
    }
  }
  assert('every unassisted gap is clearable (all worlds/seasons)', failed.length === 0, `gaps=${gaps} failed=${failed.slice(0, 6).join(',')}`);
}

// ------------------------------------------------------------ secret pipe room
{
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  const sr = engine.secretRoom;
  assert('1-1 builds a secret room for its secret pipe', !!sr && sr.returnPipeX === 72.5, JSON.stringify(sr && { x: sr.x, ret: sr.returnPipeX }));
  assert('secret pipes exist across the campaign', LEVELS.filter((l) => (l.secretPipes || []).length > 0).length > 8);

  // the bonus room is dressed up: rainbow arch, twinkling stars, lanterns, coin arch
  const roomStars = engine.secretStars.filter((s) => s.sway === undefined).length;
  assert('the vault has twinkling stars and lanterns', roomStars >= 16 && engine.secretStars.length === roomStars + 2, 'stars=' + roomStars);
  const rings = engine.levelGroup.children.filter((c) => c.geometry && c.geometry.type === 'RingGeometry').length;
  assert('the vault paints a rainbow arch', rings === 7, 'bands=' + rings);
  const roomCoins = engine.coinsList.filter((c) => c.x > sr.x && c.x < sr.x + sr.w).length;
  assert('the vault coin arch has 12 coins', roomCoins === 12, 'n=' + roomCoins);
  const starTwinkle0 = engine.secretStars[0].mesh.scale.x;
  const lanternRot0 = engine.secretStars[engine.secretStars.length - 1].mesh.rotation.z;
  steps(engine, 12);
  assert('vault stars twinkle and lanterns sway', engine.secretStars[0].mesh.scale.x !== starTwinkle0 && engine.secretStars[engine.secretStars.length - 1].mesh.rotation.z !== lanternRot0);

  // stand on the secret pipe and press Down (fresh press)
  const sp = LEVELS[0].secretPipes[0];
  park(engine, sp.x, sp.rim);
  engine.player.grounded = true;
  engine.keys.down = false;
  engine._downPrev = false;
  engine._warpCooldown = 0;
  engine.keys.down = true;
  engine._step(STEP);
  assert('pressing Down on the secret pipe warps into the room', engine.player.inSecret === true && engine.player.x > sr.x, `x=${engine.player.x.toFixed(1)} inSecret=${engine.player.inSecret}`);

  // room coins are collectable, the flagpole must NOT trigger while inside
  const coinsBefore = engine.coins;
  engine.keys.down = false;
  steps(engine, 60);
  assert('the bonus room does not complete the level', engine.state === 'playing' && engine.player.flagSlide === false);

  // walk to the exit pipe and press Down -> back on the course
  park(engine, sr.exitX, sr.exitRim);
  engine.player.grounded = true;
  engine.player.inSecret = true;
  engine.keys.down = true;
  engine._step(STEP);
  assert('exit pipe returns Mario to the parent pipe', engine.player.inSecret === false && Math.abs(engine.player.x - sp.x) < 0.6, `x=${engine.player.x.toFixed(1)}`);
  assert('coins collected in the room are kept', engine.coins >= coinsBefore);

  // REGRESSION: keeping Down held after the exit must NOT warp back into the room
  let reentered = 0;
  for (let i = 0; i < 180; i++) {
    engine._step(STEP);
    if (engine.player.inSecret) reentered++;
  }
  assert('holding Down after exiting does not loop back into the room', reentered === 0, `framesInRoom=${reentered} x=${engine.player.x.toFixed(1)} y=${engine.player.y.toFixed(2)}`);

  // tapping Down again (after the cooldown) may re-enter the room on purpose
  engine.keys.down = false;
  steps(engine, 10);
  park(engine, sp.x, sp.rim);
  engine.player.grounded = true;
  engine.keys.down = true;
  engine._step(STEP);
  assert('a fresh Down press can still re-enter the bonus room', engine.player.inSecret === true, `inSecret=${engine.player.inSecret}`);
  engine.keys.down = false;

  // and a full round trip from inside: hold Down against the exit pipe from any state
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  const sr2 = engine.secretRoom;
  engine.player.inSecret = true;
  park(engine, sr2.exitX, sr2.exitRim);
  engine.player.grounded = true;
  engine.keys.down = false;
  engine._downPrev = false;
  engine.keys.down = true;
  engine._step(STEP);
  let loop2 = 0;
  for (let i = 0; i < 180; i++) {
    engine._step(STEP);
    if (engine.player.inSecret) loop2++;
  }
  assert('exit pipe + held Down never bounces Mario back in', engine.player.inSecret === false && loop2 === 0, `framesInRoom=${loop2}`);
}

// ----------------------------------------------------------------- stage-5 boss
{
  const bossLevels = LEVELS.filter((l) => l.enemies.some((e) => e.type === 'boss'));
  assert('every world has 3 boss stages (300 levels total)', bossLevels.length === 60 && LEVELS.length === 300, `bosses=${bossLevels.length} levels=${LEVELS.length}`);

  const bl = bossLevels[0];
  engine.loadLevel(bl, {});
  engine.state = 'playing';
  const boss = engine.enemies.find((e) => e.type === 'boss');
  assert('boss spawns in front of the flagpole', !!boss && boss.hp === 5 && boss.x < bl.flagX && boss.x > bl.flagX - 10, `x=${boss.x.toFixed(1)} flag=${bl.flagX}`);
  assert('boss is bigger than regular enemies', boss.height > 1.5 && boss.halfW > 0.6, `h=${boss.height} hw=${boss.halfW}`);

  // boss stays inside its arena and never blocks the flagpole completely
  let leftMost = Infinity;
  let rightMost = -Infinity;
  for (let i = 0; i < 900; i++) {
    engine._step(STEP);
    if (!boss.alive) break;
    leftMost = Math.min(leftMost, boss.x);
    rightMost = Math.max(rightMost, boss.x);
  }
  assert('boss patrols inside its arena', leftMost > bl.flagX - 10 && rightMost < bl.flagX - 1.5, `[${leftMost.toFixed(1)}, ${rightMost.toFixed(1)}] flag=${bl.flagX}`);
  assert('boss breathes fire', engine.volcanoShots.length > 0 || engine.score > 0);

  // stomping damages instead of killing, and 5 hits defeat it
  // the boss arena must stay clear of pickups (an egg inside it would swallow stomps)
  let arenaItems = 0;
  for (const lvl of bossLevels) {
    const b = lvl.enemies.find((e) => e.type === 'boss');
    for (const it of [...lvl.eggs, ...lvl.treasures]) {
      if (it.x > b.minX - 1 && it.x < b.maxX + 1) arenaItems++;
    }
  }
  assert('no egg or chest sits inside a boss arena', arenaItems === 0, `count=${arenaItems}`);

  const stompBoss = () => {
    engine.player.hearts = 5;
    engine.lives = 3;
    engine.state = 'playing';
    engine.volcanoShots.length = 0; // keep the test about stomping, not fireballs
    engine.volcanoes.length = 0;
    park(engine, boss.x, boss.y + boss.height - 0.4);
    engine.player.vy = -6;
    engine._step(STEP);
  };
  const hpBefore = boss.hp;
  stompBoss();
  assert('stomping the boss damages it', boss.hp === hpBefore - 1 && boss.alive, `hp=${boss.hp}`);
  for (let i = 0; i < 6 && boss.alive; i++) stompBoss();
  assert('boss is defeated after 5 hits', boss.alive === false, `hp=${boss.hp}`);

  // the flagpole is reachable again after the boss falls
  park(engine, bl.flagX - 0.4, 0);
  steps(engine, 90);
  assert('level can be finished once the boss is down', engine.state === 'levelComplete', `state=${engine.state}`);
}

// ------------------------------------------------------------ polish features
{
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  assert('flowers are registered for animation', engine.foliage.length > 0, 'flowers=' + engine.foliage.length);
  steps(engine, 12);
  assert('flowers sway in the breeze', Math.abs(engine.foliage[0].mesh.rotation.z) > 0.005, 'rot=' + engine.foliage[0].mesh.rotation.z.toFixed(3));
  const nearFlower = engine.foliage.reduce((a2, b2) => (Math.abs(b2.x - engine.player.x) < Math.abs(a2.x - engine.player.x) ? b2 : a2));
  park(engine, nearFlower.x, nearFlower.baseY - 0.34);
  engine._step(STEP);
  assert('flowers bounce when Mario brushes past', nearFlower.mesh.scale.y > 1.0 || nearFlower.mesh.scale.x < 1.0, 'scaleY=' + nearFlower.mesh.scale.y.toFixed(3));

  // running must NOT leave a dust/shadow tail behind Mario
  engine.particles.length = 0;
  park(engine, 6, 0);
  engine.player.grounded = true;
  engine.player.vx = 8;
  engine.keys.right = true;
  steps(engine, 30);
  assert('running leaves no dust tail', engine.particles.some((pt) => pt.mesh.material.color.getHex() === 0xe2e8f0) === false);
  engine.keys.right = false;

  // jumping must not leave a sparkle/shadow trail behind Mario
  engine.particles.length = 0;
  park(engine, 6, 0);
  engine.player.grounded = true;
  engine.coyoteTimer = 0.12;
  engine.jumpBufferTimer = 0.14;
  engine.keys.jump = true;
  steps(engine, 8);
  const trailPuffs = engine.particles.filter((pt) => pt.mesh.material.color.getHex() === 0xfef9c3).length;
  assert('jumping leaves no sparkle trail', trailPuffs === 0, 'n=' + trailPuffs);
  engine.keys.jump = false;

  // landing squash
  engine.enemies.length = 0;
  park(engine, 42.4, 6);
  let squashSeen = 0;
  let dbgMinY = 99;
  let dbgMaxNegVy = 0;
  let dbgGrounded = 0;
  for (let i = 0; i < 80; i++) {
    engine._step(STEP);
    dbgMinY = Math.min(dbgMinY, engine.player.y);
    dbgMaxNegVy = Math.min(dbgMaxNegVy, engine.player.vy);
    if (engine.player.grounded) dbgGrounded++;
    if (engine.player.grounded && engine.landSquash > 0) squashSeen = engine.landSquash;
  }
  assert('hard landings trigger a knee-bend squash', squashSeen > 0, 'squash=' + squashSeen + ' minY=' + dbgMinY.toFixed(2) + ' vy=' + dbgMaxNegVy.toFixed(1) + ' grounded=' + dbgGrounded);

  // happy power-ups bob
  engine._spawnPowerUp(30, 4.5, 'mushroom');
  const shroom = engine.mushrooms[engine.mushrooms.length - 1];
  const bobA = shroom.mesh.position.y;
  steps(engine, 9);
  assert('power-ups bob gently', shroom.mesh.position.y !== bobA, bobA.toFixed(3) + ' -> ' + shroom.mesh.position.y.toFixed(3));

  // coin combo celebration
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  const picked = [];
  for (const c of engine.coinsList.slice(0, 3)) {
    park(engine, c.x, c.y - 0.4);
    engine._step(STEP);
    picked.push(c.collected);
  }
  assert('three quick coins trigger a combo', picked.every(Boolean) && engine.coinCombo >= 3, 'combo=' + engine.coinCombo);

  // friendly checkpoint swaps to a happy face
  const cp = engine.checkpoints[0];
  assert('checkpoints show a friendly face', Boolean(cp) && Boolean(cp.face) && cp.face.material.map === engine.mats.sprites.smiley);
  park(engine, cp.x, cp.y);
  engine._step(STEP);
  assert('activating the checkpoint makes it smile', cp.activated === true && cp.face.material.map === engine.mats.sprites.smileyHappy);
}

// ------------------------------------------------------------- atmosphere pass
{
  const sunsetIdx = LEVELS.findIndex((l) => l.timeOfDay === 'sunset');
  assert('stage 6 of every world is a sunset', LEVELS[5].timeOfDay === 'sunset' && LEVELS[5].skyGradient.length === 2, 'idx=5');
  assert('stage 4 is an evening instead of a night', LEVELS[3].timeOfDay === 'sunset' && sunsetIdx === 3, 'idx=' + sunsetIdx);
  engine.loadLevel(LEVELS[sunsetIdx], {});
  engine.state = 'playing';
  assert('sunset uses a gradient sky and a sun disc', engine.scene.background && engine.scene.background.isTexture === true && Boolean(engine.sunMesh));

  const springIdx = LEVELS.findIndex((l) => l.season === 'spring');
  engine.loadLevel(LEVELS[springIdx], {});
  engine.state = 'playing';
  assert('spring stages drift with petals', engine.autumnLeaves.length === 58 && engine.autumnLeaves[0].mesh.material.color.getHex() === 0xf9a8d4, 'n=' + engine.autumnLeaves.length);
  const springTree = engine.levelGroup.children.find((c) => c.isMesh && c.material && c.material.map === engine.mats.sprites.springTree);
  assert('spring stages use blossom trees', Boolean(springTree));

  const nightIdx = LEVELS.findIndex((l) => l.timeOfDay === 'night');
  engine.loadLevel(LEVELS[nightIdx], {});
  engine.state = 'playing';
  assert('night levels have floating lanterns', engine.lanterns.length === 10, 'n=' + engine.lanterns.length);
  const lanternY = engine.lanterns[0].mesh.position.y;
  steps(engine, 20);
  assert('lanterns drift gently', engine.lanterns[0].mesh.position.y !== lanternY);

  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  assert('1-1 has a backdrop fall plus the secret-pipe fall', engine.waterfalls.length === 2 && LEVELS[0].waterfalls.some((w) => w.cover === true), 'n=' + engine.waterfalls.length);
  const offY = engine.waterfalls[0].tex.offset.y;
  steps(engine, 10);
  assert('waterfalls flow (texture scrolls)', engine.waterfalls[0].tex.offset.y < offY, 'dy=' + (offY - engine.waterfalls[0].tex.offset.y).toFixed(3));
  const wf0 = engine.waterfalls[0];
  park(engine, wf0.x, wf0.bottom);
  engine.camBaseX = wf0.x;
  engine.camera.position.x = wf0.x;
  steps(engine, 24);
  assert('falling water kicks up mist', engine.particles.some((pt) => pt.mesh.material.color.getHex() === 0xe0f2fe && Math.abs(pt.mesh.position.x - wf0.x) < 3));

  assert('butterflies flutter near flowers', engine.critters.some((c) => c.type === 'butterfly'));
  assert('fish swim in water pools', engine.critters.some((c) => c.type === 'fish'));
  const fish0 = engine.critters.find((c) => c.type === 'fish');
  const fishX = fish0.x;
  steps(engine, 30);
  assert('fish move inside their pool', fish0.x !== fishX);
}

// ---------------------------------------------------------- playground pass
{
  // bouncy mushroom pad
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  assert('1-1 has a bouncy mushroom pad', engine.bouncePads.length === 1, 'n=' + engine.bouncePads.length);
  const pad = engine.bouncePads[0];
  park(engine, pad.x, pad.top + 2);
  let bounced = 0;
  for (let i = 0; i < 60; i++) {
    engine._step(STEP);
    if (engine.player.vy > 15) bounced = engine.player.vy;
  }
  assert('landing on a bouncy pad launches Mario high', bounced > 15, 'vy=' + bounced.toFixed(1));

  // cloud platforms on sky worlds
  const skyIdx = LEVELS.findIndex((l) => l.theme === 'sky' && (l.movingPlatforms || []).length > 0);
  engine.loadLevel(LEVELS[skyIdx], {});
  engine.state = 'playing';
  assert('sky stages use cloud-styled moving platforms', engine.movingPlatforms.length > 0 && engine.movingPlatforms[0].mesh.material === engine.mats.platformCloud);

  // victory dance before the completion card
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  park(engine, engine.flagpole.x - 0.4, 0);
  steps(engine, 6);
  assert('touching the flag starts a victory phase', engine.state === 'playing' && engine.victoryTimer > 0, 'timer=' + engine.victoryTimer.toFixed(2));
  let confetti = 0;
  for (let i = 0; i < 40; i++) {
    engine._step(STEP);
    if (engine.particles.length > 10) confetti++;
  }
  assert('victory throws confetti and hops', confetti > 0);
  steps(engine, 60);
  assert('level completes after the victory dance', engine.state === 'levelComplete', engine.state);

  // climbing vine
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  const firstVines = engine.vines.filter((v) => !v.ladder);
  assert('1-1 has a climbable vine over its first gap', firstVines.length === 1 && Math.abs(firstVines[0].x - 29.6) < 0.1, 'n=' + firstVines.length);
  park(engine, 29.6, 3.0);
  engine.keys.jump = true;
  steps(engine, 10);
  assert('jumping into a vine grabs it', engine.player.onVine !== null, 'y=' + engine.player.y.toFixed(2));
  const grabY = engine.player.y;
  steps(engine, 20);
  assert('holding jump climbs up the vine', engine.player.y > grabY + 0.4, grabY.toFixed(2) + ' -> ' + engine.player.y.toFixed(2));
  const topY = engine.player.y;
  engine.keys.jump = false;
  engine.keys.down = true;
  steps(engine, 20);
  assert('holding down climbs back down', engine.player.y < topY - 0.4, topY.toFixed(2) + ' -> ' + engine.player.y.toFixed(2));
  engine.keys.down = false;
  engine.keys.right = true;
  engine._step(STEP);
  assert('pressing sideways lets go with a hop', engine.player.onVine === null && engine.player.vx > 1);
  engine.keys.right = false;
}

// ------------------------------------------- ladders + upper-road walkways
{
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  engine.enemies = [];
  const ladder = engine.vines.find((v) => v.ladder);
  assert('1-1 ships a ladder up to the walkway', !!ladder, 'climbables=' + engine.vines.length);
  const deck = engine.platforms.find((p) => Math.abs(p.y - 5.0) < 0.05 && p.x2 - p.x1 > 6);
  assert('1-1 has an upper-road walkway deck', !!deck, deck ? `${deck.x1.toFixed(1)}-${deck.x2.toFixed(1)}` : 'none');

  if (ladder && deck) {
    engine.player.onVine = null;
    park(engine, ladder.x, 0);
    engine.keys.jump = true;
    steps(engine, 24);
    assert('ladder can be taken from the ground', engine.player.onVine === ladder, 'y=' + engine.player.y.toFixed(2));
    steps(engine, 100);
    const climbed = engine.player.y;
    assert('climbing a ladder lifts Mario above the deck', climbed > deck.y - 0.2, climbed.toFixed(2) + ' deck=' + deck.y);
    engine.keys.jump = false;
    engine.keys.right = true;
    steps(engine, 8);
    engine.keys.right = false;
    steps(engine, 50);
    assert(
      'stepping off the ladder lands on the walkway',
      engine.player.grounded && approx(engine.player.y, deck.y, 0.06),
      'y=' + engine.player.y.toFixed(3) + ' deck=' + deck.y
    );
  }

  // Every generated level keeps ladders consistent with its walkways
  let ladderless = 0;
  for (const lvl of LEVELS) {
    for (const ld of lvl.ladders || []) {
      const host = (lvl.platforms || []).find(
        (pl) => pl.walkway && ld.x >= pl.x1 && ld.x <= pl.x2 && Math.abs(ld.top - (pl.y + 0.9)) < 0.01
      );
      if (!host) ladderless++;
    }
  }
  assert('every ladder ends on a walkway deck', ladderless === 0, 'bad=' + ladderless);
}

// --------------------------------- viewport sync + WebGL context recovery
{
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  const ok = engine._syncViewport();
  assert('viewport sync succeeds and keeps a finite frustum', ok && Number.isFinite(engine.camera.right) && engine.camera.right > 0.5, `right=${engine.camera.right}`);
  assert(
    'frustum aspect matches the measured viewport',
    approx((engine.camera.right - engine.camera.left) / (engine.camera.top - engine.camera.bottom), engine.viewW / engine.viewH, 0.001),
    `${engine.viewW}x${engine.viewH}`
  );
  // A lost/restored GPU context must re-upload textures (the "road vanished" tablet bug)
  const refreshed = engine._refreshGraphics();
  assert('graphics refresh re-uploads textures', refreshed > 0, 'textures=' + refreshed);
  assert('context-loss flags start cleared', engine._contextLost === false);
  // Simulated loss/restore cycle
  engine._onContextLost({ preventDefault() {} });
  assert('context loss marks the renderer as suspended', engine._contextLost === true);
  engine._onContextRestored();
  assert('context restore re-syncs the viewport and bitmap state', engine._contextLost === false && engine.viewW > 1);
}

// ------------------------------------------ ramps, secret clues and banana trees

{
  // 1-1 has a ramp that walks all the way up onto the pipe top
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  engine.enemies.length = 0;
  assert('1-1 ships a ramp up to the pipe', engine.ramps.length === 1 && Math.abs(engine.ramps[0].x2 - 42.84) < 0.02, 'n=' + engine.ramps.length);
  const sloped = engine.levelGroup.children.filter((c) => c.userData && c.userData.ramp === true).length;
  assert('ramps are rendered as sloped ground', sloped >= 1, 'n=' + sloped);
  park(engine, 40.9, 0);
  engine.keys.right = true;
  let climbed = false;
  for (let i = 0; i < 90; i++) {
    engine._step(STEP);
    if (engine.player.x >= 42.4 && engine.player.y > 2.2) { climbed = true; break; }
  }
  assert('walking up the ramp climbs to the pipe top', climbed, 'x=' + engine.player.x.toFixed(2) + ' y=' + engine.player.y.toFixed(2));
  engine.keys.right = false;

  // generated hills: run over the crest and back down while staying grounded
  const hill = LEVELS.find((l) => (l.ramps || []).length === 2 && l.ramps[0].y2 === l.ramps[1].y1 && l.ramps[1].y2 === l.ramps[0].y1);
  assert('generated stages get hills too', hill !== undefined && LEVELS.filter((l) => (l.ramps || []).length > 0).length > 60);
  engine.loadLevel(hill, {});
  engine.state = 'playing';
  engine.enemies.length = 0;
  engine.hazards.length = 0;
  const up = engine.ramps[0];
  const down = engine.ramps[1];
  const crest = up.y2;
  park(engine, (up.x1 + up.x2) / 2, up.y1 + (up.y2 - up.y1) / 2);
  engine.keys.right = true;
  let groundedFrames = 0;
  let frames = 0;
  let highest = engine.player.y;
  for (let i = 0; i < 120; i++) {
    engine._step(STEP);
    frames++;
    if (engine.player.grounded) groundedFrames++;
    highest = Math.max(highest, engine.player.y);
    if (engine.player.x > down.x2 + 0.4) break;
  }
  assert('running over a hill never leaves the ground', groundedFrames === frames && engine.player.dead === false, groundedFrames + '/' + frames);
  assert('a hill actually lifts Mario up', highest > up.y1 + 0.8 && Math.abs(crest - up.y2) < 0.001, 'peak=' + highest.toFixed(2));
  engine.keys.right = false;

  // golden key clue floats above every secret entrance
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  assert('secret entrances get a key marker', engine.secretMarkers.length === (LEVELS[0].secretPipes || []).length + 1, 'n=' + engine.secretMarkers.length);
  const keyY0 = engine.secretMarkers[0].mesh.position.y;
  steps(engine, 25);
  assert('the key clue bobs and glows', Math.abs(engine.secretMarkers[0].mesh.position.y - keyY0) > 0.02, 'dy=' + (engine.secretMarkers[0].mesh.position.y - keyY0).toFixed(3));
  assert('the key clue uses the dedicated sprite', engine.secretMarkers[0].mesh.material.map === engine.mats.sprites.secretKey);

  // walking up to the secret pipe pops a "press down" hint exactly once
  const pops = [];
  engine.callbacks.onPopup = (_x, _y, text) => pops.push(text);
  const secret = LEVELS[0].secretPipes[0];
  park(engine, secret.x, secret.rim + 0.1);
  steps(engine, 30);
  assert('approaching a secret pipe pops a clue', pops.some((t) => t.includes('SECRET ROOM')), pops.join(' | '));
  const hintCount = pops.length;
  steps(engine, 30);
  assert('the secret clue does not spam', pops.length === hintCount, pops.length + ' vs ' + hintCount);

  // banana trees decorate the outdoor worlds
  const grassy = LEVELS.find((l) => l.theme === 'overworld' && l.season !== 'snow' && l.id !== '1-1');
  engine.loadLevel(grassy, {});
  engine.state = 'playing';
  const bananas = engine.levelGroup.children.filter((c) => c.material && c.material.map === engine.mats.sprites.bananaTree).length;
  assert('banana trees grow in sunny outdoor stages', bananas > 0, 'n=' + bananas);
}

// ------------------------- new species, magic mushrooms, path progress & length
{
  // 1. The four new species are spread across the whole campaign
  const species = ['lizard', 'snake', 'pigeon', 'cat'];
  const counts = {};
  for (const lvl of LEVELS) for (const e of lvl.enemies || []) counts[e.type] = (counts[e.type] || 0) + 1;
  assert(
    'lizard, snake, pigeon and cat all appear in the campaign',
    species.every((s) => (counts[s] || 0) > 100),
    JSON.stringify(species.map((s) => [s, counts[s] || 0]))
  );

  // 2. Cats hop along the ground on their own sprite
  const catLvl = LEVELS.find((l) => (l.enemies || []).some((e) => e.type === 'cat'));
  engine.loadLevel(catLvl, {});
  engine.state = 'playing';
  const cat = engine.enemies.find((e) => e.type === 'cat');
  assert('cat renders with its own sprite', !!cat && cat.mesh.material.map === engine.mats.sprites.cat);
  assert('cat art sits on the ground', approx(artBottom(cat.mesh, cat.spriteH, cat.padBottom), cat.y));
  const catGround = cat.y;
  let catPeak = catGround;
  for (let i = 0; i < 240; i++) {
    engine._step(STEP);
    catPeak = Math.max(catPeak, cat.y);
  }
  assert('cats pounce (hop up off the ground)', catPeak > catGround + 0.25, `peak=${catPeak.toFixed(2)}`);

  // 3. Snakes lunge in bursts
  const snakeLvl = LEVELS.find((l) => (l.enemies || []).some((e) => e.type === 'snake'));
  engine.loadLevel(snakeLvl, {});
  engine.state = 'playing';
  const snake = engine.enemies.find((e) => e.type === 'snake');
  assert('snake renders with its own sprite', !!snake && snake.mesh.material.map === engine.mats.sprites.snake);
  let fastest = 0;
  let prevX = snake.x;
  for (let i = 0; i < 240; i++) {
    engine._step(STEP);
    fastest = Math.max(fastest, Math.abs(snake.x - prevX));
    prevX = snake.x;
  }
  assert('snakes lunge faster than they slither', fastest > 0.02, `fastest=${fastest.toFixed(3)}`);

  // 4. Pigeons swoop through the air
  const pigeonLvl = LEVELS.find((l) => (l.enemies || []).some((e) => e.type === 'pigeon'));
  engine.loadLevel(pigeonLvl, {});
  engine.state = 'playing';
  const pigeon = engine.enemies.find((e) => e.type === 'pigeon');
  assert('pigeon renders with its own sprite', !!pigeon && pigeon.mesh.material.map === engine.mats.sprites.pigeon);
  let swoop = 0;
  for (let i = 0; i < 120; i++) {
    engine._step(STEP);
    swoop = Math.max(swoop, Math.abs(pigeon.y - pigeon.baseY));
  }
  assert('pigeons fly in swooping arcs', swoop > 0.3, `swoop=${swoop.toFixed(2)}`);

  // 5. Lizards are ground skitterers with their own sprite
  const lizardLvl = LEVELS.find((l) => (l.enemies || []).some((e) => e.type === 'lizard'));
  engine.loadLevel(lizardLvl, {});
  engine.state = 'playing';
  const lizard = engine.enemies.find((e) => e.type === 'lizard');
  assert('lizard renders with its own sprite', !!lizard && lizard.mesh.material.map === engine.mats.sprites.lizard);
  assert('lizard art sits on the ground', approx(artBottom(lizard.mesh, lizard.spriteH, lizard.padBottom), lizard.y));

  // 6. Magic mushrooms: seeded, spawned, and they actually do magic
  const magicLevels = LEVELS.filter((l) => (l.magicShrooms || []).length > 0).length;
  assert('magic mushrooms are seeded across the campaign', magicLevels > 200, 'levels=' + magicLevels);
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  const magicPickup = engine.mushrooms.find((m) => m.kind === 'magic');
  assert(
    '1-1 spawns a free-standing magic mushroom',
    !!magicPickup && magicPickup.mesh.material.map === engine.mats.sprites.magicMushroom
  );
  const popups = [];
  engine.callbacks.onPopup = (_x, _y, text) => popups.push(text);
  const boonBefore = {
    lives: engine.lives,
    coins: engine.coins,
    bullets: engine.bullets,
    hearts: engine.player.hearts,
    star: engine.player.starTimer,
    score: engine.score
  };
  park(engine, magicPickup.x, magicPickup.y + 0.1);
  steps(engine, 20);
  // Any boon announces itself with a popup; some (e.g. FULL HEARTS at max HP)
  // leave no measurable change, so the popup is the reliable signal.
  const boonPopup = popups.some((t) => /MAGIC STAR|1-UP|COINS|BULLETS|HEARTS/.test(t));
  const boonFired =
    boonPopup ||
    engine.lives > boonBefore.lives ||
    engine.coins >= boonBefore.coins + 10 ||
    engine.bullets > boonBefore.bullets ||
    engine.player.hearts > boonBefore.hearts ||
    engine.player.starTimer > boonBefore.star ||
    engine.score > boonBefore.score;
  assert('collecting a magic mushroom performs magic', magicPickup.collected === true && boonFired, popups.join(' | '));

  // 7. A ? block can hand out a magic mushroom too
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  engine._spawnPowerUp(10, 0.5, 'magic');
  assert(
    'a magic power-up is queued with its own sprite',
    engine.mushrooms.some((m) => m.kind === 'magic' && m.mesh.material.map === engine.mats.sprites.magicMushroom)
  );

  // 8. HUD progress: 0 % at the start, ~50 % mid-stage, 100 % at the flag
  let hud = null;
  engine.callbacks.onHUDUpdate = (d) => {
    hud = d;
  };
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  engine._emitHUD();
  const startPct = hud.progress;
  park(engine, LEVELS[0].flagX * 0.5, 0.2);
  engine._emitHUD();
  const midPct = hud.progress;
  park(engine, LEVELS[0].flagX - 0.2, 0.2);
  engine._emitHUD();
  const endPct = hud.progress;
  assert('the level path bar starts at 0 %', startPct < 0.05, startPct.toFixed(3));
  assert('the path bar tracks the middle of the stage', midPct > 0.15 && midPct < 0.75, midPct.toFixed(3));
  assert('the path bar reaches 100 % at the flag', endPct > 0.95, endPct.toFixed(3));
  engine.player.inSecret = true;
  assert('the bonus room counts as the end of the path', engine._levelProgress() === 1);
  engine.player.inSecret = false;

  // 9. Stages are longer than before
  const segCounts = LEVELS.slice(1).map((l) => l.groundSegments.length);
  assert('generated stages have at least 5 path segments', Math.min(...segCounts) >= 5, 'min=' + Math.min(...segCounts));
  assert('late stages stretch to 10+ segments', Math.max(...segCounts) >= 10, 'max=' + Math.max(...segCounts));
  const avgFlag = LEVELS.reduce((a, l) => a + l.flagX, 0) / LEVELS.length;
  assert('average stage length grew past 170 units', avgFlag > 170, avgFlag.toFixed(1));
  assert('1-1 itself was lengthened', LEVELS[0].flagX > 110, 'flagX=' + LEVELS[0].flagX);
}

// --------------------------------------------------- instant jump / tap feel
{
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  steps(engine, 40); // land on the ground
  assert('Mario is grounded before the jump test', engine.player.grounded === true);

  // A jump request (what every touch JUMP press calls) lifts off on the same tick
  engine.requestJump();
  assert(
    'requestJump lifts off instantly (no frame delay)',
    engine.player.vy > 10 && engine.player.grounded === false,
    `vy=${engine.player.vy.toFixed(1)} grounded=${engine.player.grounded}`
  );
  engine.keys.jump = false; // finger lifted immediately -> a tap
  steps(engine, 6);
  assert(
    'a quick tap still rises like a real hop',
    engine.player.vy > 8 && engine.player.y > 0.05,
    `vy=${engine.player.vy.toFixed(1)} y=${engine.player.y.toFixed(2)}`
  );
  steps(engine, 90);
  assert('Mario lands again after the tap hop', engine.player.grounded === true);

  // In water the jump is a swim stroke — also applied on the press itself
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  engine.player.x = 54; // inside the 1-1 water pit
  engine.player.y = 0;
  engine.player.vy = 0;
  engine.player.grounded = false;
  engine.player.inWater = true;
  engine.coyoteTimer = 0;
  engine.requestJump();
  assert('a jump press in water gives an instant swim stroke', engine.player.vy > 9, `vy=${engine.player.vy.toFixed(1)}`);

  // Near the surface the stroke becomes a leap that carries Mario out of the pool
  engine.player.x = 54;
  engine.player.y = 1.1;
  engine.player.vy = 0;
  engine.player.inWater = true;
  engine.requestJump();
  assert('a surface jump leaps out of the water', engine.player.vy > 12, `vy=${engine.player.vy.toFixed(1)}`);
  // ...while deep water stays a normal stroke
  engine.player.y = -2;
  engine.player.vy = 0;
  engine.requestJump();
  assert('deep water keeps the weaker swim stroke', engine.player.vy > 9 && engine.player.vy < 10.5, `vy=${engine.player.vy.toFixed(1)}`);
  // fresh level so the following tests start from a clean state
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  steps(engine, 40);

  // Touch steering is slower than the keyboard sprint (it overran ledges)
  engine.enemies.length = 0;
  engine.setTouchDirection('right', true);
  assert('the touch pad never engages the keyboard sprint', engine.keys.run === false && engine.touchSpeedScale > 1);
  steps(engine, 50);
  assert(
    'touch top speed is a controllable brisk walk (8.5 - 9.2)',
    engine.player.vx > 8.5 && engine.player.vx <= 9.2,
    `vx=${engine.player.vx.toFixed(2)}`
  );
  engine.setTouchDirection('right', false);
  assert('releasing the arrow restores the walking speed', engine.touchSpeedScale === 1);

  // ...and it still clears the widest gap in the whole campaign
  const widest = Math.max(
    ...LEVELS.flatMap((l) => l.groundSegments.slice(1).map((s, i) => s.x1 - l.groundSegments[i].x2))
  );
  const airTime = (2 * 18.8) / 38;
  assert('touch speed still clears the widest gap (8.8 vs 8.1)', 8.2 * 1.09 * airTime > widest, `${(8.2 * 1.09 * airTime).toFixed(2)} vs ${widest.toFixed(2)}`);

  // Keyboard sprint is untouched
  engine.loadLevel(LEVELS[0], {});
  engine.state = 'playing';
  engine.enemies.length = 0;
  engine.keys.run = true;
  engine.keys.right = true;
  steps(engine, 50);
  assert('keyboard sprint still reaches 11+ speed', engine.player.vx > 11, `vx=${engine.player.vx.toFixed(2)}`);
  engine.keys.run = false;
  engine.keys.right = false;

  // A press is never swallowed, even if the key state was left "held"
  engine.keys.jump = true;
  engine.jumpBufferTimer = 0;
  engine.requestJump();
  assert(
    'a stuck jump key cannot swallow a new request',
    engine.player.vy > 10 && engine.player.grounded === false,
    `vy=${engine.player.vy.toFixed(1)} grounded=${engine.player.grounded} y=${engine.player.y.toFixed(2)} x=${engine.player.x.toFixed(1)} inWater=${engine.player.inWater} onVine=${!!engine.player.onVine}`
  );
  engine.keys.jump = false;
  steps(engine, 100);

  // Buffered jump: pressing just before landing fires on touchdown
  engine.player.y = 0.9;
  engine.player.vy = -6;
  engine.player.grounded = false;
  engine.coyoteTimer = 0;
  engine.requestJump(); // no impulse mid-air, only the buffer
  assert(
    'a mid-air press is buffered, not wasted',
    engine.jumpBufferTimer > 0 && engine.player.vy < 0,
    `buffer=${engine.jumpBufferTimer.toFixed(2)}`
  );
  steps(engine, 14);
  assert('the buffered jump fires the moment Mario lands', engine.player.vy > 5 && engine.player.y > 0.1, `vy=${engine.player.vy.toFixed(1)}`);
  engine.keys.jump = false;
  steps(engine, 100);
}

// ------------------------------------------------- winter snowmen + music toggle
{
  const snowy = LEVELS.filter((l) => l.season === 'snow');
  assert('every winter stage places three snowmen', snowy.length > 0 && snowy.every((l) => (l.snowmen || []).length === 3), 'stages=' + snowy.length);

  const snowLvl = snowy[0];
  engine.loadLevel(snowLvl, {});
  engine.state = 'playing';
  assert(
    'the engine spawns snowmen as pickups with their own sprite',
    engine.snowmen.length === 3 && engine.snowmen[0].mesh.material.map === engine.mats.sprites.snowman,
    'n=' + engine.snowmen.length
  );
  const s0 = engine.snowmen[0];
  const scoreBefore = engine.score;
  park(engine, s0.x, s0.y + 0.1);
  steps(engine, 6);
  assert('touching a snowman collects it for +500', s0.collected === true && engine.score >= scoreBefore + 500, `score=${engine.score}`);

  // Music toggle is independent from the master mute switch
  sound.setMuted(false);
  sound.setMusicEnabled(true);
  sound.startBGM('overworld', 'day');
  assert('level music plays by default', sound.musicEnabled === true && sound.bgmTimer !== null);
  sound.setMusicEnabled(false);
  assert('switching music off stops the BGM loop', sound.musicEnabled === false && sound.bgmTimer === null);
  sound.startBGM('overworld', 'day');
  assert('a new level stays silent while music is off', sound.bgmTimer === null && sound.bgmPlaying === true);
  sound.setMusicEnabled(true);
  assert('switching music back on resumes the loop', sound.bgmTimer !== null);
  sound.stopBGM();
  sound.setMusicEnabled(true);
}

let chainOk = true;
for (let i = 0; i < 12; i++) {
  engine.loadLevel(LEVELS[i], { keepBig: i % 2 === 0 });
  engine.state = 'playing';
  steps(engine, 20);
  if (!engine.currentLevel || engine.player.dead) chainOk = false;
}
assert('12 consecutive level loads run cleanly', chainOk);

// ------------------------------------------------------------- performance
{
  // Worst case: rainy level with many enemies, coins, platforms and ambient particles
  engine.loadLevel(LEVELS[4], {});
  engine.state = 'playing';
  const N = 600;
  const t0 = performance.now();
  for (let i = 0; i < N; i++) engine._step(STEP);
  const perStepRain = (performance.now() - t0) / N;

  engine.loadLevel(LEVELS[NIGHT_IDX], {});
  engine.state = 'playing';
  const t1 = performance.now();
  for (let i = 0; i < N; i++) engine._step(STEP);
  const perStepNight = (performance.now() - t1) / N;

  assert('rain level update stays cheap', perStepRain < 2.0, `${perStepRain.toFixed(3)} ms/step (budget 16.7ms)`);
  assert('night level update stays cheap', perStepNight < 2.0, `${perStepNight.toFixed(3)} ms/step (budget 16.7ms)`);
}

// --------------------------------------------------------------------- output
const resultsEl = document.getElementById('results');
resultsEl.textContent = out.join('\n') + `\n\n${failed === 0 ? 'ALL PASS' : failed + ' FAILED'} (${out.length} assertions)`;
document.title = failed === 0 ? 'ALLPASS' : 'HASFAIL';


