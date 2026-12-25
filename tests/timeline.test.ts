import { describe, it, expect } from 'vitest';
import { PatrolLoopEngine } from '@core/index';
import type { Level } from '@core/index';
import { buildTimeline, previewGuardsAt, TimelineScrubber } from '@ui/timeline';
import level1 from '../levels/level-1.json';

const level = level1 as Level;

describe('timeline scrubber', () => {
  it('builds a per-guard ribbon of future cells', () => {
    const engine = PatrolLoopEngine.loadLevel(level);
    const state = engine.initialState();
    const tl = buildTimeline(level, state, 8);
    expect(tl.horizon).toBe(8);
    expect(tl.guards.length).toBe(level.guards.length);
    for (const row of tl.guards) {
      expect(row.cells.length).toBe(8);
      expect(row.facings.length).toBe(8);
    }
  });

  it('scrubbing leaves stateHash unchanged', () => {
    const engine = PatrolLoopEngine.loadLevel(level);
    let state = engine.initialState();
    state = engine.step(state, 'right');
    state = engine.step(state, 'right');
    const hashBefore = engine.stateHash(state);
    const scrubber = new TimelineScrubber(level, state.tick, 12);
    scrubber.setTick(state.tick + 5, state.tick);
    scrubber.setTick(state.tick + 100, state.tick); // clamped
    scrubber.setTick(state.tick - 10, state.tick); // clamped
    const preview = scrubber.preview(state.tick);
    expect(preview.length).toBe(level.guards.length);
    const hashAfter = engine.stateHash(state);
    expect(hashAfter).toBe(hashBefore);
  });

  it('preview guards match published schedule', () => {
    const engine = PatrolLoopEngine.loadLevel(level);
    const state = engine.initialState();
    const preview = previewGuardsAt(level, state.tick + 3);
    for (const g of preview) {
      const e = engine.guardAt(g.id, state.tick + 3)!;
      expect(g.pos).toEqual({ x: e.x, y: e.y });
      expect(g.facing).toBe(e.facing);
    }
  });

  it('clamped playhead stays within horizon', () => {
    const scrubber = new TimelineScrubber(level, 2, 10);
    scrubber.setTick(2 + 50, 2);
    expect(scrubber.tick).toBe(2 + 9);
    scrubber.setTick(0, 2);
    expect(scrubber.tick).toBe(2);
  });
});
