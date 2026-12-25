import type { GameState, Input, Level } from './types';
import { PatrolLoopEngine } from './engine';

export const REWIND_COST = 50;

/**
 * Planning mode: record a planned input string, ghost-simulate it forward
 * from the committed state, then commit or rewind. Rewinds cost score.
 */
export class PlanningSession {
  private committed: GameState;
  private planned: Input[] = [];
  private ghost: GameState;
  private engine: PatrolLoopEngine;
  private rewinds = 0;

  constructor(level: Level, committed: GameState) {
    this.engine = new PatrolLoopEngine(level);
    this.committed = this.engine.getState(committed);
    this.ghost = this.engine.getState(committed);
  }

  get plannedInput(): Input[] { return [...this.planned]; }
  get rewindCount(): number { return this.rewinds; }
  get rewindCost(): number { return this.rewinds * REWIND_COST; }
  get committedState(): GameState { return this.engine.getState(this.committed); }
  get ghostState(): GameState { return this.engine.getState(this.ghost); }

  record(input: Input): GameState {
    if (this.ghost.status !== 'playing') return this.ghostState;
    this.planned.push(input);
    this.ghost = this.engine.step(this.ghost, input);
    return this.ghostState;
  }

  clearPlan(): void {
    this.planned = [];
    this.ghost = this.engine.getState(this.committed);
  }

  /** Discard the plan; costs score. Returns committed state (unchanged). */
  rewind(): GameState {
    if (this.planned.length === 0) return this.committedState;
    this.rewinds++;
    this.clearPlan();
    return this.committedState;
  }

  /** Apply the planned input to the committed state. Returns committed state. */
  commit(): GameState {
    if (this.planned.length === 0) return this.committedState;
    let s = this.committed;
    for (const i of this.planned) s = this.engine.step(s, i);
    this.committed = this.engine.getState(s);
    this.planned = [];
    this.ghost = this.engine.getState(this.committed);
    return this.committedState;
  }

  stateHash(): string { return this.engine.stateHash(this.committed); }
}
