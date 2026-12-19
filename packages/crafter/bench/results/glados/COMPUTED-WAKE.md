# Computed wake-up fix: cost on GLaDOS

Commit measured: `b67d203` (`fix(crafter): computed sources changed within a step keep their readers awake`), against its parent state `0879f1e` (tests only, same `src`).

## The change

At the commit (`Core.seal`), the computed values that have readers and were recomputed during the step (`compLog`, read before `clearTouched`) are passed to `wake`. There each one is revalidated on the net state (`peek`, which recomputes it if it is stale and takes its registrations back to the sources of a calculation on the final state), and its readers become wake candidates. `Autorun.dirty` still compares the value seen with the new one, so nobody is woken for a value that did not change net. A step that recomputes no computed value pays one `compLog.length > 0` test and one extra argument to `wake`.

Suites on GLaDOS (worktree with the patch applied, before the commit): jest 1173 of 1173 (28 suites; the 14 defect tests of `test/named/computed-sources-in-step.test.ts` are green), `tsc --noEmit -p tsconfig.json` and `-p test/types` clean.

## Protocol

Builds `~/crafter-builds/build-wake-before` (`0879f1e`) and `build-wake-after` (`0879f1e` + the patch), compiled with the `tsc` line of `bench/build.sh`; bench from the `wake-before` worktree. Hot protocol: `node --expose-gc bench/bench.js --warm 20000 --windows 5 --steps 1000 --rotate --no-stop`, n = 2 000 and 50 000, readers 0 and maximum (500 / 1 000), one process per variant (`--variants crafter`, then `--variants crafterSub`), 3 alternated passes (before, after, in each pass), the 9 main cases and `types x8` (field write, field read (100), create; n = 2 000, 0 readers). Every run under `flock ~/crafter.lock nice -n 10`. MobX not run (the ratio of the two builds is the question). Driver `~/dev/_perf-ravioli/glados-wake.sh`, aggregation `glados-agg-wake.js`, raw results `~/dev/_perf-ravioli/crafter-results-wake/`. Load at the start of the first run 2.5 (another job on the machine, so the figures are noisier than in `FINAL.md`).

Criterion: no case loses more than 5 % (after / before of the median over passes) without overlap of the ranges of the passes.

## Result

No benched case uses a computed value, so the new path is never taken: any difference is the length test, or a change of code layout and inlining in `seal` and `wake`.

Main run, 3 passes (the full tables with the passes are in `crafter-results-wake/`; 72 case rows): no loss on `crafter` without subscriber except overlapping ones (set member, 1.10x to 1.63x with ranges of 1.3 to 3.5 us over the passes, which is the noise of these 1 to 3 us cases; element field 1.09x). On `crafterSub`, three rows over 5 % without overlap:

| case | before | after | ratio |
|---|---|---|---|
| sub, n = 2 000, push / pop [0] | 10.91 us | 12.40 us | 1.136x |
| sub, n = 50 000, set member [0] | 5.74 us | 7.11 us | 1.239x |
| sub, n = 50 000, set member [1000] | 4.82 us | 5.35 us | 1.109x |

`types x8` (both variants): all within 1.067x, overlapping.

Recheck of those two cases alone (set member and push / pop, both variants, both sizes, readers 0 and max), 5 passes, order of the versions alternated:

| case | before | after | ratio | passes |
|---|---|---|---|---|
| sub, n = 2 000, push / pop [0] | 10.37 us | 10.68 us | 1.030x | overlap |
| sub, n = 50 000, set member [0] | 6.57 us | 6.62 us | 1.008x | overlap |
| sub, n = 50 000, set member [1000] | 5.11 us | 5.66 us | 1.107x | overlap (4.35-6.14 against 4.35-6.44) |
| sub, n = 2 000, set member [0] | 5.43 us | 6.18 us | 1.139x | overlap |
| sub, n = 50 000, push / pop [0] | 10.49 us | 11.13 us | 1.061x | no overlap (10.03-10.78 against 10.80-12.16) |
| sub, n = 50 000, push / pop [1000] | 12.34 us | 13.14 us | 1.065x | overlap |

Without subscriber (`crafter`) the recheck shows no loss (0.71x to 1.02x).

## Verdict

The criterion is met on `crafter` (no subscriber) and on `types x8`. On `crafterSub` the first run broke it on three cases; the recheck with alternated order did not confirm two of them (1.03x, 1.01x) and found one other marginal one (sub, n = 50 000, push / pop [0], 1.061x, passes just apart, 0.7 us). Set member with a subscriber varies by 30 % between passes of the same build, so a +10 % there is not separable from noise. The pattern (only `crafterSub`, only the batch-subscriber path, cases that touch no computed) points at layout and inlining of `seal` / `wake`, not at work done; if a confirmation is wanted, a longer A/B of `crafterSub` push / pop at n = 50 000 is the one to run (10 passes, order alternated).
