import { describe, it, expect } from 'vitest';
import { PatrolLoopEngine } from '../src/core/index';
import type { Level, Input } from '../src/core/index';

const level: Level = {
  id: 'test', name: 'Test', width: 5, height: 5,
  start: { x: 0, y: 0 }, exit: { x: 4, y: 4 },
  walls: [{ x: 2, y: 0 }, { x: 2, y: 1 }, { x: 2, y: 2 }],
};

const INPUTS: Input[] = ['up', 'down', 'left', 'right', 'wait'];

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('step() purity', () => {
  it('does not mutate the input state', () => {
    const engine = PatrolLoopEngine.loadLevel(level);
    const s0 = engine.initialState();
    const snapshot = JSON.stringify(s0);
    engine.step(s0, 'right');
    expect(JSON.stringify(s0)).toBe(snapshot);
  });

  it('same level + same input string yields identical state hash across 100 random inputs', () => {
    const engine = PatrolLoopEngine.loadLevel(level);
    const rand = mulberry32(42);
    for (let i = 0; i < 100; i++) {
      const len = 1 + Math.floor(rand() * 50);
      const inputs: Input[] = Array.from({ length: len }, () => INPUTS[Math.floor(rand() * INPUTS.length)]);
      const run = () => {
        let s = engine.initialState();
        for (const inp of inputs) s = engine.step(s, inp);
        return engine.stateHash(s);
      };
      expect(run()).toBe(run());
    }
  });

  it('reaches exit and reports won', () => {
    const engine = PatrolLoopEngine.loadLevel(level);
    let s = engine.initialState();
    for (const inp of ['down','down','down','down','right','right','right','right'] as Input[]) s = engine.step(s, inp);
    expect(s.status).toBe('won');
  });
});
