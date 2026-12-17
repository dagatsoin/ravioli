# L3b re-applied (`alwaysEmit`) against final, on GLaDOS (hot protocol, mixed and separate modes)

Machine: GLaDOS (Linux, Intel Core i5-3210M, 4 threads), node v22.23.4, mobx 6.15.0. Every run under `flock ~/crafter.lock nice -n 10`, one heavy job at a time; load 0.8 to 3.4 during the runs (Brave browser idle on the box, load of the bench itself included).

Versions (Crafter core compiled with the `tsc` line of `bench/build.sh`, one detached worktree each, bench from the `l3b` worktree because it has `--variants`):

| name | sha | meaning |
|---|---|---|
| final | `fd262fa` | L3b removed (build `build-final`, reused) |
| l3b | `89a35be` | L3b put back, plus `alwaysEmit` (build `build-l3b`, worktree `~/crafter-builds/l3b`) |

Protocol: `node --expose-gc bench/bench.js --warm 20000 --windows 5 --steps 1000 --rotate --no-stop`, n = 2 000 and 50 000, readers 0 and maximum (500 at n = 2 000, 1 000 at n = 50 000), nine cases. reverse and sort: `--sort-steps 100 --warm 200 --windows 5` (n = 50 000: `--warm 20 --windows 3 --sort-steps 20`), 0 readers. Five passes (not three), versions alternated inside each pass; each figure is the median over the 5 passes of the per-pass median of the windows.

Modes:
- mixed: the three variants (MobX, Crafter without subscriber, Crafter with one batch subscriber) in the same process, as in the Morning report 2.
- separate: one process per variant (`--variants mobx`, `--variants crafter`, `--variants crafterSub`), to isolate the suspected JIT effect. MobX has one process per pass (the build does not matter for it).

Columns: "final" and "l3b" are Crafter without subscriber; "final sub" and "l3b sub" with one batch subscriber (not part of the target). "l3b / final" below 1 means l3b is faster. Verdict is for the l3b column without subscriber against MobX: at most 1.2x on cases of 20 us or more, at most MobX + 2 us below 20 us, reverse and sort at most 1.5x.

Raw JSON and console output (140 runs): `~/dev/_perf-ravioli/crafter-results-l3b/` (also `~/crafter-results-l3b/` on GLaDOS). Driver: `~/dev/_perf-ravioli/glados-l3b.sh` (`PASSES="4 5"` for the last two passes), aggregation: `~/dev/_perf-ravioli/glados-agg-l3b.js`.

## Answers

(a) Does the column without subscriber lose more than 5 % with l3b? No, in neither mode.
- Mixed: median ratio l3b / final 0.992x over 40 cases (case by case); total time 1.035x, which is carried by `list sort` at n = 50 000 (1.25 to 1.31 ms, 1.05x) and `root field [0]` at n = 2 000 (1.2 to 1.6 us, 1.37x, a 0.4 us step); 5 cases above 1.05x, 3 below 0.95x.
- Separate: median ratio 1.009x; total time 0.982x; 6 cases above 1.05x, 5 below 0.95x. The two largest single-case losses are `set member (rotating) [0]`: 1.7 to 2.8 us at n = 2 000 (1.63x) and 2.4 to 3.1 us at n = 50 000 (1.30x). The same case with readers is 1.01x and 0.95x, and in mixed mode 1.00x and 0.95x, so it reads as noise at 2 to 3 us, not as a stable loss. No heavy case (push / pop, insert at head, move one element, reverse, sort) loses more than 4 %.
- So no `--cpu-prof` profile was taken (condition "a is true in separate mode" not met).

(b) Gain of the column with subscriber: yes, large.
- Mixed: median ratio 0.799x (about -20 %), total time 0.793x; 36 of 40 cases below 0.95x, none above 1.05x. Examples: root field [0] 4.8 to 2.2 us (n = 2 000) and 7.6 to 1.7 us (n = 50 000), push / pop 25.3 to 15.0 us, list reverse 459 to 404 us (n = 2 000) and 8.43 to 6.59 ms (n = 50 000).
- Separate: median ratio 0.823x, total time 0.619x (-38 %); 34 of 40 below 0.95x, 4 above 1.05x (element field [500] 1.31x and [1000] 1.32x, step without change 1.08x and 1.10x at 0.5 us; the element field ones go 8.9 to 11.7 us and 8.4 to 11.1 us, noisy). Examples: root field [0] 4.3 to 1.1 us, map value [0] 8.1 to 2.8 us, list reverse 10.70 to 6.27 ms at n = 50 000 (0.59x).

