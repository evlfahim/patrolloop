import type { GameState, Input, Level, Vec } from './types';

const DELTAS: Record<Exclude<Input, 'wait'>, Vec> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

function sameVec(a: Vec, b: Vec): boolean { return a.x === b.x && a.y === b.y; }

export class PatrolLoopEngine {
  private readonly level: Level;

  constructor(level: Level) {
    this.level = level;
  }

  static loadLevel(level: Level): PatrolLoopEngine {
    return new PatrolLoopEngine(level);
  }

  initialState(): GameState {
    return { tick: 0, player: { ...this.level.start }, status: 'playing' };
  }

  step(state: GameState, input: Input): GameState {
    if (state.status !== 'playing') return { ...state };
    const next: GameState = { tick: state.tick + 1, player: { ...state.player }, status: 'playing' };
    if (input !== 'wait') {
      const d = DELTAS[input];
      const nx = next.player.x + d.x;
      const ny = next.player.y + d.y;
      const inBounds = nx >= 0 && ny >= 0 && nx < this.level.width && ny < this.level.height;
      const isWall = this.level.walls.some(w => w.x === nx && w.y === ny);
      if (inBounds && !isWall) {
        next.player = { x: nx, y: ny };
      }
    }
    if (sameVec(next.player, this.level.exit)) next.status = 'won';
    return next;
  }

  getState(state: GameState): GameState {
    return { tick: state.tick, player: { ...state.player }, status: state.status };
  }

  stateHash(state: GameState): string {
    const s = `${state.tick}|${state.player.x},${state.player.y}|${state.status}`;
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
  }
}
