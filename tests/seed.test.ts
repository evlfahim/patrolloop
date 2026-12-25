import { describe, it, expect } from 'vitest';
import { SeedCodec, PatrolLoopEngine } from '../src/core';
import type { Input, Level } from '../src/core';
import { readFileSync } from 'node:fs';

function loadLevel(id: string): Level {
  return JSON.parse(readFileSync(`levels/${id}.json`, 'utf8'));
}

describe('SeedCodec', () => {
  it('round-trips encode/decode', () => {
    const input: Input[] = ['right', 'right', 'down', 'wait', 'left'];
    const seed = SeedCodec.encode('level-1', input);
    expect(seed).toMatch(/^[A-Za-z0-9_-]+$/);
    const decoded = SeedCodec.decode(seed);
    expect(decoded.levelId).toBe('level-1');
    expect(decoded.input).toEqual(input);
  });

  it('decoded seed reproduces identical state hash', () => {
    for (const id of ['level-1', 'level-2', 'level-3']) {
      const level = loadLevel(id);
      const engine = new PatrolLoopEngine(level);
      const input: Input[] = level.referenceSolution ?? ['right', 'down', 'right'];
      let state = engine.initialState();
      for (const i of input) state = engine.step(state, i);
      const hash = engine.stateHash(state);
      const seed = SeedCodec.encode(level.id, input);
      const replayed = SeedCodec.replay(seed, level);
      expect(replayed.hash).toBe(hash);
    }
  });

  it('rejects malformed seeds', () => {
    expect(() => SeedCodec.decode('!!!not-base64!!!')).toThrow();
    expect(() => SeedCodec.decode('eyJ2IjoyLCJsZXZlbCI6ImxheSJ9')).toThrow();
  });

  it('rejects seed for wrong level', () => {
    const level = loadLevel('level-1');
    const seed = SeedCodec.encode('level-2', ['right']);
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
      const seed = mod.SeedCodec.encode(level.id, input);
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
