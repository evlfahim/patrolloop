import { describe, it, expect } from 'vitest';
import { PatrolLoopEngine, losClear } from '../src/core/index';
import type { Level, Input } from '../src/core/index';

function baseLevel(guards: Level['guards']): Level {
  return {
    id: 't', name: 'T', width: 7, height: 7,
    start: { x: 0, y: 3 }, exit: { x: 6, y: 6 },
    walls: [], doors: [], terminals: [], guards,
  };
}

describe('Bresenham LOS', () => {
  it('clear line with no walls', () => {
    const lvl = baseLevel([]);
    expect(losClear(lvl, { x: 0, y: 0 }, { x: 5, y: 5 })).toBe(true);
  });
  it('blocked by wall strictly between', () => {
    const lvl = baseLevel([]);
    lvl.walls = [{ x: 2, y: 2 }];
    expect(losClear(lvl, { x: 0, y: 0 }, { x: 4, y: 4 })).toBe(false);
  });
  it('wall at endpoint does not block', () => {
    const lvl = baseLevel([]);
    lvl.walls = [{ x: 4, y: 4 }];
    expect(losClear(lvl, { x: 0, y: 0 }, { x: 4, y: 4 })).toBe(true);
  });
});

describe('vision detection', () => {
  it('guard facing player with LOS raises alert', () => {
    const lvl = baseLevel([{ id: 'g', type: 'patrol', period: 1, schedule: [{ x: 3, y: 3, facing: 'left' }] }]);
    const engine = PatrolLoopEngine.loadLevel(lvl);
    let s = engine.initialState();
    s = engine.step(s, 'wait'); // tick 1, player still at 0,3; guard at 3,3 facing left
    expect(s.alert).not.toBeNull();
    expect(s.alert!.guardId).toBe('g');
    expect(s.alert!.ticksLeft).toBe(3);
  });
  it('guard facing away does not detect', () => {
    const lvl = baseLevel([{ id: 'g', type: 'patrol', period: 1, schedule: [{ x: 3, y: 3, facing: 'right' }] }]);
    const engine = PatrolLoopEngine.loadLevel(lvl);
    let s = engine.initialState();
    s = engine.step(s, 'wait');
    expect(s.alert).toBeNull();
  });
  it('wall blocks vision', () => {
    const lvl = baseLevel([{ id: 'g', type: 'patrol', period: 1, schedule: [{ x: 3, y: 3, facing: 'left' }] }]);
    lvl.walls = [{ x: 1, y: 3 }];
    const engine = PatrolLoopEngine.loadLevel(lvl);
    let s = engine.initialState();
    s = engine.step(s, 'wait');
    expect(s.alert).toBeNull();
  });
});

describe('noise detection', () => {
  it('moving player within radius raises alert', () => {
    const lvl = baseLevel([{ id: 'g', type: 'patrol', period: 1, schedule: [{ x: 2, y: 3, facing: 'right' }] }]);
    const engine = PatrolLoopEngine.loadLevel(lvl);
    let s = engine.initialState();
    s = engine.step(s, 'right'); // player 1,3; guard at 2,3 facing right (not toward player)
    expect(s.alert).not.toBeNull();
  });
  it('waiting player does not raise noise alert', () => {
    const lvl = baseLevel([{ id: 'g', type: 'patrol', period: 1, schedule: [{ x: 2, y: 3, facing: 'right' }] }]);
    const engine = PatrolLoopEngine.loadLevel(lvl);
    let s = engine.initialState();
    s = engine.step(s, 'wait');
    expect(s.alert).toBeNull();
  });
});

describe('alert countdown', () => {
  it('alert decrements each tick and loses after ALERT_TICKS', () => {
    const lvl = baseLevel([{ id: 'g', type: 'patrol', period: 1, schedule: [{ x: 3, y: 3, facing: 'left' }] }]);
    const engine = PatrolLoopEngine.loadLevel(lvl);
    let s = engine.initialState();
    s = engine.step(s, 'wait'); // alert raised, ticksLeft 3
    expect(s.alert!.ticksLeft).toBe(3);
    s = engine.step(s, 'wait'); // vision still detects -> re-raise
    expect(s.alert!.ticksLeft).toBe(3);
  });
  it('alert expires to lost when no detection', () => {
    // tick 1: facing left (detect); ticks 2+: facing right (no detect)
    const lvl = baseLevel([{ id: 'g', type: 'patrol', period: 5, schedule: [{ x: 3, y: 3, facing: 'right' }, { x: 3, y: 3, facing: 'left' }, { x: 3, y: 3, facing: 'right' }, { x: 3, y: 3, facing: 'right' }, { x: 3, y: 3, facing: 'right' }] }]);
    const engine = PatrolLoopEngine.loadLevel(lvl);
    let s = engine.initialState();
    s = engine.step(s, 'wait'); // tick 1: alert raised, ticksLeft 3
    expect(s.alert!.ticksLeft).toBe(3);
    s = engine.step(s, 'wait'); // tick 2: no detection, ticksLeft 2
    expect(s.alert!.ticksLeft).toBe(2);
    s = engine.step(s, 'wait'); // tick 3: ticksLeft 1
    expect(s.alert!.ticksLeft).toBe(1);
    s = engine.step(s, 'wait'); // tick 4: expires -> lost
    expect(s.status).toBe('lost');
    expect(s.alert).toBeNull();
  });
});
