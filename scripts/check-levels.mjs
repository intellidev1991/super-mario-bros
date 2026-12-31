// Run with: node scripts/check-levels.mjs
import { LEVELS } from '../src/game/levels.js';

const issues = [];
const flag = (lvl, msg) => issues.push(`[${lvl.id}] ${msg}`);

const maxJump = 4.65; // 18.8^2 / (2*38)
const stats = { eggs: 0, chests: 0, platforms: 0, walkways: 0, ladders: 0, cacti: 0, blades: 0, starCoins: 0 };

const segTopAt = (lvl, x) => {
  for (const s of lvl.groundSegments) if (x >= s.x1 && x <= s.x2) return s.top;
  return null;
};

for (const lvl of LEVELS) {
  const solids = [];
  for (const s of lvl.groundSegments) solids.push({ x1: s.x1, x2: s.x2, y1: s.top - 4, y2: s.top, kind: 'ground' });
  for (const p of lvl.pipes) solids.push({ x1: p.x - 0.82, x2: p.x + 0.82, y1: 0, y2: p.height, kind: 'pipe' });
  for (const b of lvl.blocks) solids.push({ x1: b.x - 0.5, x2: b.x + 0.5, y1: b.y, y2: b.y + 1, kind: 'block' });

  const items = [
    ...(lvl.eggs || []).map((e) => ({ ...e, kind: 'egg', halfW: 0.72 })),
    ...(lvl.treasures || []).map((t) => ({ ...t, kind: 'chest', halfW: 0.6 }))
  ];
  stats.eggs += (lvl.eggs || []).length;
  stats.chests += (lvl.treasures || []).length;

  if ((lvl.eggs || []).length !== 3) flag(lvl, `expected 3 eggs, got ${(lvl.eggs || []).length}`);
  if ((lvl.treasures || []).length !== 2) flag(lvl, `expected 2 chests, got ${(lvl.treasures || []).length}`);

  // 1. items never overlap each other
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const d = Math.abs(items[i].x - items[j].x);
      if (d < items[i].halfW + items[j].halfW + 0.6) {
        flag(lvl, `items overlap: ${items[i].kind}@${items[i].x.toFixed(2)} vs ${items[j].kind}@${items[j].x.toFixed(2)} (d=${d.toFixed(2)})`);
      }
    }
  }

  // 2. items stand on ground, inside a segment, clear of solids
  for (const it of items) {
    const top = segTopAt(lvl, it.x);
    if (top === null) {
      flag(lvl, `${it.kind}@${it.x.toFixed(2)} is over a pit`);
      continue;
    }
    if (Math.abs(it.y - top) > 0.001) flag(lvl, `${it.kind}@${it.x.toFixed(2)} y=${it.y} != ground ${top}`);
    for (const s of solids) {
      if (s.kind === 'ground') continue;
      if (it.x + it.halfW > s.x1 && it.x - it.halfW < s.x2 && s.y2 > it.y + 0.2 && s.y1 < it.y + 1.4) {
        flag(lvl, `${it.kind}@${it.x.toFixed(2)} intersects ${s.kind} solid [${s.x1.toFixed(2)},${s.x2.toFixed(2)}]`);
      }
    }
    if (it.x > lvl.flagX - 1.0) flag(lvl, `${it.kind}@${it.x.toFixed(2)} past the flagpole`);
  }

  // 3. items spread over the course
  const xs = items.map((i) => i.x).sort((a, b) => a - b);
  if (xs.length > 1 && xs[xs.length - 1] - xs[0] < lvl.flagX * 0.5) {
    flag(lvl, `items clustered: spread ${(xs[xs.length - 1] - xs[0]).toFixed(1)} of ${lvl.flagX}`);
  }

  // 4. platforms reachable + clear of blocks
  for (const pl of lvl.platforms || []) {
    stats.platforms++;
    const top = segTopAt(lvl, (pl.x1 + pl.x2) / 2);
    if (top === null) {
      flag(lvl, `platform [${pl.x1.toFixed(1)},${pl.x2.toFixed(1)}] over a pit`);
      continue;
    }
    if (pl.tier === 1 && pl.y - top > maxJump - 0.6) {
      flag(lvl, `platform tier1 too high: ${(pl.y - top).toFixed(2)} above ground`);
    }
    if (pl.x2 - pl.x1 < 2.0) flag(lvl, `platform too narrow: ${(pl.x2 - pl.x1).toFixed(2)}`);
    for (const b of lvl.blocks) {
      if (b.x + 0.5 > pl.x1 && b.x - 0.5 < pl.x2 && b.y > pl.y - 0.5 && b.y < pl.y + 1.6) {
        flag(lvl, `platform [${pl.x1.toFixed(1)},${pl.x2.toFixed(1)}] y=${pl.y.toFixed(2)} clips block x=${b.x} y=${b.y}`);
      }
    }
  }
  // 5. hazards fair: on ground, inside segment, jumpable, clear of items
  for (const h of lvl.hazards || []) {
    if (h.type === 'cactus') {
      stats.cacti++;
      const top = segTopAt(lvl, h.x);
      if (top === null) flag(lvl, `cactus@${h.x.toFixed(1)} over a pit`);
      else if (Math.abs(h.y - top) > 0.001) flag(lvl, `cactus@${h.x.toFixed(1)} y mismatch`);
      if (h.height > 1.6) flag(lvl, `cactus too tall: ${h.height}`);
      for (const it of items) if (Math.abs(it.x - h.x) < 1.2) flag(lvl, `cactus@${h.x.toFixed(1)} next to item@${it.x.toFixed(1)}`);
      for (const p of lvl.pipes) if (Math.abs(p.x - h.x) < 1.5) flag(lvl, `cactus@${h.x.toFixed(1)} inside pipe@${p.x}`);
    } else if (h.type === 'blade') {
      stats.blades++;
      if (segTopAt(lvl, h.x) === null) flag(lvl, `blade@${h.x.toFixed(1)} over a pit`);
      if (segTopAt(lvl, h.x - h.amp) === null || segTopAt(lvl, h.x + h.amp) === null) {
        flag(lvl, `blade@${h.x.toFixed(1)} patrol leaves the ground`);
      }
      if (h.amp > 2.2) flag(lvl, `blade amp too large ${h.amp}`);
      for (const it of items) {
        if (Math.abs(it.x - h.x) < h.amp + 0.8) flag(lvl, `blade@${h.x.toFixed(1)} next to item@${it.x.toFixed(1)}`);
      }
    }
  }

  // 6. star coins not embedded in solids
  for (const sc of lvl.starCoins || []) {
    stats.starCoins++;
    for (const s of solids) {
      if (s.kind === 'ground') continue;
      if (sc.x > s.x1 - 0.35 && sc.x < s.x2 + 0.35 && sc.y > s.y1 - 0.2 && sc.y < s.y2 + 0.2) {
        flag(lvl, `star coin @${sc.x.toFixed(1)},${sc.y} inside ${s.kind} solid`);
      }
    }
  }

  // 6b. upper-road walkways need a ladder that starts on the road and ends on the deck
  for (const pl of lvl.platforms || []) {
    if (!pl.walkway) continue;
    stats.walkways++;
    const top = segTopAt(lvl, (pl.x1 + pl.x2) / 2);
    if (top === null) {
      flag(lvl, `walkway [${pl.x1.toFixed(1)},${pl.x2.toFixed(1)}] over a pit`);
      continue;
    }
    const rise = pl.y - top;
    if (rise < 4.0 || rise > 6.2) flag(lvl, `walkway rise out of range: ${rise.toFixed(2)}`);
    if (pl.x2 - pl.x1 < 7.0) flag(lvl, `walkway too short: ${(pl.x2 - pl.x1).toFixed(2)}`);
    const ladders = (lvl.ladders || []).filter((ld) => ld.x >= pl.x1 && ld.x <= pl.x2 && Math.abs(ld.top - (pl.y + 0.9)) < 0.01);
    if (!ladders.length) flag(lvl, `walkway [${pl.x1.toFixed(1)},${pl.x2.toFixed(1)}] has no ladder`);
    // No solid block may cut the deck (blocks are 1 unit tall: y .. y+1)
    for (const b of lvl.blocks) {
      if (b.x + 0.5 > pl.x1 && b.x - 0.5 < pl.x2 && b.y + 1 > pl.y - 0.45 && b.y < pl.y + 1.6) {
        flag(lvl, `walkway [${pl.x1.toFixed(1)},${pl.x2.toFixed(1)}] clips block x=${b.x} y=${b.y}`);
      }
    }
  }
  for (const ld of lvl.ladders || []) {
    stats.ladders++;
    if (segTopAt(lvl, ld.x) === null) flag(lvl, `ladder@${ld.x.toFixed(1)} over a pit`);
    const deck = (lvl.platforms || []).find(
      (pl) => pl.walkway && ld.x >= pl.x1 && ld.x <= pl.x2 && Math.abs(ld.top - (pl.y + 0.9)) < 0.01
    );
    if (!deck) flag(lvl, `ladder@${ld.x.toFixed(1)} leads nowhere`);
    if (ld.top - ld.bottom < 3.2) flag(lvl, `ladder@${ld.x.toFixed(1)} too short`);
  }

  // 7. seasonal / weather metadata sanity
  const stage = lvl.stage;
  const expect = {
    2: ['autumn', 'day', 'clear'],
    3: ['snow', 'day', 'clear'],
    4: ['normal', 'sunset', 'clear'],
    5: ['normal', 'day', 'rain']
  };
  if (expect[stage] && lvl.index !== 0) {
    const [se, tod, we] = expect[stage];
    if (lvl.season !== se || lvl.timeOfDay !== tod || lvl.weather !== we) {
      flag(lvl, `stage ${stage} metadata: ${lvl.season}/${lvl.timeOfDay}/${lvl.weather}`);
    }
  }
}

console.log('levels:', LEVELS.length, JSON.stringify(stats));
console.log('variation coverage:', {
  night: LEVELS.filter((l) => l.timeOfDay === 'night').length,
  sunset: LEVELS.filter((l) => l.timeOfDay === 'sunset').length,
  snowmen: LEVELS.reduce((a, l) => a + (l.snowmen || []).length, 0),
  rainy: LEVELS.filter((l) => l.weather === 'rain').length,
  autumn: LEVELS.filter((l) => l.season === 'autumn').length,
  snow: LEVELS.filter((l) => l.season === 'snow').length
});
console.log('1-1 items:', JSON.stringify(LEVELS[0].eggs), JSON.stringify(LEVELS[0].treasures));
console.log('3-2 items:', JSON.stringify(LEVELS[11].eggs), JSON.stringify(LEVELS[11].treasures));
console.log(issues.length ? `ISSUES (${issues.length}):\n` + issues.slice(0, 50).join('\n') : 'No issues found ✓');
