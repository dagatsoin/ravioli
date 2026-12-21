# Nested transactions: measure of the nested-cost fixes `efe9d0d` (PC2, 2026-12-20)

Measure announced by `~/dev/_perf-ravioli/NESTED-ARBITRATION.md` section 4 ("after the fixes, the measure"): `efe9d0d` (fixes 1 to 8)
against `02a307b` (the tip measured in `NESTED.md`) and `c0d72c8` (before the lot, no `transaction`), same bench as `NESTED.md`
(`bench/nested.js`, `nested-run.sh`, `nested-extra-run.sh`, `bench.js --bytes`, `nested-agg.js`), **10 alternated passes**, against the
**revised budgets** of section 5 of the arbitration (spec `64b63e1`).

**PC2 figures. An independent series: never to be compared with GLaDOS, nor with the figures of `NESTED.md` (a figure depends on its
place in the process; two series of this machine differ by a few percent, see the 02a307b column of this series against `NESTED.md`).**
Full tables (every case, every criterion, every build): `NESTED-FIXES-tables.md` (output of `nested-agg.js`).

## Machine and protocol

- PC2, `ssh jared-pc2`, WSL `jared-poste`, Ryzen 3 PRO 4350G, Node v22.23.5. Every process under `flock ~/crafter.lock nice -n 10`, one at a
  time, scripts and result files in `/root/crafter-nested/` (`bench/` identical to the repository by md5; results `out3/`, `out-n50000/`,
  `rerun-n2000/`, `rerun-n50000/`, copied to `~/dev/_perf-ravioli/nested-fixes/`).
- Builds: `c0d72c8` and `02a307b` are the ones of `NESTED.md` (already on PC2). `efe9d0d`: `git archive` of the commit, compiled on the Mac by the
  recipe of the report (`tsc --module commonjs --target ES2019 --lib es2019 --useDefineForClassFields --strict --skipLibCheck`, public entry),
  sent by `tar | ssh ... tar -x`. The recipe was checked: `02a307b` compiled the same way is byte-identical to the build of the arbitration.
- Nested series: K = 1 and K = 8, 10 passes, the order of the three builds rotated at each pass (`nested-run.sh`), plus `refto` and `guard`
  (`nested-extra-run.sh`, 10 passes). No-nesting series: the 47 timed cases of `bench.js` (9 main + 9 with a batch subscriber + 2 sort + 8 types +
  5 reference + 3 custom / opaque / frozen + 5 computed + 6 branch), one case group per process, `--warm 20000 --windows 5 --steps 1000 --rotate`
  (sort: reduced warm-up), **n = 2 000** (inside `nested-run.sh`, three builds) and **n = 50 000** (`bench/nested-fixes-run.sh`, `efe9d0d` vs `c0d72c8`,
  10 alternated passes). Judge of the no-nesting proof: `bench/nested-fixes-agg.js` (rule of `judge-agg.js`: LOSS = median ratio > 1.05 with
  the pass ranges not overlapping, i.e. min after > max before).
- Bench changes (the bench only; `src/` and `test/` untouched): `nested-agg.js` now judges the revised budgets (empty 90 ns; refused - kept at most
  200 ns for every case, `empty` included; units counted per header, cell and link, 70 ns of level taken off; B3 as the gap of the two deltas within
  50 ns, the raw comparison of 10 and 10 000 referrers dropped; bytes expected +28 for the cases that create a cell every other step, +616 for
  `branch replace`, one-sided); two new files `nested-fixes-run.sh`, `nested-fixes-agg.js`.
- Not done: `before2` (the same commit twice, A2 stays "ranges overlap"); the fix-5 case "10 000 refused creations of one node in a row, flat from the first
  window to the last" (`push5Refuse` and `unshift1Refuse` stand for it: no growth is visible, they are at or under their kept case); 1 000 readers; A4 (bytecode).

## Verdict against the revised criterion

**The lot is not accepted on cost yet: most budgets are met, four families are not.** Everything the arbitration predicted for fixes 1, 2, 3, 5 and 6 is
there; fix 4 is met on the criteria and short of the prediction on `push5`; fix 7 is only partly there; fix 8 shows nothing.

