import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PatrolLoopEngine } from '../src/core/engine';
import type { Level } from '../src/core/types';

const dir = process.argv[2] ?? 'levels';
let failed = false;
for (const f of readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
  const raw = JSON.parse(readFileSync(join(dir, f), 'utf8')) as Level;
  if (!raw.referenceSolution) { console.log(`SKIP ${f}: no reference solution`); continue; }
  const engine = new PatrolLoopEngine(raw);
  let state = engine.initialState();
  for (const input of raw.referenceSolution) state = engine.step(state, input);
  const hash = engine.stateHash(state);
  if (state.status === 'won') {
    console.log(`OK   ${f}: reference solution wins in ${state.tick} ticks (hash ${hash})`);
  } else {
    failed = true;
    console.log(`FAIL ${f}: reference solution ends in '${state.status}' at tick ${state.tick} (hash ${hash})`);
  }
}
process.exit(failed ? 1 : 0);
