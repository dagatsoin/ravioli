# Bench completion before the Crafter / Ravioli split (decision 8): new cases and reference figures

Machine: GLaDOS (4 threads, node v22.23.4, mobx 6.15.0), every run under `flock ~/crafter.lock nice -n 10`, load 1.4 to 2.8 at the start of runs (another agent measures on the same machine). Crafter core: HEAD `48e2730` (`src/` unchanged since `212abd6`), compiled with the `tsc` line of `bench/build.sh` into a detached worktree `~/crafter-builds/bc-head` (build `~/crafter-builds/bc-build-head`). Bench: `bench/bench.js` of `8374ef6` (the first bench commit is `9351620`; `8374ef6` fixes the recording of the batches of the rotating set at n = 2 000).

## What was added to `bench/bench.js`

The old cases are untouched: same names, same code, same order; the new ones come after them, have no reader (key `<name> [0 readers]`), and each builds its own small world per variant. Checked: the nine old cases measured with the old `bench.js` (`48e2730`) and with the new one on the same build, same protocol, give the same figures within noise (`bc-results/agg-oldmain-n2000.md` against `agg-main-n2000.md`: for example element field 1.4 / 1.5 us, map value 1.5 / 1.5, set member 1.7 / 1.7, push / pop 4.1 / 4.2).

| group | cases | MobX equivalent |
|---|---|---|
| more than four model types | `types xK field write`, `types xK field read (100)`, `types xK create`, K = 1, 4, 8, 16 distinct model types (different prop names, so different classes) written, read or created in turn in one process; x1 and x4 are the controls | plain observable objects of K shapes |
| `frozen` | `frozen write` (a new JSON value each step, deep-frozen by Crafter), `frozen read (100)` | `observable.ref` field (no freeze: lower cost than Crafter by construction) |
| `reference` | `reference write` (nullify field, null / target in turn), `reference retarget` (plain field changes target), `reference read (100)`, `reference nullify (add target / delete target)` (push a target and point to it, then pop it: the nullify runs), control `person add / delete (no reference)`; 1 000 targets, 1 000 holders | **no reference type in MobX**: an `observable.ref` field holding the object, no id, no integrity check; the nullify case is done by hand (the one referrer is cleared before the pop). A lower bound, not an equivalent |
| `custom` and `opaque` | `custom signal` (the object signals inside a step), `custom replace object`, `custom read (100)`, `opaque write` (two objects in turn), `opaque read (100)` | a nested observable (custom), an `observable.ref` field (opaque) |
| `applyBatch` | `applyBatch <case>` for root field, element field, push / pop, map value, set member, set member (rotating), insert at head, move one element, list reverse, list sort (step without change builds no batch, so it has none): the batches of the source container are recorded (JSON round trip) and applied one per operation on a twin made from the source's hydration; figure = us per batch | **none (n/a in the mobx column): Crafter only** |
| `inverse: true` | variant `crafterInv` = `crafterSub` with the container option `inverse: true` (batch subscriber, inverse patches built); opt-in through `--variants mobx,crafter,crafterSub,crafterInv`, the default set is unchanged; `median.js` adds the columns when present | n/a |

A "read (100)" figure is the time of 100 reads (divide by 100 for ns per read). All names are accepted by `--only`. `bench/README.md` documents it.

## Protocol of the reference

`node --expose-gc bench/bench.js --warm 20000 --windows 5 --steps 1000 --rotate --no-stop --readers 0`, n = 2 000 and n = 50 000, 3 passes; list reverse / sort and their `applyBatch` as in `FINAL.md` (n = 2 000: `--warm 200 --windows 5 --sort-steps 100`; n = 50 000: `--warm 20 --windows 3 --sort-steps 20`). Separate processes for n, pass, case group (main, sort, `types x1`, `x4`, `x8`, `x16`, frozen, reference, custom + opaque, applyBatch, applyBatch sort), and one process per variant group inside each: `mobx` + `crafter` together (ratio measured in place), `crafterSub` alone, `crafterInv` alone. The `types xK` cases are one K per process on purpose: the kernel functions see every model type of a process, so a process that ran x16 stays megamorphic. Figure = median over the 3 passes of the median of the windows. Raw files and aggregates: `bc-results/` (`<group>-n<N>-p<P>-<variants>.json|txt`, `agg-<group>-n<N>.md|json`, `log.txt`); drivers `_perf-ravioli/bench-completion2.sh` (reference) and `bench-completion.sh` (first round, see caveats); first round raw files: `bc-results-oneproc/`.

