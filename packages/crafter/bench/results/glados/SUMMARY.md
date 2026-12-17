# Crafter against MobX on GLaDOS: before and after on the same machine

Machine: GLaDOS, Intel Core i5-3210M @ 2.50 GHz (2 cores, 4 threads), 15 GB, Linux, node v22.23.4, mobx 6.15.0. Every run under `flock ~/crafter.lock nice -n 10`, one heavy job at a time (the other agent's jest runs held the same lock, so none overlapped with a bench; the load logged at the start of a run, 1.4 to 3, is the tail of the preceding jest or bench job).

Versions measured (Crafter core compiled with the `tsc` line of `bench/build.sh`, one detached worktree each):

| name | sha | meaning |
|---|---|---|
| baseline | `9555427` | core of the first Morning report, before any optimisation |
| beforeL1 | `b59e065` | after the split of core.ts, before L1 |
| head | `ec3be56` | last code commit of `feature/crafter-coeur` (R0 defects fix) |

The bench (`bench.js`) comes from `d61cdda` (branch tip), loaded with `--crafter <build>`. MobX is measured in the same process as Crafter at every pass, so the ratio is measured in place. Every figure is the median over 3 passes (passes alternate baseline, beforeL1, head; each pass is itself the median of its windows) of the time per step. Raw JSON and console output of the 99 runs: `crafter-results/` (`<protocol>-<version>-p<pass>.json|txt`, run log in `log.txt`). Driver: `~/dev/_perf-ravioli/glados-night.sh`, aggregation: `~/dev/_perf-ravioli/glados-agg.js`.

Protocols:
- hot (verdict): `node --expose-gc --warm 20000 --windows 5 --steps 1000 --rotate --no-stop`, n = 200, 2 000, 50 000, readers 0 and N (the bench caps readers by the number of elements: 50, 500, 1 000 for the three sizes; the "1 000 readers" request is therefore 50 / 500 / 1 000). reverse and sort: `--sort-steps 100 --warm 200 --windows 5` (n = 50 000: `--warm 20 --windows 3 --sort-steps 20`), 0 readers.
- stabilised: `--warm 200000 --windows 5 --rotate`, 0 readers, n = 2 000 and 50 000, six cases.
- cold (historical bench defaults, 1 000 steps, 6 warm-up steps, 1 window, fixed order, `--no-stop`), n = 200, 2 000, 50 000 (at 50 000 only, `--sort-steps 100` to keep reverse of baseline short).

Target: head at most 1.2x MobX on cases of 20 us or more, at most MobX + 2 us below 20 us, sort and reverse at most 1.5x. `baseline` and `beforeL1` have no native sort (n/a) and reverse by n/2 swaps. "sub" is Crafter with one batch subscriber. The base column is baseline / MobX.

## Verdict

Hot protocol: every case, every size, 0 readers and with readers, is within target for head (no case over). Closest to the limit: set member (rotating) at n = 50 000, 2.7 us against MobX 1.2 us (+1.5 us, under +2 us), and element/root field with readers. No profile was needed (no case out of target in the hot protocol). The sizeable gains come from the work between baseline and head: root field 6.2 to 1.3 us at n = 50 000 (MobX 1.2), push / pop 27.7 to 8.1 us (MobX 23.5), list reverse at n = 50 000 67 ms to 1.07 ms (MobX 1.11 ms), sort 1.82 ms against MobX 4.66 ms. beforeL1 is close to baseline everywhere (the split changed no cost), so the improvement is L1 and after.

The cold protocol still shows head over target on several small cases (JIT not warm after 6 steps; see the cold tables): set member, set member (rotating), root field, map value, list reverse at n = 200. These are warm-up effects: the same cases are within target in the hot and stabilised protocols.

## Hot, n = 2 000 (median of 3 passes)

| case | MobX | baseline | beforeL1 | head | head sub | head / MobX | sub / MobX | base / MobX | head verdict |
|---|---|---|---|---|---|---|---|---|---|
| root field [0] | 1.0 us | 3.7 us | 3.8 us | 1.0 us | 6.6 us | 0.98x | 6.51x | 3.69x | ok |
| element field [0] | 3.3 us | 5.1 us | 5.3 us | 1.6 us | 5.1 us | 0.49x | 1.53x | 1.51x | ok |
| push / pop [0] | 18.0 us | 28.1 us | 27.9 us | 5.2 us | 22.7 us | 0.29x | 1.26x | 1.57x | ok |
| map value [0] | 2.1 us | 8.7 us | 8.5 us | 1.8 us | 7.9 us | 0.82x | 3.69x | 4.09x | ok |
| set member [0] | 1.8 us | 7.6 us | 8.5 us | 2.3 us | 6.8 us | 1.31x | 3.87x | 4.30x | ok (+0.5 us) |
| set member (rotating) [0] | 1.2 us | 8.1 us | 8.6 us | 1.9 us | 6.9 us | 1.59x | 5.69x | 6.64x | ok (+0.7 us) |
| step without change [0] | 1.4 us | 2.3 us | 1.7 us | 0.7 us | 0.6 us | 0.47x | 0.44x | 1.61x | ok |
| list reverse [0] | 55.3 us | 524.0 us | 563.7 us | 46.7 us | 482.1 us | 0.85x | 8.72x | 9.48x | ok |
| list sort [0] | 122.5 us | n/a | n/a | 83.1 us | 297.4 us | 0.68x | 2.43x | - | ok |
| insert at head [0] | 17.0 us | 18.7 us | 19.3 us | 5.2 us | 15.4 us | 0.30x | 0.91x | 1.10x | ok |
| move one element [0] | 7.9 us | 16.8 us | 16.7 us | 5.3 us | 18.9 us | 0.67x | 2.39x | 2.12x | ok |
| root field [500] | 1.1 us | 3.5 us | 3.6 us | 1.3 us | 3.0 us | 1.19x | 2.80x | 3.26x | ok |
| element field [500] | 5.9 us | 8.9 us | 8.6 us | 4.7 us | 7.9 us | 0.80x | 1.33x | 1.50x | ok |
| push / pop [500] | 15.3 us | 18.7 us | 18.0 us | 5.5 us | 16.0 us | 0.36x | 1.04x | 1.22x | ok |
| map value [500] | 4.9 us | 8.8 us | 9.5 us | 4.9 us | 8.2 us | 0.99x | 1.66x | 1.77x | ok |
| set member [500] | 1.7 us | 8.2 us | 9.0 us | 2.6 us | 8.8 us | 1.57x | 5.30x | 4.95x | ok (+0.9 us) |
| set member (rotating) [500] | 1.2 us | 8.1 us | 8.7 us | 2.2 us | 6.8 us | 1.76x | 5.48x | 6.48x | ok (+1.0 us) |
| step without change [500] | 1.3 us | 1.8 us | 1.8 us | 0.7 us | 0.7 us | 0.51x | 0.49x | 1.32x | ok |
| insert at head [500] | 15.9 us | 20.3 us | 19.1 us | 5.4 us | 16.1 us | 0.34x | 1.02x | 1.28x | ok |
| move one element [500] | 6.3 us | 15.9 us | 16.9 us | 5.6 us | 19.5 us | 0.89x | 3.12x | 2.54x | ok |

## Hot, n = 50 000

| case | MobX | baseline | beforeL1 | head | head sub | head / MobX | sub / MobX | base / MobX | head verdict |
|---|---|---|---|---|---|---|---|---|---|
| root field [0] | 1.2 us | 6.2 us | 6.1 us | 1.3 us | 7.1 us | 1.10x | 5.84x | 5.09x | ok |
| element field [0] | 4.5 us | 7.9 us | 8.4 us | 2.3 us | 8.5 us | 0.51x | 1.90x | 1.75x | ok |
| push / pop [0] | 23.5 us | 27.7 us | 24.6 us | 8.1 us | 24.0 us | 0.35x | 1.02x | 1.18x | ok |
| map value [0] | 2.6 us | 11.0 us | 11.8 us | 2.5 us | 10.3 us | 0.96x | 3.94x | 4.24x | ok |
| set member [0] | 3.0 us | 10.9 us | 11.3 us | 4.3 us | 10.0 us | 1.44x | 3.33x | 3.63x | ok (+1.3 us) |
| set member (rotating) [0] | 1.2 us | 9.6 us | 10.5 us | 2.7 us | 9.3 us | 2.22x | 7.55x | 7.84x | ok (+1.5 us) |
| step without change [0] | 1.4 us | 2.3 us | 2.2 us | 0.5 us | 0.5 us | 0.39x | 0.39x | 1.63x | ok |
| list reverse [0] | 1.11 ms | 67.27 ms | 67.29 ms | 1.07 ms | 8.60 ms | 0.97x | 7.74x | 60.55x | ok |
| list sort [0] | 4.66 ms | n/a | n/a | 1.82 ms | 9.46 ms | 0.39x | 2.03x | - | ok |
| insert at head [0] | 32.3 us | 32.7 us | 31.7 us | 19.5 us | 31.8 us | 0.60x | 0.98x | 1.01x | ok |
| move one element [0] | 27.4 us | 39.1 us | 39.4 us | 26.9 us | 42.4 us | 0.98x | 1.54x | 1.42x | ok |
| root field [1000] | 1.1 us | 5.3 us | 5.6 us | 1.5 us | 4.6 us | 1.27x | 3.99x | 4.64x | ok |
| element field [1000] | 9.8 us | 10.9 us | 11.3 us | 6.7 us | 10.6 us | 0.68x | 1.08x | 1.11x | ok |
| push / pop [1000] | 23.0 us | 21.8 us | 22.4 us | 8.5 us | 20.6 us | 0.37x | 0.90x | 0.95x | ok |
| map value [1000] | 7.6 us | 11.8 us | 11.5 us | 7.6 us | 11.3 us | 1.01x | 1.49x | 1.55x | ok |
| set member [1000] | 3.3 us | 11.9 us | 11.4 us | 4.9 us | 11.1 us | 1.48x | 3.36x | 3.63x | ok (+1.6 us) |
| set member (rotating) [1000] | 1.3 us | 10.4 us | 10.5 us | 3.0 us | 10.1 us | 2.29x | 7.82x | 8.08x | ok (+1.7 us) |
| step without change [1000] | 1.4 us | 2.3 us | 2.4 us | 0.5 us | 0.5 us | 0.37x | 0.38x | 1.59x | ok |
| insert at head [1000] | 33.0 us | 33.6 us | 32.9 us | 18.6 us | 30.2 us | 0.56x | 0.92x | 1.02x | ok |
| move one element [1000] | 30.2 us | 37.7 us | 38.8 us | 26.7 us | 41.0 us | 0.89x | 1.36x | 1.25x | ok |

## Hot, n = 200 (50 readers)

| case | MobX | baseline | beforeL1 | head | head sub | head / MobX | sub / MobX | base / MobX | head verdict |
|---|---|---|---|---|---|---|---|---|---|
| root field [0] | 1.0 us | 4.2 us | 4.0 us | 0.9 us | 5.4 us | 0.87x | 5.37x | 4.14x | ok |
| element field [0] | 2.9 us | 5.3 us | 5.4 us | 1.4 us | 5.3 us | 0.48x | 1.84x | 1.83x | ok |
| push / pop [0] | 20.1 us | 26.4 us | 25.0 us | 5.7 us | 23.2 us | 0.28x | 1.16x | 1.31x | ok |
| map value [0] | 1.9 us | 8.6 us | 8.2 us | 1.7 us | 7.6 us | 0.90x | 4.08x | 4.63x | ok |
| set member [0] | 1.4 us | 7.0 us | 7.1 us | 2.1 us | 7.4 us | 1.53x | 5.35x | 5.07x | ok (+0.7 us) |
| set member (rotating) [0] | 1.2 us | 7.4 us | 7.7 us | 1.9 us | 6.8 us | 1.57x | 5.57x | 6.12x | ok (+0.7 us) |
| step without change [0] | 1.3 us | 1.6 us | 1.6 us | 0.6 us | 0.6 us | 0.51x | 0.50x | 1.28x | ok |
| list reverse [0] | 25.7 us | 151.1 us | 146.0 us | 27.4 us | 127.5 us | 1.07x | 4.96x | 5.88x | ok |
| list sort [0] | 32.0 us | n/a | n/a | 24.8 us | 132.4 us | 0.77x | 4.14x | - | ok |
| insert at head [0] | 19.8 us | 15.3 us | 17.7 us | 4.7 us | 16.6 us | 0.24x | 0.84x | 0.77x | ok |
| move one element [0] | 7.0 us | 16.4 us | 17.0 us | 4.4 us | 17.7 us | 0.62x | 2.52x | 2.33x | ok |
| root field [50] | 0.9 us | 3.5 us | 3.6 us | 1.1 us | 3.2 us | 1.22x | 3.65x | 4.01x | ok |
| element field [50] | 5.9 us | 10.1 us | 7.9 us | 5.2 us | 8.0 us | 0.88x | 1.36x | 1.72x | ok |
| push / pop [50] | 20.6 us | 19.1 us | 19.7 us | 5.1 us | 18.0 us | 0.25x | 0.87x | 0.92x | ok |
| map value [50] | 4.4 us | 10.9 us | 8.0 us | 5.0 us | 7.7 us | 1.14x | 1.76x | 2.49x | ok |
| set member [50] | 1.4 us | 8.6 us | 7.5 us | 1.9 us | 7.3 us | 1.39x | 5.31x | 6.32x | ok |
| set member (rotating) [50] | 1.3 us | 7.9 us | 7.6 us | 2.2 us | 7.3 us | 1.75x | 5.65x | 6.14x | ok |
| step without change [50] | 1.7 us | 1.6 us | 1.6 us | 0.7 us | 0.7 us | 0.40x | 0.40x | 0.96x | ok |
| insert at head [50] | 18.9 us | 17.9 us | 18.6 us | 4.8 us | 16.2 us | 0.25x | 0.86x | 0.95x | ok |
| move one element [50] | 5.0 us | 16.3 us | 16.3 us | 5.4 us | 19.7 us | 1.07x | 3.90x | 3.23x | ok |

## Stabilised (warm 200 000, 0 readers)

| case | n | MobX | baseline | beforeL1 | head | head sub | head / MobX | base / MobX | head verdict |
|---|---|---|---|---|---|---|---|---|---|
| root field | 2 000 | 1.1 us | 3.7 us | 3.7 us | 1.5 us | 3.1 us | 1.39x | 3.51x | ok (+0.4 us) |
| element field | 2 000 | 2.7 us | 5.2 us | 5.2 us | 1.7 us | 5.2 us | 0.62x | 1.95x | ok |
| map value | 2 000 | 2.0 us | 9.2 us | 8.5 us | 1.9 us | 9.1 us | 0.96x | 4.52x | ok |
| step without change | 2 000 | 1.2 us | 1.7 us | 1.7 us | 0.7 us | 0.7 us | 0.56x | 1.45x | ok |
| push / pop | 2 000 | 15.7 us | 26.0 us | 23.8 us | 5.7 us | 23.8 us | 0.36x | 1.65x | ok |
| insert at head | 2 000 | 16.0 us | 19.4 us | 26.7 us | 5.2 us | 25.3 us | 0.32x | 1.21x | ok |
| root field | 50 000 | 1.3 us | 5.1 us | 5.1 us | 1.0 us | 3.1 us | 0.78x | 4.11x | ok |
| element field | 50 000 | 4.7 us | 8.1 us | 8.2 us | 2.3 us | 7.7 us | 0.48x | 1.71x | ok |
| map value | 50 000 | 2.8 us | 11.8 us | 10.1 us | 2.6 us | 13.5 us | 0.92x | 4.24x | ok |
| step without change | 50 000 | 1.5 us | 2.3 us | 2.2 us | 0.6 us | 0.6 us | 0.40x | 1.54x | ok |
| push / pop | 50 000 | 23.8 us | 24.4 us | 21.2 us | 9.0 us | 24.8 us | 0.38x | 1.03x | ok |
| insert at head | 50 000 | 31.7 us | 37.8 us | 39.0 us | 20.1 us | 34.9 us | 0.63x | 1.19x | ok |

## Cold (historical defaults: 6 warm-up steps, 1 000 steps, 1 window), 0 readers

Verdict column: head against the target.

| case | n | MobX | baseline | beforeL1 | head | head sub | head / MobX | base / MobX | head verdict |
|---|---|---|---|---|---|---|---|---|---|
| root field | 200 | 5.1 us | 13.3 us | 13.6 us | 8.3 us | 13.7 us | 1.61x | 2.60x | OVER (+3.2 us) |
| element field | 200 | 12.5 us | 23.9 us | 27.5 us | 11.2 us | 23.5 us | 0.90x | 1.91x | ok |
| push / pop | 200 | 40.4 us | 34.7 us | 33.1 us | 19.4 us | 50.6 us | 0.48x | 0.86x | ok |
| map value | 200 | 7.1 us | 26.2 us | 25.8 us | 14.5 us | 29.8 us | 2.06x | 3.71x | OVER (+7.4 us) |
| set member | 200 | 3.2 us | 20.7 us | 22.5 us | 9.3 us | 19.5 us | 2.88x | 6.40x | OVER |
| set member (rotating) | 200 | 1.4 us | 11.2 us | 12.8 us | 5.2 us | 13.4 us | 3.76x | 8.17x | OVER |
| step without change | 200 | 4.0 us | 3.5 us | 4.3 us | 2.0 us | 2.1 us | 0.50x | 0.88x | ok |
| list reverse | 200 | 14.2 us | 88.7 us | 95.3 us | 22.2 us | 76.3 us | 1.56x | 6.22x | OVER (+8 us) |
| list sort | 200 | 20.8 us | n/a | n/a | 18.7 us | 63.7 us | 0.90x | - | ok |
| insert at head | 200 | 44.7 us | 34.0 us | 27.0 us | 15.7 us | 33.4 us | 0.35x | 0.76x | ok |
| move one element | 200 | 7.4 us | 21.8 us | 21.6 us | 5.8 us | 28.8 us | 0.79x | 2.97x | ok |
| root field | 2 000 | 4.6 us | 16.2 us | 16.1 us | 6.9 us | 16.0 us | 1.51x | 3.54x | OVER (+2.3 us) |
| element field | 2 000 | 10.7 us | 25.3 us | 23.5 us | 9.5 us | 23.1 us | 0.88x | 2.35x | ok |
| push / pop | 2 000 | 33.2 us | 32.7 us | 31.1 us | 18.8 us | 49.6 us | 0.57x | 0.98x | ok |
| map value | 2 000 | 8.6 us | 21.6 us | 23.2 us | 11.7 us | 25.4 us | 1.37x | 2.51x | OVER (+3.1 us) |
| set member | 2 000 | 4.6 us | 19.7 us | 18.9 us | 13.7 us | 17.2 us | 2.98x | 4.31x | OVER |
| set member (rotating) | 2 000 | 2.0 us | 13.0 us | 14.5 us | 4.9 us | 17.1 us | 2.48x | 6.50x | OVER |
| step without change | 2 000 | 3.9 us | 4.4 us | 4.0 us | 0.8 us | 1.0 us | 0.21x | 1.13x | ok |
| list reverse | 2 000 | 50.3 us | 543.0 us | 534.3 us | 56.2 us | 370.8 us | 1.12x | 10.79x | ok |
| list sort | 2 000 | 111.0 us | n/a | n/a | 57.3 us | 279.5 us | 0.52x | - | ok |
| insert at head | 2 000 | 18.3 us | 26.1 us | 27.4 us | 17.2 us | 22.4 us | 0.94x | 1.43x | ok |
| move one element | 2 000 | 8.0 us | 32.3 us | 24.2 us | 6.9 us | 33.8 us | 0.86x | 4.05x | ok |
| root field | 50 000 | 3.6 us | 10.3 us | 12.0 us | 5.5 us | 11.9 us | 1.54x | 2.88x | ok (+1.9 us) |
| element field | 50 000 | 10.3 us | 26.4 us | 25.7 us | 11.9 us | 22.0 us | 1.16x | 2.56x | ok |
| push / pop | 50 000 | 30.1 us | 33.8 us | 31.9 us | 19.8 us | 48.4 us | 0.66x | 1.12x | ok |
| map value | 50 000 | 8.4 us | 21.6 us | 21.8 us | 12.9 us | 24.0 us | 1.55x | 2.59x | OVER (+4.5 us) |
| set member | 50 000 | 4.9 us | 23.6 us | 24.1 us | 10.0 us | 15.8 us | 2.04x | 4.85x | OVER |
| set member (rotating) | 50 000 | 1.5 us | 20.9 us | 15.8 us | 4.6 us | 15.3 us | 3.15x | 14.38x | OVER |
| step without change | 50 000 | 3.9 us | 3.7 us | 3.8 us | 0.7 us | 0.7 us | 0.18x | 0.97x | ok |
| list reverse | 50 000 | 930.1 us | 66.76 ms | 65.96 ms | 829.4 us | 10.50 ms | 0.89x | 71.77x | ok |
| list sort | 50 000 | 4.49 ms | n/a | n/a | 1.43 ms | 10.42 ms | 0.32x | - | ok |
| insert at head | 50 000 | 32.1 us | 35.3 us | 36.8 us | 13.1 us | 27.9 us | 0.41x | 1.10x | ok |
| move one element | 50 000 | 29.8 us | 43.7 us | 46.2 us | 14.8 us | 47.7 us | 0.50x | 1.47x | ok |

The cold rows with readers (50 / 500 / 1 000) are in the raw files (`cold-n*-*.txt`); same picture, with root field (1.4 to 3.1 us MobX, head 6.6 to 8.7 us) the most over.

## Profiles

None taken: no case is out of target in the hot protocol (the verdict), so the `--cpu-prof` step was not triggered. The cold overs are warm-up effects of a 6-step warm-up, which the hot and stabilised protocols (same machine, same build) remove.

## Caveats

- 3 passes each, medians; windows inside a pass vary (the raw JSON keeps every window). At 1 to 3 us the noise is a few tenths of a microsecond, and some set member cases sit at +1.5 to +1.7 us against the +2 us limit, so they are close to the edge.
- 2-core laptop CPU, so absolute figures are slower than the Mac's; only the ratios and the baseline / head comparisons are meant to be read.
- Readers are capped by element count (50 / 500 / 1 000), as in the earlier Mac runs.
- Cold run at n = 50 000 uses `--sort-steps 100` (not 1 000) so that the swap-based reverse of baseline stays short.
