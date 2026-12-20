# Crafter against MobX bench

Run everything through the heavy-job wrapper (`~/dev/_perf-ravioli/lourd.sh`), from `packages/crafter`.

## Files

- `bench.js`: one pass, every case with three variants (`mobx`, `crafter` without subscriber, `crafterSub` with one batch subscriber).
- `median.js` / `median.sh`: median of several passes as a table (verdict: 1.2x above 20 us, +2 us below, 1.5x for `list reverse` and `list sort`).
- `build.sh [folder]`: compile the current core (`src/index.ts`) to `folder` (default `bench/.build`).

## Choosing the Crafter build

```
bench/build.sh bench/.build-$(git rev-parse --short HEAD)
node bench/bench.js --crafter bench/.build-<sha> ...
```

`--crafter` takes a build folder (or its `index.js`). `.build*/` folders are ignored by git. Without it, `bench/.build` is used.

## Cases

root field, element field, push / pop, map value, set member (always key 7), set member (rotating) (the key moves every two steps), step without change, list reverse, list sort (ascending then descending on the field `n`), insert at head, move one element.

- `list reverse`: Crafter uses the native `list.reverse()` when it exists, else n/2 `swap`. The run prints which one. MobX: `replace(slice().reverse())`.
- `list sort`: Crafter `list.sort(cmp)` when it exists, else the case is `n/a`. MobX: `replace(slice().sort(cmp))`.

## Extended cases (before the Crafter / Ravioli split)

They come after the cases above (same names, same figures for those), have no reader (key `<name> [0 readers]`), and each builds its own small world per variant. Names: `types xK field write`, `types xK field read (100)`, `types xK create` (K = 1, 4, 8, 16 distinct model types in one process; x1 and x4 are the controls), `frozen write`, `frozen read (100)`, `reference write`, `reference retarget`, `reference read (100)`, `reference nullify (add target / delete target)`, `person add / delete (no reference)`, `custom signal`, `custom replace object`, `custom read (100)`, `opaque write`, `opaque read (100)`, and `applyBatch <case>` for root field, element field, push / pop, map value, set member, set member (rotating), list reverse, list sort, insert at head, move one element (Crafter only; MobX is n/a; figure = us per batch). A "read (100)" figure is us per 100 reads. All are selectable by `--only`. MobX equivalents: `observable.ref` for frozen, reference (no integrity: lower bound) and opaque; a nested observable for custom.

The fourth variant `crafterInv` (opt-in through `--variants mobx,crafter,crafterSub,crafterInv`) is `crafterSub` with the container option `inverse: true`. Run the `types xK` cases one K per process when the megamorphic effect must be isolated.

## Two protocols

Cold (historical, kept for continuity with the earlier results; this is the default):

```
bench/median.sh 2000            # 5 passes, 1 000 steps, warm 6, 1 window, fixed order
~/dev/_perf-ravioli/lourd.sh node bench/bench.js --nodes 2000 --steps 1000
```

The 6-step warm-up leaves the JIT cold and the variants always run in the same order (mobx, crafter, crafterSub), so the first Crafter case pays for the compilation.

Warm (fair comparison):

```
bench/median.sh 2000 5 --warm 3000 --windows 7 --rotate     # node needs --expose-gc for the gc, see below
~/dev/_perf-ravioli/lourd.sh node --expose-gc bench/bench.js --nodes 2000 --steps 1000 --warm 3000 --windows 7 --rotate --json out.json
```

- `--warm N`: warm-up steps per variant and case (same for the three).
- `--windows K`: K windows of `--steps` steps; the figure is the median of the K windows (all windows are kept in the JSON under `windows`).
- `--rotate`: the order of the variants turns from one window and one case to the next.
- `global.gc()` before every window when node runs with `--expose-gc` (`median.sh` runs plain `node`: edit the command or call `bench.js` directly if you want the gc).

