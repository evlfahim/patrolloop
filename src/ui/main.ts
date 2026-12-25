import { PatrolLoopEngine, computeScore } from '@core/index';
import type { Input, Level } from '@core/index';
import { CanvasRenderer } from './canvas-renderer';
import { TickLoop } from './tick-loop';
import { TimelineUI } from './timeline-ui';
import { WinScreen } from './win-screen';
import { LevelSelect } from './level-select';
import { QaOverlay } from './qa-overlay';
import level1 from '../../levels/level-1.json';
import level2 from '../../levels/level-2.json';
import level3 from '../../levels/level-3.json';

const levels = [level1, level2, level3] as Level[];
const app = document.querySelector<HTMLDivElement>('#app');
let currentLoop: TickLoop | null = null;
let currentInputHistory: Input[] = [];
let qaOverlay: QaOverlay | null = null;
const keyMap: Record<string, Input> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right', ' ': 'wait',
};
window.addEventListener('keydown', (e) => {
  if (e.key === 'F1') { e.preventDefault(); qaOverlay?.toggle(); return; }
  const input = keyMap[e.key];
  if (!input || !currentLoop) return;
  const state = currentLoop.getState();
  if (state.status !== 'playing') return;
  e.preventDefault();
  currentLoop.queueInput(input);
});

function mountGame(level: Level): void {
  if (currentLoop) { currentLoop.stop(); currentLoop = null; }
  app!.innerHTML = `
    <div class="wrap">
      <h1>PatrolLoop</h1>
      <canvas id="game"></canvas>
      <p id="status">tick 0 · playing</p>
      <p class="hint">Arrow keys / WASD to move · Space to wait · fixed-timestep tick loop</p>
      <div id="timeline"></div>
      <div id="overlay"></div>
      <div id="qa"></div>
    </div>`;
  const canvas = app!.querySelector<HTMLCanvasElement>('#game')!;
  const status = app!.querySelector<HTMLParagraphElement>('#status')!;
  const overlay = app!.querySelector<HTMLDivElement>('#overlay')!;
  const renderer = new CanvasRenderer(canvas, { cellSize: 56 });
  currentInputHistory = [];
  let winScreen: WinScreen | null = null;
  const loop = new TickLoop(level, renderer, {
    ticksPerSecond: 4,
    onInput: (i) => { currentInputHistory.push(i); qaOverlay?.record(loop.getState(), i); },
    onState: (s) => {
      status.textContent = `tick ${s.tick} · ${s.status} · hash ${new PatrolLoopEngine(level).stateHash(s)}`;
      timeline?.refresh(s);
      qaOverlay?.refresh(s);
      if (s.status !== 'playing' && !winScreen) {
        const score = computeScore(level, currentInputHistory);
        winScreen = new WinScreen(overlay, score, {
          onRestart: () => mountGame(level),
          onLevelSelect: () => mountLevelSelect(),
        });
      }
    },
  });
  const timeline = new TimelineUI(level, loop.getState(), app!.querySelector<HTMLDivElement>('#timeline')!);
  qaOverlay = new QaOverlay(level, app!.querySelector<HTMLDivElement>('#qa')!);
  currentLoop = loop;
  loop.start();
}

function mountLevelSelect(): void {
  if (currentLoop) { currentLoop.stop(); currentLoop = null; }
  qaOverlay = null;
  app!.innerHTML = '';
  new LevelSelect(app!, levels, { onPick: (level) => mountGame(level) });
}

if (app) mountLevelSelect();
