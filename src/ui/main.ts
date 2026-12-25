import { PatrolLoopEngine } from '@core/index';
import type { Input, Level } from '@core/index';
import { CanvasRenderer } from './canvas-renderer';
import { TickLoop } from './tick-loop';
import { TimelineUI } from './timeline-ui';
import level1 from '../../levels/level-1.json';

const level = level1 as Level;
const app = document.querySelector<HTMLDivElement>('#app');
if (app) {
  app.innerHTML = `
    <div class="wrap">
      <h1>PatrolLoop</h1>
      <canvas id="game"></canvas>
      <p id="status">tick 0 · playing</p>
      <p class="hint">Arrow keys / WASD to move · Space to wait · fixed-timestep tick loop</p>
      <div id="timeline"></div>
    </div>`;
  const canvas = app.querySelector<HTMLCanvasElement>('#game')!;
  const status = app.querySelector<HTMLParagraphElement>('#status')!;
  const renderer = new CanvasRenderer(canvas, { cellSize: 56 });
  const loop = new TickLoop(level, renderer, {
    ticksPerSecond: 4,
    onState: (s) => { status.textContent = `tick ${s.tick} · ${s.status} · hash ${new PatrolLoopEngine(level).stateHash(s)}`; timeline?.refresh(s); },
  });
  const timeline = new TimelineUI(level, loop.getState(), app.querySelector<HTMLDivElement>('#timeline')!);
  const keyMap: Record<string, Input> = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    w: 'up', s: 'down', a: 'left', d: 'right', ' ': 'wait',
  };
  window.addEventListener('keydown', (e) => {
    const input = keyMap[e.key];
    if (!input) return;
    e.preventDefault();
    loop.queueInput(input);
  });
  loop.start();
}
