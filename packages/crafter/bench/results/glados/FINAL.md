# Crafter final version against MobX on GLaDOS (hot protocol)

Machine: GLaDOS, Intel Core i5-3210M @ 2.50 GHz (2 cores, 4 threads), 15 GB, Linux, node v22.23.4, mobx 6.15.0. Every run under `flock ~/crafter.lock nice -n 10`, one heavy job at a time; load at the start of the first run 0.67.

Versions (Crafter core compiled with the `tsc` line of `bench/build.sh`, one detached worktree each, builds of `baseline` and `ec3be56` reused from the earlier measure):

| name | sha | meaning |
|---|---|---|
| baseline | `9555427` | core of the first Morning report, before any optimisation |
| ec3be56 | `ec3be56` | previous head (R0 defects fix), before L3a and batch D |
| final | `fd262fa` | last code commit of `feature/crafter-coeur` (`git log -1 -- packages/crafter/src`); branch tip pushed was `0c24093` |

The bench (`bench.js`) comes from the `final` worktree, one process per run, MobX measured in the same process as Crafter (ratio measured in place). Every figure is the median over 3 alternated passes (baseline, ec3be56, final) of the per-pass median of the windows. Raw JSON and console output of the 54 runs: `crafter-results-final/` (`<protocol>-<version>-p<pass>.json|txt`, run log in `log.txt`), plus `crafter-results-final/recheck/` (see Caveats). Driver: `~/dev/_perf-ravioli/glados-final.sh`, aggregation: `~/dev/_perf-ravioli/glados-agg-final.js`.

Protocol (hot only): `node --expose-gc bench/bench.js --warm 20000 --windows 5 --steps 1000 --rotate --no-stop`, n = 2 000 and 50 000, readers 0 and maximum (the bench caps readers by the element count: 500 at n = 2 000, 1 000 at n = 50 000), all nine cases. reverse and sort: `--sort-steps 100 --warm 200 --windows 5` (n = 50 000: `--warm 20 --windows 3 --sort-steps 20`), 0 readers. n = 200 was not measured in this pass.

Target (columns "verdict final", against MobX): at most 1.2x MobX on cases of 20 us or more, at most MobX + 2 us below 20 us, sort and reverse at most 1.5x. Columns "ec3be56" and "final" are Crafter without subscriber; "ec3be56 sub" and "final sub" are Crafter with one batch subscriber (not part of the target). The last column is final / ec3be56 without subscriber (below 1 means final is faster: effect of L3a and batch D).

## Verdict

No case is over target for `final`, at n = 2 000 and n = 50 000, with 0 readers and with readers. Closest to the limit (small cases, +2 us rule): set member (rotating) at n = 50 000 with 1 000 readers, 3.2 us against MobX 1.3 us (+1.9 us); the same case with 0 readers +1.3 us, set member [0] at n = 50 000 +1.5 us. Heavy cases: move one element at n = 50 000 1.04x (limit 1.2x), insert at head 0.83x, push / pop 0.30x to 0.46x. List reverse is 0.40x MobX (n = 2 000) and 0.39x (n = 50 000), sort 0.48x and 0.28x (limit 1.5x).

Final against ec3be56 (L3a and batch D): the gain is on the list cases and on move one element. List reverse 0.43x of ec3be56 at both sizes (50.6 to 21.8 us at n = 2 000; 1.10 ms to 475 us at n = 50 000), list sort 0.68x and 0.66x, move one element 0.59x and 0.58x at n = 2 000 (0.97x and 0.92x at n = 50 000), map value [0] 0.64x at n = 2 000. Everything else is within about +-10 % (noise at 1 to 6 us). Two apparent losses at n = 50 000 in the full run (root field [0] 1.87x, insert at head [0] 1.23x) were not confirmed when the two cases were run alone (see Caveats).

## Hot, n = 2 000 (median of 3 passes)

