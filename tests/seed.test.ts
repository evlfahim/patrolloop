import { describe, it, expect } from 'vitest';
import { SeedCodec, PatrolLoopEngine } from '../src/core';
import type { Input, Level } from '../src/core';
import { readFileSync } from 'node:fs';

function loadLevel(id: string): Level {
  return JSON.parse(readFileSync(`levels/${id}.json`, 'utf8'));
}

describe('SeedCodec', () => {
  it('round-trips encode/decode', () => {
    const level = loadLevel('level-1');
    const input: Input[] = ['right', 'right', 'down', 'wait', 'left'];
    const seed = SeedCodec.encode(level, input);
    expect(seed).toMatch(/^[A-Za-z0-9_-]+$/);
    const decoded = SeedCodec.decode(seed);
    expect(decoded.levelId).toBe('level-1');
    expect(decoded.input).toEqual(input);
    expect(decoded.hash).toMatch(/^[0-9a-f]{8}$/);
  });

  it('decoded seed reproduces identical state hash', () => {
    for (const id of ['level-1', 'level-2', 'level-3']) {
      const level = loadLevel(id);
      const engine = new PatrolLoopEngine(level);
      const input: Input[] = level.referenceSolution ?? ['right', 'down', 'right'];
      let state = engine.initialState();
      for (const i of input) state = engine.step(state, i);
      const hash = engine.stateHash(state);
      const seed = SeedCodec.encode(level, input);
      const replayed = SeedCodec.replay(seed, level);
      expect(replayed.hash).toBe(hash);
    }
  });

  it('replay asserts embedded hash: tampered seed is rejected', () => {
    const level = loadLevel('level-1');
    const input: Input[] = ['right', 'right', 'down'];
    const seed = SeedCodec.encode(level, input);
    const decoded = SeedCodec.decode(seed);
    const replayed = SeedCodec.replay(seed, level);
    expect(replayed.hash).toBe(decoded.hash);
    // tamper: craft a payload with a wrong hash and re-encode with a local base64url codec
    const payload = { v: 2, level: level.id, input: 'rrd', hash: '00000000' };
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    const tampered = btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    expect(() => SeedCodec.replay(tampered, level)).toThrow(/hash mismatch/);
  });

  it('rejects malformed seeds', () => {
    expect(() => SeedCodec.decode('!!!not-base64!!!')).toThrow();
    expect(() => SeedCodec.decode('eyJ2IjoyLCJsZXZlbCI6ImxheSJ9')).toThrow();
  });

  it('rejects seed for wrong level', () => {
    const level = loadLevel('level-1');
    const seed = SeedCodec.encode(loadLevel('level-2'), ['right']);
    expect(() => SeedCodec.replay(seed, level)).toThrow();
  });
});

describe('SeedCodec Buffer-less context', () => {
  it('encode/decode/replay work with Buffer undefined', async () => {
    const original = (globalThis as any).Buffer;
    (globalThis as any).Buffer = undefined;
    try {
      const mod = await import('../src/core/seed');
      const level = loadLevel('level-1');
      const input: Input[] = ['right', 'right', 'down', 'wait'];
      const seed = mod.SeedCodec.encode(level, input);
      expect(seed).toMatch(/^[A-Za-z0-9_-]+$/);
      const decoded = mod.SeedCodec.decode(seed);
      expect(decoded.input).toEqual(input);
      const replayed = mod.SeedCodec.replay(seed, level);
      const engine = new PatrolLoopEngine(level);
      let state = engine.initialState();
      for (const i of input) state = engine.step(state, i);
      expect(replayed.hash).toBe(engine.stateHash(state));
    } finally {
      (globalThis as any).Buffer = original;
    }
  });
});
