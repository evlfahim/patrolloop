import type { Level } from '@core/index';

export interface LevelSelectOptions {
  onPick: (level: Level) => void;
}

/** DOM level select screen listing available levels. */
export class LevelSelect {
  private root: HTMLElement;

  constructor(container: HTMLElement, levels: Level[], opts: LevelSelectOptions) {
    this.root = document.createElement('div');
    this.root.className = 'level-select';
    this.root.innerHTML = `<h2>Select level</h2>`;
    const list = document.createElement('div');
    list.className = 'level-list';
    for (const level of levels) {
      const btn = document.createElement('button');
      btn.className = 'level-btn';
      btn.innerHTML = `<span class="level-name">${level.name}</span><span class="level-id">${level.id}</span>`;
      btn.addEventListener('click', () => opts.onPick(level));
      list.appendChild(btn);
    }
    this.root.appendChild(list);
    container.appendChild(this.root);
  }

  destroy(): void { this.root.remove(); }
}
