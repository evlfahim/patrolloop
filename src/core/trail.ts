import type { Level, TrailEntry, Vec } from './types';

export const TRAIL_CAPACITY = 24;
export const TRAIL_DECAY_TICKS = 10;

/** Add the player's current cell to the ring; drop entries older than decay window; cap capacity. */
export function addTrailEntry(trail: TrailEntry[], player: Vec, tick: number, capacity = TRAIL_CAPACITY, decayTicks = TRAIL_DECAY_TICKS): TrailEntry[] {
  const next = [...trail, { x: player.x, y: player.y, tick }];
  const cutoff = tick - decayTicks;
  const fresh = next.filter(e => e.tick >= cutoff);
  return fresh.slice(-capacity);
}

function isWall(level: Level, v: Vec): boolean {
  return level.walls.some(w => w.x === v.x && w.y === v.y);
}

/** BFS shortest path from `from` to `to`; returns the next step cell, or null if unreachable/already there. */
export function bfsNextStep(level: Level, from: Vec, to: Vec): Vec | null {
  if (from.x === to.x && from.y === to.y) return null;
  const key = (v: Vec) => `${v.x},${v.y}`;
  const visited = new Set<string>([key(from)]);
  const parent = new Map<string, Vec>();
  const queue: Vec[] = [from];
  let found = false;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.x === to.x && cur.y === to.y) { found = true; break; }
    const dirs = [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }];
    for (const d of dirs) {
      const nx = cur.x + d.x, ny = cur.y + d.y;
      if (nx < 0 || ny < 0 || nx >= level.width || ny >= level.height) continue;
      const v = { x: nx, y: ny };
      if (isWall(level, v)) continue;
      const k = key(v);
      if (visited.has(k)) continue;
      visited.add(k);
      parent.set(k, cur);
      queue.push(v);
    }
  }
  if (!found) return null;
  // Walk back from `to` to the first step after `from`.
  let cur: Vec = to;
  while (true) {
    const p = parent.get(key(cur));
    if (!p) break;
    if (p.x === from.x && p.y === from.y) return cur;
    cur = p;
  }
  return null;
}

/** Freshest trail entry (highest tick), or null. */
export function freshestTrailEntry(trail: TrailEntry[]): TrailEntry | null {
  if (trail.length === 0) return null;
  let best = trail[0];
  for (const e of trail) if (e.tick > best.tick) best = e;
  return best;
}