## Findings

1. **More than four model types: the megamorphic cost is real, beyond four, and bounded.** Between x4 and x8 (the same step, the same container, only the number of model classes written in turn changes), root-level field **write** goes from 0.9 us to 1.4 us (+55 %, +0.5 us, MobX 0.9 us); field **read** goes from 2.7 us to 7.6 us per 100 reads (27 to 75 ns per read, 2.8x; MobX 11.6 to 13.0 us); **create** from 5.8 us (x1) and 7.0 us (x4) to 7.5 us (x8) and 7.9 us (x16) (+36 % from x1 to x16; MobX about 17.5 us). x8 and x16 are the same: the cliff is at five hidden classes or more at a site (x4 is flat against x1), as the study predicted (+55 % on a root-field step at K = 5 to 16 containers). With a subscriber the write goes 1.1 us (x1), 1.3 (x4), 1.9 (x8), 2.0 (x16). The same at n = 50 000. Against the target none of the three is over: write +0.5 us over MobX (rule +2 us under 20 us), read 0.57x MobX, create 0.44x MobX. The figure to protect when the split touches the kernel is therefore **x8 write 1.4 us, x8 read 75 ns per read, x8 create 7.5 us**, not the x1 ones.
2. **`frozen`, `reference`, `opaque`: inside the target.** frozen write 1.4 us (MobX `observable.ref` 0.7 us, 2.1x, +0.7 us; Crafter deep-freezes the value, MobX does not), frozen read 17 ns (0.19x). reference write 1.5 us (1.54x, +0.5 us), retarget 2.1 us (2.1x, +1.1 us), read 36 ns (0.36x), nullify add / delete 5.2 us per step against 10.4 us by hand in MobX (0.50x), the control without a reference 3.8 us (so the reference and its nullify cost about 1.4 us per step on average). opaque write 1.1 us (1.30x, +0.3 us), read 29 ns. The MobX side of the references has no integrity (no id, no dangling check): read the ratios as an upper limit of the price of what Crafter adds.
3. **OUT OF TARGET: `custom signal`**: 4.8 us at n = 2 000 and 4.6 us at n = 50 000 against 1.1 us and 1.0 us for MobX (4.4x, +3.7 us; the rule is +2 us under 20 us). `custom replace object` (5.0 us, 0.41x MobX 12.4 us) and `custom read` (13 ns per read) are fine, so the cost is the signal path (listener call, last known state copy-on-write, deep JSON equality at commit). To be looked at before the custom path is declared closed; none of the old cases is concerned.
4. **`applyBatch`**: 7 to 16 us per batch for single-patch cases, 26 us for the move, 44 us (n = 2 000) and 1.2 ms (n = 50 000) for the reorder of the 250 / 6 250 elements of reverse and sort, with no difference between the twin without subscriber, with a subscriber and with `inverse: true` (within 10 %, apply does not build an inverse: Inv / Sub 0.9 to 1.2). A batch costs the same at n = 2 000 and n = 50 000 except the whole-list reorders. Compare with emission: a root field step is 1.1 us, its batch is applied in 6.8 us, six times more: **`applyBatch` has no target and no MobX equivalent; these figures are the baseline to hold when the split adds its decode / lookup hooks** (the study estimated 20 to 50 ns per patch: on the 6.8 us of a one-patch root-field batch that is 0.3 % to 0.7 %, below the noise of these figures; it can only be seen on batches with many patches).
5. **`inverse: true` (column "inverse")**: the step time with the inverse batch, against the subscriber, process alone: root field 1.1 -> 4.8 us (4.4x), element field 2.4 -> 5.6 us, map value 2.6 -> 7.1 us, set member 5.5 -> 9.0 us, push / pop 12.8 -> 17.6 us, move one element 15.4 -> 26.0 us (1.7x), list reverse 35 -> 82 us (2.3x) at n = 2 000 (n = 50 000: 0.69 -> 1.69 ms, 2.4x), list sort 1.5x to 1.6x. For big batches the inverse costs 1.3x to 1.7x; for the small ones it adds a fixed 3 to 4 us (the inverse array and its patch). Not part of the target; it is the price of undo.
6. **Caveat on the subscriber column.** `crafterSub` is much cheaper alone in its process than in a shared one: root field 1.1 us alone against 4.1 us when `mobx`, `crafter`, `crafterSub` and `crafterInv` share the process (first round, `bc-results-oneproc/`); `FINAL.md` (three variants in one process) shows 5.4 us. The shared-process figure is probably polluted by the other variants' feedback in the kernel (one variant emits, another does not); the cause was not profiled. Use one process per variant for the subscriber column, as this reference does; the figures of `FINAL.md` for the columns "sub" are not comparable with the ones here. In the first round a few base cases also came out over the target for the same reason (map value 1.96x at n = 50 000, reference retarget 3.6x, opaque write 4.1x at n = 2 000); they do not reproduce in separate processes.

