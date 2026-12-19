# Branch replacement: baseline of the rebuild family, Crafter against MobX (before the reconcile lot, D7 / choice 55)

Cases of `bench/bench.js` (`branch replace ...`), judge set `branch-vs` (mobx and crafter in one process, hot protocol `--warm 20000 --windows 5 --steps 1000 --rotate --no-stop --readers 0`, `node --expose-gc`, GLaDOS, under `flock ~/crafter.lock nice -n 10`). Build `1f52ed6` (src as of `0879f1e`; the figures below pool the two A/A builds of the same commit, 7 passes each, in `~/crafter-judge/aa-1f52ed6`). The two builds agree within 3 % on every row, so the pooled median is stable.

What a step does. A root holds a branch (two leaves, a nested model of two leaves, a list of 10 models of three leaves) and a filler list that brings the world to n nodes. Each step assigns the branch: Crafter assigns an instance made by `c.create(Branch, plainInput)` (today's rebuild: a new instance, the whole branch emitted, every reader woken); MobX assigns the plain input to an observable object (a new deep observable replaces the branch). "identical": the same content each step; "one field changed": the title alternates between two values; "all changed": every leaf changes. "20 readers": 20 autoruns that each read one leaf of the branch through the root.

Median over the passes, us per step (before-build median / after-build median are within 3 %; the first is shown).

| case | n | Crafter | MobX | Crafter / MobX |
|---|---|---|---|---|
| identical | 2 000 | 23.6 | 156.9 | 0.15 |
| identical, 20 readers | 2 000 | 54.7 | 200.6 | 0.27 |
| one field changed | 2 000 | 24.5 | 158.2 | 0.16 |
| one field changed, 20 readers | 2 000 | 54.4 | 202.2 | 0.27 |
| all changed | 2 000 | 25.6 | 158.2 | 0.16 |
| all changed, 20 readers | 2 000 | 54.8 | 203.1 | 0.27 |
| identical | 50 000 | 29.2 | 165.8 | 0.18 |
| identical, 20 readers | 50 000 | 60.2 | 211.7 | 0.28 |
| one field changed | 50 000 | 30.2 | 167.7 | 0.18 |
| one field changed, 20 readers | 50 000 | 60.0 | 212.4 | 0.28 |
| all changed | 50 000 | 31.7 | 169.4 | 0.19 |
| all changed, 20 readers | 50 000 | 58.7 | 215.0 | 0.27 |

Reading. Today the three modes cost the same (a new instance is made whatever the content: 24 to 32 us without readers, 55 to 60 us with 20 readers, which are all woken): this is the baseline the reconcile lot has to beat on "identical" (nothing to emit, nobody to wake) and "one field changed" (only the readers of that field). MobX also rebuilds in every mode (157 to 169 us, 200 to 215 us with readers). Crafter is about 6 times cheaper than MobX without readers and 3.6 times with 20 readers. The plain-input family (`branch plain ...`) is n/a on this core (the probe at setup gets `INVALID_VALUE`, the case is absent from the json) and runs once the reconcile lot lands, in the same judge sets (`branch`, `branch-vs`, `sub-branch`).
