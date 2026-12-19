# Map order fix and lean emit: measured on GLaDOS

GLaDOS (node v22.23.4), every run under `flock ~/crafter.lock nice -n 10`, `node --expose-gc`, one process per variant (`--variants crafterSub` or `crafter`), 3 passes alternated build by build. Load at the start of the runs 2 to 3 (another agent measures on the same machine), so figures drift 10 to 20 % between passes. Protocol: `--warm 20000 --windows 5 --steps 1000 --rotate --no-stop` (n = 2 000 with readers 0 and 1 000 capped to 500, n = 50 000 with readers 0 and 1 000), cases `push / pop`, `set member`, `set member (rotating)`, `map value`, `insert at head`, `move one element`; reverse and sort as in `FINAL.md` (n = 2 000 warm 200 and 100 sort steps; n = 50 000 warm 20, 3 windows, 20 sort steps), 0 readers. Drivers: `_perf-ravioli/glados-mapfix.sh` (round 1) and `glados-mapfix2.sh` (round 2), aggregators `glados-agg-mapfix.js` and `glados-agg-mapfix2.js`; raw files `~/crafter-results-mapfix` and `~/crafter-results-mapfix2` on GLaDOS.

Builds (`~/crafter-builds/build-mapfix-*`, detached worktrees `mapfix-*`):

| name | commit | meaning |
|---|---|---|
| base | `9872212` | before the reorder lot |
| before | `d3c3772` | reorder lot with the Map order defect |
| after | `7137741` | `fix(crafter): map order when replaced cells sit next to a single touched resident` |
| lean | `212abd6` | `perf(crafter): emission of small changes allocates less` (on top of `after`) |

## Cause and fix of the Map order defect

`emit` took the short path when `stays.length <= 1` (one touched resident), which forgot the cells replaced in place by another instance (`set(k, other)`): such a cell is touched, stays in the collection and splits the untouched runs, so a resident touched next to it may have to move. The long path now runs when `stays.length + replaced.length > 1`; push / pop (one resident, nothing replaced) keeps the short path. The decision is still a function of (before, after) only. Suites at `7137741`: jest 26 suites 1103/1103, `tsc --noEmit -p test/types` and `-p tsconfig.json` clean (same at `212abd6`).

## Cost of the small-change path (round 2)

The leaves-only fast path of `emit` stayed in the same function as the closures of the general path, and a function whose inner closures capture its variables allocates their context on entry even when the step never reaches them. `212abd6` splits `emit` into a dispatcher, `emitLeaves` (no closure) and `emitTree`, and `emitTree` no longer allocates the two side arrays (reorders, cell values) nor does the five-way spread: the emitted batches are unchanged (1103/1103).

Medians of 3 passes, `crafterSub` (with a subscriber), 0 readers; the three cases of the reorder measure:

| case | n | base `9872212` | before `d3c3772` | after `7137741` | lean `212abd6` | lean / base |
|---|---|---|---|---|---|---|
| map value | 2 000 | 3.93 us | 3.73 us | 3.75 us | 2.20 us | 0.56x |
| map value | 50 000 | 4.39 us | 4.54 us | 4.39 us | 2.76 us | 0.63x |
| push / pop | 2 000 | 19.31 us | 18.74 us | 19.83 us | 11.39 us | 0.59x |
| push / pop | 50 000 | 18.37 us | 20.14 us | 20.15 us | 10.84 us | 0.59x |
| insert at head | 2 000 | 13.06 us | 13.16 us | 12.89 us | 13.11 us | 1.00x |
| insert at head | 50 000 | 13.44 us | 14.12 us | 13.47 us | 13.50 us | 1.00x |

Note that the measurer's `map value` loss (+56 to +70 %) did not reproduce at `d3c3772` in these separate processes (3.73 against 3.93 us at n = 2 000); at `212abd6` the case is 44 % faster than `9872212`, so the leaves-only path was paying for the context allocation in both. Criterion met: the three cases are within 5 % of `9872212` (faster for two, equal for `insert at head`).