## Reference figures, n = 2 000 (median of 3 passes, 0 readers)

Columns: MobX | Crafter | Crafter / MobX | Crafter + subscriber | Crafter + subscriber + inverse | inverse / subscriber. The old cases are repeated for the two last columns. Verdict: `ok` everywhere except where written.

| case | MobX | Crafter | C / M | Sub | Inv | Inv / Sub |
|---|---|---|---|---|---|---|
| root field | 1.0 us | 1.1 us | 1.04x | 1.1 us | 4.8 us | 4.41x |
| element field | 2.8 us | 1.5 us | 0.52x | 2.4 us | 5.6 us | 2.37x |
| push / pop | 14.8 us | 4.2 us | 0.28x | 12.8 us | 17.6 us | 1.37x |
| map value | 1.8 us | 1.5 us | 0.82x | 2.6 us | 7.1 us | 2.75x |
| set member | 1.5 us | 1.7 us | 1.08x | 5.5 us | 9.0 us | 1.62x |
| set member (rotating) | 1.2 us | 1.8 us | 1.47x | 5.7 us | 10.8 us | 1.91x |
| step without change | 1.2 us | 0.5 us | 0.43x | 0.6 us | 1.5 us | 2.63x |
| insert at head | 15.4 us | 4.8 us | 0.31x | 13.9 us | 19.5 us | 1.40x |
| move one element | 5.5 us | 2.8 us | 0.50x | 15.4 us | 26.0 us | 1.69x |
| list reverse | 53.9 us | 17.0 us | 0.32x | 35.2 us | 82.4 us | 2.34x |
| list sort | 120.1 us | 52.7 us | 0.44x | 73.5 us | 112.0 us | 1.52x |
| types x1 field write | 0.9 us | 0.9 us | 0.97x | 1.1 us | 4.7 us | 4.25x |
| types x1 field read (100) | 9.5 us | 2.6 us | 0.28x | 2.4 us | 2.4 us | 1.02x |
| types x1 create | 17.6 us | 5.8 us | 0.33x | 12.1 us | 15.7 us | 1.29x |
| types x4 field write | 0.9 us | 0.9 us | 0.97x | 1.3 us | 5.4 us | 4.16x |
| types x4 field read (100) | 11.6 us | 2.7 us | 0.23x | 2.5 us | 2.5 us | 0.99x |
| types x4 create | 17.6 us | 7.0 us | 0.40x | 13.8 us | 17.2 us | 1.25x |
| types x8 field write | 0.9 us | 1.4 us | 1.44x | 1.9 us | 6.3 us | 3.37x |
| types x8 field read (100) | 12.8 us | 7.6 us | 0.59x | 7.1 us | 7.0 us | 1.00x |
| types x8 create | 17.4 us | 7.5 us | 0.43x | 14.2 us | 16.3 us | 1.15x |
| types x16 field write | 0.9 us | 1.4 us | 1.53x | 2.0 us | 5.9 us | 2.99x |
| types x16 field read (100) | 13.0 us | 7.4 us | 0.57x | 7.0 us | 7.4 us | 1.06x |
| types x16 create | 17.9 us | 7.9 us | 0.44x | 13.7 us | 19.1 us | 1.40x |
| frozen write | 0.7 us | 1.4 us | 2.07x | 1.8 us | 5.1 us | 2.94x |
| frozen read (100) | 8.9 us | 1.7 us | 0.19x | 1.1 us | 1.1 us | 1.00x |
| reference write | 1.0 us | 1.5 us | 1.54x | 2.0 us | 5.5 us | 2.73x |
| reference retarget | 1.0 us | 2.1 us | 2.11x | 3.4 us | 8.5 us | 2.54x |
| reference read (100) | 9.9 us | 3.6 us | 0.36x | 3.3 us | 3.2 us | 1.00x |
| reference nullify (add target / delete target) | 10.4 us | 5.2 us | 0.50x | 12.0 us | 23.0 us | 1.92x |
| person add / delete (no reference) | 10.1 us | 3.8 us | 0.38x | 9.2 us | 17.2 us | 1.87x |
| **custom signal** | 1.1 us | 4.8 us | **4.38x, over** | 4.9 us | 5.9 us | 1.21x |
| custom replace object | 12.4 us | 5.0 us | 0.41x | 6.4 us | 9.1 us | 1.42x |
| custom read (100) | 17.4 us | 1.3 us | 0.07x | 0.7 us | 0.7 us | 1.00x |
| opaque write | 0.8 us | 1.1 us | 1.30x | 1.7 us | 5.3 us | 3.13x |
| opaque read (100) | 8.8 us | 2.9 us | 0.33x | 2.3 us | 2.3 us | 0.99x |
| applyBatch root field | n/a | 6.8 us | - | 6.5 us | 7.9 us | 1.22x |
| applyBatch element field | n/a | 11.6 us | - | 13.1 us | 8.6 us | 0.66x |
| applyBatch push / pop | n/a | 15.7 us | - | 15.7 us | 17.3 us | 1.10x |
| applyBatch map value | n/a | 11.0 us | - | 14.3 us | 15.4 us | 1.08x |
| applyBatch set member | n/a | 13.8 us | - | 13.4 us | 12.8 us | 0.95x |
| applyBatch set member (rotating) | n/a | 13.3 us | - | 12.6 us | 13.4 us | 1.07x |
| applyBatch insert at head | n/a | 16.0 us | - | 15.1 us | 17.4 us | 1.15x |
| applyBatch move one element | n/a | 25.9 us | - | 25.7 us | 24.7 us | 0.96x |
| applyBatch list reverse | n/a | 77.9 us | - | 83.7 us | 76.0 us | 0.91x |
| applyBatch list sort | n/a | 44.2 us | - | 43.8 us | 43.5 us | 0.99x |

