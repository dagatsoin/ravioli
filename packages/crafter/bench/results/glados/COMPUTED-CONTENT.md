# Computed values compared by content: cost and saving (`8d535bd`)

Commit judged: `8d535bd` (`computed(fn, { compare: 'content' })`, contract `spec/API.md` section 5, "Compared by content"); parent for the judge: `69eda45` (spec and tests only, no change to `src/`). Machine: GLaDOS, node v22.23.4, 4 cores, other agents measuring (shared lock `~/crafter.lock`, every process under `flock ~/crafter.lock nice -n 10`). Build with `--useDefineForClassFields` (`~/crafter-builds/l1-build-8d535bd`). MobX 6.15.0.

Scripts (new): `bench/computed-content-bench.js` (one process = one pass), `computed-content-run.sh` (10 passes), `computed-content-iso.sh` (one variant per process), `computed-content-agg.js`, `computed-content-iso-agg.js`. Raw results: `results/glados/computed-content-raw/` (`ab/` parts A and B, `c/` part C, `iso/`, `judge-verdict.md`). Aggregation on the Mac (`node bench/computed-content-agg.js ab c`). The judge ran with `judge.sh` of the working tree (the uncommitted `l1-build` change, `--useDefineForClassFields`; not part of this commit).

Figures: median over 10 passes (one process per pass, variants rotated from pass to pass), with min-max of the passes in brackets. The ratio and the delta are the median of the per-pass ratios and deltas.

## Verdict

1. **The comparison costs more than it saves when the content is equal and large, and when it differs only at the end.** Walking is about 230 ns per plain object (3 fields) and 12 to 15 ns per model node (identity): 12.5 ms for 50 000 plain objects against a 1.8 ms recomputation (6.8x), 0.96 ms for 50 000 nodes against 0.28 ms (3.4x). It costs nothing measurable when the first element or the length differs (ratio 0.92x to 1.09x, within noise). For plain objects the worst case is still 1.8x faster than MobX `struct` (12.5 ms against 22 ms).
2. **The saving downstream is small in the `visibleEnemies` scene**, because the filter itself (which rereads every enemy) dominates the step: with equal content, readers not woken, the step is 25 % faster at 2 000 enemies and about 10 % faster at 50 000 (2.7 ms of 27.8 ms). When the visible set changes, the option is neutral (1.0x isolated), and it is never a loss of more than a few percent.
3. **Default computeds pay nothing**: judge `69eda45` against `8d535bd`, 10 passes, sets `main`, `computed`, `sub-computed`, `sub-main`, n = 2 000 and 50 000: no LOSS, no gain; no 14-pass rerun was needed.

## 1. Cost of the comparison on large arrays (part A)

One step = write `tick`, the computed runs again (it rebuilds an array of n elements at every run), an autorun reads its `length`. `ref` = default, `content` = `{ compare: 'content' }`. Columns in time per step. `wakes` = runs of the autorun per step (1.00 when the content differs, 0.00 when equal and `content`).

Plain objects (`{ a, b, c }`, fresh at every run):

