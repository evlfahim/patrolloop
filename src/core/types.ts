export interface Vec { x: number; y: number }

export interface Level {
  id: string;
  name: string;
  width: number;
  height: number;
  start: Vec;
  exit: Vec;
  walls: Vec[];
}

export type Input = 'up' | 'down' | 'left' | 'right' | 'wait';

export interface GameState {
  tick: number;
  player: Vec;
  status: 'playing' | 'won' | 'lost';
}
