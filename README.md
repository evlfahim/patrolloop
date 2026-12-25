# PatrolLoop

Browser stealth puzzle: guards run published, looping timetables you can read and scrub; the breadcrumb trail you leave is the tool for baiting them off schedule.

## Run

```sh
npm i
npm run dev
```

## Test / verify

```sh
npm test        # vitest unit tests (core engine purity)
npm run build   # tsc + vite build
```

## Layout

- `src/core/` — DOM-free deterministic engine (`PatrolLoopEngine`: loadLevel, step, getState, stateHash)
- `src/ui/` — Canvas/DOM rendering and input (imports `@core`)
- `tests/` — vitest suites

Path aliases: `@core/*` → `src/core/*`, `@ui/*` → `src/ui/*`.

## Status

Step 1 scaffold: pure tick engine with fixed system order (player → guards → vision → noise → trail), `stateHash()`, and a purity smoke test. Guards, trail, solver, seed codec, UI renderer and scrubber land in later steps.