## Outside the target

- l3b without subscriber, mixed mode: no case outside the target, at both sizes.
- Separate mode: `root field` with readers, 4.7 to 5.0 us (n = 2 000, 500 readers; MobX 0.9 us, +4.1 us) and 4.9 to 5.0 us (n = 50 000, 1 000 readers; MobX 1.2 us, +3.8 us). This is not an l3b effect: `final` is the same (4.7 and 4.9 us, same cause), and in mixed mode the same case is 1.2 to 1.4 us. It appears only when the Crafter variant runs alone in its process with readers (the first case after the reader setup, cold JIT of the reader path); it was also over target for `final` in separate mode.
- Close to the limit, as in FINAL.md (set member cases, +2 us rule): set member (rotating) [0] n = 2 000 separate +1.8 us for l3b (MobX 1.0 us), set member [0] n = 2 000 separate +1.8 us (MobX 1.4 us, `final` 3.9 us), rotating at n = 50 000 [0] separate +1.8 us (the verdict script says ok because the limit is +2 us). All pass.

## Hot, n = 2 000, mixed (median of 5 passes)

| case | MobX | final | l3b | final sub | l3b sub | l3b / final | l3b sub / final sub | l3b / MobX | verdict l3b |
|---|---|---|---|---|---|---|---|---|---|
| root field [0 readers] | 1.0 us | 1.2 us | 1.6 us | 4.8 us | 2.2 us | 1.37x | 0.46x | 1.55x | ok |
| element field [0 readers] | 2.8 us | 1.6 us | 1.6 us | 5.5 us | 3.3 us | 1.01x | 0.60x | 0.57x | ok |
| push / pop [0 readers] | 15.9 us | 5.2 us | 5.0 us | 25.3 us | 15.0 us | 0.96x | 0.59x | 0.31x | ok |
| map value [0 readers] | 1.9 us | 1.8 us | 1.8 us | 8.0 us | 3.8 us | 0.98x | 0.48x | 0.91x | ok |
| set member [0 readers] | 1.6 us | 2.5 us | 2.5 us | 7.8 us | 6.5 us | 1.01x | 0.83x | 1.53x | ok |
| set member (rotating) [0 readers] | 1.2 us | 1.9 us | 1.9 us | 6.9 us | 5.5 us | 1.00x | 0.79x | 1.64x | ok |
| step without change [0 readers] | 1.3 us | 0.7 us | 0.7 us | 0.7 us | 0.6 us | 0.97x | 0.94x | 0.52x | ok |
| insert at head [0 readers] | 15.8 us | 5.5 us | 5.4 us | 17.3 us | 13.2 us | 0.98x | 0.76x | 0.34x | ok |
| move one element [0 readers] | 5.9 us | 3.0 us | 3.0 us | 19.0 us | 16.9 us | 0.99x | 0.89x | 0.51x | ok |
| root field [500 readers] | 1.1 us | 1.3 us | 1.2 us | 3.2 us | 2.0 us | 0.96x | 0.62x | 1.16x | ok |
| element field [500 readers] | 6.7 us | 4.6 us | 4.1 us | 8.3 us | 5.9 us | 0.90x | 0.71x | 0.62x | ok |
| push / pop [500 readers] | 15.8 us | 5.6 us | 5.8 us | 16.3 us | 14.4 us | 1.04x | 0.88x | 0.37x | ok |
| map value [500 readers] | 5.1 us | 4.5 us | 5.2 us | 8.4 us | 5.9 us | 1.16x | 0.69x | 1.02x | ok |
| set member [500 readers] | 1.8 us | 2.6 us | 2.8 us | 8.0 us | 6.5 us | 1.06x | 0.82x | 1.56x | ok |
| set member (rotating) [500 readers] | 1.3 us | 2.1 us | 2.2 us | 7.1 us | 6.1 us | 1.06x | 0.87x | 1.70x | ok |
| step without change [500 readers] | 1.4 us | 0.7 us | 0.7 us | 0.7 us | 0.7 us | 1.03x | 1.04x | 0.50x | ok |
| insert at head [500 readers] | 16.3 us | 5.7 us | 5.6 us | 17.7 us | 14.0 us | 0.97x | 0.79x | 0.34x | ok |
| move one element [500 readers] | 5.9 us | 3.1 us | 3.2 us | 19.6 us | 17.9 us | 1.02x | 0.91x | 0.54x | ok |

