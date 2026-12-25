import type { GameState, Input, Level } from '@core/index';
import { PlanningSession, REWIND_COST } from '@core/index';

export interface PlanningUIOptions {
  onCommit: (state: GameState, rewinds: number, planned: Input[]) => void;
  onRewind: (state: GameState, rewinds: number) => void;
  onExit: () => void;
}

/**
 * Planning mode surface: record a planned input string, ghost-simulate it
 * forward, then commit or rewind. Rewinds cost score (visible here).
 */
export class PlanningUI {
  private root: HTMLElement;
  private session: PlanningSession;
  private onCommit: (state: GameState, rewinds: number, planned: Input[]) => void;
  private onRewind: (state: GameState, rewinds: number) => void;
  private onExit: () => void;
  private statusEl: HTMLElement;
  private planEl: HTMLElement;
  private ghostEl: HTMLElement;

  constructor(level: Level, committed: GameState, container: HTMLElement, opts: PlanningUIOptions) {
    this.session = new PlanningSession(level, committed);
    this.onCommit = opts.onCommit;
    this.onRewind = opts.onRewind;
    this.onExit = opts.onExit;
    this.root = document.createElement('div');
    this.root.className = 'planning';
    this.root.innerHTML = `
      <div class="planning-head"><span>Planning mode</span><span class="planning-cost"></span></div>
      <div class="planning-plan"></div>
      <div class="planning-ghost"></div>
      <div class="planning-actions">
        <button class="planning-commit">Commit (Enter)</button>
        <button class="planning-rewind">Rewind (Backspace)</button>
        <button class="planning-clear">Clear</button>
        <button class="planning-exit">Exit (Esc)</button>
      </div>
      <div class="planning-hint">Arrow keys / WASD record inputs · Space = wait · Enter commits · Backspace rewinds (costs ${REWIND_COST}) · Esc exits</div>`;
    container.appendChild(this.root);
    this.statusEl = this.root.querySelector('.planning-cost')!;
    this.planEl = this.root.querySelector('.planning-plan')!;
    this.ghostEl = this.root.querySelector('.planning-ghost')!;
    this.root.querySelector('.planning-commit')!.addEventListener('click', () => this.commit());
    this.root.querySelector('.planning-rewind')!.addEventListener('click', () => this.rewind());
    this.root.querySelector('.planning-clear')!.addEventListener('click', () => this.clear());
    this.root.querySelector('.planning-exit')!.addEventListener('click', () => this.exit());
    this.render();
  }

  get session_(): PlanningSession { return this.session; }
  get rewinds(): number { return this.session.rewindCount; }
  get rewindCost(): number { return this.session.rewindCost; }
  get plannedInput(): Input[] { return this.session.plannedInput; }

  /** Record one input into the plan (ghost-simulated). */
  record(input: Input): void {
    this.session.record(input);
    this.render();
  }

  commit(): void {
    const planned = this.session.plannedInput;
    const s = this.session.commit();
    this.onCommit(s, this.session.rewindCount, planned);
    this.render();
  }

  rewind(): void {
    const s = this.session.rewind();
    this.onRewind(s, this.session.rewindCount);
    this.render();
  }

  clear(): void {
    this.session.clearPlan();
    this.render();
  }

  exit(): void {
    this.onExit();
  }

  private render(): void {
    const ghost = this.session.ghostState;
    const committed = this.session.committedState;
    this.statusEl.textContent = `rewinds ${this.session.rewindCount} · cost ${this.session.rewindCost}`;
    this.planEl.textContent = this.session.plannedInput.length
      ? `plan: ${this.session.plannedInput.join(' ')}`
      : 'plan: (empty)';
    this.ghostEl.textContent = `ghost t=${ghost.tick} (${ghost.status}) · player (${ghost.player.x},${ghost.player.y}) · committed t=${committed.tick}`;
  }

  destroy(): void { this.root.remove(); }
}