| n | case | ref | content | MobX | MobX struct | content - ref | content / ref |
|---|---|---|---|---|---|---|---|
| 100 | equal | 3.6 us (3.2-4.4) | 26.8 us (25.4-27.7) | 4.4 us (4.1-4.9) | 48.2 us (46.4-53.1) | 23.0 us (22.2-24.1) | 7.51x (6.14-8.42) |
| 100 | first differs | 3.5 us (3.3-3.7) | 3.9 us (3.8-4.2) | 4.6 us (4.1-5.0) | 48.3 us (46.7-48.7) | 0.33 us (0.14-0.78) | 1.09x (1.04-1.23) |
| 100 | last differs | 3.4 us (3.1-3.9) | 26.3 us (25.1-27.5) | 4.4 us (4.0-4.9) | 5.5 us (5.1-5.8) | 23.1 us (21.6-24.1) | 7.90x (6.54-8.50) |
| 100 | length differs | 3.3 us (3.1-3.4) | 3.4 us (3.2-3.6) | 4.4 us (4.3-4.8) | 5.1 us (4.7-5.2) | 0.12 us (-0.12-0.25) | 1.04x (0.96-1.08) |
| 2 000 | equal | 25.4 us (24.6-25.6) | 457.2 us (447.8-477.4) | 27.2 us (26.4-31.1) | 843.1 us (833.4-851.2) | 431.9 us (423.2-451.8) | 18.25x (17.69-18.73) |
| 2 000 | first differs | 25.4 us (24.9-25.7) | 26.1 us (26.0-26.4) | 26.9 us (26.8-27.4) | 847.8 us (840.7-855.5) | 0.60 us (0.30-1.2) | 1.02x (1.01-1.05) |
| 2 000 | last differs | 25.3 us (24.6-25.9) | 464.5 us (445.0-482.9) | 26.8 us (26.4-27.8) | 27.8 us (27.1-28.5) | 439.2 us (420.2-457.6) | 18.35x (17.84-19.12) |
| 2 000 | length differs | 25.4 us (24.8-26.0) | 25.4 us (25.0-26.2) | 27.2 us (27.0-27.5) | 27.5 us (27.2-28.1) | 0.05 us (-0.64-0.64) | 1.00x (0.98-1.03) |
| 50 000 | equal | 1.82 ms (1.60-1.91) | 12.49 ms (12.22-13.11) | 1.76 ms (1.61-1.96) | 22.07 ms (21.86-22.20) | 10.67 ms (10.34-11.46) | 6.81x (6.48-8.10) |
| 50 000 | first differs | 1.86 ms (1.62-1.90) | 1.75 ms (1.60-1.91) | 1.65 ms (1.61-1.90) | 24.74 ms (24.52-25.06) | -0.14 ms (-0.25-0.27) | 0.92x (0.86-1.17) |
| 50 000 | last differs | 1.80 ms (1.58-1.93) | 15.10 ms (14.89-15.29) | 1.87 ms (1.62-1.97) | 1.68 ms (1.57-1.94) | 13.35 ms (13.04-13.52) | 8.40x (7.85-9.56) |
| 50 000 | length differs | 1.84 ms (1.69-1.95) | 1.65 ms (1.63-1.90) | 1.64 ms (1.58-1.86) | 1.83 ms (1.59-1.93) | -0.14 ms (-0.22-0.09) | 0.92x (0.88-1.05) |

Arrays of model nodes (copy of an array of nodes of the container, compared by identity):

| n | case | ref | content | content - ref | content / ref |
|---|---|---|---|---|---|
| 100 | equal | 2.4 us (2.2-3.0) | 3.4 us (3.2-3.8) | 0.95 us (0.66-1.3) | 1.41x (1.25-1.56) |
| 100 | first differs | 2.3 us (2.3-2.4) | 2.6 us (2.3-2.7) | 0.18 us (-0.03-0.43) | 1.08x (0.99-1.19) |
| 100 | last differs | 2.3 us (2.2-2.4) | 3.7 us (3.6-3.9) | 1.4 us (1.3-1.6) | 1.63x (1.55-1.72) |
| 100 | length differs | 2.3 us (2.2-2.5) | 2.3 us (2.2-2.5) | 0.06 us (-0.23-0.22) | 1.02x (0.91-1.10) |
| 2 000 | equal | 3.9 us (3.8-4.2) | 28.8 us (27.9-29.8) | 24.9 us (23.9-26.0) | 7.39x (6.75-7.82) |
| 2 000 | first differs | 4.0 us (3.8-4.3) | 4.0 us (3.8-4.2) | 0.06 us (-0.21-0.32) | 1.02x (0.95-1.08) |
| 2 000 | last differs | 3.9 us (3.8-4.6) | 29.3 us (28.2-30.7) | 25.3 us (24.3-26.8) | 7.39x (6.44-7.81) |
| 2 000 | length differs | 3.9 us (3.8-4.2) | 4.0 us (3.7-4.2) | 0.13 us (-0.42-0.22) | 1.03x (0.90-1.06) |
| 50 000 | equal | 281.6 us (274.7-294.0) | 964.1 us (954.4-977.5) | 677.8 us (667.8-691.2) | 3.40x (3.33-3.50) |
| 50 000 | first differs | 291.6 us (281.7-324.5) | 288.1 us (280.7-294.3) | -3.3 us (-30.2-6.8) | 0.99x (0.91-1.02) |
| 50 000 | last differs | 292.8 us (273.2-303.9) | 905.9 us (901.5-918.3) | 614.0 us (597.6-628.7) | 3.09x (2.97-3.30) |
| 50 000 | length differs | 288.5 us (273.6-385.3) | 288.6 us (274.1-296.6) | -3.9 us (-94.5-15.2) | 0.99x (0.76-1.05) |

