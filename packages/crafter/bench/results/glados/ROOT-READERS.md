# `root field` with readers, Crafter alone in its process: diagnosis

Machine: GLaDOS (i5-3210M, 4 threads, node v22.23.4, mobx 6.15.0). Crafter build `~/crafter-builds/build-l3b` (`89a35be`; `fd262fa` behaves the same, see L3B-REAPPLIED.md). Bench from `~/crafter-builds/l3b/packages/crafter/bench`. Every heavy command under `flock ~/crafter.lock nice -n 10`. No file of `src/`, `test/` or `spec/` was touched.

## Verdict

- Not a wake-up cost, not a reader cost, and not a defect of the "readers" path: the readers are not needed to see it.
- It is a JIT transient caused by one design point of the core: every container builds its own node classes (`Core.Classes`, `build.ts` `classOf`: `class extends ModelNode {}` per container and per model type). A second container created after the first one is hot therefore has nodes with other hidden classes (maps). The optimized code of the hot path (monomorphic on the first container) is thrown away by about ten `wrong map` deopts, and the step runs unoptimized for roughly 5 000 to 7 500 steps (about 30 to 40 ms) before it is optimized again.
- The bench measures that ramp because, in separate mode, the 0-readers rig is hot when the readers rig is created. In mixed mode the three containers exist from the start, so the code is polymorphic from the first optimization and there is no ramp.
- This is a core defect (small, one-off per new container, but also a steady-state cost of +45 % to +80 % per step once five or more containers share a process), not a real per-step cost, not a missing MobX equivalent, and not a bench artefact only. The bench exposes it; the fix belongs to the core.
- A fix experiment (node classes shared by all containers) brings the case in target: 0.7 to 1.3 us with readers in 9 of 9 runs (n = 2 000 and 50 000), against 3.3 to 5.9 us before.

## 1. What the bench measures (reproduction)

Reading `bench/bench.js`:

- `root field` writes `counter` through `c.step((r) => { r.counter = v })` (Crafter) or `runInAction` (MobX). Readers are `N` autoruns, one per element, each doing `h.readName(item)`, that is `item.name` of a different list or map element (`setup`, lines 232-252). No autorun reads `counter`. In both libraries the case has zero wake-up per step by construction.
- The JSON confirms it: `wakes` is 0 for `root field [0 readers]` and `root field [500 readers]` (Crafter alone, n = 2 000, 500 readers; same at n = 50 000). Crafter's `wake()` is called every step but returns at once (`batch === null`, nothing pending, `changed` empty; `counter` has no observer). So "one autorun wake-up per step explains the gap" is false: neither Crafter nor MobX wakes anything.
- `setup(adapter, readers)` runs once per readers value, so with `--readers 0,500` the bench builds a second container for the same variant after the first one has been warmed and measured. That is the whole trigger.

Reproduction, protocol hot (`--warm 20000 --windows 5 --steps 1000 --rotate --no-stop`, `--only "root field"`), 3 repetitions, us per step. Driver `~/dev/_perf-ravioli/glados-rootreaders.sh`, raw files `~/crafter-results-rootreaders/` on GLaDOS.

| mode | n | readers | rep 1 | rep 2 | rep 3 |
|---|---|---|---|---|---|
| Crafter alone, `--readers 0,R` | 2 000 | 0 | 0.9 | 0.9 | 0.9 |
| Crafter alone, `--readers 0,R` | 2 000 | 500 | 3.3 | 5.9 | 4.3 |
| Crafter alone, `--readers R` only | 2 000 | 500 | 0.9 | 0.9 | 0.9 |
| MobX alone, `--readers 0,R` | 2 000 | 0 / 500 | 1.0 / 1.0 | 1.0 / 1.3 | 0.9 / 0.9 |
| mixed (3 variants), crafter column | 2 000 | 0 / 500 | 1.6 / 0.7 | 1.6 / 0.7 | 1.5 / 0.8 |
| Crafter alone, `--readers 0,R` | 50 000 | 0 | 1.4 | 1.5 | 1.3 |
| Crafter alone, `--readers 0,R` | 50 000 | 1 000 | 5.2 | 4.5 | 5.6 |
| Crafter alone, `--readers R` only | 50 000 | 1 000 | 1.4 | 1.1 | 1.4 |
| MobX alone | 50 000 | 0 / 1 000 | 1.2 / 1.3 | 1.3 / 1.3 | 1.3 / 1.2 |
| mixed, crafter column | 50 000 | 0 / 1 000 | 1.3 / 0.7 | 1.2 / 0.8 | 1.3 / 0.7 |