## Reference figures, n = 50 000 (median of 3 passes, 0 readers)

| case | MobX | Crafter | C / M | Sub | Inv | Inv / Sub |
|---|---|---|---|---|---|---|
| root field | 1.3 us | 1.3 us | 1.05x | 1.6 us | 5.4 us | 3.30x |
| element field | 4.7 us | 2.0 us | 0.43x | 2.8 us | 7.2 us | 2.60x |
| push / pop | 19.6 us | 6.8 us | 0.35x | 10.4 us | 18.2 us | 1.75x |
| map value | 2.7 us | 2.3 us | 0.84x | 3.2 us | 5.8 us | 1.85x |
| set member | 3.2 us | 2.1 us | 0.66x | 6.2 us | 9.1 us | 1.47x |
| set member (rotating) | 1.3 us | 2.4 us | 1.93x | 5.9 us | 11.0 us | 1.88x |
| step without change | 1.4 us | 0.6 us | 0.40x | 0.6 us | 1.6 us | 2.78x |
| insert at head | 28.5 us | 18.7 us | 0.66x | 24.9 us | 30.7 us | 1.23x |
| move one element | 28.0 us | 24.7 us | 0.88x | 34.0 us | 44.1 us | 1.30x |
| list reverse | 1.10 ms | 449.0 us | 0.41x | 694.3 us | 1.69 ms | 2.43x |
| list sort | 4.54 ms | 1.20 ms | 0.26x | 1.55 ms | 2.54 ms | 1.64x |
| types x1 field write | 0.8 us | 0.9 us | 1.09x | 1.2 us | 4.6 us | 3.96x |
| types x1 field read (100) | 9.5 us | 2.6 us | 0.28x | 2.4 us | 2.4 us | 0.99x |
| types x1 create | 17.9 us | 5.8 us | 0.33x | 11.0 us | 15.2 us | 1.38x |
| types x4 field write | 0.9 us | 1.0 us | 1.07x | 1.2 us | 6.1 us | 5.11x |
| types x4 field read (100) | 11.4 us | 2.8 us | 0.24x | 2.6 us | 2.5 us | 0.98x |
| types x4 create | 17.9 us | 8.3 us | 0.46x | 11.8 us | 16.6 us | 1.41x |
| types x8 field write | 0.9 us | 1.4 us | 1.53x | 1.9 us | 5.0 us | 2.67x |
| types x8 field read (100) | 12.8 us | 7.3 us | 0.57x | 7.0 us | 7.1 us | 1.01x |
| types x8 create | 18.2 us | 7.8 us | 0.43x | 12.9 us | 17.7 us | 1.37x |
| types x16 field write | 0.9 us | 1.4 us | 1.55x | 1.9 us | 5.0 us | 2.68x |
| types x16 field read (100) | 12.8 us | 7.3 us | 0.57x | 7.4 us | 7.2 us | 0.97x |
| types x16 create | 17.9 us | 7.8 us | 0.44x | 13.6 us | 18.5 us | 1.36x |
| frozen write | 0.7 us | 1.4 us | 2.06x | 1.8 us | 5.9 us | 3.30x |
| frozen read (100) | 8.9 us | 1.7 us | 0.19x | 1.1 us | 1.1 us | 0.98x |
| reference write | 1.0 us | 1.5 us | 1.56x | 1.9 us | 5.5 us | 2.89x |
| reference retarget | 1.0 us | 2.1 us | 2.18x | 3.2 us | 7.7 us | 2.42x |
| reference read (100) | 9.8 us | 3.6 us | 0.37x | 3.3 us | 3.2 us | 0.99x |
| reference nullify (add target / delete target) | 10.3 us | 5.1 us | 0.50x | 14.4 us | 18.6 us | 1.29x |
| person add / delete (no reference) | 10.7 us | 3.8 us | 0.36x | 10.7 us | 16.8 us | 1.58x |
| **custom signal** | 1.0 us | 4.6 us | **4.44x, over** | 5.3 us | 5.6 us | 1.04x |
| custom replace object | 12.5 us | 4.9 us | 0.40x | 6.3 us | 8.2 us | 1.29x |
| custom read (100) | 17.4 us | 1.2 us | 0.07x | 0.6 us | 0.7 us | 1.08x |
| opaque write | 0.8 us | 1.1 us | 1.28x | 1.7 us | 3.1 us | 1.77x |
| opaque read (100) | 9.0 us | 2.9 us | 0.32x | 2.3 us | 2.3 us | 1.02x |
| applyBatch root field | n/a | 9.0 us | - | 7.1 us | 8.1 us | 1.14x |
| applyBatch element field | n/a | 12.0 us | - | 11.5 us | 12.6 us | 1.09x |
| applyBatch push / pop | n/a | 18.4 us | - | 19.0 us | 20.0 us | 1.05x |
| applyBatch map value | n/a | 13.9 us | - | 11.8 us | 14.0 us | 1.19x |
| applyBatch set member | n/a | 12.7 us | - | 13.0 us | 13.4 us | 1.04x |
| applyBatch set member (rotating) | n/a | 12.9 us | - | 14.0 us | 14.6 us | 1.05x |
| applyBatch insert at head | n/a | 16.6 us | - | 15.4 us | 17.5 us | 1.14x |
| applyBatch move one element | n/a | 29.1 us | - | 28.5 us | 25.4 us | 0.89x |
| applyBatch list reverse | n/a | 1.20 ms | - | 1.22 ms | 1.19 ms | 0.98x |
| applyBatch list sort | n/a | 1.22 ms | - | 1.20 ms | 1.23 ms | 1.02x |

## Cases out of target

Only one, in both sizes: **`custom signal`** (4.8 / 4.6 us against 1.1 / 1.0 us for MobX, +3.7 us over the +2 us rule). Every other case with a MobX counterpart is within the target (`ok`), including the five-or-more-types cases. `applyBatch` has no counterpart: no verdict.

## Caveats

- `reference` against MobX is a lower bound (no ids, no integrity, nullify by hand). `frozen` write in MobX does not freeze. Both favour MobX, so the ratios are pessimistic for Crafter.
- Noise: single steps of 1 to 2 us move by 10 to 20 % between passes; read the ratios of 1.4x to 2x on 0.7 to 2 us cases as +0.3 to +1.1 us, which is what the target rule uses.
- The `applyBatch` twin starts from the source's hydration and replays the recorded batches in order once (warm-up and windows included); batches are JSON-round-tripped before the timing.
- First round (`bc-results-oneproc/`, every variant in one process): kept as data on the shared-process effect (finding 6); its `applyBatch set member (rotating)` at n = 2 000 failed to record enough batches (fixed in `8374ef6`) and is not used.
- n = 200 and readers other than 0 were not measured for the new cases (the extended cases have no reader).
