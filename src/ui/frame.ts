import type { GameState, Level, Vec } from '@core/index';
import { scheduleEntryAt, interpolatedFacingAngle, visionConeCells } from '@core/index';
import { VISION_RANGE, VISION_FOV } from '@core/index';

export interface DrawOp {
  kind: 'rect' | 'circle' | 'line' | 'cone' | 'text';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}

export interface FrameSnapshot {
  tick: number;
  status: string;
  ops: DrawOp[];
}

function lerp(a: number, b: number, t: number): number { return a + (b - a) * t; }

function lerpVec(a: Vec, b: Vec, t: number): Vec {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

/**
 * Pure frame builder: converts committed sim state into a list of draw ops.
 * No DOM access — this is what the headless snapshot test asserts on.
 */
export function buildFrame(level: Level, state: GameState, prevState: GameState | null, alpha: number): FrameSnapshot {
  const ops: DrawOp[] = [];
  const t = Math.max(0, Math.min(1, alpha));

  // Background
  ops.push({ kind: 'rect', x: 0, y: 0, w: level.width, h: level.height, fill: '#0d1117' });

  // Grid
  for (let x = 0; x <= level.width; x++) ops.push({ kind: 'line', x1: x, y1: 0, x2: x, y2: level.height, stroke: '#1c2330', width: 1 });
  for (let y = 0; y <= level.height; y++) ops.push({ kind: 'line', x1: 0, y1: y, x2: level.width, y2: y, stroke: '#1c2330', width: 1 });

  // Exit
  ops.push({ kind: 'rect', x: level.exit.x, y: level.exit.y, w: 1, h: 1, fill: '#1f6f43', stroke: '#3fb950', width: 2 });

  // Terminals
  for (const term of level.terminals) ops.push({ kind: 'circle', x: term.x + 0.5, y: term.y + 0.5, r: 0.3, fill: '#d29922' });

  // Doors
  for (const d of level.doors) ops.push({ kind: 'rect', x: d.x, y: d.y, w: 1, h: 1, fill: '#6e4a1f', stroke: '#b08850', width: 1 });

  // Walls
  for (const w of level.walls) ops.push({ kind: 'rect', x: w.x, y: w.y, w: 1, h: 1, fill: '#3a4356', stroke: '#57637d', width: 1 });

  // Trail (fading by age)
  for (const e of state.trail) {
    const age = state.tick - e.tick;
    const alpha2 = Math.max(0.1, 1 - age / 10);
    ops.push({ kind: 'circle', x: e.x + 0.5, y: e.y + 0.5, r: 0.18, fill: `rgba(88,166,255,${alpha2.toFixed(2)})` });
  }

  // Player (interpolated)
  const prevPlayer = prevState ? prevState.player : state.player;
  const player = lerpVec(prevPlayer, state.player, t);
  ops.push({ kind: 'circle', x: player.x + 0.5, y: player.y + 0.5, r: 0.32, fill: '#58a6ff', stroke: '#ffffff', width: 2 });

  // Guards: cone + body
  for (const g of level.guards) {
    const isTracker = g.type === 'tracker';
    const pos = isTracker
      ? (state.trackers[g.id] ?? scheduleEntryAt(g, state.tick))
      : scheduleEntryAt(g, state.tick);
    const prevPos = isTracker
      ? (prevState?.trackers[g.id] ?? pos)
      : scheduleEntryAt(g, Math.max(0, state.tick - 1));
    const gp = lerpVec(prevPos, pos, t);
    const facingAngle = interpolatedFacingAngle(g, state.tick - 1 + t);
    const coneCells = visionConeCells({ x: Math.round(gp.x), y: Math.round(gp.y) }, facingAngle, VISION_RANGE, VISION_FOV, level);
    ops.push({ kind: 'cone', origin: { x: gp.x + 0.5, y: gp.y + 0.5 }, angle: facingAngle, range: VISION_RANGE, fov: VISION_FOV, fill: 'rgba(248,81,73,0.18)', cells: coneCells });
    ops.push({ kind: 'circle', x: gp.x + 0.5, y: gp.y + 0.5, r: 0.32, fill: isTracker ? '#f85149' : '#d29922', stroke: '#ffffff', width: 2 });
  }

  // Alert indicator
  if (state.alert) {
    ops.push({ kind: 'text', x: 0.2, y: 0.8, text: `ALERT ${state.alert.ticksLeft}`, fill: '#f85149', size: 0.5 });
  }

  return { tick: state.tick, status: state.status, ops };
}