## Hot, n = 2 000, separate

| case | MobX | final | l3b | final sub | l3b sub | l3b / final | l3b sub / final sub | l3b / MobX | verdict l3b |
|---|---|---|---|---|---|---|---|---|---|
| root field [0 readers] | 0.9 us | 0.9 us | 0.9 us | 4.3 us | 1.1 us | 1.03x | 0.26x | 0.99x | ok |
| element field [0 readers] | 2.5 us | 1.3 us | 1.3 us | 4.7 us | 2.5 us | 0.95x | 0.54x | 0.50x | ok |
| push / pop [0 readers] | 14.6 us | 4.3 us | 4.4 us | 22.6 us | 15.5 us | 1.02x | 0.68x | 0.30x | ok |
| map value [0 readers] | 1.7 us | 1.3 us | 1.5 us | 8.1 us | 2.8 us | 1.13x | 0.35x | 0.90x | ok |
| set member [0 readers] | 1.4 us | 3.9 us | 3.2 us | 7.7 us | 6.5 us | 0.83x | 0.84x | 2.28x | ok |
| set member (rotating) [0 readers] | 1.0 us | 1.7 us | 2.8 us | 7.4 us | 6.1 us | 1.63x | 0.82x | 2.76x | ok |
| step without change [0 readers] | 1.0 us | 0.5 us | 0.5 us | 0.5 us | 0.5 us | 1.02x | 1.08x | 0.48x | ok |
| insert at head [0 readers] | 15.1 us | 5.9 us | 5.9 us | 19.8 us | 15.7 us | 1.01x | 0.79x | 0.39x | ok |
| move one element [0 readers] | 5.2 us | 2.5 us | 2.6 us | 18.1 us | 15.9 us | 1.01x | 0.88x | 0.49x | ok |
| root field [500 readers] | 0.9 us | 4.7 us | 5.0 us | 9.4 us | 3.9 us | 1.06x | 0.42x | 5.68x | OVER (+4.1 us) |
| element field [500 readers] | 5.3 us | 4.1 us | 3.4 us | 8.9 us | 11.7 us | 0.85x | 1.31x | 0.65x | ok |
| push / pop [500 readers] | 14.9 us | 4.9 us | 5.0 us | 17.6 us | 13.9 us | 1.02x | 0.79x | 0.33x | ok |
| map value [500 readers] | 4.0 us | 4.2 us | 3.8 us | 9.6 us | 6.2 us | 0.90x | 0.65x | 0.93x | ok |
| set member [500 readers] | 1.5 us | 2.3 us | 2.3 us | 7.2 us | 5.7 us | 0.99x | 0.80x | 1.52x | ok |
| set member (rotating) [500 readers] | 1.1 us | 1.8 us | 1.8 us | 6.4 us | 5.3 us | 1.01x | 0.82x | 1.69x | ok |
| step without change [500 readers] | 1.1 us | 0.5 us | 0.6 us | 0.6 us | 0.6 us | 1.13x | 0.99x | 0.53x | ok |
| insert at head [500 readers] | 15.1 us | 5.2 us | 5.1 us | 17.1 us | 15.4 us | 0.99x | 0.90x | 0.34x | ok |
| move one element [500 readers] | 5.5 us | 2.8 us | 3.1 us | 19.7 us | 16.1 us | 1.10x | 0.82x | 0.55x | ok |

## Hot, n = 50 000, mixed

