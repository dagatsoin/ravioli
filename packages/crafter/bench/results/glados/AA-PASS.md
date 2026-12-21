# Lot L0: the judge driver and its A/A pass

Driver `bench/judge/judge.sh`, aggregator `bench/judge/judge-agg.js`, documented in `bench/README.md`. A/A pass: `before` and `after` are two separate builds of the same commit `1f52ed6` (`~/crafter-builds/l0-build-1f52ed6` and `l0-build-1f52ed6-aa`), so any difference is noise. GLaDOS, node v22.23.4, every process under `flock ~/crafter.lock nice -n 10`, results in `~/crafter-judge/aa-1f52ed6` (about 1 050 files). `src/` of `1f52ed6` is that of `0879f1e` (the A/A was fixed at that commit; the sets added later, computed, reorder and branch, ran on the same two builds).

## Number of passes: 10

**Ten alternated passes per case** make the verdict rule of the plan (a LOSS is a median ratio above 1.05 with the ranges of the passes not overlapping) silent on identical builds: 0 false LOSS in the 17 160 trials made of every subset of 10 of the 12 passes (every case of the core sets, before and after swapped). Fewer passes are not safe on this machine:

| passes k | trials | false LOSS (cases / trials) | exceeding trials (`ratio` beyond 1 +/- 5 %) |
|---|---|---|---|
| 3 | 57 200 | 110 / 1 681 | 33.0 % |
| 5 | 205 920 | 70 / 519 | 25.9 % |
| 6 | 240 240 | 30 / 179 | 23.4 % |
| 7 | 205 920 | 7 / 49 | 21.4 % |
| 8 | 128 700 | 2 / 10 | 19.2 % |
| 9 | 57 200 | 1 / 1 | 18.1 % |
| **10** | **17 160** | **0 / 0** | 15.9 % |
| 11 | 3 120 | 0 / 0 | 15.6 % |
| 12 | 260 | 0 / 0 | 13.1 % |

(130 cases with 12 passes: the sets main, mainsort, types1/4/8/16, frozen, ref, co, apply, applysort, sub-main, sub-mainsort, sub-types8, inv-main, inv-sort, world creation, at n = 2 000 and 50 000.) The worst case for a false LOSS is `applyBatch set member (rotating)` at n = 2 000: 126 of 1 584 trials at k = 5, 9 of 990 at k = 8, 1 of 440 at k = 9, none at k = 10. The new sets (computed, branch, reorder; 8 passes only, 712 cases in all) give 0 false LOSS at k = 7 and k = 8; 8 passes are enough for them, 10 for everything.

**The ratio alone is not reliable at 5 %.** On identical builds the median ratio is beyond 1.05 or below 0.95 in 13 to 16 % of the trials even at 10 to 12 passes, and 17 cases of 130 (`never` in the aggregator) cannot be brought under 5 % by the ratio at 12 passes. The verdict therefore rests on the second half of the rule (the ranges must not overlap), which is what makes 10 passes silent; read a ratio above 1.05 with overlapping ranges as "slow?" (the aggregator prints it, it does not fail the lot). A paired ratio (median of the per-pass ratios) is no quieter (p95 8.6 to 11 % at k = 10 to 12), so the rule was left as the plan wrote it.

## Where the noise is

Noise is the machine, not the code: another agent measures and runs jest on GLaDOS (load 1.4 to 3.7 during passes 1 to 8, nearly idle during passes 9 to 12, which ran in 1.5 minutes each against 10 to 25 minutes under load). Cases whose figures move by more than 5 % between passes on the same build (maximum over minimum of the passes, 12 passes): `set member` n = 2 000 and 50 000 (2.8x and 2.1x), `custom signal` (2.1x and 2.3x), `crafterInv root field` (2.1x, 1.8x), `applyBatch root field` n = 50 000 (1.9x) and n = 2 000 (2.3x), `applyBatch element field` (1.5x to 1.8x), `insert at head` (1.3x to 1.6x), `element field`, `set member (rotating)`, `reference nullify` (1.6x), `list sort` n = 2 000 (1.4x). Cases below 1.15x: `step without change`, `move one element`, `types x8 field write` (1.2x), `list reverse` (1.15x).

**`crafterSub push / pop` at n = 50 000** (the case measured at 1.061x with barely separated passes by the wake fix): the 12 passes of one build span 1.36x between their minimum and maximum, and 32 % between two passes in the worst pair (n = 2 000: 1.5x). It raises **no false LOSS at any k >= 5**, so the rule does not call a LOSS on noise; but a real shift of 6 % lies inside that spread: it cannot be told apart from noise by the ranges at 10 passes, only by luck. For this case and the other `never` cases (`crafterSub insert at head`, `set member`), a verdict near 1.05 means "not proven either way": run the pair again, alone (`--sets sub-main`), at a quiet moment (the lock serialises benches but not jest), with 12 or more passes.

World creation (`world creation` of every set): 6.5 to 6.8 ms at n = 2 000, 73 to 75 ms at n = 50 000, passes spread 1.25x to 1.5x; ok at 10 passes.

## Witnesses

Before-build of the A/A, 12 passes: `root field` n = 2 000 0.91 us (the plan says 1.1: the reference of `BENCH-COMPLETION.md` was taken under a loaded machine; the aggregator now compares with 0.9), n = 50 000 1.32 us (1.3), `types x8 field write` n = 2 000 1.37 us (1.4), n = 50 000 1.27 us (1.4).

## What was added to the bench (all selectable by `--only`, all in the judge)

- Computed cases (`computed write`, `write + read in step`, `switches sources in step`, `chain x2`, `chain x3`; Crafter and MobX equivalent): about 2.8 to 6.4 us per step at n = 2 000 and 3 to 6 us at n = 50 000, passes within 1.2x to 1.7x of each other (the readings inside a step are the noisiest). Sets `computed`, `sub-computed`.
- Reorder bench (`bench/reorder/`, see `REORDER-BENCH.md`), reduced grid in the judge (sets `rord-*`).
- Branch replacement, rebuild family and plain-input family (see `BRANCH-BASELINE.md`): sets `branch`, `sub-branch`, `branch-vs`. The plain family is n/a on this core (the core refuses a plain input) and is skipped by the judge.

## Use

```
git -C <worktree> push glados:crafter-remote.git feature/crafter-coeur:feature/crafter-coeur
ssh glados 'cd ~/crafter && git pull --ff-only'
ssh glados 'bash -s -- --before <parent> --after <lot> --passes 10 --name <name> --detach' < packages/crafter/bench/judge/judge.sh
```
then copy `~/crafter-judge/<name>` to the Mac (`scp`) and run `node bench/judge/judge-agg.js <folder>` (RM Guard refuses a direct `node` through ssh). On an idle machine a full 10-pass session takes about 15 to 20 minutes for the core sets, about 2 hours with the reorder, computed and branch sets under load (the lock waits for the other agent's benches).
