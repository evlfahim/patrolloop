import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PatrolLoopEngine, buildQaReport, TraceLog } from '../src/core/index';
import type { Level } from '../src/core/types';

const level = JSON.parse(readFileSync(join(__dirname, '../levels/level-1.json'), 'utf8')) as Level;

describe('QA overlay core', () => {
  it('builds a report with guards, rays, trail, hash', () => {
    const engine = new PatrolLoopEngine(level);
    let state = engine.initialState();
    for (const i of ['down', 'down', 'right'] as const) state = engine.step(state, i);
    const report = buildQaReport(level, state, engine);
    expect(report.tick).toBe(3);
    expect(report.guards).toHaveLength(1);
    expect(report.guards[0].id).toBe('g1');
    expect(report.guards[0].scheduleIndex).toBe(3 % 3);
    expect(report.rays).toHaveLength(1);
    expect(report.trail.length).toBeGreaterThan(0);
    expect(report.stateHash).toBe(engine.stateHash(state));
  });

  it('trace log records one entry per input and is deterministic', () => {
    const engine = new PatrolLoopEngine(level);
    let state = engine.initialState();
    const trace = new TraceLog(level);
    for (const i of ['down', 'down', 'right', 'right'] as const) {
      state = engine.step(state, i);
      trace.record(state, i);
    }
    const entries = trace.get();
    expect(entries).toHaveLength(4);
    expect(entries[0].input).toBe('down');
    expect(entries[3].tick).toBe(4);
    expect(entries[3].stateHash).toBe(engine.stateHash(state));
  });

  it('reports off-schedule trackers', () => {
    const level2 = JSON.parse(readFileSync(join(__dirname, '../levels/level-2.json'), 'utf8')) as Level;
    const engine = new PatrolLoopEngine(level2);
    let state = engine.initialState();
    for (const i of ['down', 'down', 'down', 'down', 'down'] as const) state = engine.step(state, i);
    const report = buildQaReport(level2, state, engine);
    const tracker = report.guards.find(g => g.type === 'tracker');
    expect(tracker).toBeDefined();
    expect(tracker!.deviation).toBeGreaterThanOrEqual(0);
  });
});