| case | MobX | final | l3b | final sub | l3b sub | l3b / final | l3b sub / final sub | l3b / MobX | verdict l3b |
|---|---|---|---|---|---|---|---|---|---|
| root field [0 readers] | 1.2 us | 1.3 us | 1.2 us | 7.6 us | 1.7 us | 0.96x | 0.22x | 1.02x | ok |
| element field [0 readers] | 4.7 us | 2.3 us | 2.2 us | 8.2 us | 4.7 us | 0.98x | 0.57x | 0.47x | ok |
| push / pop [0 readers] | 22.2 us | 8.7 us | 8.3 us | 28.5 us | 16.8 us | 0.95x | 0.59x | 0.37x | ok |
| map value [0 readers] | 2.7 us | 2.4 us | 2.4 us | 11.0 us | 5.1 us | 1.01x | 0.46x | 0.89x | ok |
| set member [0 readers] | 3.1 us | 4.5 us | 4.3 us | 10.4 us | 8.5 us | 0.97x | 0.82x | 1.38x | ok |
| set member (rotating) [0 readers] | 1.3 us | 2.8 us | 2.7 us | 9.4 us | 7.5 us | 0.95x | 0.80x | 2.06x | ok |
| step without change [0 readers] | 1.4 us | 0.6 us | 0.5 us | 0.6 us | 0.5 us | 0.97x | 0.96x | 0.39x | ok |
| insert at head [0 readers] | 30.3 us | 20.9 us | 20.0 us | 31.6 us | 29.6 us | 0.96x | 0.94x | 0.66x | ok |
| move one element [0 readers] | 27.1 us | 27.1 us | 24.8 us | 41.9 us | 40.1 us | 0.91x | 0.96x | 0.91x | ok |
| root field [1000 readers] | 1.1 us | 1.4 us | 1.4 us | 4.7 us | 2.7 us | 1.00x | 0.57x | 1.34x | ok |
| element field [1000 readers] | 9.6 us | 6.9 us | 6.9 us | 11.4 us | 8.7 us | 1.00x | 0.76x | 0.71x | ok |
| push / pop [1000 readers] | 20.7 us | 8.9 us | 8.8 us | 21.1 us | 18.0 us | 0.99x | 0.85x | 0.43x | ok |
| map value [1000 readers] | 7.5 us | 7.2 us | 7.2 us | 11.2 us | 8.7 us | 0.99x | 0.78x | 0.95x | ok |
| set member [1000 readers] | 3.1 us | 4.7 us | 4.6 us | 11.0 us | 10.3 us | 0.98x | 0.94x | 1.49x | ok |
| set member (rotating) [1000 readers] | 1.3 us | 3.0 us | 2.9 us | 10.4 us | 8.2 us | 0.97x | 0.79x | 2.32x | ok |
| step without change [1000 readers] | 1.5 us | 0.6 us | 0.6 us | 0.6 us | 0.6 us | 0.96x | 0.98x | 0.40x | ok |
| insert at head [1000 readers] | 30.3 us | 22.9 us | 22.8 us | 31.8 us | 29.0 us | 0.99x | 0.91x | 0.75x | ok |
| move one element [1000 readers] | 27.7 us | 25.6 us | 25.3 us | 42.1 us | 39.9 us | 0.99x | 0.95x | 0.91x | ok |

## Hot, n = 50 000, separate

| case | MobX | final | l3b | final sub | l3b sub | l3b / final | l3b sub / final sub | l3b / MobX | verdict l3b |
|---|---|---|---|---|---|---|---|---|---|
| root field [0 readers] | 1.3 us | 1.4 us | 1.3 us | 4.8 us | 1.6 us | 0.95x | 0.34x | 1.01x | ok |
| element field [0 readers] | 4.4 us | 1.9 us | 1.9 us | 4.7 us | 3.5 us | 1.02x | 0.76x | 0.44x | ok |
| push / pop [0 readers] | 21.0 us | 5.1 us | 5.1 us | 24.9 us | 15.8 us | 0.99x | 0.64x | 0.24x | ok |
| map value [0 readers] | 2.7 us | 1.9 us | 1.9 us | 7.9 us | 3.2 us | 0.99x | 0.41x | 0.72x | ok |
| set member [0 readers] | 3.0 us | 4.6 us | 4.7 us | 9.4 us | 7.0 us | 1.02x | 0.75x | 1.56x | ok |
| set member (rotating) [0 readers] | 1.3 us | 2.4 us | 3.1 us | 8.5 us | 7.2 us | 1.30x | 0.85x | 2.38x | ok |
| step without change [0 readers] | 1.4 us | 0.5 us | 0.5 us | 0.5 us | 0.6 us | 1.01x | 1.10x | 0.37x | ok |
| insert at head [0 readers] | 30.0 us | 18.0 us | 16.6 us | 28.7 us | 24.7 us | 0.92x | 0.86x | 0.55x | ok |
| move one element [0 readers] | 28.2 us | 21.9 us | 22.2 us | 37.9 us | 35.2 us | 1.01x | 0.93x | 0.79x | ok |
| root field [1000 readers] | 1.2 us | 4.9 us | 5.0 us | 9.2 us | 4.6 us | 1.02x | 0.50x | 4.11x | OVER (+3.8 us) |
| element field [1000 readers] | 8.2 us | 4.7 us | 4.5 us | 8.4 us | 11.1 us | 0.96x | 1.32x | 0.56x | ok |
| push / pop [1000 readers] | 20.3 us | 5.6 us | 5.7 us | 16.7 us | 14.0 us | 1.01x | 0.84x | 0.28x | ok |
| map value [1000 readers] | 6.1 us | 4.6 us | 4.6 us | 8.8 us | 6.3 us | 1.01x | 0.71x | 0.75x | ok |
| set member [1000 readers] | 3.0 us | 3.8 us | 3.7 us | 8.2 us | 6.9 us | 0.97x | 0.84x | 1.24x | ok |
| set member (rotating) [1000 readers] | 1.2 us | 2.5 us | 2.3 us | 6.5 us | 6.2 us | 0.95x | 0.97x | 1.91x | ok |
| step without change [1000 readers] | 1.4 us | 0.6 us | 0.6 us | 0.6 us | 0.5 us | 1.01x | 0.95x | 0.42x | ok |
| insert at head [1000 readers] | 31.4 us | 18.2 us | 18.9 us | 29.3 us | 26.8 us | 1.04x | 0.91x | 0.60x | ok |
| move one element [1000 readers] | 26.6 us | 23.2 us | 23.0 us | 37.3 us | 35.2 us | 0.99x | 0.94x | 0.86x | ok |

