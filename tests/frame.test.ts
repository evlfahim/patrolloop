import { describe, it, expect } from 'vitest';
import { PatrolLoopEngine } from '@core/index';
import type { Level } from '@core/index';
import { buildFrame } from '../src/ui/frame';

const level: Level = {
  id: 't', name: 'T', width: 5, height: 5,
  start: { x: 0, y: 0 }, exit: { x: 4, y: 4 },
  walls: [{ x: 2, y: 0 }, { x: 2, y: 1 }, { x: 2, y: 2 }],
  doors: [{ x: 2, y: 3 }], terminals: [{ x: 1, y: 4 }],
  guards: [{ id: 'g1', type: 'patrol', period: 3, schedule: [
    { x: 2, y: 3, facing: 'right' }, { x: 3, y: 3, facing: 'right' }, { x: 4, y: 3, facing: 'left' },
  ] }],
};

describe('buildFrame', () => {
  it('produces ops for walls, doors, terminals, exit, guards, cones, trail', () => {
    const engine = PatrolLoopEngine.loadLevel(level);
    let state = engine.initialState();
    state = engine.step(state, 'down');
    state = engine.step(state, 'down');
    const snap = buildFrame(level, state, null, 0.5);
    const kinds = snap.ops.map(o => o.kind);
    expect(kinds).toContain('rect');
    expect(kinds).toContain('circle');
    expect(kinds).toContain('cone');
    expect(kinds).toContain('line');
    expect(snap.tick).toBe(2);
    expect(snap.ops.filter(o => o.kind === 'cone').length).toBe(1);
    expect(snap.ops.filter(o => o.kind === 'circle').length).toBeGreaterThanOrEqual(2); // player + guard
  });

  it('is deterministic: same state → identical snapshot', () => {
    const engine = PatrolLoopEngine.loadLevel(level);
    let state = engine.initialState();
    for (const i of ['down','down','right'] as const) state = engine.step(state, i);
    const a = buildFrame(level, state, null, 0.5);
    const b = buildFrame(level, state, null, 0.5);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('interpolates player between prev and current state', () => {
    const engine = PatrolLoopEngine.loadLevel(level);
    const s0 = engine.initialState();
    const s1 = engine.step(s0, 'down');
    const snap = buildFrame(level, s1, s0, 0.5);
    const playerOp = snap.ops.find(o => o.kind === 'circle' && o.fill === '#58a6ff');
    expect(playerOp).toBeDefined();
    if (!playerOp) throw new Error('missing');
    expect(playerOp.x).toBeCloseTo(0.5, 5);
    expect(playerOp.y).toBeCloseTo(1.0, 5); // halfway between y=0.5 and y=1.5
  });
});