- `--variants <list>`: comma list among `mobx`, `crafter`, `crafterSub`; only those variants are created and measured (default: the three). Use it to run each variant in its own process (`--variants crafter`, then `--variants crafterSub`, then `--variants mobx`), so one variant's JIT profile cannot change another's. A variant left out has no key in `cases`, `wakes`, `creation` and `windows` of the JSON (`median.js` prints `-` for it); the JSON also gets `variants` (the list that ran). `--variants mobx,crafter` keeps the pair together. An unknown name is an error (exit 1). Same columns and format otherwise; the 2x stop rule needs both `mobx` and `crafter` in the run.

Other options: `--readers 0,1000`, `--only "a,b"`, `--sort-steps N` (steps of reverse and sort), `--lib`, `--no-stop`, `--stop-ratio`. The 2x stop rule is on by default; with the cold protocol it can fire on a first, still cold case, so use `--no-stop` for a full table.

## Judging a lot of the split (`bench/judge/`, lot L0)

One driver and one aggregator that judge a lot of the Crafter / Ravioli split at 5 %: the parent commit against the lot's commit, on GLaDOS.

- `judge/judge.sh`: takes `--before <sha>` and `--after <sha>`, builds both (worktree `~/crafter-builds/l0-wt-<sha>`, build `~/crafter-builds/l0-build-<sha>`, the same `tsc` line as `build.sh`), then runs the protected cases in the reference protocol (`node --expose-gc bench/bench.js --warm 20000 --windows 5 --steps 1000 --rotate --no-stop --readers 0`) at n = 2 000 and 50 000. One variant per process (`crafter`, `crafterSub` alone, `crafterInv` alone), one case group per process, one K of `types xK` per process, list reverse / sort and their `applyBatch` with the reduced warm-up of `BENCH-COMPLETION.md`. Passes are alternated (before, after, then after, before), every process under `flock ~/crafter.lock nice -n 10`. The same `bench.js` runs for both builds. A pass whose json exists is skipped: a stopped run resumes with the same command. `--before` equal to `--after` is an A/A run (the second build gets the suffix `-aa`).
- `judge/judge-agg.js <folder>`: per case, the median over the passes of each build, the range of the passes, the ratio after / before, and the verdict: `LOSS` when the median ratio is above 1.05 and the ranges of the passes do not overlap (min after above max before), `gain` at 0.90 or less without overlap, `slow?` above 1.05 with overlap, else `ok`. It also lists the losses and gains, checks the witnesses (`root field`, `types x8 field write`) against the reference figures of the plan, and reports world creation. With `--aa` it adds the noise analysis: every subset of k passes judged as a lot, before and after swapped, and the smallest k that keeps each case under 5 %.

```
git -C <worktree> push glados:crafter-remote.git feature/crafter-coeur:feature/crafter-coeur
ssh glados 'cd ~/crafter && git pull --ff-only'
ssh glados 'bash -s -- --before <parent> --after <lot> --passes <N> --name <name> --detach' < bench/judge/judge.sh   # N: see results/glados/AA-PASS.md
ssh glados 'tail -3 ~/crafter-judge/<name>/log.txt'
ssh glados 'node ~/crafter/packages/crafter/bench/judge/judge-agg.js ~/crafter-judge/<name>' > verdict.md
```

Computed cases (`bench.js`, Crafter and MobX equivalent, on the main world of n nodes, no reader): `computed write` (an autorun reads a computed, its source `counter` is written in a step), `computed write + read in step` (the step also reads the computed), `computed switches sources in step` (`top = gold >= 50 ? price : 0`: the step flips `gold`, writes `price` and reads `top` inside the step, so the sources of the computed change within the step, the scenario of the wake-up fix `b67d203`), `computed chain x2` and `computed chain x3` (an autorun reads the last of 2 or 3 chained computeds, the source is written). Sets `computed` and `sub-computed` of the judge. MobX alone: `node bench/bench.js --lib mobx --nodes 2000 --only "computed write,..."`.

