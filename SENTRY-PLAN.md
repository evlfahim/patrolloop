# PatrolLoop

> A browser stealth puzzle where every guard runs a published, looping timetable you can read and scrub — and the breadcrumb trail you leave behind is the tool you use to bait them off schedule and slip past.

Task: PatrolLoop: browser stealth puzzle where guards run fully deterministic, visible schedules that you must read, leave a trail through and slip past; better than stealth games by making the AI predictable and replayable so mastery is prediction, with shareable route seeds #game #web _(idea from Jarvis)_

## Why it is better than what exists
- signal-breach is turn-based with reactive chase AI and undo; PatrolLoop is tick-based with *published* schedules, so the AI is readable rather than merely deterministic — mastery is prediction, not reaction
- signal-breach hides its guard FSM behind a debug overlay; PatrolLoop surfaces it as a first-class timeline ribbon you can drag through the future before committing
- signal-breach's undo makes failure cheap; PatrolLoop makes *rewinds* cost something and scores prediction accuracy, so the trail you leave is a resource, not a safety net
- Most stealth games use RNG or alert-chase chaos that breaks replays; PatrolLoop has zero randomness, so a seed string reproduces a run exactly and can be shared/spectated
- signal-breach proves solvability with an A* solver but ships no player-facing proof; PatrolLoop's solver doubles as a hint system and a CI gate over every level

## Features
- Deterministic tick engine: `step(state, input) -> state` is a pure function with a fixed, tested system order (player → guards → vision → noise → trail); same level + same input string = same state hash, always
- Published guard schedules: each guard is a cyclic timetable (period P) of cells + facings; the UI shows the actual table, not a guess
- Trail mechanic: every cell you occupy is written to a capacity-limited breadcrumb ring that decays over ticks; 'tracker' guards BFS-follow the freshest trail, so a fake trail can drag them off schedule
- Baiting is measurable: a tracker guard's deviation from its published schedule is counted and displayed, so the player learns the mechanic from feedback
- Deterministic detection: vision cone + Bresenham LOS + noise radius, with an alert countdown instead of instant chase — you always know exactly how many ticks you have
- Timeline scrubber: drag a playhead across the next N ticks to preview every guard's cell and cone without committing a single move
- Foresight overlay: shows your predicted guard cells vs. actual, and scores prediction accuracy on completion
- Planning mode: record a planned input string, ghost-simulate it forward, then commit or rewind (rewinds cost score, not freedom)
- Headless solver over (player cell, tick mod P, trail hash) that proves each level solvable, reports minimal ticks, and emits hints
- Seed codec: level id + input string → compact URL-safe seed; decode-and-verify asserts identical state hash; one-click copy-seed for sharing routes
- Level validator: schema-checked JSON levels (walls, doors, terminals, exit, schedules) with reference solutions that must beat the solver's bound
- QA overlay (F1): tick, schedule index, guard ids, LOS rays, trail cells, state hash — plus a turn-by-turn trace log
- CI gate: `npm run verify` runs unit tests, the solver over all levels, and headless replays of every reference solution

## Stack
TypeScript + Node 20 · Vite · plain Canvas 2D + DOM (no framework) · vitest for tests · GitHub Actions for CI · levels as JSON. Core sim lives in `src/core/` with zero DOM imports; rendering and input live in `src/ui/`. Runs locally with `npm i && npm run dev`, no paid services.

## Becoming a plugin
Core is DOM-free: `src/core` exports `PatrolLoopEngine` (loadLevel, step, getState, stateHash), `Solver`, and `SeedCodec`, with rendering injected through a small `Renderer` interface. A plugin wrapper only implements that interface and maps host input to `step()` — e.g. an Obsidian/Godot/VS Code plugin does `new PatrolLoopEngine(level).mount(hostEl, {renderer: new CanvasRenderer(hostEl)})`, so the same simulation powers the web game and any host without forking logic. `packages/core` is published standalone as `@patrolloop/core`.

## Steps
- [x] 1. Scaffold the repo: Vite + TS + vitest, `src/core` (no DOM) and `src/ui`, tsconfig path aliases, and a smoke test asserting `step()` purity — verify with `npm test`
- [x] 2. Define the level JSON schema and a validator (walls, doors, terminals, exit, guard schedules, reference solutions); add 3 fixture levels — verify with `npm run validate levels/`
- [x] 3. Implement the pure tick engine with a fixed system order and a `stateHash()`; test that identical level + input string yields identical hashes across 100 random inputs
- [x] 4. Implement guard schedules: cyclic timetable lookup, facing interpolation, and vision cone geometry — test guard position/facing at every tick for `t` in `0..3P`
- [x] 5. Implement Bresenham LOS, noise radius, and the alert countdown detection rules (no instant chase) — test caught/not-caught fixtures for each rule
- [x] 6. Implement the trail: capacity-limited breadcrumb ring with decay, plus tracker guards that BFS-follow the freshest trail — test that a baited tracker deviates from schedule by ≥3 ticks
- [x] 7. Build the headless solver over (player cell, tick mod P, trail hash) with A*; assert every fixture level is solvable and report minimal ticks — verify with `npm run solve -- --all`
- [x] 8. Write the seed codec (level id + input string → URL-safe compact string) and a round-trip test asserting decoded seeds reproduce the same state hash — verify with `npm test`
- [x] 9. Build the Canvas renderer: grid, walls, doors, guards, cones, trail, plus fixed-timestep tick-locked animation so visuals can never desync the sim — verify by hand and with a headless frame-snapshot test
- [x] 10. Build the timeline scrubber UI: per-guard ribbon of future cells, draggable playhead, and a preview-only mode that does not mutate committed state — test that scrubbing leaves `stateHash` unchanged
- [x] 11. Add planning mode: record a planned input string, ghost-simulate forward, commit or rewind, and track rewind cost — test commit/rewind/rewind-then-commit sequences
- [x] 12. Add scoring, level select, and a win screen showing seed, ticks, trail length, bait deviation and prediction accuracy, with a copy-seed button — test the score function against fixture runs
- [x] 13. Add the F1 QA overlay and turn-by-turn trace log, then wire CI: `npm run verify` = tests + solver over all levels + headless replay of every reference solution — verify with `npm run verify`
- [x] 14. Write the README: how to run and test, controls, seed format, level schema, architecture diagram, and step-by-step instructions for wrapping `@patrolloop/core` as a plugin via the `Renderer` interface
- [x] 15. Replace Node `Buffer` in src/core/seed.ts with TextEncoder + base64url (or a tiny polyfill-free encoder) so seed encode/decode/replay works in the browser bundle, and add a test that runs the bundled path in a Buffer-less context
- [x] 16. Replace Node Buffer in seed.ts with a browser-safe base64url codec and make SeedCodec.replay itself assert the decoded state hash.
- [ ] 17. Wire PlanningSession into the UI: a record/ghost-simulate/commit/rewind surface with visible rewind cost and a keyboard path to enter planning mode
- [ ] 18. Wire PlanningSession into the UI (record/ghost-simulate/commit/rewind with cost) and add a foresight overlay comparing predicted vs actual guard positions.
