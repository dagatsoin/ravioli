# Reorder patch (choice 52): measured before / after, and the threshold spike

GLaDOS (4 cores, node v22.23.4), everything under `flock ~/crafter.lock nice -n 10`, `node --expose-gc`. Another agent measured and ran jest on the same machine in the meantime (the lock serialises the benches, not the jest runs): load 0.7 to 2.8 during the passes, so figures drift by 10 to 20 % between rounds (see "Reading the numbers").

Builds (compiled with the `tsc` line of `GLADOS.md`, one folder per commit under `~/crafter-builds/`):

| build | commit | meaning |
|---|---|---|
| `build-ro-before` | `9872212` | before `ea840a6` (the `cef9755` fix touches no emit code) |
| `build-ro-after` | `ea840a6` | reorder patch, first version |
| `build-ro-after2` | `bd584ed` | decision reads the collection first when the touched residents reach the threshold |
| `build-ro-after3` | `f7aae63` | bulk change decided by a small function, single-stay changes skip the order computation |
| `build-ro-after4` | `5c3458d` | final: small changes pay less for the decision |

Each build folder was checked against its commit (`git log -1` in `~/crafter-builds/ro-<name>`, same name, and `emit.js` of `after3` and `after4` differ).

## 1. Protocol and what was run

Round 4 (the author's, finished on GLaDOS in `~/crafter-results-ro4`, 193 files, driver `ro4-run.sh`, aggregator `ro-agg.js`): `before` against `after4` (= `5c3458d`), 3 alternated passes, both compared in processes of their own (`--variants mobx|crafter|crafterSub`) and in one mixed process.
- main protocol: `--warm 20000 --windows 5 --steps 1000 --rotate --no-stop`, n = 2 000 (readers 0 and 500) and n = 50 000 (readers 0 and 1000), the 9 cases `root field, element field, push / pop, map value, set member, set member (rotating), step without change, insert at head, move one element`;
- reverse / sort protocol: n = 2 000 (warm 200, 100 sort steps) and n = 50 000 (warm 20, 20 sort steps), 0 readers (the bench has no readers for these two cases), 3 windows at 50 000.
- It compares what it should: `before` and `after4` only, same bench, same flags, passes alternated `before` / `after4`, so the round is complete (3 passes, "at least 3").

Round 5 (mine, `~/crafter-results-ro5`, driver `ro5-run.sh`): a recheck of the cases that lost in round 4, `crafterSub` in its own process, builds `before`, `after`, `after3`, `after4` alternated, the same flags, cases `root field, push / pop, map value, set member, insert at head, move one element`, 3 passes per build (the log of the driver ends with `ALL DONE`). Its purpose is to say which commit brings each loss.

Not measured: `inverse: true`. `bench.js` has no option for it (it creates the container with `{ input }`), and I did not touch `bench/`. The sizes below are measured with `inverse: true` and `false`.

Criterion (task): reverse / sort `crafterSub` at n = 50 000 within 1.5 times MobX; no other case loses more than 5 % without overlap of the passes.

## 2. Verdict

| criterion | result |
|---|---|
| reverse / sort with a subscriber, n = 50 000, at most 1.5 x MobX | **met**: reverse 0.58 x MobX, sort 0.32 x MobX (separate process); mixed process 0.83 x and 0.37 x |
| no other case loses more than 5 % without overlap | **not met**, three cases with a subscriber (below); all the columns without a subscriber are unchanged within noise |

The three real losses, all in the `crafterSub` column, all in `emit` (the cost the patch adds to every step that has a subscriber):

1. **`map value` with a subscriber, 0 readers: +56 to +70 %** (about +1.6 µs per step). n = 2 000: 2.69 to 4.56 µs; n = 50 000: 3.26 to 5.02 µs. Seen in round 4 (separate and mixed) and round 5 (3 passes, no overlap: before 2.7 / 2.7 / 3.8 µs, after4 4.3 / 4.6 / 4.1 µs at n = 2 000; 3.2 to 3.3 against 4.8 to 5.1 at n = 50 000). Round 5 puts it in the first commit: `ea840a6` already at 4.35 / 5.14 µs, and `bd584ed`, `f7aae63` and `5c3458d` do not bring it back. With 500 or 1 000 readers the case does not move (4.07 / 5.65 to 4.86 µs, 5.95 to 6.17 µs). MobX is 1.7 to 2.7 µs, so the case went from 1.6 x to 2.7 x MobX at n = 2 000 and from 1.2 x to 1.85 x at n = 50 000.
2. **`push / pop` with a subscriber, 0 readers: +9 % at n = 2 000, +14 % at n = 50 000** in round 5 (n = 50 000: before 18.2 / 18.3 / 19.2 µs, after4 19.8 / 20.9 / 22.3 µs; n = 2 000: 17.5 / 17.4 / 18.3 against 18.9 / 19.2 / 19.8). `ea840a6` was +51 % to +54 %, `f7aae63` +19 to 25 %, `5c3458d` brings it to +9 / +14 %: the later commits helped but did not close it. With 1 000 readers at n = 50 000 it is 0.92 x (no loss).
3. **`insert at head` with a subscriber, 0 readers: +11 % at n = 2 000 only** (round 5: before 12.9 / 13.3 / 14.1 µs, after4 14.4 / 14.8 / 15.7 µs, no overlap; round 4: +10 %); at n = 50 000 it is 0.99 x (closed by `f7aae63`). `ea840a6` was +38 to +42 %.

Not confirmed, listed for completeness (round 4 only, mixed process, 3 passes, not seen again in separate processes in round 5): `crafterSub root field [1000 readers]` at n = 50 000 mixed, 2.75 to 5.56 µs (round 5 separate: 3.72 to 3.68 µs, unchanged); `crafterSub push / pop` and `set member` at n = 2 000 mixed. The `crafter` (no subscriber) columns flagged by the aggregator (`move one element [1000 readers]` n = 50 000 +12 %, `push / pop` mixed +5 to +8 %, `root field [1000 readers]` +8 %) run code that the patch does not touch (`emit` is not called without a subscriber) and sit inside the drift between rounds: none is reproduced by round 5, where `move one element` is 0.92 x to 1.05 x.

`set member` with a subscriber was +124 % to +89 % in `ea840a6` (11.8 against 5.3 µs) and is back at 0.96 x to 1.16 x (overlapping) with `f7aae63` and `5c3458d`: fixed.

Where to look (not tested, I did not touch `src/`): the loss of the first commit is a constant added per step (about 1.6 µs) that depends on the collection kind (a map) and not on n. The `ea840a6` diff adds, for every step that goes through the general path of `emit`, two more arrays (`cellValues`, `reorders`) and a five-way spread in the final `return [...detach, ...attach, ...reorders, ...values, ...cellValues]` where there were three, and one more pass (`arrivals`) over the touched cells of each collection. The cases that do not lose (`root field`, `element field`) have no touched collection or take the leaves-only path.

## 3. Reverse and sort, with and without a subscriber

Median of 3 passes, µs / ms per step, 0 readers. MobX from the same round (separate processes).

| case | MobX | before | after4 (`5c3458d`) | after4 / before | after4 / MobX |
|---|---|---|---|---|---|
| n = 2 000, `crafter` (no subscriber), reverse | 53.8 µs | 17.1 µs | 16.2 µs | 0.95 | 0.30 |
| n = 2 000, `crafter`, sort | 122.5 µs | 46.5 µs | 62.8 µs | 1.35 (passes overlap: 45.8 to 60.8 against 44.4 to 62.9) | 0.51 |
| n = 2 000, **`crafterSub`, reverse** | 53.8 µs | 416.2 µs | **35.9 µs** | 0.09 | **0.67** |
| n = 2 000, **`crafterSub`, sort** | 122.5 µs | 227.0 µs | **68.2 µs** | 0.30 | **0.56** |
| n = 50 000, `crafter`, reverse | 1.22 ms | 331 µs | 335 µs | 1.01 | 0.27 |
| n = 50 000, `crafter`, sort | 4.98 ms | 922 µs | 913 µs | 0.99 | 0.18 |
| n = 50 000, **`crafterSub`, reverse** | 1.22 ms | 8.04 ms | **0.71 ms** | 0.09 | **0.58** |
| n = 50 000, **`crafterSub`, sort** | 4.98 ms | 9.13 ms | **1.59 ms** | 0.17 | **0.32** |

Mixed process (the three variants in one process, MobX 1.15 ms and 4.77 ms at n = 50 000, 57.2 and 123.7 µs at n = 2 000): `crafterSub` n = 50 000 reverse 6.85 ms to 0.95 ms (0.83 x MobX), sort 7.76 ms to 1.75 ms (0.37 x MobX); n = 2 000 reverse 407.8 to 40.3 µs (0.71 x), sort 249.4 to 73.9 µs (0.60 x). The per-pass values do not overlap in any of the eight `crafterSub` cells ("gain" in the aggregator).

Against the profile of `REORDER-SUB-PROFILE.md` (reverse 7.7 ms, sort 8.3 ms with a subscriber, MobX 1.1 and 4.5 ms): now 0.71 and 1.59 ms. The sort without subscriber at n = 2 000 (45.8 to 62.9 µs) shows two modes inside the same build (three passes: 60.8, 45.8, 46.5 for `before`; 62.9, 44.4, 62.8 for `after4`): bimodal, not a loss, no subscriber means no `emit`.

Creation times (median over passes): equal within noise (n = 50 000: 72.6 / 74.0 ms before, 76.4 / 73.8 ms after4 for `crafter` / `crafterSub`; mixed 49.1 and 58.6 ms, `crafter` and `crafterSub` created in one process share the allocator).

## 4. Batch sizes (bytes of `JSON.stringify(batch.patches)`, one step, `ro-sizes2.sh`)

The list is the one of the bench: 6 250 elements at n = 50 000, 250 at n = 2 000, `Item { name, n, meta }`.

| step | before (patches, bytes) | after4 (patches, bytes) | ratio |
|---|---|---|---|
| reverse, n = 50 000 | 12 498 `move`, 868 478 | 1 `reorder`, 69 488 | 12.5 x smaller |
| sort asc (also desc), n = 50 000 | 12 498 `move`, 868 482 | 1 `reorder`, 69 488 | 12.5 x |
| reverse / sort, n = 2 000 | 498 `move`, 32 984 to 32 986 | 1 `reorder`, 2 488 | 13.3 x |

With `inverse: true` the inverse batch is the same size as the forward one in both builds (868 478 to 868 482 before, 69 488 after; 32 986 / 2 488 at n = 2 000). 11.1 bytes per element in the `reorder` form (element ids), 69.5 bytes per patch in the `move` form (two patches per element).

## 5. Losses and gains, whole tables

Every `crafter` and `crafterSub` row of both rounds is in `~/dev/_perf-ravioli/crafter-results-ro4` (round 4, 193 files) and `~/dev/_perf-ravioli/crafter-results-ro5-spike` (round 5 `main-*.json`), aggregated with `~/dev/_perf-ravioli/ro-agg.js <dirs> before,after4` (several directories are pooled). The pooled figures mix rounds with a different drift (the `before` of `push / pop` n = 50 000 is 14 to 21 µs from one round to the other), so the verdict above uses the passes of a round against the same round.

The aggregator lists as "LOSS" (more than 5 % and no overlap of the passes) in round 4: `crafterSub` map value (separate, n = 2 000 and 50 000; mixed n = 2 000), insert at head (separate n = 2 000), push / pop (mixed n = 2 000), set member (mixed n = 2 000), root field with 1 000 readers (mixed n = 50 000); `crafter` push / pop with 500 readers (mixed n = 2 000, 5.00 to 5.39 µs), move one element with 1 000 readers (separate n = 50 000), push / pop and root field with 1 000 readers (mixed n = 50 000, +5 and +8 %). Round 5 (separate, `crafterSub`) confirms three of them (section 2) and not the others.

## 6. Threshold spike

Driver `~/dev/_perf-ravioli/ro-spike.js` (run by `ro-spike-run.sh`), build `5c3458d` loaded as the bench loads it, `node --expose-gc`. The form is forced without touching the source: while `emit.js` is loaded the constants of the rule are rewritten in memory (`m >= 3` becomes `m >= MIN`, `8 * m > r` becomes `RATIO * m > r`, six places), once with `MIN = 1e9` (every change takes the `move` form) and once with `MIN = 1, RATIO = 1e9` (every change takes the `reorder` form), a fresh load of the build for each form. Nothing is written to disk. The patches of the batch confirm the form (`ops` of the batch in the raw output: only `move` or only `reorder`).

Per point (kind, r, m): fresh container of `r` residents, one subscriber reading nothing, 12 warm steps, 7 windows of about 30 ms, median of the windows.
- step cost with the subscriber, in each form, and without subscriber (the mutation alone), so `emit` = step with subscriber minus the step without;
- size of the batch in bytes;
- cost of `applyBatch` of the same batches on a twin container (same input, kept in step), per batch;
- `m` is the real value (r minus the longest increasing subsequence of the ranks), computed outside the timing.

Operations (the same net change whatever the form):
- list, partial: `m_req` positions spread evenly over the list, their elements reversed among themselves by `swap` (`m` is `m_req` or `m_req - 1`); `m = 1`: `move(0, r/2)` then back. Full: `reverse()`.
- map and set, partial: `m_req` entries spread evenly, deleted and added again (they go to the end, in the same relative order), `m_req <= r/2`. Full: `clear()`, then add everything again in reverse order.
- r = 4, 8, 16, 32, 64, 128, 256, 512, 1 024, 2 048, 6 250 (6 250 = the list of the bench at n = 50 000); `m` from 1 to r (list), to r/2 (map, set), 11 to 29 values per r.
- A list element is a model `Item { name, n, meta }`, a map value is the same model, a set holds numbers.

One pass per point (about 550 points, about 12 minutes of lock in 12 short passes), so a single reading is good to about 10 to 20 % and the crossovers below are good to about a factor 1.5.

### 6.1 Break-even, per collection size

Smallest `m` from which the `reorder` form is no worse than the `move` form for every larger `m`, in residents (and as a share of r). "step" = whole step with the subscriber, "step + apply" = the step plus `applyBatch` of the batch on a twin, "bytes" = size of the batch.

| r | list step | list step + apply | list bytes | map step | map step + apply | map bytes | set step | set step + apply | set bytes |
|---|---|---|---|---|---|---|---|---|---|
| 16 | 1 | 1 | 2 | 1 | 1 | 2 | 1 | 1 | 1 |
| 64 | 1 | 1 | 6 (0.094) | 1 | 1 | 4 (0.063) | 1 | 1 | 4 (0.063) |
| 256 | 2 (0.008) | 4 (0.016) | 20 (0.078) | 2 (0.008) | 5 (0.020) | 16 (0.063) | 4 (0.016) | 6 (0.023) | 16 (0.063) |
| 1 024 | 8 (0.008) | 12 (0.012) | 96 (0.094) | 5 (0.005) | 12 (0.012) | 64 (0.063) | 10 (0.010) | 20 (0.020) | 64 (0.063) |
| 2 048 | 24 (0.012) | 32 (0.016) | 192 (0.094) | 20 (0.010) | 32 (0.016) | 128 (0.063) | 24 (0.012) | 32 (0.016) | 128 (0.063) |
| 6 250 | 96 (0.015) | 192 (0.031) | 512 (0.082) | 40 (0.006) | 128 (0.020) | 512 (0.082) | 40 (0.006) | 256 (0.041) | 384 (0.061) |

Reading: for a collection of more than about 100 residents
- time of the step alone: the `reorder` form wins from `m` of about r/128 to r/64 (0.6 to 1.5 % of r);
- step + apply on a twin: from about r/64 to r/32 (1.2 to 4 % of r);
- size of the batch: from about r/16 (map, set) to r/11 (list), 6 to 9 % of r. This is where the current rule (`8 * m > r`, 12.5 %) sits: it is the size optimum, 1.4 to 2 times too conservative for the byte count and 8 to 16 times too conservative for the time.
- For r up to about 64 the `reorder` form is faster than the `move` form even for `m = 1` (list r = 16: 26 against 10 µs; r = 64: 28 against 16 µs), because the `move` form costs a fixed 20 to 30 µs per step plus about 4.7 µs per mover, while the `reorder` form costs about 0.045 µs per resident (it reads the collection: r = 6 250 gives 280 to 390 µs for `m = 1`), and `applyBatch` costs 0.3 µs per resident for a `reorder` against 10 to 17 µs per mover for the `move` form (r = 6 250, 6 249 movers: 68.6 ms against 1.55 ms).

### 6.2 What a threshold change would do (list, step with subscriber / `applyBatch` / bytes, `move` form -> `reorder` form)

| r | m | ratio zone | step | apply | bytes |
|---|---|---|---|---|---|
| 6 250 | 192 (r/32) | would switch at ratio 32 | 3.06 -> 2.06 ms (-33 %) | 1.86 -> 2.32 ms (+25 %) | 26 139 -> 69 488 (x 2.7) |
| 6 250 | 384 (r/16) | would switch at ratio 16 | 5.48 -> 3.82 ms (-30 %) | 4.44 -> 2.57 ms (-42 %) | 52 506 -> 69 488 (+32 %) |
| 6 250 | 768 (r/8) | switches already (ratio 8) at 782 | 10.58 -> 7.47 ms (-29 %) | 7.79 -> 1.75 ms (-78 %) | 105 243 -> 69 488 (-34 %) |
| 1 024 | 32 (r/32) | ratio 32 | 319 -> 121 µs (-62 %) | 576 -> 178 µs (-69 %) | 4 241 -> 10 752 (x 2.5) |
| 1 024 | 64 (r/16) | ratio 16 | 472 -> 171 µs (-64 %) | 629 -> 327 µs (-48 %) | 8 507 -> 10 752 (+26 %) |
| 256 | 16 (r/16) | ratio 16 | 103 -> 35.5 µs (-66 %) | 305 -> 114 µs (-63 %) | 2 075 -> 2 548 (+23 %) |
| 256 | 32 (r/8) | ratio 8 | 190 -> 48 µs (-75 %) | 700 -> 110 µs (-84 %) | 4 178 -> 2 548 (-39 %) |

Map and set at r = 6 250, `m = 384` (r/16): map step 3.50 -> 1.95 ms, apply 3.67 -> 2.21 ms, bytes 48 729 -> 48 933 (equal); set step 2.93 -> 1.89 ms, apply 3.50 -> 2.69 ms, bytes 48 345 -> 42 684 (-12 %).

### 6.3 Proposal

- **Ratio: 16 instead of 8** (`16 * m > r`, a reorder as soon as more than 6.25 % of the residents move). Everything measured is better or equal in time at every size (step -30 to -66 %, apply -42 to -63 %), and the size of the batch is within +23 to +32 % of the moves form at the boundary for a list (equal for a map, smaller for a set); it never costs more than the +32 % of bytes. The time-only optimum is 64 to 128 (step) or 32 to 64 (step + apply), but at 32 the batch is 2.5 to 2.7 times larger than the moves form at the boundary, which a consumer that stores or sends the batches pays; 16 is the largest ratio at which no measured axis gets worse than about a third.
- **Minimum `m`: keep 3.** At most 22 µs per step and 70 bytes are at stake for `m` = 1 or 2 (list r = 16, `m = 2`: step 28 -> 5.7 µs, apply 55 -> 24 µs, bytes 249 -> 182; at r = 64, bytes 249 -> 628, worse). The measurement does not favour a value: the gain is a few tens of microseconds and only for collections of fewer than about 64 residents, and a single `move` or a `swap` of two elements then stays readable as such. If Daniel prefers every change to a small list to be one patch, 2 is possible with the ratio 16 (it then only applies when r is below 32).

With ratio 16 the `reorder` form is taken for `m >= 3` and `m > r/16`; for r = 6 250 that is from 391 (from 782 today), for r = 1 024 from 65 (129 today), for r = 256 from 17 (33 today).

The cost of deciding grows with the ratio: bulkOrder reads the collection once when the touched residents reach the threshold (O(r) = about 0.045 µs per resident); at ratio 16 that read is paid from `m` = r/16 touched residents, where a `move` form costs about 4.7 µs per mover = r/16 x 4.7 = 0.29 µs per resident of r, six times more than the read. The check was not run on the decision itself (the spike forces the form), only on the cost of both forms; the decision is cheap enough that it should not change the break-even by more than the noise.

## 7. Map and set

Is the extension to map and set worth it? Yes. It costs nothing more than the list: the path of the decision and of the application is the same (`Coll`), and the gains are of the same order.

`clear()` then refill in another order (here: reverse), one step with a subscriber, `m = r - 1`:

| r | kind | step `move` -> `reorder` | emit alone `move` -> `reorder` | apply `move` -> `reorder` | bytes `move` -> `reorder` |
|---|---|---|---|---|---|
| 6 250 | list (`reverse()`) | 8.09 -> 0.66 ms (12 x) | 7.80 -> 0.37 ms | 66.2 -> 1.76 ms (38 x) | 868 478 -> 69 488 (12.5 x) |
| 6 250 | map | 15.11 -> 7.44 ms (2.0 x) | 8.08 -> 0.41 ms | 58.9 -> 1.11 ms (53 x) | 806 824 -> 48 933 (16.5 x) |
| 6 250 | set | 12.07 -> 5.36 ms (2.3 x) | 7.21 -> 0.51 ms | 57.1 -> 1.18 ms (48 x) | 800 575 -> 42 684 (18.8 x) |
| 1 024 | map | 1.75 -> 1.32 ms | 0.92 -> 0.49 ms | 9.48 -> 0.30 ms (31 x) | 127 444 -> 7 125 (17.9 x) |
| 1 024 | set | 2.11 -> 0.69 ms (3.1 x) | 1.36 ms -> about 0 (below the noise) | 8.92 -> 0.30 ms (30 x) | 126 421 -> 6 102 (20.7 x) |
| 256 | map | 0.79 -> 0.34 ms | 0.50 -> 0.05 ms | 2.23 -> 0.08 ms (28 x) | 31 328 -> 1 725 (18.2 x) |
| 256 | set | 0.64 -> 0.25 ms | 0.49 -> 0.10 ms | 2.12 -> 0.08 ms (26 x) | 31 073 -> 1 470 (21.1 x) |

For the map and the set the step is dominated by the mutation itself (`clear()` and the refill cost 7.0 ms for the map and 4.9 ms for the set at r = 6 250 without any subscriber), so the whole-step gain is 2 to 3 times, while `emit` alone goes from 7 to 8 ms to 0.4 to 0.5 ms (15 to 20 times); the batch is 16 to 21 times smaller and `applyBatch` 26 to 53 times faster.

A reordering (a spread subset of `m` entries moved to the end): the break-even is the same as the list's (table 6.1, columns map and set): from `m` of about r/100 for the step, r/50 with the twin, r/16 for the size. At r = 6 250 and `m = 1 024` (r/6): map step 5.74 -> 3.26 ms, apply 9.93 -> 2.64 ms, bytes 130 322 -> 48 933; set 4.74 -> 1.96 ms, 8.97 -> 2.49 ms, 129 298 -> 42 684. A small change (m below r/64) stays in the `move` form, whose cost is the same as before the patch.

Two things specific to map and set: a map key is shorter than a list element id (7.8 bytes per key against 11.1), so the `reorder` form is smaller than the moves form from a lower `m` (r/16 against r/11) and the proposed ratio 16 is byte-neutral for them; and, as in the list, a map or a set that is cleared and refilled is not treated as a clear plus adds when the values are the same instances (residents), which the spike confirms with the `reorder` patch it produces (the keys in the order after, no `add` or `remove`).

## 8. Reading the numbers

- Rounds 4 and 5 were not run in the same minutes: `before` of `push / pop` at n = 50 000 is 14 to 21 µs between rounds. Compare passes of one round (alternated builds), not rounds.
- Spike: one pass per point, other jobs on the machine (jest of another agent), `m_req` differs from `m` for odd values on the list (the middle element stays), the rows with the same `m` twice come from that. The break-even values have a spread of about 1.5 between neighbouring `r` (for example the list's step break-even is r/128 at 256 and 512, r/64 at 6 250); the proposal (16) sits in the middle of that spread for the size and well inside the time gain.
- The spike's `reorder` form with `MIN = 1` goes through the same `bulkOrder` as the real one; with `RATIO = 1e9` the early exits of the real decision (`8 * stays <= len`) never fire, so the forced form pays the collection read even for a single-stay change, which is what the "m = 1 at r = 6 250: 280 to 390 µs" figure measures. The real rule avoids this read; the break-even found is for the cost of the decision once the rule lets it through.

## 9. Files

- Drivers (Mac, `~/dev/_perf-ravioli/`): `ro4-run.sh` (round 4), `ro5-run.sh` (round 5), `ro-sizes2.sh` (sizes), `ro-spike.js` + `ro-spike-run.sh` (spike), `ro-spike-agg.js` (spike tables), `ro-agg.js` (round tables, now pools several directories).
- Results: `~/dev/_perf-ravioli/crafter-results-ro4/` (round 4), `~/dev/_perf-ravioli/crafter-results-ro5-spike/` (round 5 `main-*`, spike `spike-<list|map|set>-<partial|full>.jsonl`, `log.txt`); on GLaDOS `~/crafter-results-ro4`, `~/crafter-results-ro5`.