The decisive row: Crafter alone with 500 readers as the only rig is 0.9 us, in target. The readers only matter by coming second.

Controls (`glados-rootreaders-ctl.sh`):

- Two rigs with no reader at all (`--readers 0,0`): the second rig is 6.6 and 4.9 us (the first is 0.9 and 1.0). No reader involved.
- `--readers 500,500`: second rig 5.5 and 4.4 us, first 0.9.
- Warm-up 200 000 steps: the second rig is still 4.1 and 5.7 us in the 5 windows. The slow phase therefore does not sit in the first steps of the rig only; it moves, and its place is not fixed (see "Open point").
- 30 windows of 1 000 steps instead of 5 (`--windows 30`), readers 0 then 500: windows 1 to 12 are 1.09, 7.66, 5.67, 6.22, 2.19, 1.16, 1.08, 0.75, 0.78, 0.86, 0.75, 0.73; the median of 30 is 0.7 us. From window 13 on, steady 0.63 to 0.69 us. The same case is in target once the transient is over.
- Long windows: with `--steps 20000` the case is 0.4 to 0.5 us in every mode (0.5 / 0.4 us crafter alone, 0.4 mixed).

## 2. Profiles (`--cpu-prof`, interval 100 us, n = 2 000, standard protocol)

Files: `~/dev/_perf-ravioli/profils/rootreaders/` (Mac), summarised with `profil.js`. A profile covers the whole process (creation of the containers, node start-up, the two rigs). Total non-idle time: separate with readers second 288 ms, separate with readers only 175 ms, mixed 870 ms (it also runs MobX and `crafterSub`). The extra 113 ms of the first one is 25 000 steps at about 4.5 us extra, so it is the slow phase.

Ten largest self times, separate, `--readers 0,500` (the slow run), with the same function in the fast run (`--readers 500` only):

| # | function | source (`src/`) | self ms | fast run ms |
|---|---|---|---|---|
| 1 | (garbage collector) | | 70.3 | 38.2 |
| 2 | `prepare` | `core.ts` (commit checks, `computeChanged`, view of the emission) | 15.7 | 7.9 |
| 3 | `hasNet` | `emit.ts:47` (count mode, nobody subscribed) | 14.9 | 4.6 |
| 4 | (program) | | 14.8 | 16.8 |
| 5 | `clearTouched` | `core.ts:334` | 13.7 | 2.5 |
| 6 | `putSlot` | `slots.ts:214` | 12.0 | not in top 14 |
| 7 | `wake` | `core.ts:551` (returns at once when nothing to tell) | 11.8 | not in top 14 |
| 8 | `rootStep` | `core.ts:436` | 11.4 | 4.9 |
| 9 | `set` (accessor of the generated class) | `build.ts:25` | 11.0 | 3.8 |
| 10 | `writeSlot` | `slots.ts:229` | 8.0 | 4.7 |

Reading: the same hot-path functions cost 2 to 5 times more in the slow run, and nothing new appears (no `autorun`, no `dirty`, no observer code). That is the signature of the same code running in the interpreter or baseline tier instead of optimized code, with more garbage from unoptimized frames (GC 70 against 38 ms). Mixed profile: the same functions (`prepare` 45.6, `wake` 30.8, `emit` 27, `writeSlot` 22.6, `clearTouched` 16.9, `seal` 16.8 ms) but over three containers and five times more steps in all, with MobX 27 % of the time; no outlier.

V8 traces (`--trace-opt --trace-deopt`, `prof2/sep-r0-500-trace.txt`, `sep-r500-trace.txt`): the readers-second run has 13 eager deopts, 12 of them `reason: wrong map`, exactly on the hot path: `rootStep`, `prepare`, `computeChanged`, `clearTouched`, `putSlot`, `bump`, `hasNet`, `writeSlot`, `fieldOf`, `set` (generated accessor), two `leaf` views. The readers-only run has 0 deopts.

