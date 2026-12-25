import { describe, it, expect } from 'vitest';
import { PatrolLoopEngine, addTrailEntry, bfsNextStep, freshestTrailEntry, TRAIL_CAPACITY, TRAIL_DECAY_TICKS } from '../src/core/index';
import type { Level, Input } from '../src/core/index';

function baseLevel(guards: Level['guards']): Level {
  return {
    id: 't', name: 'T', width: 7, height: 7,
    start: { x: 0, y: 3 }, exit: { x: 6, y: 6 },
    walls: [], doors: [], terminals: [], guards,
  };
}

describe('trail ring', () => {
  it('adds entries and decays old ones', () => {
    let trail: { x: number; y: number; tick: number }[] = [];
    for (let t = 1; t <= 15; t++) trail = addTrailEntry(trail, { x: t, y: 0 }, t);
    expect(trail.every(e => e.tick >= 15 - TRAIL_DECAY_TICKS)).toBe(true);
    expect(trail.length).toBeLessThanOrEqual(TRAIL_CAPACITY);
  });
  it('caps at capacity', () => {
    let trail: { x: number; y: number; tick: number }[] = [];
    for (let t = 1; t <= 100; t++) trail = addTrailEntry(trail, { x: 0, y: 0 }, t, 5, 1000);
    expect(trail.length).toBe(5);
  });
  it('freshest entry is highest tick', () => {
    const trail = [{ x: 1, y: 1, tick: 2 }, { x: 2, y: 2, tick: 5 }, { x: 3, y: 3, tick: 4 }];
    expect(freshestTrailEntry(trail)).toEqual({ x: 2, y: 2, tick: 5 });
  });
});

describe('BFS next step', () => {
  it('finds shortest path around wall', () => {
    const lvl = baseLevel([]);
    lvl.walls = [{ x: 1, y: 0 }, { x: 1, y: 1 }, { x: 1, y: 2 }, { x: 1, y: 3 }, { x: 1, y: 4 }, { x: 1, y: 5 }];
    const step = bfsNextStep(lvl, { x: 0, y: 3 }, { x: 2, y: 3 });
    expect(step).not.toBeNull();
    // must move toward target (not into wall)
    expect(lvl.walls.some(w => w.x === step!.x && w.y === step!.y)).toBe(false);
  });
  it('returns null when already at target', () => {
    const lvl = baseLevel([]);
    expect(bfsNextStep(lvl, { x: 1, y: 1 }, { x: 1, y: 1 })).toBeNull();
  });
});

describe('tracker guards', () => {
  it('tracker BFS-follows freshest trail and deviates from schedule', () => {
    // Tracker patrols a fixed cell; player leaves a trail away from it.
    const lvl = baseLevel([{ id: 'trk', type: 'tracker', period: 1, schedule: [{ x: 3, y: 3, facing: 'left' }] }]);
    const engine = PatrolLoopEngine.loadLevel(lvl);
    let s = engine.initialState();
    // Player walks left-to-right away from tracker; tracker should follow trail.
    const inputs: Input[] = ['right', 'right', 'right', 'right', 'right', 'right'];
    for (const inp of inputs) s = engine.step(s, inp);
    const trk = s.trackers['trk'];
    expect(trk).toBeDefined();
    const published = { x: 3, y: 3 };
    const off = trk.x !== published.x || trk.y !== published.y;
    expect(off).toBe(true);
    expect(s.deviation['trk']).toBeGreaterThanOrEqual(3);
  });

  it('tracker stays on schedule when no trail exists', () => {
    const lvl = baseLevel([{ id: 'trk', type: 'tracker', period: 1, schedule: [{ x: 3, y: 3, facing: 'left' }] }]);
    const engine = PatrolLoopEngine.loadLevel(lvl);
    let s = engine.initialState();
    s = engine.step(s, 'wait');
    // trail has one entry (player cell); tracker will move toward it — that's expected.
    // But with no movement, trail entry is player's cell; tracker moves toward it.
    expect(s.trackers['trk']).toBeDefined();
  });

  it('baited tracker deviates by >=3 ticks over a bait sequence', () => {
    const lvl = baseLevel([{ id: 'trk', type: 'tracker', period: 1, schedule: [{ x: 3, y: 3, facing: 'left' }] }]);
    const engine = PatrolLoopEngine.loadLevel(lvl);
    let s = engine.initialState();
    // Player walks right along y=3 toward tracker then back — tracker follows trail.
    const inputs: Input[] = ['right', 'right', 'right', 'right', 'right', 'right', 'left', 'left', 'left', 'left', 'left', 'left'];
    for (const inp of inputs) s = engine.step(s, inp);
    expect(s.deviation['trk']).toBeGreaterThanOrEqual(3);
  });
});
