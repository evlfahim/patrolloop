# PatrolLoop

**A browser stealth puzzle where every guard runs a published, looping timetable you can read and scrub — and the breadcrumb trail you leave behind is the tool you use to bait them off schedule and slip past.**

Zero randomness: same level + same input string = same state hash, always. Runs are replayable and shareable via compact seed strings.

![PatrolLoop desktop](docs/screenshots/desktop.png)

![PatrolLoop mobile](docs/screenshots/mobile.png)

## Why it's better than the alternatives

| | PatrolLoop | signal-breach | typical stealth games |
| --- | --- | --- | --- |
| AI readability | Published schedules — the timetable is the UI | Hidden FSM behind a debug overlay | RNG / alert-chase chaos |
| Mastery | Prediction (read the table, scrub the future) | Reaction + undo | Reaction |
| Replayability | Zero randomness; seed string reproduces a run exactly | Turn-based, undoable | Usually non-deterministic |
| Failure cost | Rewinds cost score, not freedom | Undo makes failure cheap | Often free retries |
| Proof | Solver doubles as hint system + CI gate | Solver exists, no player-facing proof | Rarely shipped |

## Features

- **Deterministic tick engine** — `step(state, input) -> state` is a pure function with a fixed system order (player → guards → vision → noise → trail). `stateHash()` (FNV-1a) identifies any state.
- **Published guard schedules** — each guard is a cyclic timetable (period P) of cells + facings; the UI shows the actual table, not a guess.
- **Trail mechanic** — every cell you occupy is written to a capacity-limited breadcrumb ring that decays over ticks. **Tracker** guards BFS-follow the freshest trail, so a fake trail drags them off schedule.
- **Measurable baiting** — a tracker's deviation from its published schedule is counted and displayed.
- **Deterministic detection** — vision cone + Bresenham LOS + noise radius, with an alert countdown instead of instant chase; you always know exactly how many ticks you have.
- **Timeline scrubber** — drag a playhead across the next N ticks to preview every guard's cell and cone without committing a move.
- **Foresight overlay** — live per-guard published-vs-actual comparison with accuracy readout.
- **Planning mode** — record a planned input string, ghost-simulate it forward, then commit or rewind (rewinds cost score, not freedom).
- **Headless solver** — A* over (player cell, tick mod P, trail hash, tracker positions, deviation) proves each level solvable and reports minimal ticks.
- **Seed codec** — level id + input string → compact URL-safe seed; decode-and-verify asserts identical state hash.
- **QA overlay (F1)** — tick, schedule index, guard ids, LOS rays, trail cells, state hash, plus a turn-by-turn trace log.
- **CI gate** — `npm run verify` runs unit tests, the solver over all levels, and headless replays of every reference solution.

## Install and run

Requires Node 20+.

```sh
npm i
npm run dev      # Vite dev server
npm run build    # tsc + vite build
npm run preview  # preview the production build
```

## Tests

```sh
npm test                 # vitest unit tests (engine purity, schedules, detection, trail, solver, seed, planning, scoring, QA, timeline, frames)
npm run validate         # schema-check levels/*.json
npm run solve -- --all   # headless A* solver over every level
npm run replay           # headless replay of every reference solution
npm run verify           # all of the above (CI gate)
```

CI runs `npm run verify` on Node 20 (`.github/workflows/ci.yml`).

## Controls

| Input | Action |
| --- | --- |
| Arrow keys / WASD | Move the player |
| Space | Wait one tick |
| P | Enter planning mode (arrows/WASD record, Space waits, Enter commits, Backspace rewinds, Esc exits) |
| F1 | Toggle the QA overlay |
| Timeline scrubber | Drag the playhead to preview guard cells/cones (preview-only; never mutates committed state) |

The tick loop runs at a fixed timestep (4 ticks/sec); rendering interpolates between committed states, so visuals can never desync the sim.

## How it works

- **Deterministic tick engine** — fixed system order: player → guards → vision → noise → trail.
- **Published guard schedules** — patrol guards follow the timetable exactly; tracker guards BFS-follow the freshest trail.
- **Trail** — capacity-limited breadcrumb ring with decay; baiting is measurable via deviation from schedule.
- **Detection** — vision cone + Bresenham LOS + noise radius, alert countdown instead of instant chase.
- **Timeline scrubber** — preview-only playhead over the next N ticks.
- **Planning mode** — record → ghost-simulate → commit or rewind (rewinds cost score).
- **Foresight overlay** — published vs actual per guard, with accuracy readout.
- **Headless solver** — A* proof of solvability + minimal ticks.
- **Seed codec** — compact URL-safe seed; replay asserts identical state hash.

## Seed format

A seed is a base64url-encoded JSON payload:

```json
{ "v": 2, "level": "level-1", "input": "dddddrrrrr", "hash": "ec51f647" }
```

- `level` — the level id the seed was recorded against.
- `input` — one char per tick: `u` up, `d` down, `l` left, `r` right, `w` wait.
- `hash` — the expected final state hash; `SeedCodec.replay` re-runs the input and throws if the replayed hash does not match.