Timeline (`rootreaders-timeline.js`, rig 1 without reader hot for 25 000 steps, then rig 2 created; us per step by block of 500): rig 1 settles at 0.43 us; right after `rig2 created` the trace shows 10 `wrong map` deopts (`set`, `writeSlot`, `fieldOf`, `prepare`, `computeChanged`, `seal`, `putSlot`, `bump`, `hasNet`), and rig 2 runs at 8.2, 9.4, 9.5, 3.4, 4.0, 7.1, 6.7, 4.5, 6.0, 5.5 us, then 1.7 and 0.48 us from step 5 500-6 000 on, 0.33 to 0.35 us at 21 000 steps. Same with 0 and with 500 readers (the readers do not change the transient).

## 3. Cause

`Core.Classes = new Map<RT, any>()` (`core.ts:118`) and `classOf` (`build.ts:13-31`) create a new `class extends ModelNode {}` for every model type of every container. `%HaveSameMap` (`rootreaders-maps.js`) says it plainly: two containers built from the same schema have the same `Core` map, the same `$v`, `Coll` and `afterView` maps, but their `ModelNode`s (root, items) have different maps.

Everything that touches a node (`writeSlot`, `putSlot`, `fieldOf`, `bump`, `prepare`, `hasNet`, the two `leaf` views, the generated accessor `set`) gets optimized by TurboFan with the single map it has seen (the first container). When the second container starts, the map check fails: deopt, unoptimized run, recompile with two maps after the feedback is collected. That takes thousands of steps at 3 to 10 us.

Is it a core defect, a bench effect or a real cost?

- Bench effect on the way it shows: it appears when a second container of the same schema is created after the first one is hot (separate mode, `--readers 0,R`). Mixed mode has all containers before warm-up, so feedback is polymorphic from the start (and a mixed 0-readers `root field` is slower, 1.2 to 1.6 us against 0.9 us alone, because its code is polymorphic in steady state).
- Core defect in the cause: per-container classes are not needed (the accessors read `this.$c`, the per-type `$fr` is already described as "shared by the instances of a type"). A server or a test suite with several containers of one schema, started at different times, pays this ramp at each new container and a permanent megamorphic cost beyond four containers. Steady state, `root field`, steps spread round-robin over K containers (`rootreaders-multi.js`, 200 000 steps warm-up, median of 9 blocks of 5 000): K = 1 0.43 us, 2 0.40, 3 0.47, 4 0.45, 5 0.62, 8 0.69, 16 0.77 us. The jump at K = 5 is the V8 polymorphic limit of four maps.
- Not a real per-step cost of readers, not an autorun wake-up (0 wakes), nothing MobX does that Crafter lacks.

## 4. Proposed fix

Principle: one node class per model type for the whole process, shared by all containers, instead of one per container.

- `src/core.ts:118`: remove the per-container `Classes` field (or keep the name but point it at a shared store).
- `src/build.ts` `classOf` (lines 13-31): look the class up in a module-level `WeakMap<RT, typeof ModelNode>` keyed by the resolved type (weak, so a dropped schema frees its class). Everything the class needs is already per instance (`n.$c`, `n.$t`) or per type (`$fr`, the accessors through `this.$c`). Check that nothing else is stored on `cls.prototype` per container (only `$fr`, which is per type).
- Second step, smaller (measured residue, see below): `Core` builds `afterView` and `beforeView` as object literals of arrow functions in the constructor (`core.ts:128-161`), so every container has its own function objects and V8 sees a new call target in `hasNet` (`wrong call target`). Hoist them to two module-level constants taking the container as an argument, or make them methods of a class.

Experiment already done (not committed, `src/` untouched): copy of the build with `Core.Classes` replaced by a process-wide map (`~/dev/_perf-ravioli/scratch-rootreaders/build-sharedcls`, on GLaDOS `~/crafter-builds/build-sharedcls-exp`, driver `glados-rootreaders-fix.sh`):

| measure | before | with shared classes |
|---|---|---|
| separate, n = 2 000, 500 readers (3 runs) | 3.3, 5.9, 4.3 us | 0.9, 1.3, 0.7 us |
| separate, n = 50 000, 1 000 readers (3 runs) | 5.2, 4.5, 5.6 us | 1.3, 1.0, 1.1 us |
| separate, 0 readers (n = 2 000 / 50 000) | 0.9 / 1.4 us | 0.9 to 1.0 / 1.3 to 1.4 us (unchanged) |
| mixed, crafter column 0 / 500 readers | 1.5 to 1.6 / 0.7 to 0.8 us | 1.0 to 1.6 / 0.7 to 0.8 us (unchanged) |
| K containers round-robin, K = 5 / 16 | 0.62 / 0.77 us | 0.41 / 0.52 us |

