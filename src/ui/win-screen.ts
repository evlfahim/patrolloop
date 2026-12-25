import type { ScoreBreakdown } from '@core/index';

export interface WinScreenOptions {
  onRestart: () => void;
  onLevelSelect: () => void;
}

/** DOM win screen: seed, ticks, trail length, bait deviation, prediction accuracy, copy-seed button. */
export class WinScreen {
  private root: HTMLElement;

  constructor(container: HTMLElement, score: ScoreBreakdown, opts: WinScreenOptions) {
    this.root = document.createElement('div');
    this.root.className = 'win-screen';
    const pct = (n: number) => `${Math.round(n * 100)}%`;
    this.root.innerHTML = `
      <h2>${score.won ? 'Level Complete' : 'Run Over'}</h2>
      <div class="win-score">${score.score}</div>
      <ul class="win-stats">
        <li>Ticks: <b>${score.ticks}</b></li>
        <li>Trail length: <b>${score.trailLength}</b></li>
        <li>Bait deviation: <b>${score.deviation}</b></li>
        <li>Prediction accuracy: <b>${pct(score.accuracy)}</b></li>
        <li>Rewinds: <b>${score.rewinds}</b> (−${score.rewindCost})</li>
      </ul>
      <div class="win-seed">
        <code>${score.seed}</code>
        <button class="win-copy">Copy seed</button>
      </div>
      <div class="win-actions">
        <button class="win-restart">Replay</button>
        <button class="win-levels">Level select</button>
      </div>`;
    container.appendChild(this.root);
    const copyBtn = this.root.querySelector<HTMLButtonElement>('.win-copy')!;
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(score.seed);
        copyBtn.textContent = 'Copied!';
      } catch {
        copyBtn.textContent = 'Copy failed';
      }
    });
    this.root.querySelector<HTMLButtonElement>('.win-restart')!.addEventListener('click', opts.onRestart);
    this.root.querySelector<HTMLButtonElement>('.win-levels')!.addEventListener('click', opts.onLevelSelect);
  }

  destroy(): void { this.root.remove(); }
}
