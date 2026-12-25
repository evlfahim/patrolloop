import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { validateLevel } from '../src/core/validate';

describe('level validator', () => {
  it('accepts all fixture levels', () => {
    for (const f of readdirSync('levels').filter(f => f.endsWith('.json'))) {
      const r = validateLevel(JSON.parse(readFileSync(join('levels', f), 'utf8')));
      expect(r.errors).toEqual([]);
      expect(r.ok).toBe(true);
    }
  });

  it('rejects invalid levels', () => {
    const base = JSON.parse(readFileSync('levels/level-1.json', 'utf8'));
    expect(validateLevel({ ...base, width: 0 }).ok).toBe(false);
    expect(validateLevel({ ...base, walls: [{ x: 99, y: 99 }] }).ok).toBe(false);
    expect(validateLevel({ ...base, guards: [{ id: 'g1', type: 'patrol', period: 2, schedule: [{ x: 0, y: 0, facing: 'up' }] }] }).ok).toBe(false);
    expect(validateLevel({ ...base, referenceSolution: ['bogus'] }).ok).toBe(false);
    expect(validateLevel({ ...base, start: { x: 2, y: 0 } }).ok).toBe(false);
  });
});