Residue: in my timeline script (a stricter test: 500-step blocks right after creation) 5 deopts and a shorter ramp remain with shared classes (the deopt list shows `prepare`, `computeChanged`, `rootStep`, `writeSlot`, and `hasNet` with `wrong call target`). That matches the per-container view closures above; I did not test that second step.

## 5. Tests that would keep it (behaviour, no timing in jest)

The fix must not change what containers do, so the tests are about isolation between containers of one schema (new file under `test/named/`, for example `shared-classes.test.ts`):

1. Two containers from the same schema, interleaved steps on both: each keeps its own state, ids (`<origin>:<key>:<rank>`), snapshot and batch numbers; a write in one is invisible in the other.
2. A node of container A used in a step of container B (assigned into B) is refused with the same error as today, and `isAlive`, `idOf`, `getSnapshot` of a node still answer for the container that owns it.
3. A refused step (rollback) in A leaves B untouched, both with `inverse` and with `alwaysEmit` on one and not on the other.
4. An autorun on A is not woken by steps on B (and the reverse); `dispose` on one does not affect the other.
5. `applyBatch` of A's batch on B (a replica of the same schema) and the reverse, in the same process: same result as with schemas of two separate containers (the existing parity tests, run with both containers alive at once).
6. A container dropped and garbage collected does not retain nodes of another (WeakMap keyed by type only).
7. Optional, outside jest: a bench check, `--readers 0,0` and `--readers 0,R` for Crafter alone: the second rig must be within +1 us of the first; and `rootreaders-multi.js` K = 16 within 1.3x of K = 1.

## 6. Witness cases to watch after the fix

- Every `[R readers]` case in separate mode, n = 2 000 and 50 000 (`root field`, `element field`, `map value`, `set member`, `set member (rotating)`, `step without change`, `push / pop`, `insert at head`, `move one element`): the same transient may hide in them; in L3B-REAPPLIED.md the one that also shows noise in separate mode with readers is `element field [500 / 1000]` of the subscriber column (1.3x slower with l3b), possibly the same effect on `crafterSub`.
- The `crafterSub` column `root field [R readers]` in separate mode (9.4 and 9.2 us for `final sub`, 3.9 and 4.6 us for l3b sub): same transient plus the subscriber path.
- Mixed `root field [0 readers]` (1.2 to 1.6 us against 0.9 alone): the cost of three polymorphic containers; it should not get worse.
- Creation time (`creation`, 6.7 ms at n = 2 000 in the JSON): the shared class must not slow node creation (`new Cls()` and the shape of the objects).
- `list reverse`, `list sort`, `insert at head`, `move one element`: heavy cases that use the same node accessors; no case may lose more than 5 % against `l3b`.
- Memory with many short-lived containers (tests, one container per request): the class cache must not grow.

## Open point

The position of the slow phase in the bench is not exactly the first windows (windows 2 to 5 after a fast first window in the 30-window run, and still slow after a 200 000-step warm-up in the 5-window runs), while my timeline script shows the ramp right after creation and over by 7 500 steps. I did not find why the bench's slow phase starts later or lasts longer (different call path through `h.setCounter`, `global.gc()` before each window and `nice -n 10` competing with the compiler threads are candidates). It does not change the cause: the traces show the deopts and the experiment with shared classes removes the effect in the bench itself.

## Files

- Drivers (Mac, `~/dev/_perf-ravioli/`): `glados-rootreaders.sh`, `glados-rootreaders-prof.sh`, `glados-rootreaders-prof2.sh`, `glados-rootreaders-ctl.sh`, `glados-rootreaders-timeline.sh`, `glados-rootreaders-multi.sh`, `glados-rootreaders-fix.sh`; scripts `rootreaders-maps.js`, `rootreaders-timeline.js`, `rootreaders-multi.js`.
- Results: `~/crafter-results-rootreaders/` on GLaDOS (JSON, console output, traces, profiles); copies of the profiles and traces in `~/dev/_perf-ravioli/profils/rootreaders/`.
