import { describe, it, expect } from 'vitest';
import {
  scheduleEntryAt, guardPositionAt, guardFacingAt,
  interpolatedFacingAngle, visionConeCells, interpolateFacing, angleToFacing,
} from '../src/core/schedules';
import type { GuardSpec, Level } from '../src/core/types';

const guard: GuardSpec = {
  id: 'g1',
  type: 'patrol',
  period: 3,
  schedule: [
    { x: 2, y: 3, facing: 'right' },
    { x: 3, y: 3, facing: 'right' },
    { x: 4, y: 3, facing: 'left' },
  ],
};

describe('cyclic timetable lookup', () => {
  it('repeats every period across 0..3P', () => {
    for (let t = 0; t <= 9; t++) {
      const e = scheduleEntryAt(guard, t);
      const expected = guard.schedule[t % 3];
      expect(e).toEqual(expected);
    }
  });
  it('handles negative ticks', () => {
    expect(scheduleEntryAt(guard, -1)).toEqual(guard.schedule[2]);
  });
  it('position/facing match schedule', () => {
    for (let t = 0; t <= 9; t++) {
      expect(guardPositionAt(guard, t)).toEqual({ x: guard.schedule[t % 3].x, y: guard.schedule[t % 3].y });
      expect(guardFacingAt(guard, t)).toBe(guard.schedule[t % 3].facing);
    }
  });
});

describe('facing interpolation', () => {
  it('interpolates shortest path', () => {
    // right(0) -> down(90): halfway = 45
    expect(interpolateFacing('right', 'down', 0.5)).toBeCloseTo(45);
    // right(0) -> left(180): ambiguous, either 90 or 270
    const r = interpolateFacing('right', 'left', 0.5);
    expect([90, 270]).toContain(Math.round(r));
    // down(90) -> up(270): ambiguous, either 180 or 0
    const d = interpolateFacing('down', 'up', 0.5);
    expect([0, 180]).toContain(Math.round(d));
  });
  it('interpolatedFacingAngle is continuous across tick boundary', () => {
    const a = interpolatedFacingAngle(guard, 0.99);
    const b = interpolatedFacingAngle(guard, 1.01);
    let d = Math.abs(a - b) % 360;
    if (d > 180) d = 360 - d;
    expect(d).toBeLessThan(20);
  });
  it('angleToFacing rounds to nearest', () => {
    expect(angleToFacing(10)).toBe('right');
    expect(angleToFacing(80)).toBe('down');
    expect(angleToFacing(190)).toBe('left');
    expect(angleToFacing(280)).toBe('up');
  });
});

describe('vision cone geometry', () => {
  const level: Level = {
    id: 't', name: 't', width: 9, height: 9,
    start: { x: 0, y: 0 }, exit: { x: 8, y: 8 },
    walls: [], doors: [], terminals: [], guards: [],
  };
  it('includes cells in front within range and fov', () => {
    const cells = visionConeCells({ x: 4, y: 4 }, 0, 3, 90, level);
    expect(cells).toContainEqual({ x: 5, y: 4 });
    expect(cells).toContainEqual({ x: 7, y: 4 });
    expect(cells).not.toContainEqual({ x: 1, y: 4 }); // behind
    expect(cells).not.toContainEqual({ x: 4, y: 1 }); // outside fov
  });
  it('excludes origin and cells beyond range', () => {
    const cells = visionConeCells({ x: 4, y: 4 }, 90, 2, 90, level);
    expect(cells).not.toContainEqual({ x: 4, y: 4 });
    expect(cells).not.toContainEqual({ x: 4, y: 7 });
  });
});
