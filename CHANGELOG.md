# Changelog

## 0.1.0

First public release.

### Core
- Deterministic tick engine (`step(state, input) -> state`) with fixed system order: player → guards → vision → noise → trail; FNV-1a `stateHash()`.
- Published cyclic guard schedules with facing interpolation and vision-cone geometry.
- Bresenham LOS, noise radius, and alert-countdown detection (no instant chase).
- Capacity-limited breadcrumb trail with decay; tracker guards BFS-follow the freshest trail and deviate from schedule (deviation counted).
- Headless A* solver over (player cell, tick mod P, trail hash, tracker positions, deviation); proves every level solvable and reports minimal ticks.
- Seed codec: level id + input string → compact URL-safe base64url payload with embedded state hash; `replay` asserts the replayed hash matches.
- Planning mode: record → ghost-simulate → commit/rewind with rewind cost.
- Scoring: ticks, trail length, bait deviation, prediction accuracy, rewind cost.
- Level validator (schema-checked JSON levels with reference solutions).
- QA report + trace log for the F1 overlay.
- Foresight report: published vs actual guard positions with accuracy fraction.

### UI
- Canvas 2D renderer (grid, walls, doors, guards, cones, trail) with fixed-timestep tick-locked animation.
- Timeline scrubber: per-guard ribbon of future cells, draggable playhead, preview-only mode.
- Planning-mode surface with visible rewind cost.
- Foresight overlay (published vs actual, accuracy + deviation readout).
- Level select, win screen (score, seed + copy-seed, replay/level-select).
- F1 QA overlay.

### Tooling
- Vite + TypeScript + vitest; `npm run verify` CI gate (tests + validate + solver + replay).
- Three fixture levels (level-1/2/3) with reference solutions.
