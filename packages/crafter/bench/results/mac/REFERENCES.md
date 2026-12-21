# Reference reverse index, `454ff1c` against `157bc00` (Mac)

Date 2026-12-20. Lot: `454ff1c` (`$refs` is a `RefList`, an insertion-ordered array with holes, `RefSlot.pos`, O(1) delete, amortised compaction) against its parent `157bc00` (guard tests, `$refs` a `Set`).

## Setup

- Machine: Apple M2 Pro (`sysctl -n machdep.cpu.brand_string`), macOS (Darwin 23.6.0), Node v22.21.1. **Mac only: an independent series, never compared with the GLaDOS / PC1 / PC2 figures.**
- Builds: `git archive <sha> packages/crafter | tar -x -C /tmp/refidx-<sha>`, then `tsc` there (the line of `bench/judge/judge.sh`, with `--useDefineForClassFields`), output `/tmp/refidx-<sha>/build`. No worktree was added, the worktree was not touched.
- Lock: neither `flock` nor `/usr/bin/lockf` exists on this Mac. `bench/lockrun.sh` takes a `flock(2)` on `~/crafter.lock` through `/usr/bin/perl` (same mechanism as `~/dev/_perf-ravioli/lourd.sh`), then runs `nice -n 10`. Every timed process (and both builds) went through it, one at a time.
- Protocol: 10 passes alternated (before, after, then after, before, ...), driver `bench/references-run.sh`, one process per pass and build for the reference cases, one process per pass, build and n for the main set. A pass figure is the median of 5 windows (2 untimed warm windows, `gc` before the timed windows). Per case: median over the 10 passes and min-max of the passes. Verdict: LOSS = median ratio (after / before) above 1.05 and the passes do not overlap (min after above max before); GAIN / fast? = below 0.95 with / without overlap (the main set uses `judge/judge-agg.js`, whose gain threshold is 0.90).
- Files: `bench/references.js` (new, the cases below), `bench/references-run.sh`, `bench/references-agg.js`, `bench/lockrun.sh`. Raw figures were left in `/tmp/refidx-run/out` (not committed).
- Main set: `bench/bench.js` of `454ff1c` for both builds, `--variants crafter --nodes <n> --readers 0 --warm 3000 --windows 5 --steps 1000 --rotate --no-stop`, cases root field, element field, push / pop, map value, set member, set member (rotating), step without change, insert at head, move one element, n = 2 000 and 50 000. This is a lighter warm-up than the 20 000 steps of the full judge protocol (quick check).

## Reference cases (`bench/references.js`)

Figures are microseconds per reference write (a death: microseconds per death), median [min-max] of 10 passes.

Case name: `<op> <where> R<referrers of the target> W<writes per transaction>`.

- `write`: holders `null` to a target with R referrers, then back to `null` (both directions timed, so an add and a delete).
- `retarget`: holders A to B and back, A and B with R referrers each.
- `big2small`: holders from A (10 000 referrers) to B (1 referrer) and back.
- `root`: the writes in a root `c.transaction`. `nested`: the writes in a refused nested level inside a root transaction (`return refuse()`; the level is undone, so the rollback of the reference log is part of the figure; one direction only).
- R = 1 uses one target per mover (a transaction of 100 writes touches 100 targets); R of 100 and 10 000 uses one target shared by the movers.
- All holders use a `nullify` reference: a plain `reference(Person)` cannot hold `null` (`missing reference in the input`), and both kinds go through the same index.
- Death: a target with 10 000 `nullify` referrers is popped from its list (setup, a new target pointed to by the 10 000 holders, is untimed); without and with one batch subscriber.

| case | before 157bc00 | after 454ff1c | ratio | verdict |
|---|---|---|---|---|
| write root R1 W1 | 0.328 [0.320-0.345] | 0.307 [0.293-0.325] | 0.94 | fast? |
| write nested R1 W1 | 0.450 [0.423-0.485] | 0.408 [0.382-0.428] | 0.91 | fast? |
| write root R1 W100 | 0.200 [0.186-0.211] | 0.187 [0.175-0.199] | 0.94 | fast? |
| write nested R1 W100 | 0.319 [0.304-0.346] | 0.290 [0.278-0.311] | 0.91 | fast? |
| write root R100 W1 | 0.526 [0.494-0.585] | 0.318 [0.305-0.324] | 0.61 | GAIN |
| write nested R100 W1 | 0.826 [0.792-0.955] | 0.404 [0.392-0.422] | 0.49 | GAIN |
| write root R100 W100 | 0.208 [0.196-0.227] | 0.179 [0.172-0.197] | 0.86 | fast? |
| write nested R100 W100 | 0.329 [0.313-0.382] | 0.293 [0.274-0.305] | 0.89 | GAIN |
| write root R10000 W1 | 24.1 [22.1-26.2] | 0.305 [0.300-0.319] | 0.01 | GAIN |
| write nested R10000 W1 | 44.3 [40.7-50.8] | 0.403 [0.384-0.438] | 0.01 | GAIN |
| write root R10000 W100 | 0.591 [0.548-0.620] | 0.177 [0.172-0.190] | 0.30 | GAIN |
| write nested R10000 W100 | 1.024 [0.984-1.121] | 0.280 [0.271-0.305] | 0.27 | GAIN |
| retarget root R1 W1 | 0.462 [0.452-0.494] | 0.421 [0.415-0.457] | 0.91 | fast? |
| retarget nested R1 W1 | 0.478 [0.465-0.512] | 0.426 [0.413-0.446] | 0.89 | GAIN |
| retarget root R1 W100 | 0.330 [0.323-0.348] | 0.309 [0.294-0.327] | 0.94 | fast? |
| retarget nested R1 W100 | 0.392 [0.371-0.399] | 0.330 [0.306-0.348] | 0.84 | GAIN |
| retarget root R100 W1 | 0.841 [0.794-0.927] | 0.425 [0.414-0.445] | 0.51 | GAIN |
| retarget nested R100 W1 | 1.054 [1.015-1.150] | 0.411 [0.403-0.455] | 0.39 | GAIN |
| retarget root R100 W100 | 0.358 [0.342-0.376] | 0.300 [0.291-0.327] | 0.84 | GAIN |
| retarget nested R100 W100 | 0.389 [0.374-0.416] | 0.316 [0.301-0.343] | 0.81 | GAIN |
| retarget root R10000 W1 | 47.7 [43.3-51.8] | 0.424 [0.416-0.440] | 0.01 | GAIN |
| retarget nested R10000 W1 | 67.3 [56.3-69.5] | 0.426 [0.413-0.449] | 0.01 | GAIN |
| retarget root R10000 W100 | 1.097 [1.060-1.189] | 0.303 [0.291-0.321] | 0.28 | GAIN |
| retarget nested R10000 W100 | 1.466 [1.421-1.762] | 0.320 [0.302-0.328] | 0.22 | GAIN |
| big2small root R10000 W1 | 24.7 [21.8-26.6] | 0.422 [0.417-0.453] | 0.02 | GAIN |
| big2small nested R10000 W1 | 26.6 [24.8-28.6] | 0.423 [0.415-0.444] | 0.02 | GAIN |
| big2small root R10000 W100 | 0.742 [0.699-0.779] | 0.298 [0.293-0.316] | 0.40 | GAIN |
| big2small nested R10000 W100 | 0.788 [0.755-0.865] | 0.309 [0.300-0.323] | 0.39 | GAIN |
| death nullify x10000 | 1514 [1445-1613] | 1216 [1156-1366] | 0.80 | GAIN |
| death nullify x10000 sub | 4773 [4331-5049] | 3941 [3622-4216] | 0.83 | GAIN |

