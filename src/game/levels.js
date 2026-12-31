// Classic NES-inspired 100-Level Campaign (20 Worlds × 5 Stages)
// Difficulty scales progressively from level 1 (1-1) to level 100 (20-5).
// Every level includes a 3-hit crackable Mystery Gift Egg right before the flagpole.

function coinArc(startX, startY, count, spacing = 1.25, archHeight = 1.2) {
  const arr = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const y = startY + Math.sin(t * Math.PI) * archHeight;
    arr.push({ x: startX + i * spacing, y });
  }
  return arr;
}

function coinLine(startX, y, count, spacing = 1.2) {
  const arr = [];
  for (let i = 0; i < count; i++) arr.push({ x: startX + i * spacing, y });
  return arr;
}

function staircase(startX, baseY, steps, goingUp = true) {
  const blocks = [];
  for (let s = 0; s < steps; s++) {
    const h = goingUp ? s + 1 : steps - s;
    for (let y = 0; y < h; y++) {
      blocks.push({ x: startX + s, y: baseY + y, type: 'solid' });
    }
  }
  return blocks;
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ---------- Placement helpers (fair, non-overlapping item / hazard layout) ----------

function segmentTopAt(level, x) {
  for (const s of level.groundSegments) {
    if (x >= s.x1 && x <= s.x2) return s.top;
  }
  return null;
}

/** Removes [ca, cb] from a list of [a, b] intervals. */
function cutIntervals(intervals, ca, cb) {
  const next = [];
  for (const [a, b] of intervals) {
    if (cb <= a || ca >= b) {
      next.push([a, b]);
      continue;
    }
    if (ca > a) next.push([a, ca]);
    if (cb < b) next.push([cb, b]);
  }
  return next;
}

/** Free horizontal intervals of a ground segment, avoiding a list of ranges. */
function freeIntervalsInSegment(lo, hi, ranges, pad = 0) {
  let intervals = [[lo, hi]];
  for (const r of ranges) intervals = cutIntervals(intervals, r.x1 - pad, r.x2 + pad);
  return intervals.filter(([a, b]) => b - a > 0.001);
}

/** Horizontal ranges that must stay clear of ground-level pickups. */
function itemObstacleRanges(level, includeRamps = true) {
  const obs = [];
  for (const p of level.pipes) obs.push({ x1: p.x - 1.27, x2: p.x + 1.27 });
  for (const bp of level.bouncePads || []) obs.push({ x1: bp.x - 1.3, x2: bp.x + 1.3 });
  if (includeRamps) {
    for (const rp of level.ramps || []) obs.push({ x1: rp.x1 - 0.35, x2: rp.x2 + 0.35 });
  }
  // Keep pickups out of the stage-5 boss arena
  for (const e of level.enemies) {
    if (e.type === 'boss') obs.push({ x1: e.minX - 1.6, x2: e.maxX + 1.6 });
  }
  for (const b of level.blocks) {
    const top = segmentTopAt(level, b.x);
    if (b.type === 'solid' || (top !== null && b.y - top < 5.2)) {
      obs.push({ x1: b.x - 1.05, x2: b.x + 1.05 });
    }
  }
  for (const h of level.hazards) {
    if (h.type === 'firebar') {
      // Only the part of the sweep that actually reaches ground level matters here
      const reach = Math.sqrt(Math.max(0, h.radius * h.radius - 2.3 * 2.3));
      const pad = reach + 1.5;
      obs.push({ x1: h.x - pad, x2: h.x + pad });
    } else if (h.type === 'cactus') obs.push({ x1: h.x - 1.15, x2: h.x + 1.15 });
    else if (h.type === 'blade') obs.push({ x1: h.x - (h.amp || 0) - 1.3, x2: h.x + (h.amp || 0) + 1.3 });
  }
  for (const v of level.volcanoes) obs.push({ x1: v.x - 1.75, x2: v.x + 1.75 });
  for (const c of level.checkpoints) obs.push({ x1: c.x - 1.55, x2: c.x + 1.55 });
  for (const f of level.fireplaces) obs.push({ x1: f.x - 1.25, x2: f.x + 1.25 });
  for (const pl of level.platforms) {
    // Walkways live on the upper floor (~5 tiles up): they never hide road-level pickups
    if (pl.walkway) continue;
    obs.push({ x1: pl.x1 - 0.55, x2: pl.x2 + 0.55 });
  }
  return obs;
}

/**
 * Distributes the 3 Mystery Gift Eggs and the 2 Treasure Chests across the level:
 * spread along the course, never overlapping each other, never inside pipes,
 * blocks, hazards or over a pit, and always on reachable ground.
 */
function placeSpecialItems(level) {
  const obs = itemObstacleRanges(level);
  const obsNoRamps = itemObstacleRanges(level, false);
  const segs = level.groundSegments;
  const placed = [];
  const EDGE_MARGIN = 2.5;

  /** Exact free x-intervals for an item of half-width halfW, keeping item spacing. */
  const freeIntervals = (halfW, minSpacing, skipRamps = false, shrink = 0) => {
    const out = [];
    const use = skipRamps ? obsNoRamps : obs;
    for (const seg of segs) {
      const lo = seg.x1 + EDGE_MARGIN + halfW;
      const hi = Math.min(seg.x2 - EDGE_MARGIN - halfW, level.flagX - 2.2);
      if (hi <= lo) continue;
      let intervals = [[lo, hi]];
      const cuts = [];
      for (const o of use) cuts.push([o.x1 + shrink - halfW, o.x2 - shrink + halfW]);
      for (const p of placed) {
        const gap = p.halfW + halfW + minSpacing;
        cuts.push([p.x - gap, p.x + gap]);
      }
      for (const [ca, cb] of cuts) {
        const next = [];
        for (const [a, b] of intervals) {
          if (cb <= a || ca >= b) {
            next.push([a, b]);
            continue;
          }
          if (ca > a) next.push([a, ca]);
          if (cb < b) next.push([cb, b]);
        }
        intervals = next;
      }
      for (const iv of intervals) out.push(iv);
    }
    return out;
  };

  const nearestFree = (targetX, halfW, minSpacing, skipRamps = false, shrink = 0) => {
    let best = null;
    let bestD = Infinity;
    for (const [a, b] of freeIntervals(halfW, minSpacing, skipRamps, shrink)) {
      const x = Math.min(b, Math.max(a, targetX));
      const d = Math.abs(x - targetX);
      if (d < bestD) {
        bestD = d;
        best = x;
      }
    }
    return best;
  };

  const eggs = [];
  const treasures = [];
  const flag = level.flagX;

  const plan = [
    { kind: 'egg', target: flag * 0.22 },
    { kind: 'chest', target: flag * 0.37 },
    { kind: 'egg', target: flag * 0.55 },
    { kind: 'chest', target: flag * 0.74 },
    { kind: 'egg', target: flag - 4.6 }
  ];

  for (const step of plan) {
    const halfW = step.kind === 'egg' ? 0.72 : 0.6;
    let x = nearestFree(step.target, halfW, 2.8);
    if (x === null) x = nearestFree(step.target, halfW, 1.0);
    if (x === null) x = nearestFree(step.target, halfW, 0.62); // tight late-game segments
    if (x === null) x = nearestFree(step.target, halfW, 0.62, true); // hug a hill edge
    if (x === null) x = nearestFree(step.target, halfW, 0.62, true, 0.4); // tightest squeeze: shave obstacle padding
    if (x === null) continue;
    placed.push({ x, halfW });
    const y = segmentTopAt(level, x) || 0;
    if (step.kind === 'egg') eggs.push({ x, y });
    else treasures.push({ x, y });
  }

  level.eggs = eggs;
  level.treasures = treasures;

  /**
   * The pickups must visibly span the course. Crowded segments can pull every
   * target into the middle, so as a final pass push the outermost pickups out
   * to the extreme free spots on their side.
   */
  const spreadNow = () => {
    const xs = [...eggs, ...treasures].map((i) => i.x);
    return xs.length > 1 ? Math.max(...xs) - Math.min(...xs) : 0;
  };
  const extremeFree = (halfW, dir, minSpacing) => {
    let best = null;
    for (const [a, b] of freeIntervals(halfW, minSpacing)) {
      const x = dir > 0 ? b : a;
      if (best === null || (dir > 0 ? x > best : x < best)) best = x;
    }
    return best;
  };
  const all = [
    ...eggs.map((e) => ({ ref: e, halfW: 0.72 })),
    ...treasures.map((t) => ({ ref: t, halfW: 0.6 }))
  ].sort((a, b) => a.ref.x - b.ref.x);

  const moveOut = (entry, dir) => {
    const pi = placed.findIndex((p) => Math.abs(p.x - entry.ref.x) < 0.001);
    const removed = pi >= 0 ? placed.splice(pi, 1)[0] : null;
    const x = extremeFree(entry.halfW, dir, 1.0);
    const better = x !== null && (dir > 0 ? x > entry.ref.x + 0.01 : x < entry.ref.x - 0.01);
    if (!better) {
      if (removed) placed.push(removed);
      return false;
    }
    entry.ref.x = x;
    entry.ref.y = segmentTopAt(level, x) || 0;
    placed.push({ x, halfW: entry.halfW });
    return true;
  };

  if (all.length > 1 && spreadNow() < flag * 0.55) {
    moveOut(all[0], -1);
    if (spreadNow() < flag * 0.55) moveOut(all[all.length - 1], 1);
  }
}

function platformObstacleRanges(level) {
  const obs = [];
  for (const p of level.pipes) obs.push({ x1: p.x - 1.5, x2: p.x + 1.5 });
  for (const bp of level.bouncePads || []) obs.push({ x1: bp.x - 1.6, x2: bp.x + 1.6 });
  for (const rp of level.ramps || []) obs.push({ x1: rp.x1 - 0.6, x2: rp.x2 + 0.6 });
  // No platforms (or secret blocks) hanging over the boss arena
  for (const e of level.enemies) {
    if (e.type === 'boss') obs.push({ x1: e.minX - 1.5, x2: e.maxX + 1.5 });
  }
  for (const b of level.blocks) {
    const top = segmentTopAt(level, b.x);
    if (top === null) continue;
    // Low block rows block headroom above a platform; the high row (7.6) is fine
    if (b.type === 'solid' || b.y - top < 5.4) obs.push({ x1: b.x - 1.0, x2: b.x + 1.0 });
  }
  for (const h of level.hazards) {
    if (h.type === 'firebar') obs.push({ x1: h.x - h.radius - 1.3, x2: h.x + h.radius + 1.3 });
  }
  for (const v of level.volcanoes) obs.push({ x1: v.x - 2.0, x2: v.x + 2.0 });
  return obs;
}

/**
 * Elevated one-way platforms above ground level.
 * Heights stay within a comfortable jump (~2.3 - 3.4 tiles) so they are always
 * reachable from the ground, and neighbours stay close enough to hop between.
 */
function addElevatedPlatforms(level, rng) {
  const segs = level.groundSegments;
  const blocked = platformObstacleRanges(level);
  const pad = 0.5; // clearance between a platform edge and any obstacle
  const diff = level.difficulty || 0;
  if (!level.starCoinSlots) level.starCoinSlots = [];

  for (let s = 0; s < segs.length; s++) {
    const seg = segs[s];
    const isLast = s === segs.length - 1;
    const lo = seg.x1 + 2.6;
    const hi = isLast ? Math.min(seg.x2 - 2.0, level.flagX - 4.4) : seg.x2 - 2.2;
    if (hi - lo < 3.0) continue;

    let intervals = freeIntervalsInSegment(lo, hi, blocked, pad);
    const wants =
      s === 0
        ? rng() > 0.45
          ? 1
          : 0
        : 1 + (rng() > 0.35 ? 1 : 0) + (diff > 0.45 && rng() > 0.45 ? 1 : 0);

    let added = 0;
    while (added < wants && intervals.length) {
      intervals.sort((p, q) => q[1] - q[0] - (p[1] - p[0]));
      const [a, b] = intervals.shift();
      const len = b - a;
      if (len < 2.1) break; // widest remaining slot is too small for a platform

      const w = Math.min(len, 2.5 + rng() * 1.3);
      const x1 = a + rng() * Math.max(0, len - w);
      const x2 = x1 + w;
      const cx = (x1 + x2) / 2;
      const y = seg.top + 2.3 + rng() * 1.05;
      level.platforms.push({ x1, x2, y, tier: 1 });
      // keep a hop-able gap to any following platform
      intervals = cutIntervals(intervals, x1 - 1.9, x2 + 1.9);
      added++;

      const coinCount = w > 3.0 ? 3 : 2;
      for (let c = 0; c < coinCount; c++) {
        level.coins.push({ x: cx + (c - (coinCount - 1) / 2) * 1.15, y: y + 1.25 });
      }

      // Optional second tier reachable by jumping up from this platform
      if (diff > 0.15 && rng() > 0.4) {
        const w2 = 2.4 + rng() * 0.8;
        const dir = rng() > 0.5 ? 1 : -1;
        const zoneLo = dir > 0 ? x2 + 1.4 : x1 - 1.4 - 5.2;
        const zoneHi = dir > 0 ? x2 + 1.4 + 5.2 : x1 - 1.4;
        for (const [a2, b2] of intervals) {
          const s2 = Math.max(a2, zoneLo);
          const e2 = Math.min(b2, zoneHi);
          if (e2 - s2 < w2) continue;
          const x1b = s2 + rng() * (e2 - s2 - w2);
          const x2b = x1b + w2;
          const y2 = y + 1.85 + rng() * 0.25;
          level.platforms.push({ x1: x1b, x2: x2b, y: y2, tier: 2 });
          intervals = cutIntervals(intervals, x1b - 1.2, x2b + 1.2);
          level.coins.push({ x: (x1b + x2b) / 2, y: y2 + 1.25 });
          level.starCoinSlots.push({ x: (x1b + x2b) / 2, y: y2 + 1.45 });
          break;
        }
      }
    }
  }
}

/**
 * Upper-road walkways: long raised wooden bridges with ladders.
 * They form a real second floor over the road (about 5 tiles up, above the low
 * block row and below the high one) so the ground stays untouched — only the
 * ladder needs a clear column to stand in.
 */
function addWalkways(level, rng) {
  const segs = level.groundSegments;
  if (segs.length < 2) return;
  const diff = level.difficulty || 0;

  // A ladder column must be free of tall ground obstacles
  const columnBlocked = (x, top) =>
    level.pipes.some((p) => Math.abs(p.x - x) < 1.6) ||
    (level.bouncePads || []).some((b) => Math.abs(b.x - x) < 1.7) ||
    (level.ramps || []).some((r) => x > Math.min(r.x1, r.x2) - 0.9 && x < Math.max(r.x1, r.x2) + 0.9) ||
    level.blocks.some((b) => Math.abs(b.x - x) < 1.1 && b.y > top - 0.5 && b.y < top + 7.0) ||
    (level.checkpoints || []).some((c) => Math.abs(c.x - x) < 2.0) ||
    (level.fireplaces || []).some((f) => Math.abs(f.x - x) < 2.0) ||
    (level.vines || []).some((v) => Math.abs(v.x - x) < 1.3) ||
    (level.hazards || []).some((h) => Math.abs(h.x - x) < (h.radius || 1.5) + 1.5) ||
    (level.volcanoes || []).some((v) => Math.abs(v.x - x) < 2.4);

  const wants = 1 + (rng() > 0.45 ? 1 : 0) + (diff > 0.5 && rng() > 0.6 ? 1 : 0);
  let placed = 0;

  for (let s = 0; s < segs.length && placed < wants; s++) {
    const seg = segs[s];
    const isLast = s === segs.length - 1;
    const lo = Math.max(seg.x1 + (s === 0 ? 12.0 : 2.6), (level.spawn.x || 2) + 8.5);
    const hi = isLast ? Math.min(seg.x2 - 3.2, level.flagX - 6.0) : seg.x2 - 2.4;
    if (hi - lo < 8.2) continue;

    for (let attempt = 0; attempt < 40 && placed < wants; attempt++) {
      const w = Math.min(hi - lo, 8.4 + rng() * 2.6);
      const x1 = lo + rng() * Math.max(0, hi - lo - w);
      const x2 = x1 + w;
      const y = seg.top + 4.75 + rng() * 0.55;
      // Never stack a walkway on top of a platform that is already up there
      const clash = (level.platforms || []).some(
        (pl) => pl.x1 < x2 + 0.9 && pl.x2 > x1 - 0.9 && Math.abs(pl.y - y) < 1.7
      );
      if (clash) continue;
      // ... and never let the deck cut through a block row (blocks are 1 unit tall)
      const blockClash = level.blocks.some(
        (b) => b.x + 0.6 > x1 && b.x - 0.6 < x2 && b.y + 1 > y - 0.45 && b.y < y + 1.35
      );
      if (blockClash) continue;

      // Ladder columns: one near the left end, an optional second on long spans
      let ladderX = null;
      for (let lx = x1 + 1.0; lx <= x2 - 1.0; lx += 0.5) {
        if (!columnBlocked(lx, seg.top)) {
          ladderX = lx;
          break;
        }
      }
      if (ladderX === null) continue;

      level.platforms.push({ x1, x2, y, tier: 3, walkway: true });
      level.ladders.push({ x: ladderX, top: y + 0.9, bottom: seg.top - 0.05, deckY: y });

      if (w > 9.0) {
        for (let lx = x2 - 1.0; lx > ladderX + 3.2; lx -= 0.5) {
          if (!columnBlocked(lx, seg.top)) {
            level.ladders.push({ x: lx, top: y + 0.9, bottom: seg.top - 0.05, deckY: y });
            break;
          }
        }
      }

      // Coin line riding along the walkway + a star-coin slot above it
      const n = Math.max(2, Math.round(w / 2.5));
      for (let c = 0; c < n; c++) {
        level.coins.push({ x: x1 + ((c + 0.5) / n) * w, y: y + 1.35 });
      }
      level.starCoinSlots.push({ x: (x1 + x2) / 2, y: y + 1.65 });

      placed++;
      break;
    }
  }
}

/** Cactus + rotating saw-blade hazards placed fairly between obstacles. */
function addGroundHazards(level, rng) {
  const segs = level.groundSegments;
  const theme = level.theme;
  const diff = level.difficulty || 0;
  const blocked = [];

  for (const p of level.pipes) blocked.push({ x1: p.x - 1.7, x2: p.x + 1.7 });
  for (const bp of level.bouncePads || []) blocked.push({ x1: bp.x - 1.5, x2: bp.x + 1.5 });
  for (const rp of level.ramps || []) blocked.push({ x1: rp.x1 - 0.8, x2: rp.x2 + 0.8 });
  for (const it of [...(level.eggs || []), ...(level.treasures || [])]) {
    blocked.push({ x1: it.x - 1.3, x2: it.x + 1.3 });
  }
  for (const b of level.blocks) {
    const top = segmentTopAt(level, b.x);
    if (top === null) continue;
    if (b.type === 'solid' || b.y - top < 5.2) blocked.push({ x1: b.x - 1.0, x2: b.x + 1.0 });
  }
  for (const h of level.hazards) {
    if (h.type === 'firebar') blocked.push({ x1: h.x - h.radius - 0.9, x2: h.x + h.radius + 0.9 });
  }
  for (const v of level.volcanoes) blocked.push({ x1: v.x - 2.2, x2: v.x + 2.2 });
  for (const c of level.checkpoints) blocked.push({ x1: c.x - 2.3, x2: c.x + 2.3 });
  for (const f of level.fireplaces) blocked.push({ x1: f.x - 2.3, x2: f.x + 2.3 });
  for (const ms of level.magicShrooms || []) blocked.push({ x1: ms.x - 1.4, x2: ms.x + 1.4 });
  for (const e of level.enemies) {
    // Keep hazards out of the walkers' patrol runs (they turn around at them)
    if (e.type === 'bird' || e.type === 'bee' || e.type === 'spider' || e.type === 'pigeon') continue;
    blocked.push({ x1: e.minX - 0.6, x2: e.maxX + 0.6 });
  }

  // Castle / underground worlds favour saw blades, outdoor worlds favour cacti
  const bladeBias = theme === 'castle' || theme === 'underground' ? 0.72 : diff > 0.3 ? 0.55 : 0.25;

  for (let s = 1; s < segs.length; s++) {
    const seg = segs[s];
    const isLast = s === segs.length - 1;
    const lo = seg.x1 + 3.9;
    const hi = isLast ? Math.min(seg.x2 - 3.0, level.flagX - 6.5) : seg.x2 - 2.8;
    if (hi - lo < 2.4) continue;

    let intervals = freeIntervalsInSegment(lo, hi, blocked, 0);
    const wants = diff > 0.45 && rng() > 0.4 ? 2 : rng() > 0.25 ? 1 : 0;

    let added = 0;
    while (added < wants && intervals.length) {
      intervals.sort((p, q) => q[1] - q[0] - (p[1] - p[0]));
      const [a, b] = intervals.shift();
      const len = b - a;
      const type = rng() < bladeBias ? 'blade' : 'cactus';

      if (type === 'blade') {
        // A blade needs room for its full patrol sweep
        if (len < 2.2) continue;
        const amp = Math.min(1.9, Math.max(0.7, (len - 1.0) / 2));
        const x = amp + 0.4 + rng() * Math.max(0, len - 2 * amp - 0.8) + a;
        level.hazards.push({
          type: 'blade',
          x,
          y: seg.top + 0.44,
          amp,
          speed: 1.5 + diff * 0.8,
          phase: rng() * Math.PI * 2
        });
        intervals = cutIntervals(intervals, x - amp - 1.1, x + amp + 1.1);
        blocked.push({ x1: x - amp - 1.1, x2: x + amp + 1.1 });
      } else {
        if (len < 2.0) continue;
        const x = a + 1.0 + rng() * Math.max(0, len - 2.0);
        level.hazards.push({ type: 'cactus', x, y: seg.top, height: 1.12 });
        intervals = cutIntervals(intervals, x - 1.5, x + 1.5);
        blocked.push({ x1: x - 1.5, x2: x + 1.5 });
      }
      added++;
    }
  }
}

/** Occasional invisible block (classic secret) holding coins, a 1-Up or a Star. */
function addHiddenBlocks(level, rng) {
  const segs = level.groundSegments;
  if (segs.length < 3) return;
  if (rng() > 0.55) return; // ~45% of levels hide one

  const blocked = [];
  for (const p of level.pipes) blocked.push({ x1: p.x - 1.5, x2: p.x + 1.5 });
  for (const bp of level.bouncePads || []) blocked.push({ x1: bp.x - 1.5, x2: bp.x + 1.5 });
  for (const rp of level.ramps || []) blocked.push({ x1: rp.x1 - 0.8, x2: rp.x2 + 0.8 });
  for (const b of level.blocks) {
    const top = segmentTopAt(level, b.x);
    if (top === null) continue;
    if (b.type === 'solid' || b.y - top < 5.2) blocked.push({ x1: b.x - 1.15, x2: b.x + 1.15 });
  }
  for (const h of level.hazards) {
    if (h.type === 'firebar') blocked.push({ x1: h.x - h.radius - 1.1, x2: h.x + h.radius + 1.1 });
  }
  for (const v of level.volcanoes) blocked.push({ x1: v.x - 2.0, x2: v.x + 2.0 });
  for (const c of level.checkpoints) blocked.push({ x1: c.x - 1.6, x2: c.x + 1.6 });
  for (const f of level.fireplaces) blocked.push({ x1: f.x - 1.6, x2: f.x + 1.6 });
  for (const pl of level.platforms) blocked.push({ x1: pl.x1 - 0.7, x2: pl.x2 + 0.7 });
  for (const e of level.enemies) {
    if (e.type === 'boss') blocked.push({ x1: e.minX - 1.6, x2: e.maxX + 1.6 });
  }

  const order = [];
  for (let s = 1; s < segs.length - 1; s++) order.push(s);
  if (!order.length) return;
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }

  for (const idx of order) {
    const seg = segs[idx];
    const runs = freeIntervalsInSegment(seg.x1 + 3.0, seg.x2 - 3.0, blocked, 0.5);
    for (const [a, b] of runs) {
      const lo = Math.ceil(a);
      const hi = Math.floor(b);
      if (hi < lo) continue;
      const x = lo + Math.floor(rng() * (hi - lo + 1));
      const roll = rng();
      const reward = roll < 0.55 ? 'coin' : roll < 0.82 ? 'oneup' : 'star';
      level.blocks.push({ x, y: seg.top + 4.0, type: 'hidden', reward });
      return;
    }
  }
}

