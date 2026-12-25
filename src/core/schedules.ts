import type { Facing, GuardSpec, Level, ScheduleEntry, Vec } from './types';

export const FACING_ANGLES: Record<Facing, number> = {
  right: 0,
  down: 90,
  left: 180,
  up: 270,
};

export function facingAngle(f: Facing): number {
  return FACING_ANGLES[f];
}

export function angleToFacing(angle: number): Facing {
  const a = ((angle % 360) + 360) % 360;
  const dirs: [Facing, number][] = [['right', 0], ['down', 90], ['left', 180], ['up', 270]];
  let best: Facing = 'right';
  let bestDiff = Infinity;
  for (const [f, ang] of dirs) {
    let d = Math.abs(a - ang) % 360;
    if (d > 180) d = 360 - d;
    if (d < bestDiff) { bestDiff = d; best = f; }
  }
  return best;
}

/** Shortest-path angular interpolation between two facings. t in [0,1]. */
export function interpolateFacing(a: Facing, b: Facing, t: number): number {
  const ca = FACING_ANGLES[a];
  const cb = FACING_ANGLES[b];
  let diff = (cb - ca + 540) % 360 - 180;
  return (ca + diff * t + 360) % 360;
}

/** Published schedule lookup at an absolute tick (pure). */
export function scheduleEntryAt(guard: GuardSpec, tick: number): ScheduleEntry {
  const period = guard.period;
  const idx = ((tick % period) + period) % period;
  return guard.schedule[idx % guard.schedule.length];
}

/** Position at absolute tick (pure). */
export function guardPositionAt(guard: GuardSpec, tick: number): Vec {
  const e = scheduleEntryAt(guard, tick);
  return { x: e.x, y: e.y };
}

/** Facing at absolute tick (pure). */
export function guardFacingAt(guard: GuardSpec, tick: number): Facing {
  return scheduleEntryAt(guard, tick).facing;
}

/**
 * Interpolated facing angle at a fractional tick.
 * t=0 → schedule facing at floor(tick); t=1 → facing at ceil(tick).
 */
export function interpolatedFacingAngle(guard: GuardSpec, tick: number): number {
  const floor = Math.floor(tick);
  const frac = tick - floor;
  const a = scheduleEntryAt(guard, floor).facing;
  const b = scheduleEntryAt(guard, floor + 1).facing;
  return interpolateFacing(a, b, frac);
}

/**
 * Cells inside a vision cone: origin cell excluded, within `range` cells
 * (Chebyshev distance) and within `fovDeg` of the facing angle.
 * Wall occlusion is NOT applied here (that is the LOS stage).
 */
export function visionConeCells(
  origin: Vec,
  facingAngleDeg: number,
  range: number,
  fovDeg: number,
  level: Level,
): Vec[] {
  const cells: Vec[] = [];
  const half = fovDeg / 2;
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      const dx = x - origin.x;
      const dy = y - origin.y;
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      if (dist === 0 || dist > range) continue;
      const ang = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
      let diff = Math.abs(ang - facingAngleDeg) % 360;
      if (diff > 180) diff = 360 - diff;
      if (diff <= half) cells.push({ x, y });
    }
  }
  return cells;
}
