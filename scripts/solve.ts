import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { solveLevel } from '../src/core/solver';
import type { Level } from '../src/core/types';

const dir = process.argv[2] ?? 'levels';
let failed = false;
for (const f of readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
  const raw = JSON.parse(readFileSync(join(dir, f), 'utf8')) as Level;
  const r = solveLevel(raw);
  if (r.solvable) {
    console.log(`OK   ${f}: solvable in ${r.minimalTicks} ticks (explored ${r.explored})`);
  } else {
    failed = true;
    console.log(`FAIL ${f}: unsolvable (explored ${r.explored})`);
  }
}
process.exit(failed ? 1 : 0);
