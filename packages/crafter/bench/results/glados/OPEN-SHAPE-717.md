# Open shape of `observable()` at 717d51b: declared models, mixed process, observable against MobX

Machine: GLaDOS, node v22.23.4, every process under `flock ~/crafter.lock nice -n 10` (other agents measuring on the same lock). Builds `~/crafter-builds/l1-build-<sha>` (built with `--useDefineForClassFields`, as the `l1-build` driver of `bench/judge/judge.sh` does). Commit measured: `717d51b` (branch `feature/crafter-coeur`). Full tables next to this file in `open-shape-717/`.

## Status

| part | state |
|---|---|
| 1. Declared models only, `cf8da0a` (= `c2f15bd^`) against `717d51b`, judge, 10 passes | done (`~/crafter-judge/op717`, 10 passes): 3 LOSS, `frozen write` confirmed on 14 passes and traced to `a3d5def`; see "Declared-only judge" (the 5-pass provisional verdict is kept there for comparison) |
| 2. Mixed process (warm-up, interleaved), hydration, `--trace-deopt` | done, 6 passes per mode; conclusion corrected by Fable's study (section "Corrected reading") |
| 3. Observable against MobX | done, 5 passes (no subscriber), 3 passes (one subscriber) |

## 2. Mixed process: verdict, LOSS