Branch replacement cases (`bench.js`, Crafter against MobX; baseline and judge of the lot that reconciles an assigned branch by id, decision D7): a root holds a branch (two leaves, a nested model of two leaves, a list of 10 models of three leaves) and a filler list that brings the world to n nodes. Two families. `branch plain ...` assigns the plain input (contract of choice 55: reconciled by id); the core refuses a plain input with `INVALID_VALUE` until the reconcile lot lands, so these cases probe once at setup and are n/a (absent from the json, skipped by the judge) until then. `branch replace ...` assigns an instance made by `c.create` (a move by contract: the rebuild cost, works today; MobX: a new observable replaces the branch, the same for both families). The cases of the rebuild family: `branch replace identical` (same content every time), `branch replace one field changed` (the title alternates between two values), `branch replace all changed` (every leaf changes), each also with 20 readers (`... (20 readers)`: autoruns reading a leaf of the branch through the root). Today Crafter makes a new instance (`c.create`) on each assignment, so every case emits the whole branch and wakes every reader; MobX replaces the branch by a new deep observable. After the D7 lot, `identical` should emit nothing and wake nobody, and `one field changed` should wake the readers of that field only. Judge sets `branch` (crafter), `sub-branch` (with a batch subscriber) and `branch-vs` (mobx and crafter in one process, for the ratio in place).

Cases: root field, element field, push / pop, map value, set member (and rotating), step without change, insert at head, move one element, list reverse / sort, `types x1 / x4 / x8 / x16` (write, read (100), create), frozen, reference (with nullify and the control), custom and opaque, `applyBatch` (all), `crafterSub` (main, reverse / sort, `types x8`), `crafterInv` (root field, move one element, reverse), and world creation. The sets are named in the header of `judge.sh` (`--sets` selects some). A session is void when `before` is more than 10 % away from the reference figures of the plan on the witnesses (the aggregator says so).

The reorder bench (next section) is part of the same run: sets `rord-list`, `rord-map`, `rord-set` (reduced grid: r = 64, 1 024, 6 250 for the list and the partial map, r = 64, 1 024 for the set and the full map and set, because r = 6 250 costs minutes there; m = 1, 3, 8, 32, 128, 1 024, 6 250 where m <= r, and m <= r / 2 for map and set), `rord-full-list`, `rord-full-map`, `rord-full-set` (the whole collection reordered) and `rord-sizes` (batch bytes of reverse and sort), once per pass. Each figure (step with a subscriber in the move, reorder and default forms, step without subscriber, `applyBatch`, bytes) is a case of the aggregator, with the same verdict rule. The `default` form is the one that regresses when the engine changes; `move` and `reorder` are the forced forms, which show where the threshold should sit. `--sets rord-list,rord-map,...` runs the reorder part alone.

## Reorder threshold bench (`bench/reorder/`)

The permanent form of the threshold spike of choice 52 (method and results of the spike: `results/glados/REORDER-PATCH.md`, section 6; results of this bench: `results/glados/REORDER-BENCH.md`). It compares one version of the engine with another on the reorder of collections (list, `Map`, `Set`), and tells where the switch from the `move` form to the `reorder` form of a batch should be.

- `reorder/reorder-spike.js BUILD KIND [--mode partial|full] [--rs ...] [--ms-list ...] [--win 5] [--ms 25]` (KIND: `list`, `map`, `set`): for each (r, m), r residents of which m move (list: m / 2 pairwise swaps, one `move` for m = 1; map and set: m residents deleted and added again; `--mode full`: list reverse, map and set clear and refill in reverse), it prints one JSON line with the step cost with a batch subscriber in the `move` form, in the `reorder` form and in the `default` form (the build as it is), the same step without a subscriber, the `applyBatch` cost of those batches on a twin, the bytes and the patch kinds of each batch, and `m_true`, the number of residents that really moved. Run it with `node --expose-gc`, under the heavy-job wrapper (`flock ~/crafter.lock nice -n 10` on GLaDOS).
- How the form is forced, without touching `src/`: there is no switch in the engine, so the bench rewrites, in memory only, the six places of the rule in the text of the build's `emit.js` while it is loaded (`m >= 3` becomes `m >= MIN`, `8 * m > r` becomes `RATIO * m > r`; MIN = 1e9 gives the `move` form, MIN = 1 with RATIO = 1e9 the `reorder` form), on a fresh load of the build for each form. Nothing is written on disk. A bench-only path outside `src/` is not possible: the thresholds are literals inside `emit`. Every pattern must be found exactly once; if a later `emit.ts` words the rule differently the bench prints `{"unpatchable": ...}` and measures the default form only (update `SUBS` in the script to get the forced forms back). The batches confirm the form (`ops`).
- `reorder/reorder-tables.js file.jsonl [...]`: markdown tables per (kind, mode) and the crossover per r (smallest m from which reorder is cheaper for the step, for step + apply, and in bytes).
- `reorder/reorder-sizes.js label=BUILD [...]`: patches and bytes of list reverse, sort ascending and sort descending, at n = 2 000 and 50 000, with and without `inverse: true`.

