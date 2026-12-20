# observable() sub-lots 1 and 2: cost to declared models

Question: do the closed shape of `observable()` (`2aa1394`: `src/infer.ts`, `src/observable.ts`, the `core.flat` flag, a boolean test in `path()`, `apply.ts`, a `CROSS_CONTAINER_MOVE` test on the error path of `writeSlot`, the code `CREATE_WHILE_WAKING`) and the `tracker` (`11bf05b`: `TrackerObs`, a subclass of `Autorun`) cost anything to models declared with `c.model`?

Method: judge `bench/judge/judge.sh`, `before` = `284accc` (before `observable()`), `after` = `11bf05b`, 10 alternated passes, every set (main, mainsort, types1/4/8/16, frozen, ref, co, apply, applysort, computed, branch, branch-vs, sub-main, sub-mainsort, sub-types8, sub-computed, sub-branch, inv-main, inv-sort, rord-* reduced grid, rord-full-*, rord-sizes), n = 2 000 and 50 000. GLaDOS, node v22.23.4, every process under `flock ~/crafter.lock nice -n 10`. Run `~/crafter-judge/obs-12` (1 963 files), 02:18 to 05:23, aggregated locally by `judge-agg.js` (copy in a new `/tmp` folder). `bench.js` is the one of the `~/crafter` checkout at `11bf05b`, shared by both builds.

## Verdict: no loss, nothing to relaunch

- 466 cases judged: 420 `ok`, 46 `slow?` (median ratio above 1.05 with overlapping ranges, not a loss by the rule), **0 LOSS**, 0 gain. Byte and patch-count cases (reorder bench, `rord-sizes`) are identical before and after (ratio 1.000).
- No case in loss, so no 14-pass rerun.
- World creation: 7.6 / 6.1 ms against 5.8 / 6.3 ms at n = 2 000 (main set, sub-main), 80.6 against 76.7 ms at n = 50 000; all `ok`.
- Witnesses: the aggregator flags `root field` n = 2 000 (before 1.01 us, reference 0.9, 12 %) and `types x8 field write` n = 2 000 (before 1.60 us, reference 1.4, 14 %) as `VOID?`. The reference figures are known to be loose (see `AA-PASS.md`: the A/A measured 0.91 us on `root field`), and the ratio compares two builds in the same alternated passes, so the ratios stay valid; flagged for the record. n = 50 000 witnesses are ok (9 % and -4 %).

## Cases that move (above 5 %, ranges overlap, so not proven)

Core and sub sets:

| case | n | before | after | ratio |
|---|---|---|---|---|
| set member (rotating) | 2 000 | 1.70 us | 2.90 us | 1.707x (ranges 1.56..4.12 and 1.60..3.83; ok at 50 000, 0.96x and 1.02x in `sub-main`/others) |
| types x16 create | 2 000 | 7.92 us | 9.32 us | 1.178x |
| types x4 create | 50 000 | 7.04 us | 8.23 us | 1.169x |
| inv-main root field (crafterInv) | 2 000 | 4.23 us | 4.62 us | 1.092x |
| applyBatch root field | 50 000 | 8.81 us | 10.07 us | 1.143x |
| types x1 field write | 2 000 | 1.06 us | 1.19 us | 1.117x |
| opaque write | 50 000 | 1.01 us | 1.11 us | 1.100x |
| element field | 2 000 | 1.39 us | 1.49 us | 1.073x |
| sub-main push / pop | 2 000 | 12.01 us | 12.94 us | 1.078x |
| types x4 create | 2 000 | 7.69 us | 8.27 us | 1.075x |
| sub-main step without change | 2 000 | 0.55 us | 0.59 us | 1.068x |
| sub-branch plain identical (20 readers) | 2 000 | 6.83 us | 7.27 us | 1.065x |
| move one element | 50 000 | 21.18 us | 22.49 us | 1.062x |
| root field | 2 000 | 1.01 us | 1.07 us | 1.061x |
| branch plain one field changed | 2 000 | 9.49 us | 10.07 us | 1.061x |
| applyBatch set member | 2 000 | 12.92 us | 13.65 us | 1.057x |
| types x8 create | 2 000 | 8.06 us | 8.52 us | 1.057x |
| insert at head | 50 000 | 18.75 us | 19.80 us | 1.056x |
| types x1 create | 50 000 | 5.87 us | 6.19 us | 1.054x |
| applyBatch move one element | 2 000 | 26.37 us | 27.81 us | 1.054x |
| custom signal | 50 000 | 3.16 us | 3.33 us | 1.053x |
| sub-main root field | 2 000 | 1.11 us | 1.17 us | 1.053x |
| custom read (100) | 2 000 | 0.67 us | 0.70 us | 1.050x |

Reorder bench (`rord-*`, 17 of the 46 `slow?`; all with overlapping ranges, the largest on the smallest figures): `set partial r=64 m=1 step no subscriber` 1.274x (20.5 to 26.2 us), `map partial r=6250 m=8 step no subscriber` 1.126x, `set partial r=1024 m=8 step default` 1.152x, `map full r=64 step no subscriber` 1.494x, `set full r=64 apply default` 1.230x, and others between 1.05x and 1.13x. Their medians go both ways (`list full` and the large grids are 0.93x to 1.04x, `map full r=1024` 0.98x to 1.02x).

Reading: the moves are on small figures (under 3 us for single field writes) where the A/A pass already measured passes spread by 1.2x to 2x on the same build (`AA-PASS.md`), the signs are mixed (the same case is above 1.05 at one n and below 1.0 at the other, and 0.91x to 1.04x on the neighbouring cases of the same set), and the model creation family (x1 to x16 at both n) goes 0.91x, 1.08x, 1.06x, 1.18x at n = 2 000 and 1.05x, 1.17x, 1.01x, 0.93x at n = 50 000: no consistent direction. The only thing worth a look if a later lot wants certainty is `types xK create` and `set member (rotating)` at n = 2 000, alone, at a quiet moment, with 12 or more passes; the rule does not ask for it.

## Full suite on the exact tree `11bf05b`

The shared clone `~/crafter` had been moved by another agent to `ade2175` while the judge ran (reflog: `11bf05b` then `ea7f357` then `ade2175`), and it is in use by that agent. The suite therefore ran in the judge's own worktree of `11bf05b` (`~/crafter-builds/l0-wt-11bf05b`, `git rev-parse` = `11bf05b`, clean, `node_modules` linked to the clone's), `nice -n 10 npx jest`, 429 s.

- **Test suites: 5 failed, 36 passed, 41 total. Tests: 80 failed, 1 947 passed, 2 027 total.**
- Failing suites (per-file reruns, 80 = 12 + 63 + 1 + 1 + 3):
  - `test/named/reconcile.test.ts`: 12 failed, 84 passed (the 12 expected reds, fixed by another agent)
  - `test/named/observable-open-shape.test.ts`: 63 failed, 7 passed (sub-lot 3 missing)
  - `test/named/observable-actions.test.ts`: 1 failed, 45 passed (sub-lot 3 missing)
  - `test/named/observable-infer.test.ts`: 3 failed, 19 passed (sub-lot 3 missing)
  - `test/named/tracker.test.ts`: 1 failed, 13 passed (sub-lot 3 missing)
- No unexpected failure: every failing suite is `observable-*`, `tracker` or `reconcile` (12 as announced). The 36 other suites pass.
- Note: `jest --listTests` counts 41 suites here (GLaDOS.md says 19, out of date).
