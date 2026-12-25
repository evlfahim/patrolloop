import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { validateLevel } from '../src/core/validate';

const dir = process.argv[2] ?? 'levels';
let failed = false;
for (const f of readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
  const raw = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  const r = validateLevel(raw);
  if (r.ok) console.log(`OK   ${f}`);
  else { failed = true; console.log(`FAIL ${f}`); for (const e of r.errors) console.log(`       ${e}`); }
}
process.exit(failed ? 1 : 0);