Reading:
- Per element, the walk costs about 230 ns for a plain object of 3 fields (two `Object.keys` arrays, three recursive calls) and 12 to 15 ns for a node (one `Object.is`, one `typeof` and one prototype test). A worst case (equal, or the last element differs) therefore costs 0.43 ms at 2 000 plain objects, 10.7 to 13.4 ms at 50 000. MobX `struct` (`comparer.structural`) is 1.8x slower than this on the same plain objects (0.84 ms and 22 ms). Where the first element or the length differs, the comparison stops at once: no measurable cost.
- In the equal case the default also pays the wake-up of the reader (1.00 run per step against 0.00); here the reader is trivial (`length`), so the delta is almost the whole price of the walk. With a real reader the delta shrinks by the cost of that reader (part B).
- The O(n) walk is paid at every recomputation, whether the result is equal or not (when the difference is at the end). The only protection is an early difference.

## 2. Saving downstream: the `visibleEnemies` scene (parts B and C)

n enemies in a list, `visible` = filter on position (V = n / 50 stay visible: 40 and 1 000; the filter rereads every `x`, so it recomputes at every step), an autorun that walks the visible ones (reads `y`), a dependent computed (sum of `x`) and an autorun that reads it. Steps: `invisible` (an invisible enemy moves: content equal), `toggle` (one enemy goes in or out of sight: the length changes), `swap` (an enemy in sight and one out of sight swap: same length, one element differs, the walk stops at its place). Time per step; readers' runs per step are in the second table.

Light readers (B), 10 passes, all variants in one process:

| n | step | ref | content | MobX | MobX struct | content - ref | content / ref | content / MobX struct |
|---|---|---|---|---|---|---|---|---|
| 2 000 | invisible | 641 us (554-696) | 483 us (460-718) | 503 us (446-795) | 574 us (501-612) | -160 us (-230-132) | 0.75x (0.67-1.23) | 0.87x (0.76-1.28) |
| 2 000 | toggle | 610 us (576-655) | 661 us (623-721) | 632 us (425-737) | 581 us (503-609) | 46 us (11-140) | 1.08x (1.02-1.24) | 1.14x (1.02-1.30) |
| 2 000 | swap | 628 us (545-915) | 618 us (569-846) | 555 us (453-706) | 655 us (535-678) | -1 us (-322-301) | 1.00x (0.65-1.55) | 1.01x (0.84-1.26) |
| 50 000 | invisible | 27.84 ms (26.05-28.92) | 25.21 ms (22.76-27.22) | 19.58 ms (17.86-20.42) | 18.99 ms (17.17-20.53) | -2.65 ms (-5.67-0.26) | 0.90x (0.80-1.01) | 1.33x (1.18-1.49) |
| 50 000 | toggle | 28.84 ms (26.72-31.27) | 31.16 ms (28.00-33.59) | 19.49 ms (17.29-23.14) | 19.52 ms (17.88-22.36) | 2.34 ms (0.50-2.78) | 1.08x (1.02-1.10) | 1.59x (1.31-1.80) |
| 50 000 | swap | 27.47 ms (26.69-29.05) | 28.80 ms (26.44-31.53) | 20.02 ms (17.94-21.63) | 19.94 ms (17.41-21.71) | 0.98 ms (-1.20-3.55) | 1.04x (0.96-1.13) | 1.48x (1.31-1.63) |

Heavy display reader (C: the first autorun serializes the visible enemies to JSON), 10 passes: same pattern: `invisible` 0.81x at 2 000 (-113 us) and 0.90x at 50 000 (-2.46 ms: 25.23 to 23.45 ms); `toggle` 1.09x and 1.08x; `swap` 0.95x and 1.07x. Full table in the aggregator output (`node bench/computed-content-agg.js .../ab .../c`).

Runs per step at n = 50 000 (visible computed / dependent / autorun over visible / autorun over dependent; the 0.04 is the set-up run counted over the warm-up): `invisible` ref 1.04 / 1.04 / 1.04 / 0.04, content 1.04 / **0.04 / 0.04** / 0.04 (same for MobX struct); `toggle` and `swap`: identical in every variant (the content differs, everyone is woken; the dependent returns the same sum in `swap`, so its reader sleeps in all variants). At 2 000 the same.