/** Decorative waterfalls: segment steps, one overworld backdrop fall, and falls covering secret pipes. */
function addWaterfalls(level) {
  const segs = level.groundSegments;
  const wfs = [];
  for (let i = 0; i < segs.length - 1; i++) {
    const a = segs[i];
    const b = segs[i + 1];
    if (a.top > b.top) wfs.push({ x: a.x2, top: a.top + 0.3, bottom: b.top, w: 1.7, backdrop: false });
  }
  if (level.theme === 'overworld' && segs.length >= 3) {
    const seg = segs[1];
    wfs.push({ x: seg.x1 + (seg.x2 - seg.x1) * 0.82, top: seg.top + 7.4, bottom: seg.top, w: 2.2, backdrop: true });
  }
  for (const sp of level.secretPipes || []) {
    wfs.push({ x: sp.x, top: sp.rim + 4.6, bottom: 0, w: 1.8, backdrop: false, cover: true });
  }
  level.waterfalls = wfs;
}

/** Bouncy mushroom pads (jump pads) placed on free ground. */
function addBouncePads(level, rng) {
  const segs = level.groundSegments;
  if (segs.length < 3) return;
  const diff = level.difficulty || 0;
  const blocked = [];
  for (const p of level.pipes) blocked.push({ x1: p.x - 1.7, x2: p.x + 1.7 });
  for (const b of level.blocks) {
    const top = segmentTopAt(level, b.x);
    if (top === null) continue;
    if (b.type === 'solid' || b.y - top < 5.2) blocked.push({ x1: b.x - 1.2, x2: b.x + 1.2 });
  }
  for (const c of level.checkpoints) blocked.push({ x1: c.x - 2.2, x2: c.x + 2.2 });
  for (const rp of level.ramps || []) blocked.push({ x1: rp.x1 - 1.2, x2: rp.x2 + 1.2 });
  for (const f of level.fireplaces) blocked.push({ x1: f.x - 2.2, x2: f.x + 2.2 });
  for (const v of level.volcanoes) blocked.push({ x1: v.x - 2.0, x2: v.x + 2.0 });
  for (const e of level.enemies) {
    if (e.type === 'boss') blocked.push({ x1: e.minX - 1.4, x2: e.maxX + 1.4 });
    else if (e.type === 'goomba' || e.type === 'koopa' || e.type === 'bug' || e.type === 'hedgehog' || e.type === 'lizard' || e.type === 'snake' || e.type === 'cat') {
      blocked.push({ x1: e.x - 1.8, x2: e.x + 1.8 });
    }
  }
  const wants = rng() > 0.35 ? (diff > 0.5 && rng() > 0.55 ? 2 : 1) : 0;
  let added = 0;
  for (let attempt = 0; attempt < 8 && added < wants; attempt++) {
    const s = 1 + Math.floor(rng() * Math.max(1, segs.length - 2));
    const seg = segs[Math.min(segs.length - 1, s)];
    const runs = freeIntervalsInSegment(seg.x1 + 3.0, seg.x2 - 3.0, blocked, 1.0);
    for (const [a2, b2] of runs) {
      if (b2 - a2 < 1.6) continue;
      const x = a2 + 0.8 + rng() * Math.max(0, b2 - a2 - 1.6);
      level.bouncePads.push({ x, y: seg.top });
      blocked.push({ x1: x - 2.0, x2: x + 2.0 });
      added++;
      break;
    }
  }
}

