# Open-shape groundwork: cost for declared models (0ab6bcc against ade2175)

Commit judged: `0ab6bcc` (`useDefineForClassFields: true`, `ObsNode` base, `$open` / `$ot` / `$lstep` on every node, `sigOfNode(x)` in the type identity checks, `fieldOf` reading `n.$t.fr` when `n.$open`, `$fr` set by `defineProperty` in `classOf`). Parent: `ade2175`. Machine: GLaDOS, node v22.23.4, other agents measuring (shared lock).

## Verdict

No loss by the rule of the judge (median ratio above 1.05 and non-overlapping ranges), on the 10-pass judge of all sets (n = 2 000 and 50 000) and on the 14-pass rerun of the cases that looked in loss. The groundwork costs nothing measurable to the declared models on field write and field read. World creation at n = 50 000 is a gain. Creation of a model (`types xK create`) shows no stable effect: ratios above 1.05 appear on some cells and vanish on the rerun; the only cell that stays above 1.05 in both measures is `types x16 create` (1.17x at n = 2 000 then 1.11x at n = 50 000 on 14 passes, ranges overlapping), about +0.9 to +1.4 us on 8 us.

## Runs

- Judge: `~/crafter-judge/og-ade2175-0ab6bcc`, 10 passes, all sets, n = 2 000 and 50 000 (aggregated locally in a fresh `/tmp` folder). LOSSES: none. Gain: `n=50000 main world creation` 0.726x (75.3 ms to 54.7 ms).
- Rerun alone: `~/crafter-judge/og-rerun`, 14 passes, sets `main`, `types1`, `types4`, `types8`, `types16`, both n. LOSSES: none. Gain: `n=50000 world creation` 0.573x (75.1 ms to 43.0 ms).
- Tip: `~/crafter-judge/og-rerun-tip`, `0ab6bcc` against `a45b3ce`, 14 passes, set `main`, both n. LOSSES: none.
- Witnesses: 10-pass run, `root field` n = 2 000 was 15 % and `types x8 field write` n = 2 000 was 11 % away from the reference (flagged VOID? by the aggregator); on the 14-pass rerun the witnesses are within 2 % (`types x8 field write`) and 11 % (`root field` n = 2 000, 1.00 us against 0.9 us, the reference is a little low).

## Effect of `useDefineForClassFields` (figures, median of passes, before then after)

Creation (us per model):

| case | n | 10 passes | 14 passes |
|---|---|---|---|
| types x1 create | 2 000 | 5.84 to 7.49 (1.283x, overlap) | 6.10 to 5.87 (0.963x) |
| types x1 create | 50 000 | 5.86 to 6.31 (1.076x, overlap) | 5.83 to 6.01 (1.032x) |
| types x4 create | 2 000 | 8.24 to 7.80 (0.947x) | 7.99 to 7.18 (0.899x) |
| types x4 create | 50 000 | 7.14 to 8.52 (1.193x, overlap) | 7.11 to 7.24 (1.018x) |
| types x8 create | 2 000 | 9.12 to 7.71 (0.846x) | 7.85 to 7.72 (0.983x) |
| types x8 create | 50 000 | 7.66 to 8.96 (1.171x, overlap) | 7.51 to 8.02 (1.068x, overlap) |
| types x16 create | 2 000 | 8.58 to 8.25 (0.962x) | 8.07 to 9.44 (1.169x, overlap) |
| types x16 create | 50 000 | 8.17 to 9.49 (1.161x, overlap) | 8.15 to 9.04 (1.109x, overlap) |
| world creation (main) | 2 000 | 5.6 to 6.1 ms (1.087x, overlap) | 5.7 to 5.7 ms (0.998x) |
| world creation (main) | 50 000 | 75.3 to 54.7 ms (0.726x, gain) | 75.1 to 43.0 ms (0.573x, gain) |