| case | MobX | baseline | ec3be56 | final | ec3be56 sub | final sub | final / MobX | verdict final | final / ec3be56 |
|---|---|---|---|---|---|---|---|---|---|
| root field [0] | 1.1 us | 4.0 us | 0.9 us | 1.1 us | 5.9 us | 5.4 us | 1.05x | ok | 1.18x |
| element field [0] | 2.8 us | 5.2 us | 1.6 us | 1.6 us | 5.0 us | 5.6 us | 0.58x | ok | 1.03x |
| push / pop [0] | 17.5 us | 24.7 us | 5.6 us | 5.2 us | 24.2 us | 24.8 us | 0.30x | ok | 0.93x |
| map value [0] | 2.2 us | 8.9 us | 2.9 us | 1.9 us | 10.3 us | 8.0 us | 0.85x | ok | 0.64x |
| set member [0] | 1.9 us | 7.8 us | 2.3 us | 2.3 us | 7.1 us | 8.4 us | 1.20x | ok | 1.00x |
| set member (rotating) [0] | 1.4 us | 7.9 us | 1.8 us | 1.9 us | 7.9 us | 6.6 us | 1.39x | ok | 1.05x |
| step without change [0] | 1.4 us | 2.1 us | 0.6 us | 0.7 us | 0.6 us | 0.6 us | 0.48x | ok | 1.08x |
| insert at head [0] | 17.1 us | 19.8 us | 5.4 us | 5.7 us | 15.9 us | 17.4 us | 0.33x | ok | 1.06x |
| move one element [0] | 6.4 us | 17.9 us | 5.4 us | 3.2 us | 19.2 us | 19.0 us | 0.50x | ok | 0.59x |
| root field [500] | 1.0 us | 3.7 us | 1.3 us | 1.4 us | 3.1 us | 3.2 us | 1.31x | ok | 1.04x |
| element field [500] | 6.3 us | 10.8 us | 4.4 us | 4.9 us | 10.6 us | 8.1 us | 0.78x | ok | 1.11x |
| push / pop [500] | 15.8 us | 18.3 us | 5.4 us | 6.1 us | 17.5 us | 19.0 us | 0.39x | ok | 1.14x |
| map value [500] | 5.8 us | 9.5 us | 4.8 us | 5.1 us | 9.6 us | 9.7 us | 0.89x | ok | 1.07x |
| set member [500] | 1.9 us | 8.3 us | 2.6 us | 2.7 us | 7.9 us | 8.5 us | 1.45x | ok | 1.04x |
| set member (rotating) [500] | 1.3 us | 7.8 us | 2.1 us | 2.4 us | 7.2 us | 10.0 us | 1.77x | ok | 1.12x |
| step without change [500] | 1.4 us | 2.1 us | 0.7 us | 0.7 us | 0.7 us | 0.7 us | 0.49x | ok | 0.98x |
| insert at head [500] | 16.3 us | 20.5 us | 5.5 us | 6.1 us | 16.5 us | 16.9 us | 0.37x | ok | 1.11x |
| move one element [500] | 5.9 us | 17.1 us | 5.9 us | 3.4 us | 19.0 us | 19.4 us | 0.58x | ok | 0.58x |
| list reverse [0] | 54.5 us | 532.3 us | 50.6 us | 21.8 us | 483.0 us | 480.4 us | 0.40x | ok | 0.43x |
| list sort [0] | 122.0 us | n/a | 86.3 us | 58.9 us | 310.7 us | 322.8 us | 0.48x | ok | 0.68x |

## Hot, n = 50 000 (median of 3 passes)

