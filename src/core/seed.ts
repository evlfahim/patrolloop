import type { Input, Level } from './types';
import { PatrolLoopEngine } from './engine';

const INPUT_CHARS: Record<Input, string> = { up: 'u', down: 'd', left: 'l', right: 'r', wait: 'w' };
const CHAR_INPUTS: Record<string, Input> = { u: 'up', d: 'down', l: 'left', r: 'right', w: 'wait' };

export interface SeedPayload { v: 2; level: string; input: string; hash: string }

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
  /** Encode level + input string into a compact URL-safe seed. The payload embeds the expected final state hash. */
  static encode(level: Level, input: Input[]): string {
    const compact = input.map(i => INPUT_CHARS[i]).join('');
    const engine = new PatrolLoopEngine(level);
    let state = engine.initialState();
    for (const i of input) state = engine.step(state, i);
    const payload: SeedPayload = { v: 2, level: level.id, input: compact, hash: engine.stateHash(state) };
    return toBase64Url(JSON.stringify(payload));
  }

  /** Decode a seed; throws on malformed input. */
  static decode(seed: string): { levelId: string; input: Input[]; hash: string } {
    let payload: SeedPayload;
    try {
      payload = JSON.parse(fromBase64Url(seed)) as SeedPayload;
    } catch {
      throw new Error('Invalid seed: not base64url JSON');
    }
    if (!payload || payload.v !== 2 || typeof payload.level !== 'string' || typeof payload.input !== 'string' || typeof payload.hash !== 'string') {
      throw new Error('Invalid seed: bad payload shape');
    }
    const input: Input[] = [];
    for (const ch of payload.input) {
      const mapped = CHAR_INPUTS[ch];
      if (!mapped) throw new Error(`Invalid seed: unknown input char '${ch}'`);
      input.push(mapped);
    }
    return { levelId: payload.level, input, hash: payload.hash };
  }

  /** Decode and replay against the given level; asserts the level id matches and the replayed state hash equals the embedded hash. */
  static replay(seed: string, level: Level): { state: ReturnType<PatrolLoopEngine['initialState']>; hash: string } {
    const { levelId, input, hash: expectedHash } = SeedCodec.decode(seed);
    if (levelId !== level.id) throw new Error(`Seed level '${levelId}' does not match level '${level.id}'`);
    const engine = new PatrolLoopEngine(level);
    let state = engine.initialState();
    for (const i of input) state = engine.step(state, i);
    const hash = engine.stateHash(state);
    if (hash !== expectedHash) throw new Error(`Seed hash mismatch: expected ${expectedHash}, got ${hash}`);
    return { state, hash };
  }
}
