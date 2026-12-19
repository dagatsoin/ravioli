# Reorder ratio 16: tests and speed check

Change: `src/emit.ts`, ratio of the `reorder` form 8 -> 16 (constant `REORDER_RATIO`, six places: the comment and the three tests of `bulkOrder`, the comment, the pre-test and the exact test of the general path). Decision of Daniel, 2026-12-19, from section 6 of `REORDER-PATCH.md` (choice 52 of `spec/API.md`).

## Tests (GLaDOS, `thr-r16` worktree at `3385bf4` + the patch, `flock ~/crafter.lock nice -n 10 jest`)

1 222 passed, 16 failed of 1 238; the six failing suites are the groups red on purpose (`shape`, `shape-equivalence`, `observable-open-shape`, `observable-actions`, `observable-infer`, `custom-state-text`). `reorder-patch.test.ts` and every other suite are green. `tsc -p tsconfig.json`: errors only in `test/types/shape.ts` and `test/named/observable-*` (the same groups), none in `src/`.

## Speed (GLaDOS, i5-3210M, Node 22.23.4)

Parent (`thr-build-r8`, ratio 8) against after (`thr-build-r16`), `crafterSub` alone in its own process, 3 alternated passes (r8 r16, r16 r8, r8 r16), 0 readers, every process under `flock ~/crafter.lock nice -n 10`, `node --expose-gc`. Main cases: `--warm 20000 --windows 5 --steps 1000 --rotate`. Reverse / sort: n = 2 000 `--warm 200 --windows 5 --sort-steps 100`, n = 50 000 `--warm 20 --windows 3 --sort-steps 20`. Raw: `~/crafter-results-thr16` on GLaDOS, driver `~/dev/_perf-ravioli/thr-run.sh`, tables `thr-agg.js`.

Median of the window medians, ms per step (3 passes each, after / parent):

| n | case | parent (r8) | after (r16) | ratio | passes |
|---|---|---|---|---|---|
| 2 000 | push / pop | 0.0110 | 0.0103 | 0.94 | overlap |
| 2 000 | insert at head | 0.0117 | 0.0127 | 1.09 | overlap |
| 2 000 | move one element | 0.0144 | 0.0146 | 1.01 | overlap |
| 2 000 | list reverse | 0.0372 | 0.0381 | 1.02 | overlap |
| 2 000 | list sort | 0.0675 | 0.0775 | 1.15 | overlap (0.0648 to 0.0803 against 0.0654 to 0.0708) |
| 50 000 | push / pop | 0.0104 | 0.0109 | 1.06 | overlap |
| 50 000 | insert at head | 0.0139 | 0.0141 | 1.06 | overlap |
| 50 000 | move one element | 0.0335 | 0.0330 | 0.99 | overlap |
| 50 000 | list reverse | 0.709 | 0.702 | 0.99 | overlap |
| 50 000 | list sort | 1.574 | 1.552 | 0.99 | overlap |

No case loses more than 5 % without overlap of the passes: every case overlaps. A full reverse or sort takes the `reorder` form under both ratios, and a one-element move or a push / pop is below `m >= 3`, so the expected effect is nil; the figures show only drift (the same code runs in both builds for these cases). The gain of the ratio is in the zone r/16 < m < r/8, which these cases do not visit (see `REORDER-PATCH.md` section 6.2).