| case | MobX | baseline | ec3be56 | final | ec3be56 sub | final sub | final / MobX | verdict final | final / ec3be56 |
|---|---|---|---|---|---|---|---|---|---|
| root field [0] | 1.3 us | 6.2 us | 1.2 us | 2.3 us | 7.7 us | 8.5 us | 1.81x | ok (+1.0 us) | 1.87x |
| element field [0] | 4.6 us | 7.8 us | 2.4 us | 2.4 us | 9.4 us | 8.4 us | 0.51x | ok | 1.01x |
| push / pop [0] | 23.7 us | 28.1 us | 8.3 us | 8.8 us | 29.9 us | 29.9 us | 0.37x | ok | 1.05x |
| map value [0] | 3.1 us | 11.9 us | 2.5 us | 2.8 us | 12.9 us | 9.2 us | 0.92x | ok | 1.14x |
| set member [0] | 3.1 us | 11.3 us | 4.2 us | 4.6 us | 11.7 us | 12.1 us | 1.46x | ok (+1.5 us) | 1.09x |
| set member (rotating) [0] | 1.3 us | 10.1 us | 2.6 us | 2.6 us | 9.4 us | 10.2 us | 2.09x | ok (+1.3 us) | 1.00x |
| step without change [0] | 1.4 us | 2.1 us | 0.5 us | 0.6 us | 0.5 us | 0.6 us | 0.41x | ok | 1.08x |
| insert at head [0] | 31.2 us | 32.4 us | 21.1 us | 25.8 us | 35.4 us | 36.2 us | 0.83x | ok | 1.23x |
| move one element [0] | 29.9 us | 39.1 us | 32.2 us | 31.2 us | 45.4 us | 48.0 us | 1.04x | ok | 0.97x |
| root field [1000] | 1.1 us | 5.4 us | 1.4 us | 1.6 us | 5.0 us | 4.9 us | 1.43x | ok | 1.07x |
| element field [1000] | 10.3 us | 12.8 us | 7.0 us | 7.2 us | 12.9 us | 12.9 us | 0.70x | ok | 1.02x |
| push / pop [1000] | 21.0 us | 24.1 us | 9.0 us | 9.8 us | 24.3 us | 23.4 us | 0.46x | ok | 1.09x |
| map value [1000] | 8.2 us | 13.9 us | 6.8 us | 8.5 us | 12.9 us | 14.0 us | 1.03x | ok | 1.24x |
| set member [1000] | 3.1 us | 11.2 us | 5.3 us | 4.6 us | 12.1 us | 11.6 us | 1.48x | ok (+1.5 us) | 0.88x |
| set member (rotating) [1000] | 1.3 us | 11.4 us | 2.9 us | 3.2 us | 11.0 us | 10.8 us | 2.50x | ok (+1.9 us) | 1.08x |
| step without change [1000] | 1.5 us | 2.5 us | 0.6 us | 0.7 us | 0.6 us | 0.7 us | 0.48x | ok | 1.18x |
| insert at head [1000] | 33.0 us | 34.7 us | 22.1 us | 22.7 us | 35.6 us | 36.0 us | 0.69x | ok | 1.03x |
| move one element [1000] | 30.7 us | 43.3 us | 31.1 us | 28.5 us | 46.3 us | 47.8 us | 0.93x | ok | 0.92x |
| list reverse [0] | 1.23 ms | 67.70 ms | 1.10 ms | 474.6 us | 8.76 ms | 8.27 ms | 0.39x | ok | 0.43x |
| list sort [0] | 4.70 ms | n/a | 1.97 ms | 1.30 ms | 9.36 ms | 8.75 ms | 0.28x | ok | 0.66x |

## Caveats

- 3 passes each, medians; at 1 to 3 us the noise is a few tenths of a microsecond, and the set member cases sit at +1.3 to +1.9 us against the +2 us limit, so they are close to the edge (the same as for ec3be56: +1.5 us in the earlier measure).
- Root field [0] at n = 50 000: passes of final gave 1.4, 2.3, 2.3 us against 1.2, 1.3, 1.0 for ec3be56 in the full run. A recheck with only "root field" and "insert at head" (n = 50 000, 0 readers, 4 alternated passes, `crafter-results-final/recheck/`) gave root field 0.9, 1.3, 1.5, 0.9 us for final against 1.3, 1.0, 1.2, 1.3 us for ec3be56 (no difference), and insert at head 8.2, 8.2, 9.1, 8.0 us for final against 10.3, 8.9, 7.5, 7.2 us for ec3be56 (no difference). Both cases are much faster when the process runs only them (insert at head 8 us against 20 to 26 us in the full run, MobX itself 31 to 66 us): the cost in the full run depends on the heap state left by the preceding cases, not on the version. The full-run figures are kept in the tables above as measured.
- 2-core laptop CPU, so absolute figures are slower than the Mac's; only the ratios and the version comparisons are meant to be read.
- Readers are capped by element count (500 at n = 2 000, 1 000 at n = 50 000).
- n = 200, the stabilised and the cold protocols were not run for this pass (see `SUMMARY.md` for those on baseline and ec3be56).
