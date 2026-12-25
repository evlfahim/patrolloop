import type { GameState, Level } from './types';

/** One frame of renderable data: committed sim state plus interpolation progress. */
export interface RenderFrame {
  level: Level;
  state: GameState;
  /** Previous committed state (for interpolation); null on the first tick. */
  prevState: GameState | null;
  /** 0..1 interpolation progress between prevState and state. */
  alpha: number;
}

/** DOM-free renderer contract; injected into the engine host. */
export interface Renderer {
  render(frame: RenderFrame): void;
}
