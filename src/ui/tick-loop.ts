import type { GameState, Input, Level } from '@core/index';
import { PatrolLoopEngine } from '@core/index';
import type { Renderer } from '@core/renderer';

export interface TickLoopOptions {
  /** Ticks per second. Fixed timestep; visuals interpolate between ticks. */
  ticksPerSecond?: number;
  onState?: (state: GameState) => void;
  /** Called with the input actually consumed on each tick. */
  onInput?: (input: Input) => void;
}

/**
 * Fixed-timestep loop: the sim advances exactly one tick per interval;
 * rendering interpolates between committed states. Visuals never mutate the sim.
 */
export class TickLoop {
  private engine: PatrolLoopEngine;
  private level: Level;
  private renderer: Renderer;
  private state: GameState;
  private prevState: GameState | null = null;
  private ticksPerSecond: number;
  private onState?: (state: GameState) => void;
  private onInput?: (input: Input) => void;
  private rafId: number | null = null;
  private lastTime = 0;
  private accumulator = 0;
  private running = false;
  private pendingInput: Input | null = null;

  constructor(level: Level, renderer: Renderer, opts: TickLoopOptions = {}) {
    this.level = level;
    this.engine = PatrolLoopEngine.loadLevel(level);
    this.renderer = renderer;
    this.state = this.engine.initialState();
    this.ticksPerSecond = opts.ticksPerSecond ?? 4;
    this.onState = opts.onState;
    this.onInput = opts.onInput;
  }

  getState(): GameState { return this.engine.getState(this.state); }

  /** Queue an input; it is consumed on the next tick boundary. */
  queueInput(input: Input): void { this.pendingInput = input; }

  /** Advance exactly one tick (used by tests and the loop). */
  advance(input: Input = 'wait'): GameState {
    this.prevState = this.state;
    this.state = this.engine.step(this.state, input);
    this.onInput?.(input);
    this.onState?.(this.getState());
    return this.getState();
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.accumulator = 0;
    const frame = (now: number) => {
      if (!this.running) return;
      const dt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      this.accumulator += dt;
      const interval = 1 / this.ticksPerSecond;
      while (this.accumulator >= interval) {
        const input = this.pendingInput ?? 'wait';
        this.pendingInput = null;
        this.advance(input);
        this.accumulator -= interval;
        if (this.state.status !== 'playing') break;
      }
      const alpha = Math.min(1, this.accumulator / interval);
      this.renderer.render({ level: this.level, state: this.state, prevState: this.prevState, alpha });
      this.rafId = requestAnimationFrame(frame);
    };
    this.rafId = requestAnimationFrame(frame);
  }

  pause(): void {
    this.running = false;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }

  resume(): void {
    if (this.running || this.state.status !== 'playing') return;
    this.start();
  }

  /** Replace the committed state (e.g. after a planning-mode commit). */
  setState(state: GameState): void {
    this.state = this.engine.getState(state);
    this.prevState = null;
  }

  stop(): void {
    this.running = false;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }
}
