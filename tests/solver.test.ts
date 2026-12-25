import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { solveLevel, PatrolLoopEngine } from '../src/core/index';
import type { Level, Input } from '../src/core/index';

const levelsDir = join(__dirname, '..', 'levels');
const levelFiles = readdirSync(levelsDir).filter(f => f.endsWith('.json')).sort();

describe('headless solver', () => {
  for (const f of levelFiles) {
    const level = JSON.parse(readFileSync(join(levelsDir, f), 'utf8')) as Level;
    it(`${f}: solvable, and reference solution reaches exit`, () => {
      const r = solveLevel(level);
      expect(r.solvable).toBe(true);
      expect(r.minimalTicks).toBeGreaterThan(0);
      // Replay solver inputs and confirm win.
      const engine = PatrolLoopEngine.loadLevel(level);
      let s = engine.initialState();
      for (const inp of r.inputs as Input[]) s = engine.step(s, inp);
      expect(s.status).toBe('won');
      expect(s.tick).toBe(r.minimalTicks);
      // Reference solution must beat or match the solver bound.
      if (level.referenceSolution) {
        let rs = engine.initialState();
        for (const inp of level.referenceSolution) rs = engine.step(rs, inp);
        expect(rs.status).toBe('won');
        expect(level.referenceSolution.length).toBeGreaterThanOrEqual(r.minimalTicks);
      }
    });
  }
});