Reading: x1 and x8 create are inside the noise at n = 2 000 (the 10-pass cells that moved came back to 0.96x and 0.98x on 14 passes); at n = 50 000 they stay slightly above (x1 +3 %, x8 +7 %) with overlapping ranges, and x16 is +11 % to +17 % in both measures: at worst about +1 us per model creation, on declared models with many types in one process (the megamorphic case). Creating a world of 50 000 nodes is 27 % to 43 % faster: with the fields defined at construction, the objects get their final shape at once instead of growing by assignment. At n = 2 000 the world creation is unchanged.

Field write and read (us):

| case | n | 10 passes | 14 passes |
|---|---|---|---|
| types x8 field write | 2 000 | 1.55 to 1.43 (0.921x) | 1.37 to 1.49 (1.088x, overlap) |
| types x8 field write | 50 000 | 1.32 to 1.35 (1.020x) | 1.36 to 1.34 (0.988x) |
| types x8 field read (100) | 2 000 | 7.21 to 7.24 (1.005x) | 7.20 to 7.22 (1.003x) |
| types x8 field read (100) | 50 000 | 7.07 to 7.06 (0.998x) | 7.10 to 7.12 (1.002x) |
| types x1 field write | 2 000 / 50 000 | 1.010x / | 1.031x / 0.989x |
| types x16 field write | 2 000 / 50 000 | 0.987x | 0.987x / 1.005x |

Reading: no effect on write or read. The 1.088x of `types x8 field write` n = 2 000 on 14 passes is the opposite sign of the 10-pass cell (0.921x) and of n = 50 000.

## `set member (rotating)` (coordinator's question)

| run | n | before | after | ratio | verdict |
|---|---|---|---|---|---|
| judge 10 passes, `ade2175` to `0ab6bcc` | 2 000 | 2.56 us | 2.57 us | 1.004x | ok |
| judge 10 passes, `ade2175` to `0ab6bcc` | 50 000 | 2.23 us | 2.55 us | 1.145x | slow? (overlap) |
| rerun 14 passes, `ade2175` to `0ab6bcc` | 2 000 | 1.59 us | 2.42 us | 1.520x | slow? (overlap) |
| rerun 14 passes, `ade2175` to `0ab6bcc` | 50 000 | 2.25 us | 2.33 us | 1.035x | ok |
| tip 14 passes, `0ab6bcc` to `a45b3ce` | 2 000 | 1.60 us | 1.68 us | 1.051x | slow? (overlap) |
| tip 14 passes, `0ab6bcc` to `a45b3ce` | 50 000 | 2.57 us | 2.73 us | 1.064x | slow? (overlap) |

The case is bimodal: a pass lands on a fast mode (about 1.5 to 1.7 us at n = 2 000) or on a slow mode (2.3 to 3.9 us), the JIT state decides. Per-pass medians, n = 2 000, 14 passes, `ade2175`: fast in 10 passes of 14; `0ab6bcc`: fast in 5 of 14; in the tip comparison, `0ab6bcc`: fast in 10 of 14, `a45b3ce`: fast in 8 of 14 (slow ones up to 3.7 us). The median of 14 passes flips between the modes when about half the passes land in each, so a ratio of 1.5x is a change of the median mode, not a change of the fast figure (1.52 to 1.59 us before, 1.52 to 1.60 after). The judge's rule finds no loss in any of the six comparisons (ranges always overlap). Conclusion: not a proven loss of the groundwork, and not brought by a commit between `0ab6bcc` and `a45b3ce` either; the tendency toward the slow mode is about 1.05x to 1.06x there and the groundwork may raise the odds of landing in it (5 of 14 fast against 10 of 14 in one run, not reproduced in the 10-pass run at n = 2 000). A decisive answer needs one process per run with many restarts (the mode is per process), not more passes of the same protocol.

## Full suite on `0ab6bcc`

`npx jest`: Test Suites 5 failed, 37 passed, 42 total; Tests 78 failed, 1 966 passed, 2 044 total. Failures: `test/named/hardening.test.ts` 10 (the expected ones: computed that reads itself 3, forged shape 2, Proxy 5), and 68 in the four suites of the open form of `observable()` not coded yet (`observable-actions`, `observable-infer`, `observable-open-shape`, `tracker`). Nothing else fails.

Types: `tsc --noEmit -p tsconfig.json` and `tsc --noEmit -p test/types`: no error, both.
