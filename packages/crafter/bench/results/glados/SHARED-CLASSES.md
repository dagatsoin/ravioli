# Node classes shared between containers of one schema: before / after on GLaDOS

Machine: GLaDOS (i5-3210M, 4 threads, node v22.23.4, mobx 6.15.0). Every run under `flock ~/crafter.lock nice -n 10`, one process at a time, builds in detached worktrees `~/crafter-builds/sc-<name>` compiled with the `tsc` line of `bench/build.sh`. Bench of `7746341`, same for all builds.

| build | sha | content |
|---|---|---|
| before | `27c2268` | HEAD before the change (tests of isolation added, `src/` untouched) |
| step1 | `27a48e4` | `classOf` looks the node class up in a module-level `WeakMap<RT, class>`; `Core.Classes` removed (message says `wip`, see Deviations) |
| step2 | `7746341` | `afterView` is a module constant, `beforeView` an instance of a class reading the step number of its container (one set of function objects for all containers) |

Suites at step1 and at step2: `test/named/shared-classes.test.ts` 38/38; full jest 23 suites, 564/564; `npx tsc --noEmit -p test/types` clean.

Protocol: hot (`--warm 20000 --windows 5 --steps 1000 --rotate --no-stop`, `node --expose-gc`), n = 2 000 (0 and 500 readers) and n = 50 000 (0 and 1 000 readers); reverse and sort as in `FINAL.md` (n = 2 000: warm 200, 5 windows, 100 sort steps; n = 50 000: warm 20, 3 windows, 20 sort steps). 3 alternated passes (before, step1, step2), 144 runs, in separate processes (`--variants mobx`, `crafter`, `crafterSub`) and in a mixed process (three variants), then K containers (`rootreaders-multi.js`, K = 1, 5, 16, 3 passes). All 171 runs rc = 0. Full tables of every case, mode and column, with the three raw pass values: `SHARED-CLASSES-TABLES.md`; raw JSON and console files: `crafter-results-shared-classes/`. Drivers `~/dev/_perf-ravioli/sc-build.sh`, `sc-run.sh`, `sc-recheck.sh`, aggregator `sc-agg.js`.

## Verdict

- Target case reached: `root field` with readers, Crafter alone in its process, MobX + 2 us. n = 2 000, 500 readers: 5.14 us before, 2.27 step1, **0.96 us step2** (MobX 0.90 us, +0.06 us). n = 50 000, 1 000 readers: 5.05, 2.96, **1.29 us** (MobX 1.26 us, +0.03 us). The 0-reader rig is unchanged (0.90 / 0.95 us and 1.40 / 1.28 us).
- Step 1 alone removes about half of the transient; the other half came from the per-container view closures (`wrong call target` in `hasNet`): step 2 is needed and is kept.
- K containers in one process, steady state, `root field`, us per step (3 passes): K = 1 0.42 / 0.42 / 0.41 (before / step1 / step2); K = 5 0.65 / 0.42 / 0.41; K = 16 0.80 / 0.52 / 0.51. The megamorphic cost above four containers is gone.
- Creation (median of every protocol, n = 2 000 5.7 to 5.9 ms before, 5.0 to 5.9 ms after; n = 50 000 72 to 78 ms before, 72 to 77 ms after): no slowdown.
- No case loses more than 5 % with non-overlapping passes at step2, in either mode or column. The strict rule flagged two cases at step1 only (below); a six-pass recheck did not confirm them. Both steps are kept.
- Residue to watch (not a failure of the criterion, passes overlap): `crafterSub`, mixed, n = 2 000, `insert at head [0 readers]`: before 13.2, 13.6, 15.0 us (9-pass median about 14.4), step2 15.2 to 18.9 (about 16.3, +13 %, overlap). Same direction for `move one element [1000]` crafterSub n = 50 000 separate in the recheck (before 29.5 to 32.5, step2 31.1 to 32.9, +6 %). These columns carry the subscriber path, whose noise is 10 to 20 % from one pass to the next.

## Cases that move by more than 5 % (median of 3 passes, step2 / before)

Gains with non-overlapping passes (all modes):