Method. `bench/mixed-run.sh` runs the judge's sets `main`, `sub-main`, `inv-main`, `apply`, `types8` (protocol `--warm 20000 --windows 5 --steps 1000 --rotate`, one variant per process) plus hydration, n = 2 000 and 50 000, in three modes, 6 passes with the mode order rotated:
- `none`: declared-only process (the judge's process).
- `warm`: `bench/mixed-warm.js` preloaded (`node --require`) runs an observable workload first (40 rounds: pending nulls fixed, added keys, a collection dropped by assignment, keys removed, `destroy`, autoruns, `applyBatch` on an observable replica, object-valued added keys), in the same module instance as `bench.js`.
- `interleave`: the same warm-up, and `global.gc()` (which `bench.js` calls before every window, outside the timing) first runs 600 observable steps. Observable steps sit between the declared windows.
Aggregation `bench/mixed-agg.js`; rule of the judge (LOSS = median ratio above 1.05 and the passes of the mode all above the passes of `none`).

**Measured result (read it with the corrected reading below, section "Corrected reading of the mixed series"): the declared cases are slower in the timed windows when a warm-up workload ran in the same process, and the series does not show that `observable()` is the cause.** 66 cases: `warm` 15 LOSS, 20 slow?, 31 ok; `interleave` 26 LOSS, 27 slow?, 13 ok.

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

The base alone (observable objects created and one field written) already costs the leaf write 1.1 to 6.3 us. No open-shape feature (added keys, dropped collections, waiting nulls) is needed. **The first reading of this bisection (it is the presence of `observable()` objects that makes the shared paths polymorphic) is withdrawn: see the next section.** In this bisection `types x8 field write` did not move (1.6 against 1.6), while it did in the set run (1.41 to 6.32 in its own process): this one-run bisection says nothing about that case.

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

All bailouts counted are eager; the reason that grows is "wrong map" (main: 34 / 83 / 102). No watched function deoptimizes in a loop (counts of 0 to 10); the bailouts spread over about 70 to 80 functions against 27 in a declared-only process. These counts are only the first step of the mechanism (the `wrong map` bailouts while the declared case is warming up). They do not see the event that makes the timed windows slow: the discarding of optimized code at the first forced `gc()` (reason `weak objects`), which logs no bailout, only a `marking dependent code` line that `mixed-deopt.js` does not count (see the next section; my earlier reading, "loss of monomorphism", was incomplete). An IC-state check (`%DebugPrint` feedback) was not done: it needs `--allow-natives-syntax` and a change in the bench; to do if the fix needs it.

### Corrected reading of the mixed series (Fable's design study, `~/dev/_perf-ravioli/MIXED-PROCESS-DESIGN.md`, measured on PC1)

The figures above are kept; the conclusion "`observable()` slows declared models" is not supported. The study (same `bench.js` and `mixed-warm.js`, protocol of `mixed-run.sh`, n = 2 000, PC1, which is about twice as fast as GLaDOS) shows:
- **The same x5 to x7 appears with a declared warm-up.** `root field` 0.44 us alone, 2.75 after the observable warm-up, 2.60 after a declared warm-up of the same shape (control); `types x8 field write` 0.81, 2.94, 1.68.
- **It is a transient slow phase that the judge's protocol times.** The warm-up objects are dead when the bench starts. The first forced `gc()` (before window 1, after the 20 000 warm-up steps) removes their hidden classes, and V8 discards every optimized function compiled with them: 95 pieces of code in `bench.js`, reason `weak objects` in `--trace-deopt` (not counted by my `mixed-deopt.js`). The five timed windows are the ~5 000 steps in which V8 optimizes them again (~10 ms in all; the five windows read 3.11, 3.09, 2.37, 1.34, 1.05 us in one pass: a ramp, not a level). With 3 collections right after the warm-up, or the warm-up objects kept alive, `root field` is 0.5 to 0.7 us, not 2.4 to 2.8. My bisection ("the base alone gives 6.3 us") is this effect: any warm-up whose objects die produces it.
- **In steady state, with both families kept alive, `observable()` costs a declared model nothing or 0.04 us:** `root field` 0.84 us after the observable warm-up and 0.84 after the declared one (0.45 alone); `types x8` 1.14 and 1.19 (0.80 alone). What is left of the loss in steady state (0.27 to 0.49 us on `root field`) is the loss of the fast path a declared-only bench has because it writes one field of one type; a second field name of the same declared type, or eight declared types, gives the same.
- The Proxy is not involved.

My series has no declared control, no warm-up kept alive, and times the slow phase; it must not be quoted as a cost of `observable()`. What it does show is that a process that creates and drops many objects of any model type pays ~10 ms of re-optimization at its next full collection. A corrected mixed measure (declared control, warm-up kept alive, slow phase timed apart) is the study's, on PC1; not repeated on GLaDOS here.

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

Caveat (Fable's study): these figures were also taken in a slow phase (the world is rebuilt for each rep, the first reps are dropped but the objects of each rep die, and each rep restarts the re-optimization), so the write figures are inflated. The study measures a warm `write field` about 1.4x MobX, not 2.7x; the key steps (`add key`, `remove`, add + remove) are really slow, about 10 us. Treat the write rows as an upper bound and the key-step rows as the finding.

Reading: reads beat MobX (cheaper than the Proxy traps); writes, structure steps and key steps cost 2 to 13 times MobX, the price of a step that checks, emits and publishes. The key steps (`add key`, `remove`) are the widest gap at n = 2 000, where `remove` is 13x.

## Declared-only judge (`~/crafter-judge/op717`)

`cf8da0a` (`c2f15bd^`) against `717d51b`, all sets of `bench/judge/judge.sh` (main, mainsort, types1/4/8/16, frozen, ref, co, apply, applysort, branch, branch-vs, computed, sub-*, inv-*, rord-*), n = 2 000 and 50 000, 10 passes. LOSS = median ratio above 1.05 with non-overlapping passes. Provisional verdict at pass 5, final at pass 10, below.

### PROVISIONAL verdict, 5 passes (passes 1 to 5 of both builds; to be replaced by the 10-pass verdict)

`judge-agg.js`: 8 LOSS (6 outside the reorder bench), 0 gain.

| case | n | before | after | ratio |
|---|---|---|---|---|
| frozen write | 2 000 | 1.45 us | 1.57 us | 1.083x |
| frozen write | 50 000 | 1.42 us | 1.58 us | 1.111x |
| sub-branch: branch replace one field changed | 2 000 | 183.71 us | 195.51 us | 1.064x |
| sub-branch: branch replace one field changed | 50 000 | 185.06 us | 195.75 us | 1.058x |
| sub-branch: branch replace all changed | 50 000 | 186.01 us | 195.41 us | 1.051x |
| sub-main: insert at head | 50 000 | 35.85 us | 38.18 us | 1.065x |
| reorder `map full r=1024 m=1024 step default` | n/a | 1.023 ms | 1.183 ms | 1.156x |
| reorder `list partial r=6250 m=8 apply default` | n/a | 218.60 us | 241.95 us | 1.107x |

Watched cases (5 passes, none is a LOSS): leaf step `root field` 0.97 to 1.04 us (1.068x, ranges overlap) at n = 2 000 and 1.37 to 1.39 (1.017x) at 50 000; `sub-main root field` 1.028x; `inv-main root field` 0.853x; push / pop 0.936x and 1.045x (n = 50 000); `set member (rotating)` 1.010x (n = 2 000) and 1.119x (n = 50 000, overlap: the known bimodal case); `applyBatch` all ok except `map value` 1.079x (overlap); `world creation` 1.157x at n = 2 000 (overlap), 0.996x at 50 000; `main insert at head` 1.241x at n = 2 000 and 1.098x at 50 000 (both overlap). Not done yet: the 14-pass rerun of the LOSS sets and the bisection among `c2f15bd`, `43df84b`, `a8ad713`, `717d51b`; both after pass 10 (GLaDOS is busy with the judge).

### FINAL verdict, 10 passes (`op717`, full table `open-shape-717/judge-10-passes.md`)

LOSS (3, none in the reorder bench any more; 0 gain; witnesses within 9 %: session valid):

| case | n | before | after | ratio |
|---|---|---|---|---|
| frozen write | 50 000 | 1.40 us | 1.59 us | 1.132x |
| sub-branch: branch replace one field changed | 2 000 | 184.03 us | 194.64 us | 1.058x |
| sub-branch: branch replace one field changed | 50 000 | 185.55 us | 197.44 us | 1.064x |

Against the 5-pass provisional verdict: `frozen write` n = 2 000 (1.083x) and the other `sub-branch` and `sub-main insert at head` cells fell back to overlapping ranges; the two reorder LOSS (`map full r=1024 m=1024 step default`, `list partial r=6250 m=8 apply default`) disappeared; `frozen write` n = 50 000 and `sub-branch replace one field changed` stayed. 76 cells are above 1.05 with overlapping ranges (not a loss by the rule). Watched cases on 10 passes, none a LOSS: `root field` 1.061x (n = 2 000, overlap), 1.031x (n = 50 000); `sub-main root field` 1.007x; `inv-main root field` 0.894x; push / pop 0.973x and 1.033x; `set member (rotating)` 1.033x and 1.081x (50 000, overlap, bimodal); world creation 1.028x and 0.998x; `applyBatch` and hydration-related cases `ok`.

### Rerun alone, 14 passes (`op717-rerun`, sets `frozen` and `sub-branch`, `open-shape-717/rerun-14-passes.md`)

| case | n | before | after | ratio | verdict |
|---|---|---|---|---|---|
| frozen write | 2 000 | 1.44 us | 1.60 us | 1.110x | LOSS |
| frozen write | 50 000 | 1.38 us | 1.59 us | 1.157x | LOSS |
| branch replace one field changed | 2 000 | 184.36 us | 194.35 us | 1.054x | LOSS |
| branch replace one field changed | 50 000 | 186.58 us | 196.25 us | 1.052x | slow? (overlap) |
| branch replace all changed | 2 000 | 185.97 us | 193.40 us | 1.040x | ok |
| branch replace all changed | 50 000 | 185.50 us | 195.90 us | 1.056x | LOSS |

`frozen write` is a **confirmed LOSS**, +0.16 to +0.21 us on 1.4 us, stable at both n. The `branch replace` cells (the rebuild family, `c.create` instance assigned, with a subscriber) are at +4 to +6 %, +7 to +10 us on 185: borderline, the LOSS or not by the rule flips between cells.

### Bisection (`cf8da0a` before; one build after; 10 passes for `frozen`, 6 for `sub-branch`)

`frozen write` (n = 2 000 / 50 000): `c2f15bd` 1.005x / 1.019x ok; `43df84b` 1.031x / 1.019x ok; `a8ad713` 0.957x / 1.013x ok; `717d51b` 1.110x / 1.157x LOSS (14 passes). Between `a8ad713` and `717d51b` there is one code commit besides the tip's own observable-only fixes, `a3d5def`:
- `a8ad713` to `a3d5def`, 14 passes: 1.079x (overlap) / **1.111x LOSS** (n = 50 000).
- `a3d5def` to `717d51b`, 14 passes: 1.012x / 0.976x, ok.

**The guilty commit of `frozen write` is `a3d5def`** (D7/D8 choice 60: `-0` stored as `0` at every entry point, including the normalised copy of a frozen value; a Myers diff for scalar lists). Not `717d51b`.

`branch replace` (before `cf8da0a`, n = 2 000 / 50 000, one field changed; all changed): `c2f15bd` 1.046x / 1.029x and 1.020x / 1.023x; `43df84b` 1.007x / 1.039x and 1.006x / 1.037x; `a8ad713` 1.042x / **1.062x LOSS** and 1.049x / 1.046x; tip (14 passes) 1.054x / 1.052x and 1.040x / 1.056x. No jump at one commit: a drift of about +2 to +5 % that is already there at `c2f15bd`, `43df84b` and `a8ad713`, so it comes from the open-shape lot (groundwork and rounds 1 to 2) as a whole, not from the third round, and not from one commit. Not confirmed as a loss attributable to one change; reported as a diffuse +4 % on the rebuild path with a subscriber.