| criterion (revised) | efe9d0d | verdict |
|---|---|---|
| A1/A2, no nesting, time: 47 cases, n = 2 000 | 0 LOSS, 10 slow? (ratio 1.05 to 1.12, ranges overlap) | met by the rule |
| A1/A2, no nesting, time: 47 cases, n = 50 000 | 0 LOSS, 13 slow? (largest 1.235 `root field`, ranges overlap widely) | met by the rule, **see the write cases below** |
| A5, `nullify` removal, no subscriber, <= +20 % | x1000 +5.7 %, x10000 +3.9 % (tip +26.1 / +27.0) | met |
| A5, with a subscriber | +14.6 % / +14.9 % | met |
| A3, bytes per step (restated: 0, +28, +616) | `push / pop` +214, `insert at head` +231, `types x1 / x8 create` +332 / +359, `reference nullify` +496; others ok; `branch replace` **-5.4 KB** | **not met** on 4 families |
| B1 first write 35 / 60, K = 1 / K = 8 | `keepOwn` 25.6 / 35.7, `keepSame` 17.2 / 36.2 ns | met |
| B1 `action5` 300 | 209 / 231 ns | met |
| B1 `rewrite` 20 | 3.9 / 12.5 ns | met |
| B1 `empty` 90 (revised) | **88.1 / 85.1 ns** | met, 2 to 5 ns of margin |
| B1 `refuseOwn - keepOwn` 40 per slot (K = 8) | -18.2 ns | met |
| refusal by return, `action5`, `empty`, `move1`, `set1`, `across1`, `unshift1`, `push5`, `relabel64`, `refx10`: at most kept + 0.2 us | -10 / +29 / -18 / -149 / -360 / -438 / -3,180 / -28,192 / +79 ns (K = 1) | met |
| same, `reverse500`, `across100`, `map5`, `refx10000` | **+23.3 us, +2.5 us, +0.9 us, +13.9 us** (K = 1); +21.9, +2.7, +1.7, +14.3 us (K = 8) | **not met** |
| B2 per unit 120 ns (70 ns off): `move1`, `unshift1`, `relabel64`, `reverse500`, `map5`, `set1`, `across1`, `across100` | 53 / -4 / 1 / 20 / 31 / 104 / 38 / -59 (K = 1); 50 / 4 / -129 / 20 / -47 / 74 / 19 / -59 (K = 8) | met |
| B2 `push5` (12 units) | **237.6 (K = 1), 156.7 (K = 8) ns per unit** | **not met** |
| B2 cost per element does not grow | `across100` per move / `across1` 0.2; `relabel64` per insert / `unshift1` 0.9 | met |
| B3 level cost independent of the referrers (50 ns), write FROM referrers `refx` | 58.1 (K = 1), 22.6 (K = 8) ns | K = 8 met, **K = 1 missed by 8 ns** (noise level; tip 6.8 / 199) |
| B3 write TO a target `refTo` (own process, series `refto`) | delta over before: 105 ns at 10 referrers, 103 ns at 10 000 | met (the 4.8 us of the full run is the known artefact: that case follows the refused `refx10000` cases, which `c0d72c8` does not run) |
| B4 `alt2x500000` per write / `alt2` per write 1.2 | 1.0 / 1.0 | met |
| B4 `innerx10000` per level / (empty + 2 writes) 1.2 | 0.3 / 0.3 | met |
| B5 proposal of ten acceptors (K = 8) | +7.7 us (bound 9.1; tip +11.7); with a batch subscriber +6.5 us (tip +11.6) | met |

## Gains predicted by the arbitration, one fix at a time (difference with `c0d72c8`, K = 1 / K = 8, medians of 10 passes)

