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
