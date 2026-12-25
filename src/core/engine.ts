import type { GameState, Input, Level, Vec, Facing, ScheduleEntry } from './types';
import { scheduleEntryAt } from './schedules';
import { ALERT_TICKS, losClear, VISION_RANGE, VISION_FOV, NOISE_RADIUS } from './detection';
import { addTrailEntry, bfsNextStep, freshestTrailEntry, TRAIL_CAPACITY, TRAIL_DECAY_TICKS } from './trail';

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
    const trackers: Record<string, Vec> = {};
    const deviation: Record<string, number> = {};
    for (const g of this.level.guards) {
      if (g.type === 'tracker') {
        const e = scheduleEntryAt(g, 0);
        trackers[g.id] = { x: e.x, y: e.y };
        deviation[g.id] = 0;
      }
    }
    return { tick: 0, player: { ...this.level.start }, status: 'playing', trail: [], alert: null, trackers, deviation };
  }

  /** Published guard position/facing at a given tick (pure schedule lookup). */
  guardAt(guardId: string, tick: number): ScheduleEntry | null {
    const g = this.level.guards.find(g => g.id === guardId);
    if (!g) return null;
    return scheduleEntryAt(g, tick);
  }

  guardsAt(tick: number): { id: string; type: string; entry: ScheduleEntry }[] {
    return this.level.guards.map(g => ({ id: g.id, type: g.type, entry: this.guardAt(g.id, tick)! }));
  }

  /** Effective guard position at the current tick: trackers use actual position, patrols use schedule. */
  guardPosition(state: GameState, guardId: string): Vec | null {
    const g = this.level.guards.find(g => g.id === guardId);
    if (!g) return null;
    if (g.type === 'tracker') return state.trackers[guardId] ?? null;
    const e = scheduleEntryAt(g, state.tick);
    return { x: e.x, y: e.y };
  }

  step(state: GameState, input: Input): GameState {
    if (state.status !== 'playing') return { ...state, player: { ...state.player }, trail: [...state.trail], trackers: { ...state.trackers }, deviation: { ...state.deviation } };
    // Fixed system order: player → guards → vision → noise → trail
    const { state: afterPlayer, moved } = this.stagePlayer(state, input);
    let next = this.stageGuards(afterPlayer);
    next = this.stageVision(next, moved);
    next = this.stageNoise(next, moved);
    next = this.stageTrail(next);
    if (sameVec(next.player, this.level.exit)) next.status = 'won';
    return next;
  }

  private stagePlayer(state: GameState, input: Input): { state: GameState; moved: boolean } {
    const next: GameState = { ...state, tick: state.tick + 1, player: { ...state.player }, trail: [...state.trail], trackers: { ...state.trackers }, deviation: { ...state.deviation } };
    let moved = false;
    if (input !== 'wait') {
      const d = DELTAS[input];
      const nx = next.player.x + d.x;
      const ny = next.player.y + d.y;
      const inBounds = nx >= 0 && ny >= 0 && nx < this.level.width && ny < this.level.height;
      const isWall = this.level.walls.some(w => w.x === nx && w.y === ny);
      if (inBounds && !isWall) { next.player = { x: nx, y: ny }; moved = true; }
    }
    return { state: next, moved };
  }

  private stageGuards(state: GameState): GameState {
    // Tracker guards BFS-follow the freshest trail entry; patrol guards stay on schedule.
    const next: GameState = { ...state, trackers: { ...state.trackers }, deviation: { ...state.deviation } };
    const fresh = freshestTrailEntry(state.trail);
    for (const g of this.level.guards) {
      if (g.type !== 'tracker') continue;
      const cur = state.trackers[g.id] ?? scheduleEntryAt(g, state.tick);
      let nextPos = cur;
      if (fresh) {
        const step = bfsNextStep(this.level, cur, { x: fresh.x, y: fresh.y });
        if (step) nextPos = step;
      }
      next.trackers[g.id] = nextPos;
      const published = scheduleEntryAt(g, state.tick);
      if (nextPos.x !== published.x || nextPos.y !== published.y) {
        next.deviation[g.id] = (state.deviation[g.id] ?? 0) + 1;
      }
    }
    return next;
  }

  private stageVision(state: GameState, _moved: boolean): GameState {
    for (const g of this.level.guards) {
      const pos = this.guardPosition(state, g.id);
      if (!pos) continue;
      if (visionDetectsAt(this.level, g, state.tick, pos, state.player)) {
        return this.raiseAlert(state, g.id);
      }
    }
    return this.tickAlert(state);
  }

  private stageNoise(state: GameState, moved: boolean): GameState {
    if (moved) {
      for (const g of this.level.guards) {
        const pos = this.guardPosition(state, g.id);
        if (!pos) continue;
        if (noiseDetectsAt(this.level, g, state.tick, pos, state.player, moved)) {
          return this.raiseAlert(state, g.id);
        }
      }
    }
    return state;
  }

  private raiseAlert(state: GameState, guardId: string): GameState {
    return { ...state, alert: { guardId, ticksLeft: ALERT_TICKS } };
  }

  private tickAlert(state: GameState): GameState {
    if (!state.alert) return state;
    const ticksLeft = state.alert.ticksLeft - 1;
    if (ticksLeft <= 0) return { ...state, alert: null, status: 'lost' };
    return { ...state, alert: { ...state.alert, ticksLeft } };
  }

  private stageTrail(state: GameState): GameState {
    const trail = addTrailEntry(state.trail, state.player, state.tick, TRAIL_CAPACITY, TRAIL_DECAY_TICKS);
    return { ...state, trail };
  }

  getState(state: GameState): GameState {
    return {
      tick: state.tick,
      player: { ...state.player },
      status: state.status,
      trail: state.trail.map(t => ({ ...t })),
      alert: state.alert ? { ...state.alert } : null,
      trackers: Object.fromEntries(Object.entries(state.trackers).map(([k, v]) => [k, { ...v }])),
      deviation: { ...state.deviation },
    };
  }

  stateHash(state: GameState): string {
    const trail = state.trail.map(t => `${t.x},${t.y}@${t.tick}`).join(';');
    const alert = state.alert ? `${state.alert.guardId}:${state.alert.ticksLeft}` : '-';
    const trackers = Object.entries(state.trackers).map(([k, v]) => `${k}:${v.x},${v.y}`).sort().join(';');
    const dev = Object.entries(state.deviation).map(([k, v]) => `${k}:${v}`).sort().join(';');
    const s = `${state.tick}|${state.player.x},${state.player.y}|${state.status}|${trail}|${alert}|${trackers}|${dev}`;
    return hashString(s);
  }
}

/** Vision detection using an explicit guard position (tracker-aware). */
function visionDetectsAt(level: Level, guard: { id: string; type: string; period: number; schedule: ScheduleEntry[] }, tick: number, pos: Vec, player: Vec): boolean {
  const entry = scheduleEntryAt(guard as never, tick);
  const facing = entry.facing;
  const dx = player.x - pos.x;
  const dy = player.y - pos.y;
  const dist = Math.max(Math.abs(dx), Math.abs(dy));
  if (dist === 0 || dist > VISION_RANGE) return false;
  const ang = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
  const facingAngleDeg = { right: 0, down: 90, left: 180, up: 270 }[facing];
  let diff = Math.abs(ang - facingAngleDeg) % 360;
  if (diff > 180) diff = 360 - diff;
  if (diff > VISION_FOV / 2) return false;
  return losClear(level, pos, player);
}

function noiseDetectsAt(_level: Level, _guard: unknown, _tick: number, pos: Vec, player: Vec, moved: boolean): boolean {
  if (!moved) return false;
  const dx = player.x - pos.x;
  const dy = player.y - pos.y;
  return Math.max(Math.abs(dx), Math.abs(dy)) <= NOISE_RADIUS;
}

export { FACING_DELTAS };
