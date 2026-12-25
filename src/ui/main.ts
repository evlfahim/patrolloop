import { PatrolLoopEngine } from '@core/index';
import type { Level } from '@core/index';

const demoLevel: Level = {
  id: 'demo',
  name: 'Demo',
  width: 8,
  height: 6,
  start: { x: 0, y: 0 },
  exit: { x: 7, y: 5 },
  walls: [{ x: 3, y: 0 }, { x: 3, y: 1 }, { x: 3, y: 2 }],
  doors: [], terminals: [], guards: [],
};

const engine = PatrolLoopEngine.loadLevel(demoLevel);
let state = engine.initialState();
const app = document.querySelector<HTMLDivElement>('#app');
if (app) {
  app.innerHTML = '<h1>PatrolLoop</h1><p>Core engine scaffold ready.</p>';
  app.addEventListener('keydown', (e) => {
    const map: Record<string, 'up' | 'down' | 'left' | 'right' | 'wait'> = {
      ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', ' ': 'wait',
    };
    const input = map[e.key];
    if (!input) return;
    e.preventDefault();
    state = engine.step(state, input);
    const p = app.querySelector('p');
    if (p) p.textContent = `tick ${state.tick} · player (${state.player.x},${state.player.y}) · ${state.status} · hash ${engine.stateHash(state)}`;
  });
}
