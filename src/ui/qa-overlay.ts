import type { GameState, Level, Input } from '@core/index';
import { buildQaReport, TraceLog } from '@core/index';

export interface QaOverlayOptions {
  onToggle?: (visible: boolean) => void;
}

/** F1 QA overlay: tick, schedule index, guard ids, LOS rays, trail cells, state hash + trace log. */
export class QaOverlay {
  private root: HTMLElement;
  private visible = false;
  private trace: TraceLog;
  private level: Level;
  private onToggle?: (visible: boolean) => void;

  constructor(level: Level, container: HTMLElement, opts: QaOverlayOptions = {}) {
    this.level = level;
    this.trace = new TraceLog(level);
    this.onToggle = opts.onToggle;
    this.root = document.createElement('div');
    this.root.className = 'qa-overlay';
    this.root.style.display = 'none';
    container.appendChild(this.root);
  }

  toggle(): boolean {
    this.visible = !this.visible;
    this.root.style.display = this.visible ? 'block' : 'none';
    this.onToggle?.(this.visible);
    return this.visible;
  }

  get isVisible(): boolean { return this.visible; }

  record(state: GameState, input: Input): void {
    this.trace.record(state, input);
  }

  refresh(state: GameState): void {
    if (!this.visible) return;
    const report = buildQaReport(this.level, state);
    const guardRows = report.guards.map(g =>
      `<div class="qa-guard ${g.offSchedule ? 'off' : ''}"><b>${g.id}</b> [${g.type}] pos(${g.pos.x},${g.pos.y}) pub(${g.published.x},${g.published.y}) idx ${g.scheduleIndex}/${g.period} dev ${g.deviation}${g.offSchedule ? ' OFF-SCHEDULE' : ''}</div>`,
    ).join('');
    const rayRows = report.rays.map(r =>
      `<div class="qa-ray ${r.clear && r.inCone ? 'hit' : ''}">LOS ${r.guardId}: ${r.clear ? 'clear' : 'blocked'} cone ${r.inCone ? 'in' : 'out'} dist ${r.distance}</div>`,
    ).join('');
    const trailCells = report.trail.map(t => `${t.x},${t.y}@${t.tick}`).join(' ');
    const traceRows = this.trace.get().slice(-12).map(e =>
      `<div class="qa-trace">t${e.tick} ${e.input} → (${e.player.x},${e.player.y}) ${e.status} ${e.stateHash}</div>`,
    ).join('');
    this.root.innerHTML = `
      <div class="qa-head">QA · tick ${report.tick} · ${report.status} · hash ${report.stateHash}</div>
      <div class="qa-section">Guards</div>${guardRows}
      <div class="qa-section">LOS rays</div>${rayRows}
      <div class="qa-section">Trail (${report.trail.length})</div><div class="qa-trail">${trailCells || '—'}</div>
      <div class="qa-section">Alert</div><div>${report.alert ? `${report.alert.guardId} ${report.alert.ticksLeft} ticks left` : 'none'}</div>
      <div class="qa-section">Trace (last 12)</div>${traceRows || '<div class="qa-trace">—</div>'}`;
  }

  clearTrace(): void { this.trace.clear(); }
}
