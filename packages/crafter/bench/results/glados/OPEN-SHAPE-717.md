# Open shape of `observable()` at 717d51b: declared models, mixed process, observable against MobX

Machine: GLaDOS, node v22.23.4, every process under `flock ~/crafter.lock nice -n 10` (other agents measuring on the same lock). Builds `~/crafter-builds/l1-build-<sha>` (built with `--useDefineForClassFields`, as the `l1-build` driver of `bench/judge/judge.sh` does). Commit measured: `717d51b` (branch `feature/crafter-coeur`). Full tables next to this file in `open-shape-717/`.

## Status

| part | state |
|---|---|
| 1. Declared models only, `cf8da0a` (= `c2f15bd^`) against `717d51b`, judge, 10 passes | running (`~/crafter-judge/op717`); provisional verdict at pass 5 and final at pass 10 below (section "Declared-only judge") |
| 2. Mixed process (warm-up, interleaved), hydration, `--trace-deopt` | done, 6 passes per mode |
| 3. Observable against MobX | done, 5 passes (no subscriber), 3 passes (one subscriber) |

## 2. Mixed process: verdict, LOSS

Method. `bench/mixed-run.sh` runs the judge's sets `main`, `sub-main`, `inv-main`, `apply`, `types8` (protocol `--warm 20000 --windows 5 --steps 1000 --rotate`, one variant per process) plus hydration, n = 2 000 and 50 000, in three modes, 6 passes with the mode order rotated:
- `none`: declared-only process (the judge's process).
- `warm`: `bench/mixed-warm.js` preloaded (`node --require`) runs an observable workload first (40 rounds: pending nulls fixed, added keys, a collection dropped by assignment, keys removed, `destroy`, autoruns, `applyBatch` on an observable replica, object-valued added keys), in the same module instance as `bench.js`.
- `interleave`: the same warm-up, and `global.gc()` (which `bench.js` calls before every window, outside the timing) first runs 600 observable steps. Observable steps sit between the declared windows.
Aggregation `bench/mixed-agg.js`; rule of the judge (LOSS = median ratio above 1.05 and the passes of the mode all above the passes of `none`).

**Verdict: declared cases lose when an `observable()` workload ran in the same process.** 66 cases: `warm` 15 LOSS, 20 slow?, 31 ok; `interleave` 26 LOSS, 27 slow?, 13 ok.

Main figures (us, median of 6 passes; `none` range in brackets; ratios to `none`):

| case | n | none | warm | interleave |
|---|---|---|---|---|
| main: root field | 2 000 | 0.97 [0.88..1.13] | 6.94 (7.18x, LOSS) | 3.09 (3.20x, LOSS) |
| main: root field | 50 000 | 1.45 [1.39..1.52] | 7.36 (5.07x, LOSS) | 4.05 (2.79x, LOSS) |
| sub-main: root field | 2 000 | 1.26 [1.18..1.40] | 7.36 (5.82x, LOSS) | 4.99 (3.95x, LOSS) |
| types x8 field write | 2 000 | 1.41 [1.38..3.06] | 6.32 (4.50x, LOSS) | 3.81 (2.71x, slow?) |
| types x8 field write | 50 000 | 1.38 [1.35..1.39] | 6.27 (4.55x, LOSS) | 3.38 (2.45x, LOSS) |
| apply: applyBatch root field | 2 000 | 8.53 [8.23..9.76] | 16.81 (1.97x, LOSS) | 11.85 (1.39x, LOSS) |
| inv-main: root field | 2 000 | 5.95 [4.52..9.19] | 7.21 (1.21x, slow?) | 8.16 (1.37x, slow?) |
| main: element field | 2 000 | 1.47 [1.41..2.31] | 1.93 (1.31x, slow?) | 3.09 (2.10x, slow?) |
| main: map value | 2 000 | 1.66 [1.64..1.68] | 1.84 (1.11x, LOSS) | 2.24 (1.35x, LOSS) |
| main: set member (rotating) | 2 000 | 4.42 [4.26..4.82] | 5.09 (1.15x, LOSS) | 5.27 (1.20x, LOSS) |
| main: step without change | 2 000 | 0.54 [0.52..0.59] | 0.63 (1.17x, LOSS) | 0.70 (1.30x, LOSS) |
| main: move one element | 2 000 | 2.60 [2.50..2.64] | 2.90 (1.12x, LOSS) | 3.32 (1.28x, LOSS) |
| main: push / pop | 2 000 | 15.34 | 16.43 (1.07x, slow?) | 17.96 (1.17x, slow?) |
| main: insert at head | 2 000 / 50 000 | 16.89 / 28.68 | 1.00x / 1.00x, ok | 1.17x slow? / 0.99x ok |

The leaf write (`root field`, `types x8 field write`) is the main loss: 4.5x to 7x after a warm-up, 2.5x to 4x interleaved. The structural steps and `applyBatch` lose 5 to 30 %, mostly in `interleave`. Hydration of a declared world from its wire form is not affected: n = 2 000 95.7 ms [94.9..96.7] against 96.2 (warm) and 97.8 (interleave); n = 50 000 2 505 against 2 535 and 2 540 ms (all ok). The full 66-case table is `open-shape-717/mixed-table.md`. `set member (rotating)` is the known bimodal case (its `none` range is narrow here, 4.26..4.82, so the 1.15x is not the bimodal noise).

### Bisection of the warm-up

`MIXED_ONLY=<parts>` (n = 2 000, 20 rounds, one run each, `root field` in us; read as indicative, not a judge verdict):

| warm-up | root field |
|---|---|
| none (declared-only) | 1.1 |
| base only (create observable objects, write one field in a step) | 6.3 |
| + pending (null then a number) | 7.1 |
| + added key | 5.5 |
| + collections (push, map set) | 4.2 |
| + collection dropped by assignment | 5.4 |
| + key removed | 4.7 |
| + `applyBatch` on an observable replica | 5.4 |
| + object-valued added keys | 6.2 |
| + autoruns | 5.5 |
| + pending and added key | 7.7 |

The base alone (observable objects created and one field written) already costs the leaf write 1.1 to 6.3 us. No open-shape feature (added keys, dropped collections, waiting nulls) is needed: it is the presence of `observable()` objects in the process that makes the shared paths (setters, `pub`, `link`) polymorphic. In this bisection `types x8 field write` did not move (1.6 against 1.6), while it did in the set run (1.41 to 6.32 in its own process): this one-run bisection says nothing about that case. A fix has to target the base (what the first `observable()` object does to the shared setter and `pub` feedback), not one of the open-shape functions.

### `--trace-deopt` (n = 2 000, one process per mode, bailouts; none / warm / interleave)

| set | total bailouts | distinct functions |
|---|---|---|
| main | 47 / 123 / 146 | 27 / 70 / 79 |
| sub-main | 57 / 124 / 154 | |
| inv-main | 22 / 94 / 114 | 18 / 62 / 74 |
| apply | 76 / 144 / 171 | 41 / 73 / 83 |
| types8 | 11 / 87 / 103 | |

Watched functions (counts of bailouts):

| function | main | sub-main | inv-main | apply | types8 |
|---|---|---|---|---|---|
| `pub` | 0 / 1 / 1 | 1 / 0 / 1 | 0 / 1 / 1 | 1 / 1 / 1 | 0 / 1 / 1 |
| `link` (AFTER_VIEW.link) | 2 / 6 / 8 | 4 / 8 / 10 | 0 / 4 / 6 | 4 / 8 / 10 | 0 / 4 / 6 |
| `$check` (Coll.$check) | 3 / 5 / 6 | 3 / 5 / 6 | 1 / 3 / 4 | 3 / 4 / 6 | 0 / 2 / 2 |
| setters (`set`) | 1 / 1 / 3 | 1 / 1 / 3 | 0 / 1 / 2 | 1 / 2 / 3 | 0 / 1 / 2 |
| `fromWire` | | | | 3 / 4 / 3 | |
| `slotFromWire` | | | | 1 / 1 / 2 | |

All bailouts are eager; the reason that grows is "wrong map" (main: 34 / 83 / 102). No watched function deoptimizes in a loop (counts of 0 to 10); the bailouts spread over about 70 to 80 functions against 27 in a declared-only process. The mechanism is a loss of monomorphism (more shapes at the same sites), not a deopt storm on one function. An IC-state check (`%DebugPrint` feedback) was not done: it needs `--allow-natives-syntax` and a change in the bench; to do if the fix needs it.

### Found on the way: `applyBatch` on an observable replica

`bench/mixed-repro.js <build>`: on a replica of an `observable()` container, the patch `add` of a key whose value is an object is ignored without error (the replica differs from the source), and the next patch that touches that key throws `BAD_PATCH: no field "k"`. Scalar and list values are fine (replica equals source).

| source steps | result on the replica |
|---|---|
| `o.k = { z: 0 }` | ok, replica differs |
| then `o.k = { z: 1 }` | `BAD_PATCH no field "k"` |
| then `o.k.z = 5` | `BAD_PATCH no field "k"` |
| then `remove(o, "k")` | `BAD_PATCH no field "k"` |
| `o.k = 1` then `o.k = 2` | ok, equal |
| `o.k = [1]` then `o.k.push(2)` | ok, equal |

This is a correctness finding, not a measure: to report to the lot owner (open shape, replica side).

## 3. Observable against MobX

`bench/observable-bench.js` (not committed before: the previous agent's file, extended here with two cases `add + remove key, same step` and `add key then remove, two steps`, and `--sub 1` for one batch subscriber), `bench/observable-run.sh`, `bench/observable-table.js`. One variant per process, ns per operation, median of 7 reps (2 dropped), median over passes. "Count mode": a step with no subscriber goes through `hasNet`, which calls `emit` when `opn` is not empty (a key added or removed); these are the rows `add key`, `remove key`, `add + remove key, same step`, `add key then remove` with no subscriber (`obs0.md`) and with one subscriber (`obs1.md`).

No reader, no subscriber, 5 passes (ns; observable() / MobX; observable() / declared):

| case | n = 2 000 observable | MobX | ratio | n = 50 000 observable | MobX | ratio |
|---|---|---|---|---|---|---|
| create from a plain object | 51 667 | 40 817 | 1.27 | 50 994 | 30 937 | 1.65 |
| read field | 274 | 541 | 0.51 | 116 | 626 | 0.19 |
| write field (update) | 4 438 | 1 643 | 2.70 | 5 088 | 2 523 | 2.02 |
| list push / pop | 9 883 | 2 813 | 3.51 | 14 281 | 4 817 | 2.96 |
| map set | 2 025 | 1 514 | 1.34 | 3 815 | 2 819 | 1.35 |
| first write of a pending field | 5 575 | 1 432 | 3.89 | 5 231 | 1 057 | 4.95 |
| add key | 16 203 | 4 293 | 3.77 | 16 113 | 2 451 | 6.57 |
| read added key | 362 | 584 | 0.62 | 239 | 524 | 0.45 |
| `keys(obj)` | 598 | 1 029 | 0.58 | 506 | 764 | 0.66 |
| `remove` | 20 554 | 1 561 | 13.2 | 13 115 | 2 536 | 5.17 |
| add + remove key, same step (count mode, net nothing) | 20 462 | 3 831 | 5.34 | 16 130 | 8 833 | 1.83 |
| add key then remove, two steps | 19 139 | 2 353 | 8.13 | 19 016 | 4 236 | 4.49 |

Against the same model declared: write field 3.8x (n = 2 000) and 3.1x (n = 50 000), push / pop 2.0x, map set 1.4x, create 1.2x; reads are 1.15x.

With one reader per object (autorun reading five fields and `keys(o)`): write field 1.8x / 2.2x MobX (10.8 us and 23.7 us), push / pop 2.3x / 1.9x, add key 2.0x / 2.3x, remove 2.8x / 1.9x, add + remove in one step 1.9x / 1.1x; reads 0.4x / 0.2x. With one batch subscriber (3 passes, `obs1.md`, MobX has none): the structural key steps cost 18 to 27 us; add + remove key same step 20.1 us (n = 2 000) and 18.0 us (n = 50 000) with a subscriber against 20.5 / 16.1 without, so the count mode through `emit` costs about the same as producing the patches: a key step goes through `emit` either way.

Reading: reads beat MobX (cheaper than the Proxy traps); writes, structure steps and key steps cost 2 to 13 times MobX, the price of a step that checks, emits and publishes. The key steps (`add key`, `remove`) are the widest gap at n = 2 000, where `remove` is 13x.

## Declared-only judge (`~/crafter-judge/op717`)

`cf8da0a` (`c2f15bd^`) against `717d51b`, all sets of `bench/judge/judge.sh` (main, mainsort, types1/4/8/16, frozen, ref, co, apply, applysort, branch, branch-vs, computed, sub-*, inv-*, rord-*), n = 2 000 and 50 000, 10 passes. LOSS = median ratio above 1.05 with non-overlapping passes. Provisional verdict at pass 5, final at pass 10: pending, added below.
