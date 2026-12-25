import type { Level, Vec, Facing, Input } from './types';

export interface ValidationResult { ok: boolean; errors: string[] }

const FACINGS: Facing[] = ['up', 'down', 'left', 'right'];
const INPUTS: Input[] = ['up', 'down', 'left', 'right', 'wait'];

function isVec(v: unknown): v is Vec {
  return typeof v === 'object' && v !== null &&
    Number.isInteger((v as Vec).x) && Number.isInteger((v as Vec).y);
}

function inBounds(v: Vec, w: number, h: number): boolean {
  return v.x >= 0 && v.y >= 0 && v.x < w && v.y < h;
}

export function validateLevel(raw: unknown): ValidationResult {
  const errors: string[] = [];
  const err = (m: string) => errors.push(m);
  if (typeof raw !== 'object' || raw === null) return { ok: false, errors: ['level must be an object'] };
  const L = raw as Record<string, unknown>;

  if (typeof L.id !== 'string' || !L.id) err('id: required non-empty string');
  if (typeof L.name !== 'string' || !L.name) err('name: required non-empty string');
  if (!Number.isInteger(L.width) || (L.width as number) < 1) err('width: required positive integer');
  if (!Number.isInteger(L.height) || (L.height as number) < 1) err('height: required positive integer');
  const w = L.width as number, h = L.height as number;
  if (!isVec(L.start)) err('start: required {x,y}');
  if (!isVec(L.exit)) err('exit: required {x,y}');
  if (!Array.isArray(L.walls)) err('walls: required array');
  if (!Array.isArray(L.doors)) err('doors: required array');
  if (!Array.isArray(L.terminals)) err('terminals: required array');
  if (!Array.isArray(L.guards)) err('guards: required array');
  if (errors.length) return { ok: false, errors };

  const start = L.start as Vec, exit = L.exit as Vec;
  const walls = L.walls as Vec[], doors = L.doors as Vec[], terminals = L.terminals as Vec[];
  const guards = L.guards as unknown[];

  if (!inBounds(start, w, h)) err('start out of bounds');
  if (!inBounds(exit, w, h)) err('exit out of bounds');
  if (sameVec(start, exit)) err('start and exit must differ');

  const wallSet = new Set<string>();
  for (const [i, v] of walls.entries()) {
    if (!isVec(v)) { err(`walls[${i}]: invalid vec`); continue; }
    if (!inBounds(v, w, h)) err(`walls[${i}]: out of bounds`);
    const k = `${v.x},${v.y}`;
    if (wallSet.has(k)) err(`walls[${i}]: duplicate`);
    wallSet.add(k);
  }
  const doorSet = new Set<string>();
  for (const [i, v] of doors.entries()) {
    if (!isVec(v)) { err(`doors[${i}]: invalid vec`); continue; }
    if (!inBounds(v, w, h)) err(`doors[${i}]: out of bounds`);
    const k = `${v.x},${v.y}`;
    if (wallSet.has(k)) err(`doors[${i}]: overlaps wall`);
    if (doorSet.has(k)) err(`doors[${i}]: duplicate`);
    doorSet.add(k);
  }
  const termSet = new Set<string>();
  for (const [i, v] of terminals.entries()) {
    if (!isVec(v)) { err(`terminals[${i}]: invalid vec`); continue; }
    if (!inBounds(v, w, h)) err(`terminals[${i}]: out of bounds`);
    const k = `${v.x},${v.y}`;
    if (wallSet.has(k)) err(`terminals[${i}]: overlaps wall`);
    if (termSet.has(k)) err(`terminals[${i}]: duplicate`);
    termSet.add(k);
  }
  if (wallSet.has(`${start.x},${start.y}`)) err('start is on a wall');
  if (wallSet.has(`${exit.x},${exit.y}`)) err('exit is on a wall');

  const guardIds = new Set<string>();
  for (const [i, g] of guards.entries()) {
    if (typeof g !== 'object' || g === null) { err(`guards[${i}]: must be object`); continue; }
    const gg = g as Record<string, unknown>;
    if (typeof gg.id !== 'string' || !gg.id) err(`guards[${i}].id: required non-empty string`);
    else if (guardIds.has(gg.id)) err(`guards[${i}].id: duplicate '${gg.id}'`);
    else guardIds.add(gg.id);
    if (gg.type !== 'patrol' && gg.type !== 'tracker') err(`guards[${i}].type: must be 'patrol' or 'tracker'`);
    if (!Number.isInteger(gg.period) || (gg.period as number) < 1) err(`guards[${i}].period: required positive integer`);
    if (!Array.isArray(gg.schedule)) { err(`guards[${i}].schedule: required array`); continue; }
    const sched = gg.schedule as unknown[];
    if (sched.length !== gg.period) err(`guards[${i}].schedule: length ${sched.length} must equal period ${gg.period}`);
    for (const [j, e] of sched.entries()) {
      if (typeof e !== 'object' || e === null) { err(`guards[${i}].schedule[${j}]: must be object`); continue; }
      const ee = e as Record<string, unknown>;
      if (!isVec(ee)) err(`guards[${i}].schedule[${j}]: invalid vec`);
      else {
        if (!inBounds(ee as Vec, w, h)) err(`guards[${i}].schedule[${j}]: out of bounds`);
        if (wallSet.has(`${(ee as Vec).x},${(ee as Vec).y}`)) err(`guards[${i}].schedule[${j}]: on wall`);
      }
      if (!FACINGS.includes(ee.facing as Facing)) err(`guards[${i}].schedule[${j}].facing: invalid`);
    }
  }

  if (L.referenceSolution !== undefined) {
    if (!Array.isArray(L.referenceSolution)) err('referenceSolution: must be an array of inputs');
    else {
      for (const [i, inp] of (L.referenceSolution as unknown[]).entries()) {
        if (!INPUTS.includes(inp as Input)) err(`referenceSolution[${i}]: invalid input '${inp}'`);
      }
    }
  }

  return { ok: errors.length === 0, errors };
}

function sameVec(a: Vec, b: Vec): boolean { return a.x === b.x && a.y === b.y; }

export function loadLevelFile(raw: unknown): Level {
  const r = validateLevel(raw);
  if (!r.ok) throw new Error(`Invalid level: ${r.errors.join('; ')}`);
  return raw as Level;
}
