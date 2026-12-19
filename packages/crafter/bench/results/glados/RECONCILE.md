# Reconcile by id (decision D7, choice 55): method chosen by the figures

Two methods were measured on the cases `branch plain ...` of `bench/bench.js` (a root with a branch of two leaves, a nested model of two leaves and a list of 10 models of three leaves, plus a filler list that brings the world to n nodes; each step assigns the plain input to the branch field). GLaDOS, hot protocol (`--warm 20000 --windows 5 --steps 1000 --rotate --no-stop --readers 0`, `node --expose-gc`, under `flock ~/crafter.lock nice -n 10`), MobX and Crafter in one process, **10 alternated passes** (a b, b a, ...), one process per build, pilot `~/dev/_perf-ravioli/rc2-run.sh`, aggregation `rc2-agg.js`, raw results `~/crafter-judge/rc2-ab` on GLaDOS.

- **(a)**: one recursive descent of the entry against the node, field by field, after a first reading of the names of the whole entry (instances and `$id`, read with the types); only what differs is written. Build of the first state of the core, before the pre-comparison.
- **(b)**: (a) preceded by `rcSame`, a read-only comparison of the entry with the node in place (primitive leaves, models, lists of models all by `$id` or all by position, lists of primitives; any other kind or any doubt answers "no"). When it answers yes nothing is written, nothing is named, no context is allocated. When it answers no the descent of (a) runs. Aborting is sound: an entry equal to the node cannot name a node twice or elsewhere, since every `$id` it carries is the id of the node that stands at that place.

Median over 10 passes, us per step [min - max of the passes]:

| case | n | (a) | (b) | b / a | MobX | (b) / MobX | rebuild today (`branch replace`, BRANCH-BASELINE.md) |
|---|---|---|---|---|---|---|---|
| identical | 2 000 | 7.3 [7.1-7.9] | 6.3 [6.1-6.9] | 0.87 (gain, no overlap) | 156.8 | 0.04 | 23.6 |
| identical, 20 readers | 2 000 | 7.7 [7.3-8.4] | 7.0 [6.3-7.5] | 0.91 | 198.2 | 0.04 | 54.7 |
| one field changed | 2 000 | 8.6 [7.9-9.9] | 8.7 [8.2-10.0] | 1.01 | 155.2 | 0.06 | 24.5 |
| one field changed, 20 readers | 2 000 | 13.9 [13.5-14.7] | 14.2 [13.7-15.1] | 1.02 | 200.1 | 0.07 | 54.4 |
| all changed | 2 000 | 13.4 [12.5-14.3] | 13.5 [12.7-14.1] | 1.00 | 156.4 | 0.09 | 25.6 |
| all changed, 20 readers | 2 000 | 32.1 [31.2-33.3] | 32.3 [31.6-32.9] | 1.00 | 202.1 | 0.16 | 54.8 |
| identical | 50 000 | 10.0 [9.5-10.1] | 8.7 [8.4-9.1] | 0.87 (gain, no overlap) | 168.3 | 0.05 | 29.2 |
| identical, 20 readers | 50 000 | 10.4 [9.5-10.5] | 9.1 [8.4-9.5] | 0.87 | 213.0 | 0.04 | 60.2 |
| one field changed | 50 000 | 11.0 [10.2-12.1] | 11.2 [10.4-12.6] | 1.02 | 170.8 | 0.07 | 30.2 |
| one field changed, 20 readers | 50 000 | 16.4 [15.8-17.1] | 16.8 [16.2-17.3] | 1.02 | 215.9 | 0.08 | 60.0 |
| all changed | 50 000 | 16.2 [14.7-16.4] | 16.2 [15.7-17.5] | 1.00 | 170.4 | 0.10 | 31.7 |
| all changed, 20 readers | 50 000 | 34.8 [34.2-35.5] | 35.5 [34.0-36.2] | 1.02 | 218.6 | 0.16 | 58.7 |

