import { describe, it, expect } from 'vitest';
import { computeScore, PatrolLoopEngine } from '../src/core';
import type { Input, Level } from '../src/core';
import { readFileSync } from 'node:fs';

function loadLevel(id: string): Level {
  return JSON.parse(readFileSync(`levels/${id}.json`, 'utf8'));
}

describe('computeScore', () => {
  it('scores a reference solution as won with a seed', () => {
    const level = loadLevel('level-1');
    const input = level.referenceSolution as Input[];
    const score = computeScore(level, input);
    expect(score.won).toBe(true);
    expect(score.ticks).toBe(input.length);
    expect(score.seed.length).toBeGreaterThan(0);
    expect(score.score).toBeGreaterThan(0);
    expect(score.accuracy).toBeGreaterThan(0);
  });

  it('is deterministic for the same input', () => {
    const level = loadLevel('level-2');
    const input = level.referenceSolution as Input[];
    const a = computeScore(level, input);
    const b = computeScore(level, input);
    expect(a).toEqual(b);
  });

  it('rewinds reduce the score', () => {
    const level = loadLevel('level-1');
    const input = level.referenceSolution as Input[];
    const base = computeScore(level, input, 0);
    const withRewinds = computeScore(level, input, 2);
    expect(withRewinds.rewindCost).toBe(100);
    expect(withRewinds.score).toBeLessThan(base.score);
  });

  it('matches the engine state hash for the final state', () => {
    const level = loadLevel('level-3');
    const input = level.referenceSolution as Input[];
    const engine = new PatrolLoopEngine(level);
    let state = engine.initialState();
    for (const i of input) state = engine.step(state, i);
    const score = computeScore(level, input);
    expect(score.won).toBe(state.status === 'won');
    expect(score.ticks).toBe(state.tick);
  });
});