Reverse and sort gains kept (`crafterSub`, 0 readers): n = 2 000 reverse 419.7 to 34.8 us, sort 222.5 to 60.5 us; n = 50 000 reverse 8.06 ms to 0.69 ms, sort 9.21 to 1.50 ms. Without a subscriber (`crafter`) nothing changes: reverse 16.8 / 16.4 us, sort 46.7 / 47.1 us at n = 2 000, 326 / 332 us and 907 / 897 us at n = 50 000 (base / lean).

## Full tables (round 2, median of 3 passes)

"verdict": ok = at most 1.05 x base; "over, overlap" = above 5 % but the passes of the two builds overlap (noise); OVER = above 5 % with disjoint passes.


### crafter, main-n2000

| case | base 9872212 | before d3c3772 | after 7137741 | lean 212abd6 | after/base | lean/base | verdict after | verdict lean |
|---|---|---|---|---|---|---|---|---|
| push / pop [0 readers] | 3.78 us | 3.81 us | 3.78 us | 3.78 us | 1.00x | 1.00x | ok | ok |
| map value [0 readers] | 1.26 us | 1.36 us | 1.28 us | 1.21 us | 1.02x | 0.96x | ok | ok |
| set member [0 readers] | 2.09 us | 1.40 us | 1.32 us | 2.04 us | 0.63x | 0.98x | ok | ok |
| set member (rotating) [0 readers] | 2.55 us | 1.69 us | 1.63 us | 2.56 us | 0.64x | 1.00x | ok | ok |
| insert at head [0 readers] | 5.86 us | 4.14 us | 4.38 us | 4.55 us | 0.75x | 0.78x | ok | ok |
| move one element [0 readers] | 2.49 us | 2.57 us | 2.52 us | 2.47 us | 1.01x | 0.99x | ok | ok |
| push / pop [500 readers] | 3.90 us | 3.95 us | 3.97 us | 4.57 us | 1.02x | 1.17x | ok | OVER |
| map value [500 readers] | 3.12 us | 3.26 us | 4.01 us | 3.69 us | 1.28x | 1.18x | over, overlap | over, overlap |
| set member [500 readers] | 1.62 us | 1.38 us | 1.39 us | 2.21 us | 0.86x | 1.36x | ok | over, overlap |
| set member (rotating) [500 readers] | 1.59 us | 1.52 us | 1.64 us | 1.52 us | 1.03x | 0.95x | ok | ok |
| insert at head [500 readers] | 3.94 us | 4.01 us | 3.92 us | 3.97 us | 1.00x | 1.01x | ok | ok |
| move one element [500 readers] | 2.61 us | 2.73 us | 2.68 us | 2.62 us | 1.03x | 1.00x | ok | ok |

### crafter, main-n50000

| case | base 9872212 | before d3c3772 | after 7137741 | lean 212abd6 | after/base | lean/base | verdict after | verdict lean |
|---|---|---|---|---|---|---|---|---|
| push / pop [0 readers] | 4.38 us | 4.39 us | 4.34 us | 4.42 us | 0.99x | 1.01x | ok | ok |
| map value [0 readers] | 1.81 us | 1.88 us | 1.85 us | 1.82 us | 1.02x | 1.00x | ok | ok |
| set member [0 readers] | 1.82 us | 1.83 us | 2.09 us | 1.81 us | 1.15x | 1.00x | over, overlap | ok |
| set member (rotating) [0 readers] | 3.05 us | 2.26 us | 2.56 us | 2.17 us | 0.84x | 0.71x | ok | ok |
| insert at head [0 readers] | 6.45 us | 5.85 us | 6.41 us | 6.51 us | 0.99x | 1.01x | ok | ok |
| move one element [0 readers] | 21.68 us | 21.22 us | 21.51 us | 22.72 us | 0.99x | 1.05x | ok | ok |
| push / pop [1000 readers] | 4.82 us | 4.87 us | 4.52 us | 4.66 us | 0.94x | 0.97x | ok | ok |
| map value [1000 readers] | 3.80 us | 4.70 us | 4.43 us | 3.85 us | 1.17x | 1.01x | over, overlap | ok |
| set member [1000 readers] | 1.97 us | 2.02 us | 1.98 us | 1.86 us | 1.01x | 0.95x | ok | ok |
| set member (rotating) [1000 readers] | 2.08 us | 2.19 us | 2.11 us | 2.44 us | 1.01x | 1.17x | ok | over, overlap |
| insert at head [1000 readers] | 4.37 us | 4.36 us | 4.40 us | 4.55 us | 1.01x | 1.04x | ok | ok |
| move one element [1000 readers] | 22.62 us | 22.19 us | 22.45 us | 22.77 us | 0.99x | 1.01x | ok | ok |