**LOSS: none. 23 GAIN, 7 fast? (below 0.95, ranges overlapping), no case slower.**

Reading:

- Cost per write after the lot: 0.18 to 0.31 us (root), 0.28 to 0.43 us (nested refused) in every case, whatever R. Before the lot, with 10 000 referrers: 24 to 48 us per write at one write per transaction and 0.6 to 1.1 us at 100 per transaction (root), growing with R; after, flat. The write cost no longer depends on the number of referrers: 1, 100 and 10 000 referrers give the same figure within 0.1 us.
- Refused nested level: the rollback of the reference log (same replay as before) shows the same gain, 0.40 us at 10 000 referrers against 44 to 67 us.
- Death of a target with 10 000 `nullify` referrers: 20 % faster without subscriber, 17 % with one (the scan of the referrers now reads an array).
- Small targets (R = 1) are 6 to 11 % faster, a small gain without a LOSS.
- The figures of the commit message (2.64 to 0.48 us and 14.67 to 0.08 us) were indicative single runs on another case design; the "before" figures here at 10 000 referrers differ (24 us and 0.6 us per write for a write, 48 us and 1.1 us for a retarget) because both directions are timed and the targets are built differently; the shape (flat after, growing with R before) is the same. Not compared further: different protocol.

## Main set, no-loss check (`bench/bench.js`, crafter variant, no reader)

Verdict by `judge/judge-agg.js` (10 passes, 5 % rule). Median [range of passes].

| case | n = 2 000 before | after | ratio | n = 50 000 before | after | ratio |
|---|---|---|---|---|---|---|
| root field | 0.61 us | 0.66 us | 1.078 (overlap) | 0.68 us | 0.52 us | 0.766 |
| element field | 0.70 us | 0.68 us | 0.977 | 0.44 us | 0.50 us | 1.131 (overlap) |
| push / pop | 4.78 us | 4.82 us | 1.008 | 5.12 us | 5.07 us | 0.989 |
| map value | 0.45 us | 0.45 us | 0.994 | 0.42 us | 0.42 us | 0.989 |
| set member | 1.30 us | 1.29 us | 0.989 | 1.37 us | 1.34 us | 0.975 |
| set member (rotating) | 0.97 us | 0.97 us | 1.007 | 1.00 us | 1.01 us | 1.012 |
| step without change | 0.11 us | 0.11 us | 1.004 | 0.11 us | 0.13 us | 1.119 (overlap) |
| insert at head | 4.28 us | 4.27 us | 0.997 | 9.80 us | 9.70 us | 0.990 |
| move one element | 0.95 us | 0.95 us | 1.004 | 10.02 us | 9.71 us | 0.968 |
| world creation | 5.9 ms | 5.9 ms | 0.998 | 98.5 ms | 94.7 ms | 0.962 |

**No LOSS.** Three cases are above 5 % with overlapping ranges (not a loss by the rule): `root field` n = 2 000 (0.61 to 0.66 us), `element field` n = 50 000 (0.44 to 0.50 us), `step without change` n = 50 000 (0.11 to 0.13 us, a 0.02 us gap at the resolution of the figure). The ranges are wide (root field n = 50 000, before 0.48-1.07 us), which is Mac noise, and the median ratios of the same case sit on both sides of 1 across the two n (root field 1.078 then 0.766). The `VOID?` witnesses printed by `judge-agg.js` compare with GLaDOS reference figures and mean nothing on this machine.

The lot does not lower the main set in this quick check (warm-up 3 000 steps, not the 20 000 of the full protocol): if the three overlapping cases must be settled, rerun them with `--warm 20000` and more passes.
