import type { Input, Level } from './types';
import { PatrolLoopEngine } from './engine';

const INPUT_CHARS: Record<Input, string> = { up: 'u', down: 'd', left: 'l', right: 'r', wait: 'w' };
const CHAR_INPUTS: Record<string, Input> = { u: 'up', d: 'down', l: 'left', r: 'right', w: 'wait' };

export interface SeedPayload { v: 1; level: string; input: string }

function toBase64Url(s: string): string {
  return Buffer.from(s, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  return Buffer.from(b64 + pad, 'base64').toString('utf8');
}

export class SeedCodec {
  /** Encode level id + input string into a compact URL-safe seed. */
  static encode(levelId: string, input: Input[]): string {
    const compact = input.map(i => INPUT_CHARS[i]).join('');
    const payload: SeedPayload = { v: 1, level: levelId, input: compact };
    return toBase64Url(JSON.stringify(payload));
  }

  /** Decode a seed; throws on malformed input. */
  static decode(seed: string): { levelId: string; input: Input[] } {
    let payload: SeedPayload;
    try {
      payload = JSON.parse(fromBase64Url(seed)) as SeedPayload;
    } catch {
      throw new Error('Invalid seed: not base64url JSON');
    }
    if (!payload || payload.v !== 1 || typeof payload.level !== 'string' || typeof payload.input !== 'string') {
      throw new Error('Invalid seed: bad payload shape');
    }
    const input: Input[] = [];
    for (const ch of payload.input) {
      const mapped = CHAR_INPUTS[ch];
      if (!mapped) throw new Error(`Invalid seed: unknown input char '${ch}'`);
      input.push(mapped);
    }
    return { levelId: payload.level, input };
  }

  /** Decode and replay against the given level; asserts the level id matches and returns final state. */
  static replay(seed: string, level: Level): { state: ReturnType<PatrolLoopEngine['initialState']>; hash: string } {
    const { levelId, input } = SeedCodec.decode(seed);
    if (levelId !== level.id) throw new Error(`Seed level '${levelId}' does not match level '${level.id}'`);
    const engine = new PatrolLoopEngine(level);
    let state = engine.initialState();
    for (const i of input) state = engine.step(state, i);
    return { state, hash: engine.stateHash(state) };
  }
}
