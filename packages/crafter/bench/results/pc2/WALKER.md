# Choices 62, 63, 64: the permanent-bench cases, and the measure of the walker `513bbca` against `e9598d3` (PC2, 2026-12-20)

Machine: **PC2** (`ssh jared-pc2`, WSL `jared-poste`, Ryzen 3 PRO 4350G, Node v22.23.5). Every process under `flock ~/crafter.lock nice -n 10`, one at
a time, after the arbitration agent of PC2 had finished. A PC2 series: never to be compared with GLaDOS, nor with the Mac figures of the spike
(`~/dev/_perf-ravioli/ivm/`, other machine and node).

Builds: `513bbca` (the walker) and `e9598d3` (the commit before it), each from `git archive` of the commit, compiled on the Mac by the recipe of the
nested reports (`tsc --module commonjs --target ES2019 --lib es2019 --useDefineForClassFields --strict --skipLibCheck`, public entry), sent by
`tar | ssh ... tar -x`. **10 alternated passes** (the order of the two builds swaps at each pass); one configuration per process; in each process
5 passes of the case, and the figure of a pass is the median of those 5. The tables give the median over the 10 passes and, in brackets, the
smallest and largest pass. Full tables, every case and every criterion: `WALKER-tables.md` (output of `bench/assign-agg.js`).

## What was written (bench only; `src/` and `test/` untouched)

- `bench/assign.js` (choice 62, public API only): cases A (small and large weapon, equal content / one leaf / all different, with and without a
  batch subscriber), B (pair of an assignment of equal content and one leaf written in place; heap after gc at 1 000, 6 000 and 11 000
  assignments; 3 000 holders on 300 leaves), C (1 000 and 10 000 leaves, 0 / 10 / 100 / 1 000 holders, `create` and `moved in` protocols) and D (a list of
  N = 1 000 and 10 000 instances: `clear()` then N created instances pushed, and an array of N instances assigned; no reader). The deep readers are
  autoruns of the core, of the two kinds `through` and `holders` (a parent autorun created first, writing the nodes it reads into a plain array).
  Variants: `crafter`, `crafter-before` (the same code on the build before), `crafter-entry`, `mobx-replace`, `mobx-select`.
- `bench/get-by-id.js` (choice 63): `find`, `loop`, `getById` at N = 500 and 50 000, with no reader (ns per lookup, present and absent) and with
  1 000 readers (push, removal of a todo nobody shows, write of a title; readers woken; heap retained by the readers).
- `bench/bench.js` (choice 64): the cases `list splice` and `list replaceAt` (replace the element at index 5 by a created instance), and
  therefore `applyBatch list splice` / `applyBatch list replaceAt`.
- `bench/assign-run.sh` (the whole matrix, resumable), `bench/assign-agg.js` (the judge: counts, the criteria of choice 62 / 63 / 64, the loss rule of
  `judge/judge-agg.js`). The no-loss check also runs the declared-only cases most exposed of `bench.js` (`push / pop`, `insert at head`,
  `reference nullify`, `branch replace` x3) at 2 000 and 50 000 nodes, protocol of the judge (`--warm 20000 --windows 5 --steps 1000 --rotate`).
  **Not run: the judge on every set of the permanent bench (criterion 5 in full)**; only those cases.

## Verdict, criterion by criterion (`513bbca` against `e9598d3`; PC2)

**The lot as measured does not meet the thresholds of choice 62.** Counts are right everywhere; the costs are not.

