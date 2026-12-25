import type { Input, Level } from './types';
import { PatrolLoopEngine } from './engine';

const INPUT_CHARS: Record<Input, string> = { up: 'u', down: 'd', left: 'l', right: 'r', wait: 'w' };
const CHAR_INPUTS: Record<string, Input> = { u: 'up', d: 'down', l: 'left', r: 'right', w: 'wait' };

export interface SeedPayload { v: 1; level: string; input: string }

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_REV: Record<string, number> = Object.fromEntries([...B64_CHARS].map((c, i) => [c, i]));

function toBase64Url(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (b0 << 16) | (b1 << 8) | b2;
    out += B64_CHARS[(n >> 18) & 63];
    out += B64_CHARS[(n >> 12) & 63];
    out += i + 1 < bytes.length ? B64_CHARS[(n >> 6) & 63] : '=';
    out += i + 2 < bytes.length ? B64_CHARS[n & 63] : '=';
  }
  return out.replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function fromBase64Url(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const padded = b64 + pad;
  const bytes: number[] = [];
  for (let i = 0; i < padded.length; i += 4) {
    const c0 = B64_REV[padded[i]];
    const c1 = B64_REV[padded[i + 1]];
    const c2 = padded[i + 2] === '=' ? 0 : B64_REV[padded[i + 2]];
    const c3 = padded[i + 3] === '=' ? 0 : B64_REV[padded[i + 3]];
    if (c0 === undefined || c1 === undefined || c2 === undefined || c3 === undefined) {
      throw new Error('Invalid seed: bad base64url');
    }
    const n = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    bytes.push((n >> 16) & 0xff);
    if (padded[i + 2] !== '=') bytes.push((n >> 8) & 0xff);
    if (padded[i + 3] !== '=') bytes.push(n & 0xff);
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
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
