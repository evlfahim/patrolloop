import type { GuardSpec, Level, Vec } from './types';
import { scheduleEntryAt, facingAngle } from './schedules';

export const VISION_RANGE = 4;
export const VISION_FOV = 90;
export const NOISE_RADIUS = 2;
export const ALERT_TICKS = 3;

function isWall(level: Level, v: Vec): boolean {
  return level.walls.some(w => w.x === v.x && w.y === v.y);
}

/** Bresenham line; returns true if no wall cell lies strictly between a and b. */
export function losClear(level: Level, a: Vec, b: Vec): boolean {
  let x0 = a.x, y0 = a.y;
  const x1 = b.x, y1 = b.y;
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  while (!(x0 === x1 && y0 === y1)) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx) { err += dx; y0 += sy; }
    if (x0 === x1 && y0 === y1) break;
    if (isWall(level, { x: x0, y: y0 })) return false;
  }
  return true;
}

/** Vision detection: guard within cone range/fov and LOS clear. */
export function visionDetects(level: Level, guard: GuardSpec, tick: number, player: Vec): boolean {
  const entry = scheduleEntryAt(guard, tick);
  const origin = { x: entry.x, y: entry.y };
  const dx = player.x - origin.x;
  const dy = player.y - origin.y;
  const dist = Math.max(Math.abs(dx), Math.abs(dy));
  if (dist === 0 || dist > VISION_RANGE) return false;
  const ang = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
  const facing = facingAngle(entry.facing);
  let diff = Math.abs(ang - facing) % 360;
  if (diff > 180) diff = 360 - diff;
  if (diff > VISION_FOV / 2) return false;
  return losClear(level, origin, player);
}

/** Noise detection: guard within radius of a player who moved this tick. */
export function noiseDetects(_level: Level, guard: GuardSpec, tick: number, player: Vec, moved: boolean): boolean {
  if (!moved) return false;
  const entry = scheduleEntryAt(guard, tick);
  const dx = player.x - entry.x;
  const dy = player.y - entry.y;
  return Math.max(Math.abs(dx), Math.abs(dy)) <= NOISE_RADIUS;
}

export function guardAt(level: Level, guardId: string, tick: number): Vec | null {
  const g = level.guards.find(g => g.id === guardId);
  if (!g) return null;
  const e = scheduleEntryAt(g, tick);
  return { x: e.x, y: e.y };
}
