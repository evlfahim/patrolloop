export interface Vec { x: number; y: number }

export type Facing = 'up' | 'down' | 'left' | 'right';
export type Input = 'up' | 'down' | 'left' | 'right' | 'wait';

export interface ScheduleEntry { x: number; y: number; facing: Facing }

export interface GuardSpec {
  id: string;
  type: 'patrol' | 'tracker';
  period: number;
  schedule: ScheduleEntry[];
}

export interface Level {
  id: string;
  name: string;
  width: number;
  height: number;
  start: Vec;
  exit: Vec;
  walls: Vec[];
  doors: Vec[];
  terminals: Vec[];
  guards: GuardSpec[];
  referenceSolution?: Input[];
}

export interface TrailEntry { x: number; y: number; tick: number }

export interface AlertState { guardId: string; ticksLeft: number }

export interface GameState {
  tick: number;
  player: Vec;
  status: 'playing' | 'won' | 'lost';
  trail: TrailEntry[];
  alert: AlertState | null;
  /** Actual positions of tracker guards (derived from trail); patrol guards always use schedule. */
  trackers: Record<string, Vec>;
  /** Ticks each tracker has spent off its published schedule cell. */
  deviation: Record<string, number>;
}
