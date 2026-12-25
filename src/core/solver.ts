import type { GameState, Input, Level } from './types';
import { PatrolLoopEngine } from './engine';

export interface SolveResult {
  solvable: boolean;
  ticks: number;
  inputs: Input[];
  /** Number of states expanded. */
  explored: number;
  /** Minimal ticks found (0 if unsolvable). */
  minimalTicks: number;
}

const INPUTS: Input[] = ['up', 'down', 'left', 'right', 'wait'];

function keyOf(state: GameState, period: number): string {
  const trackers = Object.entries(state.trackers).map(([k, v]) => `${k}:${v.x},${v.y}`).sort().join(';');
  const dev = Object.entries(state.deviation).map(([k, v]) => `${k}:${v}`).sort().join(';');
  const trail = state.trail.map(t => `${t.x},${t.y}@${t.tick}`).join(';');
  const alert = state.alert ? `${state.alert.guardId}:${state.alert.ticksLeft}` : '-';
  return `${state.player.x},${state.player.y}|${((state.tick % period) + period) % period}|${trail}|${trackers}|${dev}|${alert}`;
}

function heuristic(level: Level, s: GameState): number {
  return Math.abs(s.player.x - level.exit.x) + Math.abs(s.player.y - level.exit.y);
}

/**
 * Headless A* over (player cell, tick mod P, trail hash, tracker positions, deviation).
 * Returns the minimal-tick input string that reaches the exit without being lost.
 */
export function solveLevel(level: Level, maxIterations = 20000): SolveResult {
  const engine = PatrolLoopEngine.loadLevel(level);
  const period = level.guards.reduce((acc, g) => acc * g.period, 1) || 1;
  const start = engine.initialState();
  const startKey = keyOf(start, period);

  interface Node { state: GameState; g: number; f: number; inputs: Input[] }
  const open: Node[] = [{ state: start, g: 0, f: heuristic(level, start), inputs: [] }];
  const best = new Map<string, number>([[startKey, 0]]);
  let explored = 0;

  while (open.length > 0) {
    // Pop lowest f (linear scan; fine for small levels).
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const node = open.splice(bi, 1)[0];
    explored++;
    if (explored > maxIterations) break;
    if (node.state.status === 'won') {
      return { solvable: true, ticks: node.g, inputs: node.inputs, explored, minimalTicks: node.g };
    }
    if (node.state.status === 'lost') continue;
    const key = keyOf(node.state, period);
    if ((best.get(key) ?? Infinity) < node.g) continue;

    for (const input of INPUTS) {
      const next = engine.step(node.state, input);
      if (next.status === 'lost') continue;
      const ng = node.g + 1;
      const nKey = keyOf(next, period);
      if ((best.get(nKey) ?? Infinity) <= ng) continue;
      best.set(nKey, ng);
      open.push({ state: next, g: ng, f: ng + heuristic(level, next), inputs: [...node.inputs, input] });
    }
  }
  return { solvable: false, ticks: 0, inputs: [], explored, minimalTicks: 0 };
}
