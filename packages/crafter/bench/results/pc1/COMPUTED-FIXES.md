# Computed fixes 1 and 2, content comparison by default, and the review fixes: measure on PC1

Measured on **PC1 (Ryzen 5 2600, 6 cores / 12 threads, WSL2 `jared-poste`, Node v22.23.5, MobX 6.15.0)**, 2026-12-20/21.
Every process ran under `flock ~/crafter.lock nice -n 10`. The whole series is on this one machine; the partial figures
taken on GLaDOS before the change of machine are not used. Builds (`tsc`, `--useDefineForClassFields`, compiled on the Mac and
sent to PC1): `58d4234` (before), `0283ffa` (computed fixes 1 and 2), `f17b3c8` (content comparison by default), `02a307b`
(computed review fixes S1 / S2 / S3). Driver: `bench/bench.js` of `f17b3c8` for every judge (it calls `transaction`; all four
builds have it). Scripts: `bench/computed-fixes/` and `bench/judge/judge-pc1.sh`. Detailed tables: `bench/results/pc1/computed-fixes/`.

Reading rule of the judge: LOSS = median ratio above 1.05 with non-overlapping passes; `slow?` = above 1.05 but the passes
overlap. The "witness" lines at the end of the judge outputs say VOID because their reference figures come from GLaDOS
(i5-3210M), about 2x slower than PC1; they do not void a same-machine comparison.

## 1. Summary

1. **The two fixes do what the study said, and nothing after them changes it.** All three slow cases are 2.6x to 58x faster
   from `0283ffa`, with the same recomputes, and Crafter is now faster than MobX on all of them. `f17b3c8` and `02a307b` do
   not move these figures.
2. **Two real losses, both from `0283ffa` (not from `f17b3c8`, not from `02a307b`), both on the wake of readers:**
   - `branch replace ... (20 readers)`: +5.3 % to +6.7 %, about +10 us on 175 us (20 readers woken), confirmed over 14 passes.
   - writes with readers and one batch subscriber (`crafterSub`, `element field`, `map value`): +11 % to +17 %, +0.2 to +0.35 us per step, confirmed over 14 passes.
   Both fit one cause: a woken reader run costs about 0.2 to 0.5 us more than before. This is a hypothesis (the array
   tracking and the `bind` pass on a run with few sources); it was not profiled.
3. **Memory: +249 bytes (+35 %) per observed channel with its reader**, from `0283ffa`, unchanged since. Nothing without readers.
4. **`02a307b` vs `f17b3c8`: no LOSS in the lot judge (10 passes), none on writes with readers, but `sameContent` on plain
   objects is 2.1x to 2.3x slower** (S2: a `getOwnPropertyDescriptor` per key on both sides). On model nodes it is faster.

## 2. The three slow cases (5 passes, ms per step, median)

| case | 58d4234 | 0283ffa | f17b3c8 | 02a307b | f17b3c8, `{ compare: 'reference' }` | MobX |
|---|---|---|---|---|---|---|
| tree of computeds, 2 000 items, `one` | 45.5 | 0.78 | 0.81 | 0.86 | 0.76 | 2.91 |
| tree, 2 000, `toggle` | 14.4 | 0.99 | 0.97 | 0.98 | 0.97 | 2.14 |
| tree, 50 000, `one` | 2 164 | 61.5 | 60.8 | 62.2 | 61.5 | 111 |
| tree, 50 000, `toggle` | 1 015 | 61.5 | 61.1 | 61.8 | 61.8 | 111 |
| `visibleEnemies` 50 000, 1 reader, by reference | 29.1 | 21.0 | 20.5 | 20.4 | - | 26.7 |
| `visibleEnemies` 50 000, 20 readers, by reference | 115 | 20.9 | 20.6 | 21.2 | - | 26.3 |
| `visibleEnemies` 50 000, 1 reader, by content | 27.3 | 20.5 | 20.7 | 21.0 | - | 27.1 |
| `visibleEnemies` 50 000, 20 readers, by content | 67.9 | 21.1 | 20.9 | 21.6 | - | 26.6 |

Ranges over the 5 passes are within 1 to 5 % of the median (full table with min..max in `computed-fixes/cases.md`). The
`visibleEnemies` view is built with an explicit `{ compare: 'reference' }` (a) or `{ compare: 'content' }` (b), so the meaning of
the column does not change with the default. The tree uses the default compare of each build; `f17b3c8` with an explicit
`reference` gives the same figures, so content comparison costs nothing on that tree (it returns numbers and small records).

Recomputes per step: `visibleEnemies` 1.00 for every build and for MobX; tree `one` 6.75 / 5.72 / 5.72 / 5.74 (2 000) and
6.2 to 6.4 (50 000) against 47.6 and 40.9 for MobX (about 7 to 8 times fewer runs); tree `toggle` 2.0 to 2.1 against 2.0 (2 000) and 13.0 (50 000) for MobX.
Readers woken per step: `visibleEnemies` by reference 1 and 20 (all builds, MobX); by content 0.02 to 0.03 with 1
reader and 0.43 to 0.44 with 20 readers, the same as MobX (`58d4234` shows 0.29 there; with fewer steps per pass the sample
of moves differs, not analysed further). Tree: 51 woken on `toggle` for every build; on `one` the figure depends on the pick sequence, which changes with
the number of steps a window holds (41 to 71), so it is not comparable across builds.