/** Hanging vines across a few platform-less gaps. */
function addVines(level, rng) {
  const segs = level.groundSegments;
  for (let i = 0; i < segs.length - 1; i++) {
    const a2 = segs[i];
    const b2 = segs[i + 1];
    const hasPlatform = (level.movingPlatforms || []).some((mp) => mp.x > a2.x2 - 1.5 && mp.x < b2.x1 + 1.5);
    if (hasPlatform) continue;
    if (rng() > 0.4) continue;
    const groundTop = Math.min(a2.top, b2.top);
    level.vines.push({ x: (a2.x2 + b2.x1) / 2, top: groundTop + 7.0, bottom: groundTop + 1.2 });
  }
}

/** Walkable ramps (hill up + hill down) on top of ground segments. */
function addHills(level, rng) {
  const segs = level.groundSegments;
  if (segs.length < 3) return;
  const blocked = [];
  for (const p of level.pipes) blocked.push({ x1: p.x - 1.6, x2: p.x + 1.6 });
  for (const sp of level.secretPipes || []) blocked.push({ x1: sp.x - 1.8, x2: sp.x + 1.8 });
  for (const b of level.blocks) {
    const top = segmentTopAt(level, b.x);
    if (top === null) continue;
    if (b.type === 'solid' || b.y - top < 5.2) blocked.push({ x1: b.x - 1.0, x2: b.x + 1.0 });
  }
  for (const c of level.checkpoints) blocked.push({ x1: c.x - 1.8, x2: c.x + 1.8 });
  for (const f of level.fireplaces) blocked.push({ x1: f.x - 1.8, x2: f.x + 1.8 });
  for (const v of level.volcanoes) blocked.push({ x1: v.x - 2.2, x2: v.x + 2.2 });
  // Elevated platforms are jump-through: only a low one (below head height) clashes with a hill
  for (const pl of level.platforms || []) {
    const ptop = segmentTopAt(level, (pl.x1 + pl.x2) / 2);
    if (ptop !== null && pl.y - ptop < 2.3) blocked.push({ x1: pl.x1 - 0.8, x2: pl.x2 + 0.8 });
  }
  for (const bp of level.bouncePads || []) blocked.push({ x1: bp.x - 1.4, x2: bp.x + 1.4 });
  for (const h of level.hazards || []) {
    if (h.type === 'firebar') blocked.push({ x1: h.x - h.radius - 1.0, x2: h.x + h.radius + 1.0 });
    else if (h.type === 'blade') blocked.push({ x1: h.x - (h.amp || 0) - 1.4, x2: h.x + (h.amp || 0) + 1.4 });
    else blocked.push({ x1: h.x - 1.4, x2: h.x + 1.4 });
  }
  for (const e of level.enemies) {
    if (e.type === 'boss') blocked.push({ x1: e.minX - 2.0, x2: e.maxX + 2.0 });
  }
  const diff = level.difficulty || 0;
  const maxHills = 2 + (rng() > 0.35 ? 1 : 0) + (diff > 0.5 && rng() > 0.6 ? 1 : 0);
  let placed = 0;
  for (let s = 0; s < segs.length && placed < maxHills; s++) {
    // Always try the first segment so every level gets at least one hill
    if (placed > 0 && rng() > 0.5) continue;
    const seg = segs[s];
    const isLastSeg = s === segs.length - 1;
    const hi = isLastSeg ? Math.min(seg.x2 - 9.0, level.flagX - 3.2) : seg.x2 - 2.2;
    const runs = freeIntervalsInSegment(seg.x1 + (s === 0 ? 9.0 : 2.0), hi, blocked, 0.4);
    for (const [a2, b2] of runs) {
      const span = Math.min(b2 - a2, 8.4);
      if (span < 3.8) continue;
      const h = 1.2 + Math.min(1.0, diff * 1.1);
      const half = span / 2;
      const x0 = a2 + 0.4;
      const x3 = x0 + span;
      level.ramps.push({ x1: x0, x2: x0 + half, y1: seg.top, y2: seg.top + h });
      level.ramps.push({ x1: x0 + half, x2: x3, y1: seg.top + h, y2: seg.top });
      blocked.push({ x1: x0 - 1.0, x2: x3 + 1.0 });
      placed++;
      break;
    }
  }
}