| case | mode, column | before | step2 |
|---|---|---|---|
| root field [500 readers], n = 2 000 | separate, crafter | 5.14 us | 0.96 us |
| root field [1000 readers], n = 50 000 | separate, crafter | 5.05 us | 1.29 us |
| element field [500 readers], n = 2 000 | separate, crafterSub | 14.08 us | 5.35 us |
| element field [1000 readers], n = 50 000 | separate, crafterSub | 13.41 us | 6.33 us |
| set member [500 readers], n = 2 000 | separate, crafter | 3.24 us | 2.10 us |
| push / pop [0], n = 2 000 and 50 000 | separate, crafter | 4.35 / 4.98 us | 3.82 / 4.62 us |
| step without change [0], n = 2 000 | mixed, crafter | 0.71 us | 0.55 us |
| move one element [0], n = 2 000 | mixed, crafter | 3.20 us | 2.92 us |
| push / pop [500], n = 2 000 | mixed, crafter | 5.84 us | 5.04 us |
| list sort, n = 50 000 | separate, crafter | 1.21 ms | 0.99 ms |
| list sort, n = 2 000 | mixed, crafter | 61.9 us | 51.5 us |

Losses above 5 % (medians) where the passes overlap, therefore not counted: root field [0] n = 2 000 separate crafter 1.06x (0.90 to 0.95 us); element field [0] n = 2 000 separate crafter 1.10x (1.26 to 1.38 us, pass values 1.2 to 2.0); set member (rotating) n = 2 000 separate crafter 1.20x [0] and 1.46x [500] (pass values 1.7 to 3.6 us in every build, before included); list sort n = 2 000 separate crafter 1.29x (42.9 to 63.2 us across all builds); mixed crafterSub element field [0] 1.58x and root field [500] 1.61x (one pass of 4.7 / 3.4 us, the other two at 2.9 to 3.0 / 2.2 us); sort / reverse separate crafterSub n = 50 000 1.23x to 1.26x (6.2 to 9.4 ms in every build). Each of these ranges is as wide inside one build as between builds.

Flagged by the strict rule at step1 (not step2), rechecked with 6 more alternated passes (`crafter-results-shared-classes/recheck/`, `sc-recheck.sh`):

| case | before (6 passes) | step1 (6 passes) | step2 (6 passes) |
|---|---|---|---|
| insert at head [0], n = 2 000, mixed, crafterSub | 13.8, 14.2, 14.4, 15.0, 17.5, 20.2 us | 12.8, 13.0, 14.0, 15.4, 16.1, 18.4 us | 16.3, 16.7, 16.7, 17.0, 18.3, 18.9 us |
| move one element [1000], n = 50 000, separate, crafterSub | 29.5, 29.6, 29.7, 31.2, 31.9, 32.5 us | 29.7, 30.2, 31.0, 31.3, 31.5, 32.1 us | 31.1, 31.8, 32.2, 32.4, 32.8, 32.9 us |

Step1 equals before in both. Step2 sits at the top of the range in both (about +13 % and +6 %); overlap holds, the criterion is met, but a reader of the subscriber column should keep an eye on these two.

## Main tables: `root field` and the cases the diagnosis asked to watch

See `SHARED-CLASSES-TABLES.md` for every case. Separate mode, crafter column, median of 3 passes (before / step1 / step2):

| case | MobX | before | step1 | step2 |
|---|---|---|---|---|
| n = 2 000 root field [0] | 0.94 us | 0.90 | 0.89 | 0.95 |
| n = 2 000 root field [500] | 0.90 us | 5.14 | 2.27 | 0.96 |
| n = 50 000 root field [0] | 1.26 us | 1.40 | 1.39 | 1.28 |
| n = 50 000 root field [1000] | 1.26 us | 5.05 | 2.96 | 1.29 |
| n = 2 000 element field [500] | 5.07 us | 3.52 | 4.14 | 3.49 |
| n = 2 000 set member (rotating) [500] | 1.05 us | 1.79 | 1.69 | 2.61 (passes 2.6, 1.6, 2.7; before 1.7, 1.8, 2.9) |
| n = 2 000 list reverse | 53.5 us | 17.6 | 17.2 | 16.5 |
| n = 50 000 list reverse | 1.12 ms | 483 us | 467 us | 464 us |
| n = 50 000 list sort | 4.54 ms (mixed) | 1.21 ms | 0.94 ms | 0.99 ms |

Mixed mode, crafter column, root field [0]: 1.53 / 1.53 / 1.54 us (n = 2 000) and 1.37 / 1.37 / 1.31 us (n = 50 000): unchanged, as expected (the mixed 0-reader rig was already polymorphic by construction). Mixed root field [500]: 1.33 / 1.36 / 1.29 us.

## Deviations

- The step1 commit message reads `wip(crafter): ...` and does not carry the suite state: it was pushed to GLaDOS to run the tests before I had the final text, and GLaDOS only accepts fast-forwards, so it was not rewritten. The state is recorded here and in the step2 message (same suite figures hold for both).
- The bench numbers are one machine and three passes; the target comparison is `MobX + 2 us` and the 5 % rule on pass ranges, as asked.