`visibleEnemies` 2 000 units, k = 1 (`f17b3c8` and `02a307b`, 5 passes): 0.38 to 0.42 ms for 1 and 20 readers, by reference and
by content, no difference between the two builds. At 50 000: 20.3 to 21.6 ms, no difference.

## 3. The lot judge, all sets, n = 2 000 and 50 000, 10 passes

### 58d4234 vs f17b3c8 (`computed-fixes/judge-58d4234-f17b3c8.md`)

LOSS (before the reruns, 10 passes): `branch replace ... (20 readers)` in `branch`, `branch-vs` and `sub-branch`, +5.3 % to
+6.7 %, at both n; `types x4 field read (100)` at n = 2 000, +5.4 %. Gains: `computed write + read in step` 0.856x (n = 2 000) and
0.893x (`sub-computed`). Everything else in the 20 sets (main, mainsort, types1/4/8/16, frozen, ref, co, apply, applysort,
sub-main, sub-mainsort, sub-types8, inv-main, inv-sort, computed) is `ok` or `slow?` with overlapping passes, among them
`computed write` n = 50 000 (+8.0 %, overlapping) and `types x8 field read (100)` n = 50 000 (+17.9 %, passes overlapping;
not rerun, since only a LOSS is rerun). The reorder sets show only
`slow?` cases with overlapping passes (+5 % to +10 %, 4 to 5 us scale).

### Reruns of the LOSS alone over 14 passes, and bisect (`judge-cf-re14-...`, `judge-cf-bis-...`)

| case | 58d4234 -> f17b3c8 (14) | 58d4234 -> 0283ffa (14) | 0283ffa -> f17b3c8 (14) |
|---|---|---|---|
| `branch replace identical (20 readers)`, n = 2 000, `branch` | 1.062x LOSS | 1.060x LOSS | ok |
| `branch replace one field changed (20 readers)`, n = 2 000 | 1.059x LOSS | 1.062x LOSS | ok |
| `branch replace all changed (20 readers)`, n = 2 000 | 1.059x LOSS | 1.063x LOSS | ok |
| the same, n = 50 000, `branch` | 1.058x to 1.062x, passes overlap | 1.061x to 1.065x LOSS | ok |
| `branch-vs` (crafter) n = 2 000 / 50 000 | 1.051x to 1.066x LOSS | (3 passes only, same sign) | ok |
| `sub-branch` n = 2 000 / 50 000 | 1.052x to 1.062x LOSS | (2 passes only, same sign) | ok |
| `types x4 field read (100)`, n = 2 000 | 1.074x, passes overlap (not a LOSS at 14 passes) | 1.082x, overlap | ok |
| `computed write`, n = 50 000 | no flag at 14 passes | 1.068x, overlap | ok |

Bisect result: **the branch LOSS enters at `0283ffa`** (computed fixes 1 and 2). `f17b3c8` adds nothing. The cost is the run of the
20 woken readers: 20 runs, about +0.5 us per run. `types x4 read` and `computed write` stay `slow?`, not losses.

### f17b3c8 vs 02a307b (`computed-fixes/judge-f17b3c8-02a307b.md`)

**No LOSS, no gain.** 13 cases are above 5 % with overlapping passes, none systematic across n: reorder cases of 20 to 90 us (one
to two us of difference), `applyBatch map value` n = 2 000 (+5.7 %, 0.3 us), `push / pop` (+5.4 %), `root field` of `inv-main` and
`sub-main` (+5 to +6 %, 0.1 us). No bisect needed.

## 4. Writes with readers (`readers.sh`, 1 000 autoruns at n = 50 000, 500 at n = 2 000, each on its own element)

The judge runs with 0 readers; this series runs the nine write cases with readers, with and without a batch subscriber, and the five
computed cases (`computed-fixes/readers-*.md`).

- **58d4234 vs f17b3c8, 10 passes then 14 for `sub-main`:** no loss without a subscriber (`rd-main`: `element field` +7.0 % at n = 50 000
  with overlapping passes). With a subscriber (`crafterSub`), **LOSS** at n = 50 000 on `element field [1000 readers]` 1.99 -> 2.29 us
  (1.152x) and `map value [1000 readers]` 2.12 -> 2.48 us (1.171x); at n = 2 000 `element field [500 readers]` 1.79 -> 1.98 us
  (1.110x), `map value` 1.093x with overlap. `computed write + read in step` with readers is a gain (0.859x). Other write cases
  (root field, push / pop, set member, step without change, insert at head, move) are within 2 %.
- **Bisect, 14 passes:** `58d4234 -> 0283ffa` carries the whole loss (1.108x to 1.141x); `0283ffa -> f17b3c8`: `ok`
  (1.003x to 1.028x). So it comes from fixes 1 and 2, like the branch case.