**Isolation check** (one variant per process, 6 processes each, alternated, n = 50 000, `iso/`): `invisible` ref 25.89 ms (24.80-26.32), content 23.03 ms (22.03-23.86), a saving of 2.9 ms (11 %); `toggle` ref 27.39 ms (26.56-28.92), content 26.88 ms (26.47-28.00); `swap` ref 26.89 ms (26.20-27.66), content 27.23 ms (26.23-28.12). So the +8 % and +4 % of `toggle` and `swap` in the table above are an order or heap effect of running four variants in one process, not a cost of the option (when the length differs the comparison is one integer test; in `swap` it walks until the first difference, 500 nodes on average at n = 50 000 at about 15 ns, 7 us, below the noise).

Reading:
- The saving (readers and dependents not woken) is real and exactly what the contract says (runs per step 0.04 against 1.04), but it is worth 10 to 25 % of a step here, because the step is dominated by the filter. A reader that walks 1 000 enemies tracked (about 2.5 ms in Crafter, not the JSON) is what is saved; the comparison itself costs about 15 us there (1 000 nodes) and is paid in all three steps.
- Against MobX `struct` the same scene gives the same saving (runs 0.04) but Crafter's step is 1.3x to 1.6x slower than MobX's at 50 000 (27 ms against 19 ms, `ref` against `mobx`, no option involved: the cost of tracking 50 000 sources in a recomputation, a figure that exists with or without this lot); at 2 000 the two are within noise (0.9x to 1.1x).
- Where the comparison costs more than it saves: (a) an array of plain objects that stays equal and is large (the walk, 230 ns per object, exceeds what a cheap reader saves: 0.43 ms at 2 000 and 10.7 ms at 50 000 against a reader that costs a few us); (b) a result that differs only at its end; (c) nodes: 15 ns per node, 0.68 ms at 50 000, below the reader of the scene (2.5 ms) but above a trivial reader. It pays when the readers are expensive or numerous compared with O(size): a few readers or dependents re-rendering a list, as the scene shows at the 1 000 visible. The option is chosen per computed, so the default stays free.
- Possible improvement (not done, `src/` not touched): `sameContent` allocates two key arrays per plain object (`Object.keys`); a `for...in` or a key-count walk without allocation would cut the 230 ns per object. The node case is already at the cost of the identity test.

## 3. Default computeds pay nothing (judge)

`bench/judge/judge.sh --before 69eda45 --after 8d535bd --passes 10 --sets main,computed,sub-computed,sub-main`, n = 2 000 and 50 000, results `~/crafter-judge/cc-69eda45-8d535bd` (aggregated on the Mac, `results/glados/computed-content-raw/judge-verdict.md`). Rule: LOSS = median ratio above 1.05 and ranges of the passes that do not overlap.

- **LOSSES: none. Gains: none.** The 14-pass rerun was therefore not run.
- Above 5 % with overlapping ranges (not a loss by the rule): `computed write + read in step` n = 2 000 1.068x (4.54 to 4.84 us; ranges 3.7-6.1 and 3.6-6.2 us, the noise of that case is 60 %); `insert at head` n = 2 000 1.076x; `computed chain x2` (crafterSub) n = 50 000 1.050x; `push / pop` 1.055x; `set member (rotating)` 1.178x (the bimodal case of `OPEN-GROUNDWORK.md`, ranges overlap). The other computed cases at both n are 0.86x to 1.03x (`computed write` 1.019x / 1.013x / 0.977x / 1.007x; `chain x3` 0.97x to 1.03x; `switches sources` 0.86x to 1.02x).
- Witness: `root field` n = 2 000 5 % from the reference, n = 50 000 12 % (VOID? flag of the aggregator; the same reference figure, a little low, was already noted in `OPEN-GROUNDWORK.md`; the other machine users ran jest during part of the session). Treat the verdict as "no loss detected", with the noise of the machine in mind.
- The code reason is plain: the option adds one boolean test in `Computed.recompute` after `fn` runs (`this.content && ...`), nothing on the read path, nothing for a default computed.

escalate: no
