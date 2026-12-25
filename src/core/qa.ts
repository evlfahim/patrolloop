import type { GameState, Input, Level, Vec } from './types';
import { PatrolLoopEngine } from './engine';
import { scheduleEntryAt } from './schedules';
import { losClear, VISION_RANGE, VISION_FOV } from './detection';

export interface QaGuardInfo {
  id: string;
  type: 'patrol' | 'tracker';
  pos: Vec;
  published: Vec;
  scheduleIndex: number;
  period: number;
  offSchedule: boolean;
  deviation: number;
}

export interface QaRay {
  guardId: string;
  from: Vec;
  to: Vec;
  clear: boolean;
  inCone: boolean;
  distance: number;
}

export interface QaReport {
  tick: number;
  status: GameState['status'];
  player: Vec;
  stateHash: string;
  guards: QaGuardInfo[];
  rays: QaRay[];
  trail: { x: number; y: number; tick: number }[];
  alert: GameState['alert'];
}

/** Pure QA report for the current committed state. */
export function buildQaReport(level: Level, state: GameState, engine?: PatrolLoopEngine): QaReport {
  const eng = engine ?? new PatrolLoopEngine(level);
  const guards: QaGuardInfo[] = level.guards.map(g => {
    const pos = eng.guardPosition(state, g.id) ?? { x: 0, y: 0 };
    const published = scheduleEntryAt(g, state.tick);
    const scheduleIndex = ((state.tick % g.period) + g.period) % g.period;
    const offSchedule = pos.x !== published.x || pos.y !== published.y;
    return {
      id: g.id,
      type: g.type,
      pos: { ...pos },
      published: { x: published.x, y: published.y },
      scheduleIndex,
      period: g.period,
      offSchedule,
      deviation: state.deviation[g.id] ?? 0,
    };
  });
  const rays: QaRay[] = guards.map((gi, i) => {
    const g = level.guards[i];
    const entry = scheduleEntryAt(g, state.tick);
    const dx = state.player.x - gi.pos.x;
    const dy = state.player.y - gi.pos.y;
    const dist = Math.max(Math.abs(dx), Math.abs(dy));
    const ang = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
    const facingAngleDeg = { right: 0, down: 90, left: 180, up: 270 }[entry.facing];
    let diff = Math.abs(ang - facingAngleDeg) % 360;
    if (diff > 180) diff = 360 - diff;
    const inCone = dist > 0 && dist <= VISION_RANGE && diff <= VISION_FOV / 2;
    return {
      guardId: gi.id,
      from: { ...gi.pos },
      to: { ...state.player },
      clear: losClear(level, gi.pos, state.player),
      inCone,
      distance: dist,
    };
  });
  return {
    tick: state.tick,
    status: state.status,
    player: { ...state.player },
    stateHash: eng.stateHash(state),
    guards,
    rays,
    trail: state.trail.map(t => ({ ...t })),
    alert: state.alert ? { ...state.alert } : null,
  };
}

export interface TraceEntry {
  tick: number;
  input: Input;
  player: Vec;
  status: GameState['status'];
  alert: GameState['alert'];
  stateHash: string;
}

/** Turn-by-turn trace log: records one entry per consumed input. */
export class TraceLog {
  private entries: TraceEntry[] = [];
  private engine: PatrolLoopEngine;

  constructor(level: Level) {
    this.engine = new PatrolLoopEngine(level);
  }

  record(state: GameState, input: Input): TraceEntry {
    const entry: TraceEntry = {
      tick: state.tick,
      input,
      player: { ...state.player },
      status: state.status,
      alert: state.alert ? { ...state.alert } : null,
      stateHash: this.engine.stateHash(state),
    };
    this.entries.push(entry);
    return entry;
  }

  get(): TraceEntry[] { return this.entries.map(e => ({ ...e, player: { ...e.player }, alert: e.alert ? { ...e.alert } : null })); }
  get length(): number { return this.entries.length; }
  clear(): void { this.entries = []; }
}
