import type { Input, Level } from './types';
import { PatrolLoopEngine } from './engine';
import { scheduleEntryAt } from './schedules';
import { SeedCodec } from './seed';

export interface ScoreBreakdown {
  ticks: number;
  trailLength: number;
  deviation: number;
  accuracy: number; // 0..1 fraction of guard-ticks matching the published schedule
  rewinds: number;
  rewindCost: number;
  seed: string;
  won: boolean;
  score: number;
}

export const SCORE_BASE = 1000;
export const SCORE_PER_TICK = 5;
export const SCORE_PER_DEVIATION = 10;
export const SCORE_ACCURACY_BONUS = 200;
export const REWIND_SCORE_COST = 50;

/**
 * Replay the input string and compute the score breakdown.
 * Prediction accuracy = fraction of (guard, tick) pairs whose actual position
 * equals the published schedule cell (trackers deviate; patrols don't).
 */
export function computeScore(level: Level, input: Input[], rewinds = 0): ScoreBreakdown {
  const engine = new PatrolLoopEngine(level);
  let state = engine.initialState();
  let correct = 0;
  let total = 0;
  for (const i of input) {
    state = engine.step(state, i);
    for (const g of level.guards) {
      const published = scheduleEntryAt(g, state.tick);
      const actual = engine.guardPosition(state, g.id);
      total++;
      if (actual && actual.x === published.x && actual.y === published.y) correct++;
    }
  }
  const deviation = Object.values(state.deviation).reduce((a, b) => a + b, 0);
  const accuracy = total === 0 ? 1 : correct / total;
  const rewindCost = rewinds * REWIND_SCORE_COST;
  const score = Math.max(0, Math.round(
    SCORE_BASE - state.tick * SCORE_PER_TICK - deviation * SCORE_PER_DEVIATION - rewindCost + accuracy * SCORE_ACCURACY_BONUS,
  ));
  return {
    ticks: state.tick,
    trailLength: state.trail.length,
    deviation,
    accuracy,
    rewinds,
    rewindCost,
    seed: SeedCodec.encode(level.id, input),
    won: state.status === 'won',
    score,
  };
}

