import type { GameState, Level, Vec } from './types';
import { PatrolLoopEngine } from './engine';
import { scheduleEntryAt } from './schedules';

export interface ForesightGuardRow {
  id: string;
  type: 'patrol' | 'tracker';
  /** Published schedule cell at this tick. */
  published: Vec;
  /** Actual position (trackers deviate; patrols match). */
  actual: Vec;
  match: boolean;
  deviation: number;
}

export interface ForesightReport {
  tick: number;
  guards: ForesightGuardRow[];
  /** Fraction of guards currently on their published cell (0..1). */
  accuracy: number;
  totalDeviation: number;
}

/**
 * Foresight: compare each guard's published schedule cell against its actual
 * position at the given tick. Pure — reads level + state, never mutates.
 */
export function buildForesightReport(level: Level, state: GameState, engine?: PatrolLoopEngine): ForesightReport {
  const eng = engine ?? new PatrolLoopEngine(level);
  const guards: ForesightGuardRow[] = level.guards.map(g => {
    const published = scheduleEntryAt(g, state.tick);
    const actual = eng.guardPosition(state, g.id) ?? { x: published.x, y: published.y };
    const match = actual.x === published.x && actual.y === published.y;
    return {
      id: g.id,
      type: g.type,
      published: { x: published.x, y: published.y },
      actual: { x: actual.x, y: actual.y },
      match,
      deviation: state.deviation[g.id] ?? 0,
    };
  });
  const accuracy = guards.length === 0 ? 1 : guards.filter(g => g.match).length / guards.length;
  const totalDeviation = guards.reduce((a, g) => a + g.deviation, 0);
  return { tick: state.tick, guards, accuracy, totalDeviation };
}