## Reverse and sort, 0 readers

| n | mode | case | MobX | final | l3b | final sub | l3b sub | l3b / final | l3b sub / final sub | l3b / MobX | verdict l3b |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 2 000 | mixed | list reverse | 56.8 us | 21.3 us | 21.7 us | 459.4 us | 403.5 us | 1.02x | 0.88x | 0.38x | ok |
| 2 000 | mixed | list sort | 123.0 us | 61.6 us | 62.0 us | 312.9 us | 248.3 us | 1.01x | 0.79x | 0.50x | ok |
| 2 000 | separate | list reverse | 53.8 us | 16.9 us | 17.3 us | 490.9 us | 406.4 us | 1.03x | 0.83x | 0.32x | ok |
| 2 000 | separate | list sort | 119.9 us | 46.7 us | 46.6 us | 295.0 us | 231.5 us | 1.00x | 0.78x | 0.39x | ok |
| 50 000 | mixed | list reverse | 1.14 ms | 471.8 us | 481.0 us | 8.43 ms | 6.59 ms | 1.02x | 0.78x | 0.42x | ok |
| 50 000 | mixed | list sort | 4.61 ms | 1.25 ms | 1.31 ms | 9.06 ms | 7.25 ms | 1.05x | 0.80x | 0.28x | ok |
| 50 000 | separate | list reverse | 1.25 ms | 328.6 us | 331.3 us | 10.70 ms | 6.27 ms | 1.01x | 0.59x | 0.27x | ok |
| 50 000 | separate | list sort | 4.96 ms | 1.18 ms | 1.15 ms | 11.53 ms | 7.25 ms | 0.97x | 0.63x | 0.23x | ok |

## Summary l3b / final (all cases of the tables above)

| mode | column | cases | median ratio | total-time ratio | cases > 1.05x | cases < 0.95x |
|---|---|---|---|---|---|---|
| mixed | without subscriber | 40 | 0.992x | 1.035x | 5 | 3 |
| mixed | with subscriber | 40 | 0.799x | 0.793x | 0 | 36 |
| separate | without subscriber | 40 | 1.009x | 0.982x | 6 | 5 |
| separate | with subscriber | 40 | 0.823x | 0.619x | 4 | 34 |

## Caveats

- 5 passes each, medians; at 1 to 3 us the noise is a few tenths of a microsecond, and single-case ratios of 0.8x to 1.4x there are not significant (set member cases, root field [0] at n = 2 000 mixed).
- The runs are short (about 10 s each for the main protocol at n = 2 000): 140 runs in about 15 minutes.
- Separate mode with readers: Crafter `root field` is about 4 to 5 us for both versions (cold reader path), over the +2 us target against MobX; not related to l3b.
- The sub column in separate mode at n = 2 000 and 50 000 for `element field` with readers is 1.3x slower with l3b (8.9 to 11.7 us, 8.4 to 11.1 us): isolated, not seen in mixed mode (0.71x, 0.76x), so treated as noise of the subscriber path with readers.
- Verdict column uses the same limits as `glados-agg-final.js`; mixed-mode MobX is the median over both version runs (identical code), separate-mode MobX is its own process.
- `median.js` display fixed in the same commit: `bench.js` wrote the window count into `out.windows` then overwrote it with the per-window table; the count is now `windowCount` in the JSON and `median.js` reads it (falls back to `windows` for older files).
