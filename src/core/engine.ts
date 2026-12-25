import type { GameState, Input, Level, Vec, Facing, ScheduleEntry } from './types';

const DELTAS: Record<Exclude<Input, 'wait'>, Vec> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const FACING_DELTAS: Record<Facing, Vec> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

function sameVec(a: Vec, b: Vec): boolean { return a.x === b.x && a.y === b.y; }

function hashString(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export class PatrolLoopEngine {
  private readonly level: Level;

  constructor(level: Level) {
    this.level = level;
  }

  static loadLevel(level: Level): PatrolLoopEngine {
    return new PatrolLoopEngine(level);
  }

  initialState(): GameState {
    return { tick: 0, player: { ...this.level.start }, status: 'playing', trail: [], alert: null };
  }

  /** Published guard position/facing at a given tick (pure schedule lookup). */
  guardAt(guardId: string, tick: number): ScheduleEntry | null {
    const g = this.level.guards.find(g => g.id === guardId);
    if (!g) return null;
    const idx = ((tick % g.period) + g.period) % g.period;
    return g.schedule[idx % g.schedule.length];
  }

  guardsAt(tick: number): { id: string; type: string; entry: ScheduleEntry }[] {
    return this.level.guards.map(g => ({ id: g.id, type: g.type, entry: this.guardAt(g.id, tick)! }));
  }

  step(state: GameState, input: Input): GameState {
    if (state.status !== 'playing') return { ...state, player: { ...state.player }, trail: [...state.trail] };
    // Fixed system order: player → guards → vision → noise → trail
    let next = this.stagePlayer(state, input);
    next = this.stageGuards(next);
    next = this.stageVision(next);
    next = this.stageNoise(next);
    next = this.stageTrail(next);
    if (sameVec(next.player, this.level.exit)) next.status = 'won';
    return next;
  }

  private stagePlayer(state: GameState, input: Input): GameState {
    const next: GameState = { ...state, tick: state.tick + 1, player: { ...state.player }, trail: [...state.trail] };
    if (input !== 'wait') {
      const d = DELTAS[input];
      const nx = next.player.x + d.x;
      const ny = next.player.y + d.y;
      const inBounds = nx >= 0 && ny >= 0 && nx < this.level.width && ny < this.level.height;
      const isWall = this.level.walls.some(w => w.x === nx && w.y === ny);
      if (inBounds && !isWall) next.player = { x: nx, y: ny };
    }
    return next;
  }

  private stageGuards(state: GameState): GameState {
    // Guards are derived from the published schedule; nothing stored.
    return state;
  }

  private stageVision(state: GameState): GameState {
    // Vision/detection rules wired in step 5.
    return state;
  }

  private stageNoise(state: GameState): GameState {
    // Noise radius rules wired in step 5.
    return state;
  }

  private stageTrail(state: GameState): GameState {
    // Trail ring wired in step 6.
    return state;
  }

  getState(state: GameState): GameState {
    return { tick: state.tick, player: { ...state.player }, status: state.status, trail: state.trail.map(t => ({ ...t })), alert: state.alert ? { ...state.alert } : null };
  }

  stateHash(state: GameState): string {
    const trail = state.trail.map(t => `${t.x},${t.y}@${t.tick}`).join(';');
    const alert = state.alert ? `${state.alert.guardId}:${state.alert.ticksLeft}` : '-';
    const s = `${state.tick}|${state.player.x},${state.player.y}|${state.status}|${trail}|${alert}`;
    return hashString(s);
  }
}

export { FACING_DELTAS };