```
ssh glados 'cd ~/crafter/packages/crafter && flock ~/crafter.lock nice -n 10 node --expose-gc bench/reorder/reorder-spike.js ~/crafter-builds/l0-build-<sha> list --rs 64,1024,6250 --ms-list 1,3,8,32,128,1024,6250' > list.jsonl
node bench/reorder/reorder-tables.js list.jsonl
```

To compare two versions, use `judge/judge.sh` (above): it runs this bench for both builds, alternated, and judges each figure.

## Nested transactions (choice 61 of `spec/API.md`)

`nested.js` is the driver of the nested cases (fields, lists, maps, sets, links, references, computed values, a proposal, the guard of
the log) and of the `nullify` removal; `bench.js --bytes` gives the bytes allocated per step. `nested-run.sh <folder> <passes> <build>...`
runs the whole series for several builds, alternated, under `flock ~/crafter.lock nice -n 10`; `nested-extra-run.sh` runs a few cases
alone; `nested-agg.js <out folder>` prints the tables and the criteria of the review. A build without `transaction` (before the lot) runs
the kept cases inline through `c.step`. Report and figures of PC2: `results/pc2/NESTED.md`.

Measure of the nested-cost fixes (`results/pc2/NESTED-FIXES.md`): `nested-agg.js` judges the revised budgets of `NESTED-ARBITRATION.md`
(empty 90 ns, refused at most 0.2 us over kept, units counted per header / cell / link, bytes +28 per created cell, +616 for a branch
replacement); `nested-fixes-run.sh <folder> <nodes> <passes> <only|-> <build>...` runs the 47 timed cases of `bench.js` (or a few of them) for
two builds at any node count, `nested-fixes-agg.js <out> <before> <after>` judges them (LOSS rule of `judge/judge-agg.js`).

## Instance assignment, `getById`, `replaceAt` (choices 62, 63, 64)

`assign.js` (cases A to D of choice 62: readers `through` the field or `holders` of a node, one configuration per process), `get-by-id.js` (choice 63: `find`,
`loop`, `getById`, with and without 1 000 readers), and in `bench.js` the cases `list splice` and `list replaceAt` (choice 64). `assign-run.sh <folder> <passes> <after> <before> [mobx]`
runs the matrix for two builds, alternated, under `flock ~/crafter.lock nice -n 10`; `assign-agg.js <out> <after> <before>` judges it. Report: `results/pc2/WALKER.md`.

## Confirmation of the nested-cost fixes 9 to 11 (`NESTED-ARBITRATION-2.md`)

`nested.js` has the root variants of the creating cases (`push5Root`, ...); `bench.js --bytes` refuses a window above half the young generation (`--semi-mb`, run with
`--min-semi-space-size=256 --max-semi-space-size=256`). `nested-arb2-run.sh` (modes `n1`, `n8`, `bb*`, `bytecode`), `nested-arb2-queue.sh` (the whole measure), `nested-arb2-iso.sh`
(four builds side by side) and `nested-arb2-agg.js <out> <big50k> <coll2k> [base old new twin]` (old and new criterion, case by case). Report: `results/pc2/NESTED-FIXES-2.md`.