/** Magic mushrooms: free-standing arcane pickups that grant a random blessing. */
function addMagicShrooms(level, rng) {
  const segs = level.groundSegments;
  if (segs.length < 3) return;
  const diff = level.difficulty || 0;
  const blocked = [];
  for (const p of level.pipes) blocked.push({ x1: p.x - 1.6, x2: p.x + 1.6 });
  for (const b of level.blocks) {
    const top = segmentTopAt(level, b.x);
    if (top === null) continue;
    if (b.type === 'solid' || b.y - top < 5.2) blocked.push({ x1: b.x - 1.1, x2: b.x + 1.1 });
  }
  for (const c of level.checkpoints) blocked.push({ x1: c.x - 2.0, x2: c.x + 2.0 });
  for (const f of level.fireplaces) blocked.push({ x1: f.x - 2.0, x2: f.x + 2.0 });
  for (const v of level.volcanoes) blocked.push({ x1: v.x - 2.2, x2: v.x + 2.2 });
  for (const rp of level.ramps || []) {
    blocked.push({ x1: Math.min(rp.x1, rp.x2) - 0.8, x2: Math.max(rp.x1, rp.x2) + 0.8 });
  }
  for (const bp of level.bouncePads || []) blocked.push({ x1: bp.x - 1.4, x2: bp.x + 1.4 });
  for (const pl of level.platforms || []) blocked.push({ x1: pl.x1 - 0.6, x2: pl.x2 + 0.6 });
  for (const it of [...(level.eggs || []), ...(level.treasures || [])]) {
    blocked.push({ x1: it.x - 1.6, x2: it.x + 1.6 });
  }
  for (const h of level.hazards || []) {
    const reach = (h.radius || h.amp || 0) + 1.4;
    blocked.push({ x1: h.x - reach, x2: h.x + reach });
  }
  for (const e of level.enemies) {
    // Only keep clear of the spawn point: walkers may stroll past a pickup
    blocked.push({ x1: e.x - 1.1, x2: e.x + 1.1 });
  }
  const wants = 1 + (diff > 0.45 && rng() > 0.5 ? 1 : 0);
  let placed = 0;
  for (let attempt = 0; attempt < 14 && placed < wants; attempt++) {
    const s = Math.floor(rng() * Math.max(1, segs.length - 1));
    const seg = segs[Math.min(segs.length - 1, s)];
    const runs = freeIntervalsInSegment(seg.x1 + 2.0, seg.x2 - 2.2, blocked, 0.5);
    for (const [a2, b2] of runs) {
      if (b2 - a2 < 1.2) continue;
      const x = a2 + 0.6 + rng() * Math.max(0, b2 - a2 - 1.2);
      level.magicShrooms.push({ x, y: seg.top });
      blocked.push({ x1: x - 2.2, x2: x + 2.2 });
      placed++;
      break;
    }
  }
}