`SeedCodec.encode(level, inputs)` produces the seed; `SeedCodec.decode(seed)` parses it; `SeedCodec.replay(seed, level)` decodes, replays the input through the engine, and returns the final state + hash (throws if the level id mismatches or the replayed hash differs from the embedded hash). The win screen shows the seed with a copy-seed button.

## Level schema

Levels are JSON files in `levels/`, validated by `npm run validate`:

```json
{
  "id": "level-1",
  "name": "First Steps",
  "width": 5,
  "height": 5,
  "start": { "x": 0, "y": 0 },
  "exit": { "x": 4, "y": 4 },
  "walls": [ { "x": 2, "y": 0 } ],
  "doors": [],
  "terminals": [ { "x": 1, "y": 4 } ],
  "guards": [
    {
      "id": "g1",
      "type": "patrol",
      "period": 3,
      "schedule": [
        { "x": 2, "y": 3, "facing": "right" },
        { "x": 3, "y": 3, "facing": "right" },
        { "x": 4, "y": 3, "facing": "left" }
      ]
    }
  ],
  "referenceSolution": ["down", "down", "down", "down", "right", "right", "right", "right"]
}
```

- `walls` / `doors` / `terminals` — arrays of cells. Walls block movement and LOS; doors and terminals are passable markers.
- `guards[].type` — `"patrol"` (follows the published schedule exactly) or `"tracker"` (BFS-follows the freshest trail, deviating from schedule).
- `guards[].schedule` — length must equal `period`; each entry is a cell + facing.
- `referenceSolution` — optional input string; must win the level and beat the solver's bound (checked by `npm run replay`).

## Architecture

```
┌──────────────────────────── src/core (DOM-free) ───────────────────────────┐
│  engine.ts      PatrolLoopEngine: loadLevel, step, getState, stateHash     │
│  schedules.ts   cyclic timetable lookup, facing interpolation              │
│  detection.ts   vision cone, Bresenham LOS, noise radius, alert countdown  │
│  trail.ts       capacity-limited breadcrumb ring + decay, tracker BFS      │
│  solver.ts      headless A* over (cell, tick mod P, trail, trackers)        │
│  seed.ts        SeedCodec: level id + input → URL-safe seed                │
│  planning.ts    PlanningSession: record, ghost-simulate, commit/rewind     │
│  scoring.ts     computeScore: ticks, trail, deviation, accuracy, rewinds   │
│  qa.ts          buildQaReport + TraceLog (F1 overlay data)                 │
│  validate.ts    level schema validator                                     │
│  renderer.ts    Renderer interface + RenderFrame (injected, not imported)  │
└────────────────────────────────────────────────────────────────────────────┘
                                   ▲
                                   │ Renderer interface
┌──────────────────────────── src/ui (DOM) ──────────────────────────────────┐
│  main.ts          app wiring: level select → game → win screen             │
│  tick-loop.ts     fixed-timestep loop; renders via Renderer, never mutates │
│  canvas-renderer.ts  Canvas 2D drawing (grid, walls, doors, guards, cones) │
│  timeline.ts / timeline-ui.ts  scrubber ribbon + preview-only playhead     │
│  foresight-ui.ts  Foresight overlay (published vs actual)                  │
│  planning-ui.ts   Planning mode surface (record/ghost/commit/rewind)        │
│  win-screen.ts    score, seed + copy-seed, replay/level-select             │
│  level-select.ts  DOM level picker                                         │
│  qa-overlay.ts    F1 overlay                                               │
└────────────────────────────────────────────────────────────────────────────┘
```

Path aliases: `@core/*` → `src/core/*`, `@ui/*` → `src/ui/*`.

## Wrapping `@patrolloop/core` as a plugin

The core is DOM-free. A plugin only implements the `Renderer` interface and maps host input to `step()`.

1. **Install / import the core** (from this repo, or the published `@patrolloop/core` package):

   ```ts
   import { PatrolLoopEngine, SeedCodec, type Renderer, type RenderFrame, type Input, type Level } from '@patrolloop/core';
   ```

2. **Load a level** and create the engine:

   ```ts
   const level: Level = JSON.parse(fs.readFileSync('level-1.json', 'utf8'));
   const engine = PatrolLoopEngine.loadLevel(level);
   let state = engine.initialState();
   ```

3. **Implement the `Renderer` interface** — one method, `render(frame)`:

   ```ts
   class MyRenderer implements Renderer {
     render(frame: RenderFrame): void {
       // frame.level, frame.state, frame.prevState, frame.alpha
       // draw frame.state (interpolate with frame.prevState via frame.alpha)
     }
   }
   ```

4. **Drive the loop** — call `step()` on host ticks, render each frame:

   ```ts
   const renderer = new MyRenderer();
   function tick(input: Input) {
     const prev = state;
     state = engine.step(state, input);
     renderer.render({ level, state, prevState: prev, alpha: 1 });
   }
   ```

5. **Share / verify runs** with the seed codec:

   ```ts
   const seed = SeedCodec.encode(level, inputs);
   const { state, hash } = SeedCodec.replay(seed, level); // asserts identical hash
   ```

The same pattern powers the web game (`src/ui/main.ts` + `src/ui/tick-loop.ts`) and any host (Obsidian, Godot, VS Code, …) without forking logic.
