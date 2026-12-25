import type { GameState, Level } from '@core/index';
import { PatrolLoopEngine } from '@core/index';
import { TimelineScrubber } from './timeline';

export interface TimelineUIOptions {
  horizon?: number;
  onPreview?: (tick: number, guards: { id: string; pos: { x: number; y: number } }[]) => void;
}

/**
 * DOM timeline scrubber: per-guard ribbon of future cells + draggable playhead.
 * Preview-only: never mutates the committed GameState.
 */
export class TimelineUI {
  private scrubber: TimelineScrubber;
  private root: HTMLElement;
  private slider: HTMLInputElement;
  private ribbon: HTMLElement;
  private previewLabel: HTMLElement;
  private onPreview?: (tick: number, guards: { id: string; pos: { x: number; y: number } }[]) => void;
  private committedState: GameState;
  private level: Level;

  constructor(level: Level, state: GameState, container: HTMLElement, opts: TimelineUIOptions = {}) {
    this.committedState = state;
    this.level = level;
    this.scrubber = new TimelineScrubber(level, state.tick, opts.horizon ?? 24);
    this.onPreview = opts.onPreview;
    this.root = document.createElement('div');
    this.root.className = 'timeline';
    this.root.innerHTML = `
      <div class="timeline-head"><span>Timeline preview</span><span class="timeline-tick"></span></div>
      <input type="range" class="timeline-slider" min="0" max="${this.scrubber.horizonTicks - 1}" value="0" step="1">
      <div class="timeline-ribbon"></div>
      <div class="timeline-preview"></div>`;
    container.appendChild(this.root);
    this.slider = this.root.querySelector('.timeline-slider')!;
    this.ribbon = this.root.querySelector('.timeline-ribbon')!;
    this.previewLabel = this.root.querySelector('.timeline-preview')!;
    this.slider.addEventListener('input', () => {
      const tick = this.committedState.tick + Number(this.slider.value);
      this.scrubber.setTick(tick, this.committedState.tick);
      this.render();
    });
    this.render();
  }

  refresh(state: GameState): void {
    this.committedState = state;
    this.scrubber = new TimelineScrubber(this.level, state.tick, this.scrubber.horizonTicks);
    this.slider.value = '0';
    this.render();
  }

  private render(): void {
    const state = this.committedState;
    const ribbon = this.scrubber.ribbon(state);
    const tick = this.scrubber.tick;
    this.root.querySelector('.timeline-tick')!.textContent = `t+${tick - state.tick}`;
    this.ribbon.innerHTML = '';
    for (const row of ribbon.guards) {
      const rowEl = document.createElement('div');
      rowEl.className = 'timeline-row';
      const label = document.createElement('span');
      label.className = 'timeline-label';
      label.textContent = row.id;
      rowEl.appendChild(label);
      const cells = document.createElement('div');
      cells.className = 'timeline-cells';
      row.cells.forEach((c, i) => {
        const cell = document.createElement('span');
        cell.className = 'timeline-cell';
        const absTick = state.tick + i;
        if (absTick === tick) cell.classList.add('playhead');
        cell.title = `t+${i}: (${c.x},${c.y}) ${row.facings[i]}`;
        cell.textContent = `${c.x},${c.y}`;
        cells.appendChild(cell);
      });
      rowEl.appendChild(cells);
      this.ribbon.appendChild(rowEl);
    }
    const preview = this.scrubber.preview(state.tick);
    this.previewLabel.textContent = `preview t=${tick}: ` + preview.map(g => `${g.id}@(${g.pos.x},${g.pos.y})`).join(' · ');
    this.onPreview?.(tick, preview.map(g => ({ id: g.id, pos: g.pos })));
  }
}

export function stateHashOf(level: Level, state: GameState): string {
  return new PatrolLoopEngine(level).stateHash(state);
}