| criterion | threshold | measured | verdict |
|---|---|---|---|
| **1. Counts** (every case of A, B) | `through`: all readers woken; `holders`: 0, 1 or all; field and parent once; one patch per assignment with a subscriber; B: one reader per leaf write | exactly that, on the 12 configurations (`through` 4 / 300 woken, `holders` 0 / 1 / all; field 1, parent 1, patches 1); B: 301 readers `through`, 1 `holders`, 10 with 10 holders per leaf | met |
| **2. A, `through` / `crafter-before`** | <= 1.10 | small 1.193 / 1.197 / 1.188 (same / one / all); large 1.118 / 1.121 / 1.105 | **not met** (the lot costs 11 to 20 % on the readers through the field, where decision B gives nothing) |
| **2. A, `holders` / `through`**, large, same and one | <= 0.6 | 0.890, 0.892 (the spike's floor was 0.30) | **not met** |
| 2. A, `holders` / `through`, small, same and one | not slower | 0.963 (met), 1.114 (one: not met) | partly |
| 2. A, `holders` / `through`, all different | <= 1.10 | small 1.160 (not met), large 0.965 (met) | partly |
| **2. A, `holders` / `crafter-before` holders**, equal content | <= 1.5 | small 3.16, large 5.80 (large: 1 345 us against 232 us) | **not met** (the threshold had no measure behind it: "the first measure confirms it or sends it back") |
| **2. A, against `mobx-replace`** | faster on every case | slower on every case, `crafter-before` included: `through` small 2.2 to 2.3 times, large 1.82 times; `holders` 1.6 to 2.6 times | **not met; and the premise "today's core already is faster" is not reproduced on PC2** (`crafter-before`, large weapon: 1 352 us against 829) |
| **3. B, pair with holders / pair `through`** | <= 1 | 0.879 (1 352 against 1 538 us) | met |
| **3. B, heap at 11 000 within 1 % or 100 kB of the heap at 1 000** | | +1.03 MB (`through`), +1.20 MB (`holders`), +0.81 MB (3 000 holders): the three read 6.7 to 8.3 MB at 1 000 | **not met as worded**; but the heap at 6 000 and at 11 000 are the same to the 0.01 MB (7.74 / 7.74, 7.89 / 7.89, 9.15 / 9.15), and the `through` readers, which the lot does not change, grow as much: the growth is code, feedback and caches between 1 000 and 6 000 assignments, not a leak (nothing retained after 6 000). The criterion's 1 000 checkpoint is too early; to send back to the arbiter |
| 3. B, 3 000 holders on 300 leaves / 300 holders | <= 1.5 | 1.559 (2 067 us against 1 326 us) | **not met** (by 4 %) |
| **4. C, `d(10 000, C)` <= 1.5 `d(1 000, C)`** or overlap | | `C` = 10: 2.10 / 2.01 (`create`; the ranges overlap on `same`), 1.08 / 0.98 (`moved in`) met; `C` = 100: 2.06 / 2.17 (`create`), 1.72 / 1.64 (`moved in`); `C` = 1 000: 1.67 / 1.68, 1.63 / 1.62 | **not met for `C` = 100 and 1 000**, in both protocols; far under the 10 times of a walk of the instance, but not independent of its size: about 1.6 to 2.2 |
| 4. C, `create`: `t(10 000, 10)` within 3 % of `t(10 000, 0)` or overlap | | 4 672 against 4 482 us (+4.3 %), overlap on `same`, none on `one` (4 645 against 4 455) | **not met on `one`**, met on `same` |
| **5 (D, criterion 6). `t(10 000)` <= 15 `t(1 000)`** | <= 15 | push 10.5, assign 10.5 (the build before: 11.1 and 11.1) | met (linear) |
| **5. D, loss against `crafter-before`** | no loss above 5 % with non-overlapping passes | push 1.217 (N = 1 000) and 1.157 (N = 10 000); assign 1.219 and 1.146; the ranges do not overlap | **LOSS** (N pushed instances cost 15 to 22 % more with no reader at all: H21 / H22) |
| 5. `bench.js`, `branch replace` x3, `insert at head`, `push / pop`, `reference nullify` | no loss above 5 % | 0.991 to 1.034, all `ok` at 2 000 and 50 000 nodes | met (the quick check asked for) |
| 5. `bench.js`, `list splice`, `list replaceAt` against the build before | no loss above 5 % | **1.13 to 1.15** (2 000: 17.9 against 15.8 us; 50 000: 19.2 against 16.7 us), ranges apart | **LOSS** (the replacement of one element of a list by a created instance) |

**Choice 63 (`getById`), PC2, 10 passes (build `513bbca`):**

| criterion | threshold | measured | verdict |
|---|---|---|---|
| (1) counts, N = 500 and 50 000 | `getById`: push 0, removal 0, write 1; `find`: push and removal 1 000 | 0 / 0 / 1 and 1 000 / 1 000 / 1 (at N = 500 the 1 000 readers share 500 elements: the write wakes the 3 readers of its element, as counted) | met |
| (2) `getById` at 50 000 / at 500 | <= 1.5 or overlap | present 42 against 34 ns (1.24), absent 36 against 28 ns (1.28) | met |
| (2) `find` / `getById`, N = 50 000, present | >= 100 times | 2 696 us against 42 ns (64 000 times; `loop` 2 788 us) | met |
| (3) push and removal with 1 000 `getById` readers / with none | <= 1.10 or overlap | N = 500: 0.971, 1.116; N = 50 000: 1.045, 1.136 (a push 11 us, a removal 2.4 us at N = 500 with readers; the removal ratios above 1.10 are met by the overlap of the pass ranges) | met by the overlap rule |
| (4) heap of 1 000 readers | `getById` < `find` | N = 500: 1.0 MB against 12.3 MB; N = 50 000: 1.4 MB against 1.15 GB | met |

**Choice 64 (`replaceAt`)**: `list replaceAt` takes no more than `list splice` (n = 2 000: 18.07 against 17.94 us, n = 50 000: 19.41 against 19.21 us, ranges overlap):
**met**. Both lost 13 to 15 % against the build before (see above).

## Figures that go with it (PC2, us per assignment, `through` / `holders`, no subscriber)

| size | content | `crafter` through | `crafter` holders | before through | before holders | entry | mobx-replace |
|---|---|---:|---:|---:|---:|---:|---:|
| small (5 leaves, 4 readers) | same | 26.1 | 25.1 | 21.9 | 8.0 | 0.3 | 11.5 |
| small | one leaf | 26.2 | 29.2 | 21.9 | 8.0 | 1.5 | 11.4 |
| small | all | 26.1 | 30.2 | 21.9 | 8.1 | 3.7 | 11.8 |
| large (410 leaves, 300 readers) | same | 1 511 | 1 345 | 1 352 | 232 | 21 | 829 |
| large | one leaf | 1 517 | 1 353 | 1 353 | 232 | 45 | 832 |
| large | all | 1 523 | 1 469 | 1 378 | 232 | 282 | 836 |

Reading: on PC2 the creation of the instance by `c.create` (410 leaves) is the bulk of every large case (the `crafter-before` holders, which are released and
wake nobody, cost 232 us and the `through` ones 1 352 us, the difference being the 300 readers run again). The walker adds about 1 100 us to
the large `holders` case (232 -> 1 345 us) and 160 us to the large `through` case (1 352 -> 1 511 us): the descent is not near the spike's floor
(157 us for the descent alone on plain objects, outside the core). On a list, `D` shows the cost without any reader: +2.1 ms per 1 000 instances
(9.6 -> 11.7 ms), +17 ms per 10 000.

## What to read before sending the thresholds back

1. The thresholds of the spike (`holders` 0.6 times `through`, 1.5 times `crafter-before`) rest on the spike's prototype, where the readers sat beside the core; in
   the core they cost 0.89 and 5.8. The arbiter's text said so ("the first measure confirms it or sends it back"): it is sent back.
2. **LOSS without any reader** (D, `list splice`, `list replaceAt`): 13 to 22 % on a creation of instances in a list. That is H21 / H22, and is
   independent of the thresholds of A to C. The cause is not looked for here (bench only).
3. The `through` readers pay 11 to 20 % more than before the lot, whatever the content (decision B: nothing to gain, nothing to lose, said the criterion).
4. The heap criterion of B (1 000 against 11 000) reads the warm-up; at 6 000 and 11 000 the heaps are equal.
5. Every figure is a PC2 figure on Node 22.23.5; the Mac figures taken while writing (Node 22.21.1) were of the same order but never used.
