import { describe, it, expect } from 'vitest';
import { PlanningSession, PatrolLoopEngine, REWIND_COST } from '../src/core';
import type { Input, Level } from '../src/core';
import { readFileSync } from 'node:fs';

function loadLevel(id: string): Level {
  return JSON.parse(readFileSync(`levels/${id}.json`, 'utf8'));
}

describe('PlanningSession', () => {
  it('ghost-simulates without mutating committed state', () => {
    const level = loadLevel('level-1');
    const engine = new PatrolLoopEngine(level);
    const committed = engine.initialState();
    const hashBefore = engine.stateHash(committed);
    const session = new PlanningSession(level, committed);
    session.record('right');
    session.record('right');
    expect(session.committedState.tick).toBe(committed.tick);
    expect(session.stateHash()).toBe(hashBefore);
    expect(session.ghostState.tick).toBe(committed.tick + 2);
  });

  it('commit applies the planned input', () => {
    const level = loadLevel('level-1');
    const engine = new PatrolLoopEngine(level);
    const session = new PlanningSession(level, engine.initialState());
    const planned: Input[] = ['right', 'right', 'down'];
    for (const i of planned) session.record(i);
    const committed = session.commit();
    let expected = engine.initialState();
    for (const i of planned) expected = engine.step(expected, i);
    expect(engine.stateHash(committed)).toBe(engine.stateHash(expected));
    expect(session.plannedInput).toEqual([]);
  });

  it('rewind discards the plan and costs score', () => {
    const level = loadLevel('level-1');
    const engine = new PatrolLoopEngine(level);
    const session = new PlanningSession(level, engine.initialState());
    session.record('right');
    session.record('right');
    const before = session.stateHash();
    session.rewind();
    expect(session.plannedInput).toEqual([]);
    expect(session.rewindCount).toBe(1);
    expect(session.rewindCost).toBe(REWIND_COST);
    expect(session.stateHash()).toBe(before);
  });

  it('rewind-then-commit sequences work', () => {
    const level = loadLevel('level-1');
    const engine = new PatrolLoopEngine(level);
    const session = new PlanningSession(level, engine.initialState());
    session.record('right');
    session.rewind();
    session.record('down');
    session.record('right');
    const committed = session.commit();
    let expected = engine.initialState();
    for (const i of ['down', 'right'] as Input[]) expected = engine.step(expected, i);
    expect(engine.stateHash(committed)).toBe(engine.stateHash(expected));
    expect(session.rewindCount).toBe(1);
    expect(session.rewindCost).toBe(REWIND_COST);
  });

  it('empty rewind is a no-op', () => {
    const level = loadLevel('level-1');
    const engine = new PatrolLoopEngine(level);
    const session = new PlanningSession(level, engine.initialState());
    session.rewind();
    expect(session.rewindCount).toBe(0);
  });
});