- **f17b3c8 vs 02a307b, 10 passes:** nothing (one `slow?`: `step without change [500 readers]` with a subscriber, 0.22 -> 0.26 us,
  overlapping passes, noise).

## 5. Memory per channel (`mem.js`, 50 000 items of 4 numbers, 5 processes per build, deviation under 1 byte)

| bytes | 58d4234 | 0283ffa | f17b3c8 | 02a307b |
|---|---|---|---|---|
| per node, model alone (no reader) | 611 | 611 | 611 | 611 |
| per node after a write step, no reader | 765 | 765 | 765 | 765 |
| per node, 1 autorun per node on 1 field (1 channel) | 1 325 | 1 573 | 1 573 | 1 573 |
| added by one reader and its channel | 714 | 963 | 963 | 963 |
| per node, 1 autorun per node on 4 fields (4 channels) | 2 069 | 2 462 | 2 462 | 2 462 |
| added per channel in that case (reader share included) | 365 | 463 | 463 | 463 |

`Chan` (three new fields) is shared by declared models, but a channel exists only when a reader has observed the field: without
readers there is no difference at all (611 and 765 bytes per node). With readers the heap grows by 248 to 249 bytes per observed
channel in the one-field case and by about 98 per channel in the four-field case (the reader and its `srcs`, `seen`, stamp state
are shared by the four channels of a node). Three fields of 8 bytes explain 24 of the 249 bytes: most of the growth is the other
state that fixes 1 and 2 added per observer (arrays `srcs` and `seen` per autorun instead of one Map; not attributed byte by byte,
untested). For 50 000 observed nodes this is +12 MB (one field) or +20 MB (four fields).

## 6. Cost of content comparison, 02a307b vs f17b3c8 (`bench/computed-fixes/content-bench.js`, 5 passes)

`ref` is an explicit `{ compare: 'reference' }`. One step = write, run of the computed (an array rebuilt at every run), reader if woken.

| array of | n | case | ref | content f17b3c8 | content 02a307b | MobX `struct` |
|---|---|---|---|---|---|---|
| plain objects (3 fields) | 2 000 | equal | 22.8 us | 355 us | **761 us** | 645 us |
| | | only the last differs | 23.0 us | 348 us | **782 us** | 24.7 us |
| | | first differs / length differs | 23 us | 23.7 / 23.3 us | 23.7 / 23.2 us | |
| | 50 000 | equal | 1.44 ms | 10.3 ms | **24.1 ms** | 17.2 ms |
| | | only the last differs | 1.44 ms | 10.9 ms | **23.9 ms** | 1.5 ms |
| | | first differs / length differs | 1.4 ms | 1.43 / 1.45 ms | 1.46 / 1.44 ms | |
| model nodes (identity) | 2 000 | equal / last differs | 3.9 us | 18.8 / 19.0 us | 13.8 / 14.2 us | |
| | 50 000 | equal / last differs | 268 us | 636 / 635 us | 531 / 539 us | |

- `02a307b` makes the walk of equal plain objects 2.1x to 2.3x slower than `f17b3c8` (about 480 ns per object of 3 fields against
  about 200 ns), 15x to 33x the cost of the reference compare, and slower than MobX `struct` on `equal` at 50 000 (24.1 against 17.2 ms).
  It is the price of S2 (no user code, a descriptor read per key on both sides). A difference at the start or a different length still
  stops at once (no extra cost).
- On arrays of model nodes the walk is 17 to 27 % faster.
- The saving downstream is untouched (`visibleEnemies` scene, light readers: 1.0 run of the dependent per step when content is equal,
  as MobX `struct`; ns per step unchanged between the two builds, 8.4 to 8.9 ms at n = 50 000, 0.14 to 0.16 ms at n = 2 000, about half
  of MobX).
- In the IVM `visibleEnemies` bench the compared view holds about 2 % of the units (1 000 objects at 50 000), so the extra cost is at
  most 0.5 ms of 21 ms and does not show (21.4 against 21.6 ms).

## 7. What to do with it

- The branch and subscriber losses come from the per-run cost of a woken reader, introduced by fixes 1 and 2. They are small (+6 % on
  a step of 175 us with 20 readers woken, +0.2 us per step with a subscriber), paid only when readers are woken, and they buy
  10x to 58x on the three cases that mattered. They are on record, not blocking.
- The `sameContent` cost of `02a307b` on plain objects is worth a decision: 24 ms for 50 000 equal objects of 3 fields. A fast path
  for plain objects whose descriptors are all data properties (one `Object.keys` and a value read, with the accessor check only for
  keys that are not plain data) would bring it back near `f17b3c8`.
- GLaDOS figures taken before the change of machine are not included. Several series were queued on the lock at the same time; the
  lock serialised them (one measuring process at a time), and every judge alternates the order of the two builds on each pass.
- Three runs failed on a path or an API detail and were redone (kept in the scripts, no figure from them is used): the content
  bench called `step` and read its MobX from a wrong folder, and its `ref` variant used the new default (content) instead of an explicit
  `reference`; the figures in section 6 are from the corrected run. The first launch of the judge died with the WSL session
  (`systemd-run` keeps the runs alive).