/** Winter stages: three collectible snowmen scattered along the path. */
function addSnowmen(level, rng) {
  if (level.season !== 'snow') return;
  const segs = level.groundSegments;
  if (segs.length < 2) return;
  const blocked = [];
  for (const p of level.pipes) blocked.push({ x1: p.x - 1.3, x2: p.x + 1.3 });
  for (const b of level.blocks) {
    const top = segmentTopAt(level, b.x);
    if (top === null) continue;
    if (b.type === 'solid' || b.y - top < 5.2) blocked.push({ x1: b.x - 0.9, x2: b.x + 0.9 });
  }
  for (const c of level.checkpoints) blocked.push({ x1: c.x - 1.4, x2: c.x + 1.4 });
  for (const f of level.fireplaces) blocked.push({ x1: f.x - 1.4, x2: f.x + 1.4 });
  for (const v of level.volcanoes) blocked.push({ x1: v.x - 1.6, x2: v.x + 1.6 });
  for (const rp of level.ramps || []) {
    blocked.push({ x1: Math.min(rp.x1, rp.x2) - 0.4, x2: Math.max(rp.x1, rp.x2) + 0.4 });
  }
  for (const bp of level.bouncePads || []) blocked.push({ x1: bp.x - 1.2, x2: bp.x + 1.2 });
  for (const it of [...(level.eggs || []), ...(level.treasures || []), ...(level.magicShrooms || [])]) {
    blocked.push({ x1: it.x - 1.0, x2: it.x + 1.0 });
  }
  for (const e of level.enemies) blocked.push({ x1: e.x - 1.0, x2: e.x + 1.0 });

  const wants = 3;
  let placed = 0;
  // Several passes: generous margins first, then tighter, so every winter stage
  // always ends up with its three snowmen.
  for (const [lo, hi, pad, minGap, attempts] of [[2.0, 2.2, 0.5, 1.0, 26], [1.2, 1.4, 0.3, 0.8, 26], [0.6, 0.8, 0.2, 0.7, 26]]) {
    for (let a = 0; a < attempts && placed < wants; a++) {
      const s = Math.floor(rng() * segs.length);
      const seg = segs[Math.min(segs.length - 1, s)];
      // Keep them ahead of the spawn point (x≈2) so nobody gobbles one at once
      const runs = freeIntervalsInSegment(Math.max(8, seg.x1 + lo), seg.x2 - hi, blocked, pad);
      for (const [a2, b2] of runs) {
        if (b2 - a2 < minGap) continue;
        const x = a2 + 0.4 + rng() * Math.max(0, b2 - a2 - 0.8);
        level.snowmen.push({ x, y: seg.top });
        blocked.push({ x1: x - 1.4, x2: x + 1.4 });
        placed++;
        break;
      }
    }
    if (placed >= wants) break;
  }
}

// Half-width of each ground walker's collision box (matches the engine values).
const WALKER_HALF_W = { goomba: 0.4, koopa: 0.4, bug: 0.36, hedgehog: 0.36, lizard: 0.38, snake: 0.36, cat: 0.4 };

/** Solid geometry a ground walker can bump into: pipes + solid staircase blocks. */
function groundSolidRanges(level) {
  const out = [];
  for (const p of level.pipes) out.push({ x1: p.x - 0.82, x2: p.x + 0.82 });
  for (const b of level.blocks) {
    if (b.type === 'solid') out.push({ x1: b.x - 0.5, x2: b.x + 0.5 });
  }
  // Hills behave like walls for ground walkers, so patrols never cross them
  for (const rp of level.ramps || []) {
    out.push({ x1: Math.min(rp.x1, rp.x2), x2: Math.max(rp.x1, rp.x2) });
  }
  return out;
}

/**
 * Fits every ground walker's spawn and patrol range to the free ground run it
 * actually stands on, so enemies never spawn inside - or patrol into - pipes and
 * the solid flag-segment staircase. Walkers with nowhere to walk are dropped.
 */
function fitEnemyPatrols(level) {
  const solids = groundSolidRanges(level);
  const segs = level.groundSegments;
  if (!solids.length || !segs.length) return;

  const kept = [];
  const lastSeg = segs[segs.length - 1];

  for (const e of level.enemies) {
    const halfW = WALKER_HALF_W[e.type];
    if (!halfW) {
      kept.push(e); // birds / bees / spiders are airborne
      continue;
    }
    const seg = segs.find((s) => e.x >= s.x1 && e.x <= s.x2);
    if (!seg) {
      kept.push(e);
      continue;
    }

    // Free runs for a walker of this width inside its own segment
    // A hair of clearance keeps the spawn a few millimetres off the wall face
    const runs = freeIntervalsInSegment(seg.x1 + halfW, seg.x2 - halfW, solids, halfW + 0.04).map(([a, b]) => {
      // Never let walkers wander into the flagpole / castle area
      const bCapped = seg === lastSeg && level.flagX ? Math.min(b, level.flagX - 1.6) : b;
      return [a, bCapped];
    });

    let best = null;
    let bestD = Infinity;
    for (const [a, b] of runs) {
      if (b - a < 1.2) continue;
      const x = Math.min(b, Math.max(a, e.x));
      const d = Math.abs(x - e.x);
      if (d < bestD) {
        bestD = d;
        best = { lo: a, hi: b, x };
      }
    }
    if (!best) continue; // no room to walk here -> drop the enemy

    // Keep the authored patrol width when it is valid, otherwise clamp it to the run
    let lo = Math.max(Math.min(e.minX, e.maxX), best.lo);
    let hi = Math.min(Math.max(e.minX, e.maxX), best.hi);
    if (hi < lo) {
      lo = Math.max(best.lo, best.x - 2.0);
      hi = Math.min(best.hi, best.x + 2.0);
    }
    if (hi - lo < 1.2) {
      lo = Math.max(best.lo, Math.min(best.x, best.hi - 1.2));
      hi = Math.min(best.hi, lo + 2.4);
    }
    if (hi - lo < 1.2) continue;

    e.x = Math.min(hi, Math.max(lo, best.x));
    e.minX = lo;
    e.maxX = hi;
    kept.push(e);
  }

  level.enemies = kept;
}

// Per-world sky palettes for the night / rainy / autumn variations
const NIGHT_SKY = { overworld: 0x101a3a, underground: 0x16203a, sky: 0x0e1633, castle: 0x241c31 };
// Rainy days are still daytime: keep the sky a bright storm grey‑blue (and the
// indoor themes a lit cave / hall instead of black) so young players never
// mistake a rainy or indoor stage for night.
const RAIN_SKY = { overworld: 0x9cb8d4, underground: 0x25334c, sky: 0xa2bdd6, castle: 0x30293a };
const AUTUMN_SKY = { overworld: 0xe39a5b, underground: 0x2a1c14, sky: 0xdc9a63, castle: 0x3a2318 };
// Sunset: purple top fading to a warm horizon
const SUNSET_SKY = {
  overworld: [0x6d3b8b, 0xf59e0b],
  underground: [0x3a2040, 0xa8492a],
  sky: [0x5b3a8c, 0xfb923c],
  castle: [0x3a1b3c, 0x8a2a2a]
};

function seasonalSkyColor(meta, { isSnow, isAutumn, isNight, isRainy, isSunset }) {
  if (isSunset) return (SUNSET_SKY[meta.theme] || SUNSET_SKY.overworld)[0];
  if (isSnow) return 0x93c5fd;
  if (isAutumn) return AUTUMN_SKY[meta.theme] ?? meta.skyColor;
  if (isNight) return NIGHT_SKY[meta.theme] ?? 0x101a3a;
  if (isRainy) return RAIN_SKY[meta.theme] ?? 0x4a5b70;
  return meta.skyColor;
}

