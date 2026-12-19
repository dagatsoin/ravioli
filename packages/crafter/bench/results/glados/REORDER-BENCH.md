# Reorder threshold bench (permanent form of the spike of choice 52)

`bench/reorder/reorder-spike.js` (the spike `~/dev/_perf-ravioli/ro-spike.js` made regular), `reorder-tables.js` (the aggregation of `ro-spike-agg.js`), `reorder-sizes.js` (`ro-sizes2.sh` without the heredoc). Documented in `bench/README.md`. Added to the spike: the `default` form (the build as it is: the figure that regresses when the engine changes), `--ms-list` (a short grid for the judge), the batch bytes in the judge, and a safe fallback (if a later `emit.ts` words the threshold rule differently the bench says `unpatchable` and measures the default form only).

Forcing a form needs no change in `src/`: there is no switch in the engine and none is possible without touching `emit.ts` (the thresholds are literals), so the in-memory patch of the spike is kept. While `emit.js` of the build is loaded its six threshold expressions are rewritten in the source text (`MIN`, `RATIO`), on a fresh load of the build per form; nothing is written on disk; the batches confirm the form.

In the judge: sets `rord-list`, `rord-map`, `rord-set`, `rord-full-list`, `rord-full-map`, `rord-full-set`, `rord-sizes`, once per pass; reduced grid (r = 64, 1 024, 6 250 for the list and the partial map; 64, 1 024 for the others, because r = 6 250 takes minutes for a set or a full map; m = 1, 3, 8, 32, 128, 1 024, 6 250). About 400 cases (step with a subscriber in each form, without a subscriber, `applyBatch`, bytes). Over 8 identical passes none gives a false LOSS at k = 7 or 8 (`AA-PASS.md`); the `step`/`apply` figures of a few tens of microseconds are noisy (windows of 25 ms), so judge them at 10 passes.

## Reference run (build `1f52ed6`, thresholds 3 and 8, pass 8 of the A/A, before-build; one pass, not a median)

Crossover (smallest true m from which `reorder` is cheaper than `move` for every larger m), as `m (m / r)`:

| kind | r | step | step + apply | bytes |
|---|---|---|---|---|
| list | 64 | 1 (0.016) | 1 (0.016) | 8 (0.125) |
| list | 1 024 | 8 (0.008) | 32 (0.031) | 128 (0.125) |
| list | 6 250 | 128 (0.020) | 1 024 (0.164) | 1 024 (0.164) |
| map | 64 | 1 (0.016) | 1 (0.016) | 8 (0.125) |
| map | 1 024 | 8 (0.008) | 32 (0.031) | 128 (0.125) |
| map | 6 250 | 1 024 (0.164) | 1 024 (0.164) | 1 024 (0.164) |
| set | 64 | 1 (0.016) | 1 (0.016) | 8 (0.125) |
| set | 1 024 | 32 (0.031) | 32 (0.031) | 128 (0.125) |
| full reorder (list, map, set) | 64 to 6 250 | whole collection | whole collection | whole collection |

A full reorder (reverse, clear and refill) is always cheaper in `reorder`: list r = 6 250 step 0.72 ms against 8.0 ms in `move`, batch 69 488 bytes against 868 478, `applyBatch` 2.3 ms against 66.7 ms. With the thresholds of this build the `default` column follows `move` below the threshold and `reorder` above it (r = 1 024: m = 32 gives 263 us default against 119 us forced reorder: the threshold `8 * m > r` is crossed only at m = 129 there). The full tables are produced by `node bench/reorder/reorder-tables.js <files>`; the judge keeps every pass in `~/crafter-judge/<name>/rord-*.jsonl`.

Batch sizes (`rord-sizes`, deterministic): list reverse, sort ascending and sort descending are one `reorder` patch of 2 488 bytes at n = 2 000 (250 elements) and 69 488 bytes at n = 50 000 (6 250 elements), the same with `inverse: true` (the inverse batch has the same size).