| fix | case | predicted (prototype) | tip `02a307b` | `efe9d0d` |
|---|---|---|---|---|
| 1 + 2 refusal | `action5Refuse - action5` | +4 / -20 ns | +697 / +703 | **-10 / -2** |
| | `emptyRefuse - empty` | +35 / +21 | +784 / +716 | **+29 / +43** |
| | `move1Refuse - move1` | +52 / -8 | +922 / +962 | **-18 / -10** |
| | `set1Refuse - set1` | -115 / -16 | +637 / +712 | **-149 / -76** |
| 3 first write in a level | `keepOwn` per slot (35 / 60) | +12..18 / <= +25 | 85.8 / 115.5 | **25.6 / 35.7** (above the prototype, under the budget) |
| | `keepSame` per slot | +8..10 / <= +17 | 54.9 / 111.2 | **17.2 / 36.2** |
| | `action5` (300) | +139..168 / +72..181 | 348 / 463 | **209 / 231** (above the prototype, under the budget) |
| | `rewrite` per write (20) | +4.9 / +15 | 12.1 / 19.2 | **3.9 / 12.5** |
| 4 logs keep their stores | `reverse500` per cell | 19 | 59.8 / 59.8 | **19.9 / 20.3** |
| | `move1` per unit | 30..35 | 73.1 / 70.7 | 53.1 / 50.2 (half of the prediction) |
| | `across1` per unit | 1..8 | 129 / 137 | 37.7 / 19.1 (partly) |
| | `push5` per unit | 122..159 / 15..53 | 161 / 240 | **237.6 / 156.7 (K = 1: worse than the tip)** |
| | bytes `action5`, `keepOwn` per nested transaction | 0 / 0 | +192 / +2,572 | **0 / -13** |
| | bytes `push5` per nested transaction | +613 | +2,582 | +1,607 (K = 8: +1,561) |
| 5 id index `Idx` | `push5Refuse` (kept 50.5 us) | 43.7 us | 110.6 us | **47.4 us** (K = 8: 47.4) |
| | `unshift1Refuse` (kept 10.8 us) | 9.6 us | 40.9 us | **10.3 us** |
| | `relabel64Refuse` (kept 625 us) | 552 us | 693 us | **597 us** |
| 6 no sort without patches | `nullifyx1000` / `x10000`, no subscriber | +2.7 % / +1.5 % | +26.1 % / +27.0 % | **+5.7 % / +3.9 %** (above the prototype, under 20 %) |
| 7 kill lists keep their stores | bytes `types x1 create` | +75 | +437 | **+332** (partly) |
| | bytes `push / pop` | +72 | +313 | +214 |
| | bytes `person add / delete` | +60 | +269 | **+36** |
| | bytes `reference nullify` | 0 | +180 | **+496** (worse) |
| 8 `Cell.lg` in the constructor | a created cell | -150..-200 ns | | no visible effect: `push5` is not faster |
| proposal of ten acceptors | K = 8, kept | +7.1..7.2 us | +11.7 us | **+7.7 us** |

Reading: fixes 1, 2, 5 and the removal sort (6) land where the prototypes said. Fix 3 lands under its budget but 8 to 20 ns above the prototype per
slot. Fix 4 gives its main gains (`reverse500`, bytes of a level) and little more on `push5`, which is the one B2 case over its bound and is
slower than at the tip at K = 1 (50.5 us against 49.6; 47.6 before; the passes overlap, 49.0 to 55.1). The bytes of fix 7 did not come back to the
prototype's figures.

## No nesting: time

**n = 2 000** (`nested-fixes-agg.js out3`, 10 passes each): 47 cases, **0 LOSS**, 0 gain, 10 `slow?` (ratio above 1.05, ranges overlap): `map value` 1.092,
`[sub] map value` 1.123, `person add / delete` 1.071, `reference retarget` 1.069, `computed chain x2` 1.081, `step without change` 1.074, `element field` 1.063,
`root field` 1.060, `opaque write` 1.064, `computed switches sources in step` 1.051. All the others are within 5 % (the three `branch replace` cases +0.6 to +0.9 %).
**n = 50 000** (`out-n50000`, 10 passes each): 47 cases, **0 LOSS**, 0 gain, 13 `slow?`: `root field` 1.235 (passes 427-893 against 427-991 ns), `map value` 1.176,
`computed write` 1.124, `list sort` 1.102, `step without change` 1.086, `branch replace identical` 1.070 (119.9-125.4 us against 112.9-121.0 us), `opaque write` 1.069,
`element field` 1.066, `[sub] step without change` 1.062, `set member` 1.055, `[sub] set member (rotating)` 1.051, `computed chain x2` 1.051, `types x8 field write` 1.054.
No LOSS, so no 14-pass rerun of a LOSS was due.

Because fix 3 touched `putSlot`, the plain write cases were run alone anyway (extra, not part of the rule): `root field`, `element field`, `map value`,
`step without change`, no subscriber and with one, own process, 14 passes at n = 2 000 and 40 passes at n = 50 000 (`rerun-n2000`, `rerun-n50000`):

| case | n = 2 000, 14 passes | n = 50 000, 40 passes |
|---|---:|---:|
| `root field` | 1.034 | 1.087 |
| `element field` | 1.042 | 1.099 |
| `map value` | 1.026 | **1.115** |
| `step without change` | 1.028 | 0.994 |
| `[sub] root field` / `element` / `map value` / `step` | 1.028 / 0.991 / 0.999 / 1.087 | 0.987 / 1.094 / 1.050 / 1.048 |