export const WORLDS_META = [
  { world: 1, name: 'Meadow Plains', theme: 'overworld', icon: '🌿', color: '#22c55e', skyColor: 0x5c94fc, gravity: 38 },
  { world: 2, name: 'Crystal Cavern', theme: 'underground', icon: '💎', color: '#38bdf8', skyColor: 0x263554, gravity: 38 },
  { world: 3, name: 'Sky Canopy', theme: 'sky', icon: '☁️', color: '#f59e0b', skyColor: 0x5c94fc, gravity: 34 },
  { world: 4, name: "Bowser's Fortress", theme: 'castle', icon: '🏰', color: '#ef4444', skyColor: 0x39294a, gravity: 38 },
  { world: 5, name: 'Emerald Hills', theme: 'overworld', icon: '🌳', color: '#10b981', skyColor: 0x4b8cf5, gravity: 38 },
  { world: 6, name: 'Deep Grotto', theme: 'underground', icon: '🔮', color: '#60a5fa', skyColor: 0x283757, gravity: 38 },
  { world: 7, name: 'Cloud Kingdom', theme: 'sky', icon: '🌈', color: '#fbbf24', skyColor: 0x6ca4ff, gravity: 33 },
  { world: 8, name: 'Magma Keep', theme: 'castle', icon: '🌋', color: '#f97316', skyColor: 0x3f2b22, gravity: 38 },
  { world: 9, name: 'Starlight Ridge', theme: 'sky', icon: '🌟', color: '#fde047', skyColor: 0x3f66bd, gravity: 33 },
  { world: 10, name: 'Iron Citadel', theme: 'castle', icon: '⚔️', color: '#dc2626', skyColor: 0x392b36, gravity: 38 },
  { world: 11, name: 'Whispering Woods', theme: 'overworld', icon: '🌲', color: '#16a34a', skyColor: 0x4888e0, gravity: 38 },
  { world: 12, name: 'Azure Abyss', theme: 'underground', icon: '🌀', color: '#0ea5e9', skyColor: 0x253453, gravity: 38 },
  { world: 13, name: 'Sunburst Peaks', theme: 'sky', icon: '☀️', color: '#f59e0b', skyColor: 0x3b82f6, gravity: 33 },
  { world: 14, name: 'Obsidian Vault', theme: 'castle', icon: '🔥', color: '#ea580c', skyColor: 0x402b26, gravity: 38 },
  { world: 15, name: 'Golden Valley', theme: 'overworld', icon: '🏆', color: '#eab308', skyColor: 0x5c94fc, gravity: 38 },
  { world: 16, name: 'Phantom Tunnels', theme: 'underground', icon: '👻', color: '#818cf8', skyColor: 0x2b3859, gravity: 38 },
  { world: 17, name: 'Thunder Clouds', theme: 'sky', icon: '⚡', color: '#fde047', skyColor: 0x6d84a3, gravity: 33 },
  { world: 18, name: 'Inferno Spire', theme: 'castle', icon: '☄️', color: '#ef4444', skyColor: 0x412b26, gravity: 38 },
  { world: 19, name: 'Mythic Horizon', theme: 'sky', icon: '✨', color: '#c084fc', skyColor: 0x5b5cb0, gravity: 32 },
  { world: 20, name: 'Grand Finale', theme: 'castle', icon: '👑', color: '#facc15', skyColor: 0x3b2941, gravity: 38 }
];

export const STAGES_PER_WORLD = 15;

const STAGE_SUFFIXES = [
  'Trail',
  'Run',
  'Heights',
  'Gauntlet',
  'Keep',
  'Pass',
  'Spire',
  'Depths',
  'Falls',
  'Crucible',
  'Ridge',
  'Vault',
  'March',
  'Trial',
  'Apex'
];

// Snake layout over the roadmap map: row 1 →, row 2 ←, row 3 →
const ROADMAP_SLOTS = [
  { x: 9, y: 16 },
  { x: 29.5, y: 16 },
  { x: 50, y: 16 },
  { x: 70.5, y: 16 },
  { x: 91, y: 16 },
  { x: 91, y: 50 },
  { x: 70.5, y: 50 },
  { x: 50, y: 50 },
  { x: 29.5, y: 50 },
  { x: 9, y: 50 },
  { x: 9, y: 84 },
  { x: 29.5, y: 84 },
  { x: 50, y: 84 },
  { x: 70.5, y: 84 },
  { x: 91, y: 84 }
];

function createHandcrafted1_1() {
  const lvl = {
    id: '1-1',
    index: 0,
    world: 1,
    stage: 1,
    stageName: 'Trail',
    name: 'Meadow Plains',
    theme: 'overworld',
    timeOfDay: 'day',
    weather: 'clear',
    timeLimit: 300,
    skyColor: 0x5c94fc,
    gravity: 38,
    difficulty: 0,
    enemySpeedScale: 1.0,
    roadmap: { x: ROADMAP_SLOTS[0].x, y: ROADMAP_SLOTS[0].y, icon: '🌿', color: '#22c55e' },
    spawn: { x: 2, y: 0.5 },
    flagX: 122,
    castleX: 129,
    deathY: -8,
    hasLava: false,
    groundSegments: [
      { x1: -6, x2: 28, top: 0 },
      { x1: 31.2, x2: 52, top: 0 },
      { x1: 56, x2: 78, top: 0 },
      { x1: 81.2, x2: 140, top: 0 }
    ],
    pipes: [
      { x: 18.5, height: 2.0 },
      { x: 23.0, height: 2.6 },
      { x: 44, height: 2.4 },
      { x: 72.5, height: 2.0 }
    ],
    blocks: [
      { x: 9, y: 4.0, type: 'question', reward: 'coin' },
      { x: 12, y: 4.0, type: 'brick', coins: 6 },
      { x: 13, y: 4.0, type: 'question', reward: 'mushroom' },
      { x: 14, y: 4.0, type: 'brick' },
      { x: 15, y: 4.0, type: 'question', reward: 'coin' },
      { x: 14, y: 8.0, type: 'question', reward: 'coin' },
      { x: 50, y: 4.0, type: 'hidden', reward: 'oneup' },

      { x: 35, y: 4.0, type: 'brick' },
      { x: 36, y: 4.0, type: 'question', reward: 'coin' },
      { x: 37, y: 4.0, type: 'brick' },
      { x: 38, y: 7.5, type: 'brick' },
      { x: 39, y: 7.5, type: 'question', reward: 'mushroom' },
      { x: 40, y: 7.5, type: 'brick' },

      { x: 60, y: 4.0, type: 'question', reward: 'coin' },
      { x: 62, y: 4.0, type: 'brick' },
      { x: 63, y: 4.0, type: 'question', reward: 'coin' },
      { x: 64, y: 4.0, type: 'brick' },

      ...staircase(84, 0, 5, true)
    ],
    movingPlatforms: [
      { x: 54, y: 2.2, w: 3.2, h: 0.45, axis: 'y', amp: 1.6, speed: 1.4 }
    ],
    pipePlants: [{ x: 44, rim: 2.4 }],
    bouncePads: [{ x: 16.5, y: 0 }],
    magicShrooms: [{ x: 108.5, y: 0 }],
    // Ramp up to the pipe top (ends at the pipe face so you can walk straight on)
    ramps: [{ x1: 40.7, x2: 42.84, y1: 0, y2: 2.4 }],
    vines: [{ x: 29.6, top: 7.0, bottom: 1.4 }],
    // Upper-road walkway + ladder (the second floor, shown right from 1-1)
    ladders: [{ x: 90.5, top: 5.9, bottom: -0.05, deckY: 5.0 }],
    secretPipes: [{ x: 72.5, rim: 2.0 }],
    coins: [
      ...coinLine(5.5, 1.3, 3, 1.15),
      ...coinArc(28.2, 2.2, 3, 1.35, 1.4),
      ...coinLine(46.5, 2.2, 4, 1.25),
      ...coinArc(52.5, 3.8, 3, 1.5, 1.2),
      ...coinLine(66.5, 1.3, 4, 1.2),
      ...coinArc(78.2, 2.2, 3, 1.35, 1.4),
      ...coinLine(96, 1.4, 4, 1.2),
      ...coinLine(90.6, 6.35, 5, 1.35),
      ...coinArc(104.5, 2.4, 3, 1.4, 1.3),
      ...coinLine(118.5, 1.4, 3, 1.2)
    ],
    starCoins: [
      { x: 6.1, y: 4.75 },
      { x: 33.1, y: 4.35 },
      { x: 88, y: 6.4 }
    ],
    enemies: [
      { type: 'goomba', x: 11, y: 0, minX: 4, maxX: 16.8 },
      { type: 'bug', x: 20.7, y: 0, minX: 19.85, maxX: 21.75 },
      { type: 'bee', x: 29.5, y: 4.2, minX: 26, maxX: 33 },
      { type: 'hedgehog', x: 36, y: 0, minX: 32, maxX: 40.4 },
      { type: 'koopa', x: 48, y: 0, minX: 45.5, maxX: 51.2 },
      { type: 'spider', x: 63, y: 6.2, minX: 63, maxX: 63, topY: 7.4, bottomY: 2.0 },
      { type: 'bird', x: 70, y: 5.2, minX: 62, maxX: 78 },
      { type: 'goomba', x: 65, y: 0, minX: 57, maxX: 72 },
      { type: 'lizard', x: 100, y: 0, minX: 95.5, maxX: 103.5 },
      { type: 'cat', x: 114, y: 0, minX: 110.5, maxX: 117.5 },
      { type: 'pigeon', x: 106, y: 4.6, minX: 98, maxX: 114 }
    ],
    volcanoes: [],
    waterZones: [
      { x1: 52.0, x2: 56.0, yBottom: -3.6, yTop: 1.8 }
    ],
    fireplaces: [{ x: 47.2, y: 0 }],
    season: 'normal',
    hazards: [{ type: 'cactus', x: 37.6, y: 0, height: 1.12 }],
    checkpoints: [{ x: 49, y: 0 }],
    // Elevated bonus routes (one-way platforms, all reachable from the ground)
    platforms: [
      { x1: 4.4, x2: 7.6, y: 3.2, tier: 1 },
      { x1: 25.0, x2: 27.6, y: 2.6, tier: 1 },
      { x1: 32.0, x2: 34.2, y: 2.8, tier: 1 },
      { x1: 66.0, x2: 68.8, y: 2.7, tier: 1 },
      { x1: 90.4, x2: 92.9, y: 3.0, tier: 1 },
      { x1: 111.5, x2: 114.2, y: 3.0, tier: 1 },
      { x1: 89.0, x2: 97.0, y: 5.0, tier: 3, walkway: true }
    ]
  };

  addWaterfalls(lvl);
  // Eggs + treasure chests resolved safely (no overlaps, all on reachable ground)
  fitEnemyPatrols(lvl);
  placeSpecialItems(lvl);
  return lvl;
}