Reading.
- Both methods meet the criteria: an identical content costs 6 to 9 us, against 24 to 29 us for the rebuild (3.7 times cheaper at n = 2 000, 3.4 times at n = 50 000) and 157 to 168 us for MobX (25 times cheaper); a changed content is also cheaper than a rebuild (a field: 9 us against 25 us, everything: 13 to 16 us against 26 to 32 us; with 20 readers only the readers of what changed wake: identical 7 us against 55 us).
- (b) saves 9 to 13 % on the identical case (no name read, one pass instead of two, no context) and costs at most 2 % on the others, inside the range of the passes (no verdict by the rule of the judge: ranges overlap). (b) is kept. Its worst case is an entry whose first difference is the last field read (the aborted comparison then adds one read-only walk); the benchmark changes the first leaf (`title`) in "one field", and every leaf in "all changed". The kinds that `rcSame` does not know (map, set, frozen, reference, date, custom, opaque, nullable) stop it at the first such field and send the entry to the descent.
- The assignment of a primitive pays nothing: `rcSame` and the entry readers are reached only by a plain object given to a model field or a collection field (`slots.ts`, `isRec`); the cases `root field` and `element field` are in the judge below.

## Judge, before `ac97e21` (parent, the entry refused with `INVALID_VALUE`) against after `838d2b5` (this lot)

`bench/judge/judge.sh --before ac97e21 --after 838d2b5 --passes 10 --sets main,types8,ref,co,apply,branch,branch-vs` on GLaDOS (`~/crafter-judge/rc2-judge`, raw results copied nowhere else), aggregation `judge-agg.js` (LOSS = ratio above 1.05 and ranges of the passes not overlapping). The `branch plain` cases are n/a before (the entry was refused), so they are measured above; the `branch replace` cases (same figures as the baseline) and the main sets are judged.

- **LOSSES: none. Gains: none.** Witnesses within 8 % of the reference figures (root field 0.90 us at n = 2 000, 1.38 us at n = 50 000; types x8 field write 1.32 / 1.28 us).
- Above 5 % with overlapping ranges (not a loss by the rule, the `applyBatch` cases go through `apply.ts`, which the lot does not touch; `push / pop` only gains, in `ListNode.prep` / `place`, a test of the item kind and, for a plain object, the entry path): `applyBatch root field` 1.158x (6.70 -> 7.76 us, n = 2 000), `applyBatch element field` 1.093x and `applyBatch move one element` 1.189x (n = 50 000; ranges 24.5-56.2 us before, 25.4-52.3 us after), `push / pop` 1.118x (n = 2 000) and 1.096x (n = 50 000), `set member (rotating)` 1.107x (n = 2 000), `person add / delete (no reference)` 1.118x and 1.055x, MobX rows excepted (`branch replace one field changed (20 readers)` 1.056x). To re-judge quietly if a later lot needs the margin.

## Tests at `838d2b5` (GLaDOS, base `ac97e21`)

`reconcile.test.ts` 56/57 (the red one, test 56, is a fault of the test: the reference applier of `test/replay/tools/applier.ts` takes a `frozen` value carrying a `$id` key for a node and refuses the `replace /box/cfg`; the core gives the single patch the test expects). `reconcile-replay.test.ts` green on 1 500 seeds and at `CRAFTER_SEED=1337`, red on the 200 default seeds only for the requirement `displacedEntries > 0` (the counter stays at 0 on those seeds: the draw of the generator does not reach the case before seed 200, which the 1 500-seed run shows it does later). `dates.test.ts` 24 red: its rig has no `inverse: true`, so `batches[0].inverse` is `undefined` (test fault; everything before that line passes), plus the 7 expected "fake dates / same time" reds. `map-number-keys.test.ts` 40 green, `shape-equivalence.test.ts` green (`todos = []`), the rest green outside `observable-*` and the W2 groups.