None is a LOSS by the rule (the ranges of 40 passes always overlap: this machine has a bimodal write path, 427 to 1,165 ns for `root field`), but the three
plain writes without subscriber are **+9 to +12 % on the medians at 50 000** (they are +3 to +4 % at 2 000), always above 1.0. It is not proved, and not
excluded: it is the first place to look if the declared path must not cost anything at 50 000 nodes. Not attributable here to fix 3 (there is no
`02a307b` run at 50 000, and `02a307b` was within 0.4 to 6 % at 2 000 in this series).

## No nesting: bytes (`bench.js --bytes`, n = 2 000, 10 passes of 3 windows, difference with `c0d72c8`, resolution about 30)

| case | tip | `efe9d0d` | expected | verdict |
|---|---:|---:|---:|---|
| root field, element field, map value, move, reverse, sort, step without change, reference write / retarget, custom, opaque, frozen, computed write | within +-30 (`computed write` +50 at the tip, +8 now) | within +-37 | 0 | ok |
| `set member`, `set member (rotating)` | +35 / +25 | +30 / +23 | 28 | ok |
| `person add / delete` | +269 | +36 | 28 | ok |
| `push / pop` | +313 | **+214** | 28 | MISS |
| `insert at head` | +188 | **+231** | 28 | MISS |
| `types x1 create`, `types x8 create` | +437 / +436 | **+332 / +359** | 0 | MISS |
| `reference nullify (add target / delete target)` | +180 | **+496** | 28 | MISS |
| `branch replace` identical / one field / all changed | +642 / +942 / +948 | **-5,484 / -5,392 / -5,437** | 616 | below the formula |
| `branch plain one field changed` | +139 | +182 | | reported (not explained at the tip either) |
| `computed chain x2` / `x3` | +281 / +640 | +285 / +674 | | the computed lot, not judged here |

`branch replace` at `efe9d0d` allocates 1.0 to 1.5 KB per step where `c0d72c8` allocates 6.4 to 6.9 KB: a real drop (three cases, passes within 1 %), not a
measurement slip, with the same time (112 us). Hypothesis, not tested: the id index. `c0d72c8` deletes and sets the ids of a replaced branch in a `Map`,
which rebuilds its table every few steps; `Idx` keeps the removed id under a marker and rebuilds rarely. Test it by `efe9d0d` with the old `ids` if wanted.
The families that missed are the ones that create (push, insert, create, nullify's add target); the fix-7 prototype saw +72 to +115 for them and the
build did not reproduce it. Not diagnosed.

Inside a level (`nested.js --set bytes`, per iteration): `action5` 960 bytes before, 960 at `efe9d0d` (tip 1,152); `keepOwn` 38,217 (tip 40,803); `push5` +1,607 over
before (tip +2,582); `relabel64` +10.8 KB over before (tip -6.9 KB: the level keeps its stores and the `Idx` markers, reported, no criterion).
Guard of the log (`heapUsed` growth of one run, no gc inside): `alt2x500000` 17.8 MB at the tip, 0.72 MB now (before 10 KB); `innerx10000` 2.8 MB, 0.63 MB
(before 9 KB). **What the guard cases leave alive inside the level after a gc: 181.6 KB at `efe9d0d` against 23.3 KB at the tip and 0.9 KB before** (`innerx10000`:
183 KB, 175 KB, 2.5 KB): the stores kept by fix 4 (about 180 KB, equal for both cases, so bounded, not growing with the iterations). Reported, no criterion.

## Left for the core author

1. A refusal that undoes many units: `reverse500Refuse` +23 us (46 ns per cell), `across100Refuse` +2.5 us (25 ns per move), `map5Refuse` +0.9 / +1.7 us. The
   flat 0.2 us of the revised criterion cannot hold for work that is proportional to what the level wrote; either the criterion says "per unit" (these
   are under 120 ns per unit) or the undo is made cheaper. `refx10000Refuse` +14 us is lead 1 of section 7 of the arbitration (the inverse index of the
   references has the hole-chain defect), outside the lot.
2. `push5` kept: 238 / 157 ns per unit against 120.
3. Bytes of the creating cases (fix 7 and its neighbours), `reference nullify` +496 worse than the tip.
4. Plain writes at 50 000 nodes: +9 to +12 % on the medians (above).
5. `empty` is inside its 90 ns by 2 to 5 ns: any added mark takes it out.
