import type { GameState, Level } from '@core/index';
import { buildForesightReport } from '@core/index';

/**
 * Foresight overlay: per-guard published vs actual positions, with a live
 * accuracy readout. Preview-only — never mutates the committed state.
 */
export class ForesightUI {
  private root: HTMLElement;
  private level: Level;
  private headEl: HTMLElement;
  private rowsEl: HTMLElement;

  constructor(level: Level, container: HTMLElement) {
    this.level = level;
    this.root = document.createElement('div');
    this.root.className = 'foresight';
    this.root.innerHTML = `
      <div class="foresight-head"><span>Foresight</span><span class="foresight-acc"></span></div>
      <div class="foresight-rows"></div>`;
    container.appendChild(this.root);
    this.headEl = this.root.querySelector('.foresight-acc')!;
    this.rowsEl = this.root.querySelector('.foresight-rows')!;
  }

  refresh(state: GameState): void {
    const report = buildForesightReport(this.level, state);
    this.headEl.textContent = `t=${report.tick} · ${Math.round(report.accuracy * 100)}% on schedule · dev ${report.totalDeviation}`;
    this.rowsEl.innerHTML = '';
    for (const g of report.guards) {
      const row = document.createElement('div');
      row.className = `foresight-row ${g.match ? 'match' : 'off'}`;
      row.innerHTML = `<span class="foresight-id">${g.id}</span><span class="foresight-type">${g.type}</span><span class="foresight-pub">pub (${g.published.x},${g.published.y})</span><span class="foresight-act">actual (${g.actual.x},${g.actual.y})</span><span class="foresight-dev">dev ${g.deviation}</span>`;
      this.rowsEl.appendChild(row);
    }
  }

  destroy(): void { this.root.remove(); }
}
