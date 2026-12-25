import type { Facing, GameState, Level, Vec } from '@core/index';
import { scheduleEntryAt } from '@core/index';

export interface TimelineGuardRow {
  id: string;
  type: 'patrol' | 'tracker';
  /** Published schedule cells for ticks startTick..startTick+horizon-1 */
  cells: Vec[];
  facings: Facing[];
}

export interface Timeline {
  startTick: number;
  horizon: number;
  guards: TimelineGuardRow[];
}

/**
 * Build the per-guard ribbon of future published cells.
 * Pure: reads the level + committed state, never mutates anything.
 */
export function buildTimeline(level: Level, state: GameState, horizon: number): Timeline {
  const startTick = state.tick;
  const guards: TimelineGuardRow[] = level.guards.map(g => {
    const cells: Vec[] = [];
    const facings: Facing[] = [];
    for (let i = 0; i < horizon; i++) {
      const e = scheduleEntryAt(g, startTick + i);
      cells.push({ x: e.x, y: e.y });
      facings.push(e.facing);
    }
    return { id: g.id, type: g.type, cells, facings };
  });
  return { startTick, horizon, guards };
}

export interface PreviewGuard {
  id: string;
  type: 'patrol' | 'tracker';
  pos: Vec;
  facing: Facing;
}

/**
 * Preview-only: guard positions at an absolute tick (published schedule).
 * Does not touch the committed state or the engine.
 */
export function previewGuardsAt(level: Level, tick: number): PreviewGuard[] {
  return level.guards.map(g => {
    const e = scheduleEntryAt(g, tick);
    return { id: g.id, type: g.type, pos: { x: e.x, y: e.y }, facing: e.facing };
  });
}

/**
 * Preview-only scrubber model. Holds a preview tick; never mutates the
 * committed GameState. Dragging the playhead only changes this model.
 */
export class TimelineScrubber {
  private level: Level;
  private horizon: number;
  private previewTick: number;

  constructor(level: Level, startTick: number, horizon = 24) {
    this.level = level;
    this.horizon = horizon;
    this.previewTick = startTick;
  }

  get horizonTicks(): number { return this.horizon; }
  get tick(): number { return this.previewTick; }

  /** Move the playhead. Clamped to [startTick, startTick + horizon - 1]. */
  setTick(tick: number, startTick: number): void {
    const min = startTick;
    const max = startTick + this.horizon - 1;
    this.previewTick = Math.max(min, Math.min(max, Math.round(tick)));
  }

  /** Guard positions at the preview tick (published schedule, preview-only). */
  preview(startTick: number): PreviewGuard[] {
    void startTick;
    return previewGuardsAt(this.level, this.previewTick);
  }

  /** Ribbon data for the current committed tick. */
  ribbon(state: GameState): Timeline {
    return buildTimeline(this.level, state, this.horizon);
  }
}