function generateLevel(index) {
  if (index === 0) return createHandcrafted1_1();

  const worldIdx = Math.floor(index / STAGES_PER_WORLD);
  const stageIdx = index % STAGES_PER_WORLD; // 0..14
  const meta = WORLDS_META[worldIdx];
  const worldNum = worldIdx + 1;
  const stageNum = stageIdx + 1;
  // Smooth 0.0 -> 1.0 progression across the whole 300-level campaign
  const difficulty = index / (WORLDS_META.length * STAGES_PER_WORLD - 1);
  const enemySpeedScale = 1.0 + difficulty * 0.95; // enemies get up to ~2x faster

  const rng = makeRng(worldNum * 7919 + stageNum * 104729 + 1337);
  // Longer courses as difficulty rises: 4 segments early -> up to 8 segments late
  const segmentCount = Math.min(11, 5 + Math.floor(difficulty * 4.0) + (stageIdx % 5 >= 3 ? 1 : 0));
  const isCastle = meta.theme === 'castle';
  const isSky = meta.theme === 'sky';
  const isUnderground = meta.theme === 'underground';
  // Every 5 stages repeat the same variation cycle (unchanged for stages 1-5):
  // 1 = clear day, 2 = autumn, 3 = snow, 4 = evening (sunset), 5 = rain + volcano + boss
  const cycle = stageNum % 5;
  const isSnow = cycle === 3;
  const isAutumn = cycle === 2;
  // Night is kept rare and gentle for young players: only stages 9 and 14 of a
  // world are night (2 per world). The old stage-4 night slot is now a warm
  // evening instead.
  const isNight = cycle === 4 && stageNum !== 4;
  const isRainy = cycle === 0;
  const hasVolcano = cycle === 0;
  // Extra moods without touching the base cycle
  const isSunset = stageNum === 4 || stageNum === 6;
  const isSpring = stageNum === 11;

  const groundSegments = [];
  const pipes = [];
  const blocks = [];
  const movingPlatforms = [];
  const coins = [];
  const starCoins = [];
  const enemies = [];
  const volcanoes = [];
  const waterZones = [];
  const fireplaces = [];
  const hazards = [];
  const checkpoints = [];
  const platforms = [];
  const pipePlants = [];
  const secretPipes = [];

  let cursor = -6;
  const starSlots = [];

  for (let s = 0; s < segmentCount; s++) {
    const isFirst = s === 0;
    const isLast = s === segmentCount - 1;
    const segLen = isFirst ? 24 : isLast ? 32 : 18 + Math.floor(rng() * 9);
    const segTop = isSky && !isFirst && !isLast ? Math.floor(rng() * 3) * 1.0 : 0;

    const x1 = cursor;
    const x2 = x1 + segLen;
    groundSegments.push({ x1, x2, top: segTop });

    // Underground ceiling accents
    if (isUnderground && !isFirst && !isLast) {
      for (let cx = Math.floor(x1 + 2); cx < x2 - 2; cx += 1) {
        blocks.push({ x: cx, y: segTop + 10.0, type: 'brick' });
      }
    }

    // Blocks row at classic NES y=4.0 headroom
    if (!isLast) {
      const clusterX = Math.floor(x1 + (isFirst ? 8 : 4) + rng() * 3);
      if (clusterX + 4 < x2 - 3) {
        const rewardIdx = Math.floor(rng() * 3);
        // One brick in the row may be a classic multi-coin brick
        const multiCoinIdx = rng() > 0.55 ? (rewardIdx + 1) % 4 : -1;
        for (let b = 0; b < 4; b++) {
          const isQ = b === 0 || b === 2 || b === rewardIdx;
          const block = {
            x: clusterX + b,
            y: segTop + 4.0,
            type: isQ ? 'question' : 'brick',
            reward:
              b === rewardIdx && (isFirst || s === 2)
                ? 'mushroom'
                : b === rewardIdx && rng() > 0.7
                  ? (rng() > 0.45 ? 'magic' : 'mushroom')
                  : 'coin'
          };
          if (!isQ && b === multiCoinIdx) block.coins = 5 + Math.floor(rng() * 4);
          blocks.push(block);
        }
        coins.push(...coinLine(clusterX, segTop + 5.7, 3, 1.2));

        if (rng() > 0.35) {
          blocks.push({ x: clusterX + 1, y: segTop + 7.6, type: 'brick' });
          blocks.push({ x: clusterX + 2, y: segTop + 7.6, type: 'question', reward: 'coin' });
        }
      }
    }

    // Pipes (generously separated from edges so Mario never slides into a pit after descending!)
    let pipeX = null;
    if (!isLast && segLen >= 16) {
      pipeX = x2 - 5.2;
      const pipeH = 2.0 + (rng() > 0.5 ? 0.5 : 0) + (difficulty > 0.65 && rng() > 0.6 ? 0.35 : 0);
      pipes.push({ x: pipeX, height: pipeH });
      // Piranha plants: never on the first segment's pipe, and never under a pipe star coin
      const withPlant = !isFirst && rng() > 0.42;
      if (withPlant) {
        pipePlants.push({ x: pipeX, rim: pipeH });
      } else {
        starSlots.push({ x: pipeX, y: segTop + pipeH + 2.1 });
        // A few clean pipes hide a secret bonus room (press Down while standing on them)
        if (!isFirst && rng() > 0.86) secretPipes.push({ x: pipeX, rim: pipeH });
      }
    }

    // Enemies scale up smoothly from 1 to 4 per segment, mixing classic + new creatures!
    const enemyMinBase = x1 + (isFirst ? 9 : 2.5);
    const enemyMaxBase = x2 - (isLast ? 18 : 4.5);
    if (enemyMaxBase > enemyMinBase + 2.5) {
      const baseCount = 1 + Math.floor(difficulty * 2.2) + (rng() > 0.45 ? 1 : 0);
      const count = Math.min(4, baseCount);
      const groundPool =
        meta.theme === 'castle'
          ? ['goomba', 'koopa', 'hedgehog', 'lizard', 'cat', 'snake']
          : meta.theme === 'underground'
            ? ['goomba', 'bug', 'hedgehog', 'snake', 'lizard', 'cat']
            : meta.theme === 'sky'
              ? ['goomba', 'koopa', 'bug', 'cat', 'lizard', 'snake']
              : ['goomba', 'koopa', 'bug', 'hedgehog', 'lizard', 'snake', 'cat'];
      const airPool = meta.theme === 'sky' ? ['bird', 'pigeon', 'bee', 'pigeon'] : ['bird', 'bee', 'pigeon'];
      for (let e = 0; e < count; e++) {
        let ex = enemyMinBase + ((e + 0.5) / count) * (enemyMaxBase - enemyMinBase);
        // Never spawn a walker inside the pipe: nudge it clear so it patrols fairly
        if (pipeX !== null && Math.abs(ex - pipeX) < 1.7) ex = pipeX - 2.6;
        const r = rng();
        if (r < 0.16) {
          // Hovering bird or bee
          const type = airPool[Math.floor(rng() * airPool.length)];
          enemies.push({
            type,
            x: ex,
            y: segTop + 3.6 + rng() * 1.8,
            minX: Math.max(enemyMinBase - 2, ex - 5.5),
            maxX: Math.min(enemyMaxBase + 2, ex + 5.5)
          });
        } else if (r < 0.28) {
          // Descending silk-thread spider
          enemies.push({
            type: 'spider',
            x: ex,
            y: segTop + 4.8,
            minX: ex,
            maxX: ex,
            topY: segTop + 7.2,
            bottomY: segTop + 1.8
          });
        } else {
          const type = groundPool[Math.floor(rng() * groundPool.length)];
          enemies.push({
            type,
            x: ex,
            y: segTop,
            minX: Math.max(enemyMinBase - 0.5, ex - 4.8),
            maxX: Math.min(enemyMaxBase + 0.5, ex + 4.8)
          });
        }
      }
    }

    // Volcano fire bullets in stage 5 of EVERY world!
    if (hasVolcano && !isLast) {
      volcanoes.push({
        x: x2 + 1.6,
        y: segTop - 1.2,
        interval: Math.max(1.8, 3.0 - difficulty * 1.0),
        timer: rng() * 1.8
      });
    }

    // Firebar hazards: always in castles, and start appearing in hard late-world stages (difficulty > 0.55)
    if (!isFirst && !isLast && (isCastle || (difficulty > 0.55 && rng() > 0.55))) {
      const fx = x1 + segLen * 0.5;
      hazards.push({
        type: 'firebar',
        x: fx,
        y: segTop + 2.3,
        radius: 1.9 + Math.min(0.8, difficulty * 0.8),
        speed: (rng() > 0.5 ? 1 : -1) * (1.8 + difficulty * 1.45)
      });
    }

    // Mid-level checkpoint + cozy fireplace rest spot!
    if (s === Math.floor(segmentCount / 2) || (segmentCount >= 7 && s === 2)) {
      checkpoints.push({ x: x1 + 3.0, y: segTop });
      fireplaces.push({ x: x1 + 1.4, y: segTop });
    }

    // Gaps + moving platforms (slightly wider & faster as difficulty increases, always fair)
    if (!isLast) {
      const wantsPlatform = isSky || isCastle || difficulty > 0.4 || rng() > 0.45;
      const gapW = wantsPlatform
        ? 5.6 + difficulty * 1.6 + rng() * 0.9
        : 3.2 + difficulty * 0.9 + rng() * 0.5;
      const midX = x2 + gapW / 2;
      if (wantsPlatform) {
        const axis = rng() > 0.48 ? 'x' : 'y';
        movingPlatforms.push({
          x: midX,
          y: segTop + (axis === 'y' ? 1.8 : 1.0),
          w: Math.max(2.6, 3.3 - difficulty * 0.6),
          h: 0.45,
          axis,
          amp: axis === 'y' ? 1.4 + difficulty * 0.4 : 1.3 + difficulty * 0.5,
          speed: 1.35 + difficulty * 1.15
        });
        starSlots.push({ x: midX, y: segTop + 4.6 });
      }
      coins.push(...coinArc(x2 + 0.6, segTop + 2.4, 3, (gapW - 1.2) / 2, 1.3));
      // Add occasional swimmable water pools (not every gap!) so gaps stay challenging
      if (!isCastle && s === 2 && (worldIdx + stageIdx) % 3 === 0 && rng() > 0.35) {
        waterZones.push({
          x1: x2,
          x2: x2 + gapW,
          yBottom: -3.6,
          yTop: segTop + 1.4
        });
      }
      cursor = x2 + gapW;
    } else {
      const stairX = x1 + 6;
      const stairSteps = Math.min(5, 4 + (stageIdx >= 3 ? 1 : 0));
      blocks.push(...staircase(stairX, 0, stairSteps, true));
      starSlots.push({ x: stairX + stairSteps - 1, y: stairSteps + 1.5 });
      cursor = x2;
    }
  }

  const lastSeg = groundSegments[groundSegments.length - 1];
  const flagX = lastSeg.x1 + 20;
  const castleX = flagX + 7;

  const season = isSnow ? 'snow' : isAutumn ? 'autumn' : isSpring ? 'spring' : 'normal';
  const timeOfDay = isNight ? 'night' : isSunset ? 'sunset' : 'day';
  const weather = isRainy ? 'rain' : 'clear';

  const lvl = {
    id: `${worldNum}-${stageNum}`,
    index,
    world: worldNum,
    stage: stageNum,
    stageName: STAGE_SUFFIXES[stageIdx],
    name: `${meta.name} ${STAGE_SUFFIXES[stageIdx]}${isSnow ? ' ❄️' : isAutumn ? ' 🍂' : isNight ? ' 🌙' : isRainy ? ' 🌋🌧️' : isSunset ? ' 🌇' : isSpring ? ' 🌸' : ''}`,
    theme: meta.theme,
    season,
    timeOfDay,
    weather,
    timeLimit: 300 + segmentCount * 22,
    skyColor: seasonalSkyColor(meta, { isSnow, isAutumn, isNight, isRainy, isSunset }),
    skyGradient: isSunset ? (SUNSET_SKY[meta.theme] || SUNSET_SKY.overworld) : null,
    gravity: meta.gravity,
    difficulty,
    enemySpeedScale,
    roadmap: {
      x: ROADMAP_SLOTS[stageIdx].x,
      y: ROADMAP_SLOTS[stageIdx].y,
      icon: isSnow ? '❄️' : isAutumn ? '🍂' : isNight ? '🌙' : isRainy ? '🌧️' : isSunset ? '🌇' : isSpring ? '🌸' : meta.icon,
      color: isSnow ? '#bae6fd' : isAutumn ? '#fb923c' : isNight ? '#818cf8' : isRainy ? '#64748b' : isSunset ? '#f59e0b' : isSpring ? '#f472b6' : meta.color
    },
    spawn: { x: 2, y: 0.5 },
    eggs: [],
    treasures: [],
    volcanoes,
    waterZones,
    fireplaces,
    flagX,
    castleX,
    deathY: isCastle ? -2.8 : -8,
    hasLava: isCastle,
    groundSegments,
    pipes,
    blocks,
    movingPlatforms,
    platforms,
    pipePlants,
    secretPipes,
    coins,
    starCoins,
    enemies,
    hazards,
    checkpoints,
    waterfalls: [],
    bouncePads: [],
    vines: [],
    ladders: [],
    ramps: [],
    magicShrooms: [],
    snowmen: [],
    starCoinSlots: []
  };

  // Stage 5 of every world is guarded by a boss in front of the flagpole
  if (hasVolcano) {
    lvl.enemies.push({
      type: 'boss',
      x: flagX - 5.6,
      y: 0,
      minX: flagX - 8,
      maxX: flagX - 2.6,
      hp: 5
    });
  }

  // Elevated bonus platforms, then fit enemy patrols to free ground, hazards, items
  addHills(lvl, rng);
  addBouncePads(lvl, rng);
  addElevatedPlatforms(lvl, rng);
  addWalkways(lvl, rng);
  placeSpecialItems(lvl);
  fitEnemyPatrols(lvl);
  addMagicShrooms(lvl, rng);
  addSnowmen(lvl, rng);
  addVines(lvl, rng);
  addGroundHazards(lvl, rng);
  addHiddenBlocks(lvl, rng);
  addWaterfalls(lvl);

  // Star coins: spread across reachable slots (pipe tops, moving platforms, upper platforms)
  const allSlots = [...starSlots, ...lvl.starCoinSlots].sort((a, b) => a.x - b.x);
  while (allSlots.length < 3) allSlots.push({ x: 18 + allSlots.length * 24, y: 5.5 });
  const chosen = [
    allSlots[0],
    allSlots[Math.floor(allSlots.length / 2)],
    allSlots[allSlots.length - 1]
  ];
  for (const sc of chosen) lvl.starCoins.push({ x: sc.x, y: sc.y });

  return lvl;
}

// 20 worlds × 15 stages = 300 levels
export const TOTAL_LEVELS = WORLDS_META.length * STAGES_PER_WORLD;
export const LEVELS = Array.from({ length: TOTAL_LEVELS }, (_, i) => generateLevel(i));