### crafter, sort-n2000

| case | base 9872212 | before d3c3772 | after 7137741 | lean 212abd6 | after/base | lean/base | verdict after | verdict lean |
|---|---|---|---|---|---|---|---|---|
| list reverse [0 readers] | 16.76 us | 16.44 us | 15.99 us | 16.41 us | 0.95x | 0.98x | ok | ok |
| list sort [0 readers] | 46.65 us | 45.78 us | 45.15 us | 47.12 us | 0.97x | 1.01x | ok | ok |

### crafter, sort-n50000

| case | base 9872212 | before d3c3772 | after 7137741 | lean 212abd6 | after/base | lean/base | verdict after | verdict lean |
|---|---|---|---|---|---|---|---|---|
| list reverse [0 readers] | 326.47 us | 330.02 us | 327.90 us | 331.88 us | 1.00x | 1.02x | ok | ok |
| list sort [0 readers] | 906.68 us | 896.26 us | 965.48 us | 897.21 us | 1.06x | 0.99x | over, overlap | ok |

### crafterSub, main-n2000

| case | base 9872212 | before d3c3772 | after 7137741 | lean 212abd6 | after/base | lean/base | verdict after | verdict lean |
|---|---|---|---|---|---|---|---|---|
| push / pop [0 readers] | 19.31 us | 18.74 us | 19.83 us | 11.39 us | 1.03x | 0.59x | ok | ok |
| map value [0 readers] | 3.93 us | 3.73 us | 3.75 us | 2.20 us | 0.95x | 0.56x | ok | ok |
| set member [0 readers] | 5.36 us | 5.49 us | 5.07 us | 5.04 us | 0.94x | 0.94x | ok | ok |
| set member (rotating) [0 readers] | 5.82 us | 6.63 us | 6.48 us | 4.84 us | 1.11x | 0.83x | over, overlap | ok |
| insert at head [0 readers] | 13.06 us | 13.16 us | 12.89 us | 13.11 us | 0.99x | 1.00x | ok | ok |
| move one element [0 readers] | 16.20 us | 15.97 us | 15.77 us | 15.80 us | 0.97x | 0.98x | ok | ok |
| push / pop [500 readers] | 12.31 us | 12.61 us | 13.41 us | 10.14 us | 1.09x | 0.82x | over, overlap | ok |
| map value [500 readers] | 5.12 us | 5.14 us | 5.14 us | 3.47 us | 1.00x | 0.68x | ok | ok |
| set member [500 readers] | 4.60 us | 5.23 us | 4.87 us | 5.98 us | 1.06x | 1.30x | over, overlap | over, overlap |
| set member (rotating) [500 readers] | 4.64 us | 5.52 us | 5.94 us | 5.04 us | 1.28x | 1.09x | over, overlap | over, overlap |
| insert at head [500 readers] | 12.19 us | 11.65 us | 11.60 us | 11.06 us | 0.95x | 0.91x | ok | ok |
| move one element [500 readers] | 16.51 us | 16.19 us | 16.97 us | 15.80 us | 1.03x | 0.96x | ok | ok |

### crafterSub, main-n50000

