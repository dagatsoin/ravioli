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

Cases: root field, element field, push / pop, map value, set member (and rotating), step without change, insert at head, move one element, list reverse / sort, `types x1 / x4 / x8 / x16` (write, read (100), create), frozen, reference (with nullify and the control), custom and opaque, `applyBatch` (all), `crafterSub` (main, reverse / sort, `types x8`), `crafterInv` (root field, move one element, reverse), and world creation. The sets are named in the header of `judge.sh` (`--sets` selects some). A session is void when `before` is more than 10 % away from the reference figures of the plan on the witnesses (the aggregator says so).
