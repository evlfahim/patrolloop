import { describe, it, expect } from 'vitest';
import { PatrolLoopEngine, buildForesightReport } from '../src/core';
import type { Level } from '../src/core';
import { readFileSync } from 'node:fs';

function loadLevel(id: string): Level {
  return JSON.parse(readFileSync(`levels/${id}.json`, 'utf8'));
}

describe('buildForesightReport', () => {
  it('reports published vs actual for every guard at tick 0', () => {
    const level = loadLevel('level-1');
    const engine = new PatrolLoopEngine(level);
    const state = engine.initialState();
    const report = buildForesightReport(level, state);
    expect(report.guards).toHaveLength(level.guards.length);
    expect(report.tick).toBe(0);
    for (const g of report.guards) {
      expect(g.published).toBeDefined();
      expect(g.actual).toBeDefined();
      expect(typeof g.match).toBe('boolean');
    }
  });

  it('accuracy is 1 when all guards match schedule (patrol-only level)', () => {
    const level = loadLevel('level-1');
    const engine = new PatrolLoopEngine(level);
    const state = engine.initialState();
    const report = buildForesightReport(level, state);
    const patrolOnly = level.guards.every(g => g.type === 'patrol');
    if (patrolOnly) expect(report.accuracy).toBe(1);
  });

  it('tracker deviation is reflected in the report', () => {
    const level = loadLevel('level-2');
    const engine = new PatrolLoopEngine(level);
    let state = engine.initialState();
    // walk right a few times to leave a trail
    for (let i = 0; i < 6; i++) state = engine.step(state, 'right');
    const report = buildForesightReport(level, state);
    const tracker = report.guards.find(g => g.type === 'tracker');
    if (tracker) {
      expect(tracker.deviation).toBeGreaterThanOrEqual(0);
      expect(report.totalDeviation).toBeGreaterThanOrEqual(tracker.deviation);
    }
  });
});