| case | base 9872212 | before d3c3772 | after 7137741 | lean 212abd6 | after/base | lean/base | verdict after | verdict lean |
|---|---|---|---|---|---|---|---|---|
| push / pop [0 readers] | 18.37 us | 20.14 us | 20.15 us | 10.84 us | 1.10x | 0.59x | over, overlap | ok |
| map value [0 readers] | 4.39 us | 4.54 us | 4.39 us | 2.76 us | 1.00x | 0.63x | ok | ok |
| set member [0 readers] | 5.83 us | 6.65 us | 6.09 us | 6.32 us | 1.04x | 1.08x | ok | over, overlap |
| set member (rotating) [0 readers] | 6.97 us | 5.96 us | 7.24 us | 6.84 us | 1.04x | 0.98x | ok | ok |
| insert at head [0 readers] | 13.44 us | 14.12 us | 13.47 us | 13.50 us | 1.00x | 1.00x | ok | ok |
| move one element [0 readers] | 34.39 us | 36.02 us | 34.87 us | 34.39 us | 1.01x | 1.00x | ok | ok |
| push / pop [1000 readers] | 12.31 us | 13.31 us | 14.52 us | 14.10 us | 1.18x | 1.15x | OVER | over, overlap |
| map value [1000 readers] | 4.99 us | 5.66 us | 5.73 us | 4.09 us | 1.15x | 0.82x | over, overlap | ok |
| set member [1000 readers] | 5.73 us | 5.72 us | 5.38 us | 5.40 us | 0.94x | 0.94x | ok | ok |
| set member (rotating) [1000 readers] | 5.34 us | 6.11 us | 6.16 us | 5.64 us | 1.15x | 1.06x | over, overlap | over, overlap |
| insert at head [1000 readers] | 13.81 us | 12.76 us | 12.78 us | 12.59 us | 0.93x | 0.91x | ok | ok |
| move one element [1000 readers] | 34.47 us | 35.93 us | 35.13 us | 33.75 us | 1.02x | 0.98x | ok | ok |

### crafterSub, sort-n2000

| case | base 9872212 | before d3c3772 | after 7137741 | lean 212abd6 | after/base | lean/base | verdict after | verdict lean |
|---|---|---|---|---|---|---|---|---|
| list reverse [0 readers] | 419.67 us | 35.41 us | 35.70 us | 34.78 us | 0.09x | 0.08x | ok | ok |
| list sort [0 readers] | 222.48 us | 65.07 us | 66.06 us | 60.52 us | 0.30x | 0.27x | ok | ok |

### crafterSub, sort-n50000

| case | base 9872212 | before d3c3772 | after 7137741 | lean 212abd6 | after/base | lean/base | verdict after | verdict lean |
|---|---|---|---|---|---|---|---|---|
| list reverse [0 readers] | 8.057 ms | 703.91 us | 705.23 us | 686.80 us | 0.09x | 0.09x | ok | ok |
| list sort [0 readers] | 9.209 ms | 1.599 ms | 1.549 ms | 1.498 ms | 0.17x | 0.16x | ok | ok |

## Residual flags

- `lean` OVER: `crafter push / pop [500 readers]` n = 2 000 (4.57 against 3.90 us). Without a subscriber `emit` is never called (only `hasNet`, untouched by these commits), the same case is 3.78 / 3.78 us with 0 readers, so this is noise of the loaded machine, not a loss of the commits.
- `after` OVER: `crafterSub push / pop [1000 readers]` n = 50 000 (14.52 against 12.31 us), `lean` 14.10 us overlaps base; the 0-reader case of the same size is 10.84 us at `lean` (0.59x). With readers the figure is dominated by the wake-up of the readers and varies from pass to pass; the other reader cases are within noise or faster.
- All other "over, overlap" rows are cases with high pass-to-pass variance that move in both directions between builds (for example `set member (rotating) [500]` is 1.28x at `after` and 1.09x at `lean`, no consistent direction).

## Round 1 (map order fix only, `d3c3772` against `7137741`, `crafter` and `crafterSub`, 3 passes)

`crafterSub`: no case loses more than 5 % (all verdicts ok in all four protocols, including reverse and sort). `crafter` (no subscriber, `emit` not called): flagged cases `map value [0]`, `set member [0]`, `set member (rotating) [0]` at n = 2 000 and `list sort` at n = 2 000 overlap (noise, one pass at 3 us against 1.2 us), `push / pop [500]` n = 2 000 (3.75 against 4.30 us) and `insert at head [1000]` n = 50 000 (4.49 against 4.72 us) have disjoint passes but cannot come from the fix (no `emit` call without a subscriber; the same cases are equal in round 2).
