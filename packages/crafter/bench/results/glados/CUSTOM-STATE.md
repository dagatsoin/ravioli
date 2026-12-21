# `custom` state kept as JSON text (choice 53): change and measurements

Contract: `spec/API.md` choice 53 (`42370aa`); tests `test/named/custom-state-text.test.ts` (`745e8ec`, `ae543da`).
Commits: `91a1d76` `perf(crafter): custom state kept as JSON text (choice 53)`, `f740558` `perf(crafter): custom signal inside a step allocates no closure`. Parent of the first: `9d9ae66`.

## 1. What changed (`src/`)

- `leaf.ts`: `CRec(obj, js)` keeps the known state as its JSON text. `CRec.state` is a getter that builds the deep-frozen value from the text on first read, once per record (snapshot, `getHydration`, patches, inverse, `lastBatch` all read it). `CRec.copy()` is `JSON.parse(js)`, a new unfrozen copy for one `hydrate` call. `jsonText(v)` returns the text or null (undefined, cycle, BigInt, throwing `toJSON`). `sameLeaf` for `custom` compares the texts.
- `slots.ts`: `makeCustom` takes the text of the input (once), hydrates with a copy of it, and `wireCustom` stores the text (a state signalled during `subscribe` is stringified once). `signal` stringifies the signalled state once, compares with `cur.js`, and records `new CRec(obj, js)`; no parse, no frozen value on this path. A state without text: `INVALID_VALUE` (input, signal, signal during `subscribe`), `BAD_PATCH` (received replace and add).
- `apply.ts`: a received replace stringifies once (text is also the equality), hydrates with `JSON.parse(text)`.
- `build.ts`: the wire path asks for `BAD_PATCH`.
- `core.ts` (one line, the rollback): `hydrate(old.obj, old.copy())` instead of `old.state` (that one is frozen now).

## 2. Suites

On GLaDOS, patched worktree `cst-after` (base `798be84` + the five files, no commit there; the final tree was also built and run by the judge):
- `jest`: 28 suites green, 1189 tests passed, 0 failed. The 5 suites that do not compile are the other lots' (`shape*.test.ts`, `observable-*`), ignored on purpose. All of `custom-state-text.test.ts`, `custom-subscribe.test.ts`, `values.test.ts` green.
- `tsc -p tsconfig.json` and `-p test/types`: no error outside `shape*` / `observable-*` files.
- After `f740558`: `jest test/named/custom` 85 passed, `tsc` clean.

## 3. Measures (GLaDOS, Node v22.23.4, `flock ~/crafter.lock nice -n 10`)

Protocol: `node --expose-gc bench/bench.js --warm 20000 --windows 5 --steps 1000 --rotate --no-stop --readers 0`, one variant per process, passes alternated, n = 2 000 and 50 000. Builds: before `9d9ae66`, after `91a1d76` (judge `bench/judge/`, sets `main`, `co`, `apply`, `sub-main`, 3 passes; then `main`, `apply` again with 5 passes). Extra drivers (not in the repo): `/Users/warfog/dev/_perf-ravioli/cst/` (`extras.sh`, `signal.sh`, `calib.sh`, `micro.js`, `agg.js`); results on GLaDOS in `~/crafter-judge/cst`, `cst2`, `cst-extras`, `cst-signal`, `cst-signal2`.

Warning on the session: GLaDOS was noisy (other agents; the witness of the judge, root field at n = 2 000, is 0.89 us against 1.1 us in the reference, flagged VOID; the same old build `cs-3f5d88b` measures 3.8 to 8.0 us in `custom signal` today against 3.4 us in the profile session). Medians below, with the range of the passes.

### `custom signal`, column `crafter` (no subscriber), us per step

| n | MobX | before `9d9ae66` | after `91a1d76` (judge, 3 passes) | after `f740558` (5 passes) | trial `cs-fix2` today |
|---|---|---|---|---|---|
| 2 000 | 1.19 (1.16 .. 1.33) | 5.89 (5.18 .. 8.74) | 3.23 (2.67 .. 4.07) | 3.54 (3.08 .. 4.00); 5 passes of `91a1d76`: 3.13 (2.38 .. 3.40) | 3.5 (3.2 .. 3.7) |
| 50 000 | 1.79 (1.73 .. 2.01) | 4.80 (4.31 .. 7.78) | 3.51 (2.82 .. 3.60) | 3.00 (2.32 .. 4.30); 5 passes of `91a1d76`: 3.73 (3.19 .. 4.33) | |

Other MobX medians of the same sessions: 1.13 .. 1.16 us (n = 2 000) and 1.33 .. 2.38 us (n = 50 000, one noisy pass) in the dedicated runs.

Verdict on the criterion (`custom signal` at most MobX + 2 us in the `crafter` column): **not established**. The change removes 4 of the 5 stringify and the parse and is as fast as the trial `cs-fix2` measured side by side today (3.5 us, same noisy session), a gain of 1.3x to 2x against the parent in the same session. The margin to MobX + 2 us is +2.0 to +2.4 us at n = 2 000 and +0.6 to +1.7 us at n = 50 000 in these sessions; the best single runs (2.32, 2.38, 2.67 us) are inside. The profile session had `cs-fix2` at 1.5 us when the parent was 3.4 us; here the parent is 4 to 9 us, so the machine runs about twice slower, and the criterion should be measured again on a quiet machine. What is left on the path is the one stringify of the signalled state (about 0.25 us for `{ n }`), the record, `putSlot`, the commit.

### `custom signal`, other cases and column `crafterSub` (batch subscriber), us

| case | n | MobX | crafterSub before | crafterSub after (`91a1d76`) | crafter before -> after (judge) |
|---|---|---|---|---|---|
| custom signal | 2 000 | 1.19 | 6.66 (5.49 .. 6.69) | 6.58 (4.69 .. 7.08) | 5.89 -> 3.23 (gain) |
| custom signal | 50 000 | 1.79 | 9.07 (8.71 .. 10.64) | 4.94 (4.74 .. 5.13) | 4.80 -> 3.51 (gain) |
| custom replace object | 2 000 | 13.99 | 6.95 | 6.12 | 4.92 -> 2.70 (gain, 0.55x) |
| custom replace object | 50 000 | 16.48 | 6.07 | 5.92 | 5.07 -> 2.65 (gain, 0.52x) |
| custom read (100) | 2 000 | 17.73 | 0.66 | 0.66 | 0.70 -> 0.66 (ok) |
| custom read (100) | 50 000 | 19.32 | 0.65 | 0.67 | 0.70 -> 0.70 (ok) |

With a batch subscriber the batch has to be built, so the lazy frozen value is built there (parse + freeze): the gain of the stringify is small at n = 2 000 and shows only in some passes.

### Cases that exist only for the contract (micro, `micro.js`, 4-field state `{ n, a, b: [1,2,3], c: { d } }`, us per operation, 3 passes, `91a1d76`)

| case | before | after | ratio |
|---|---|---|---|
| signal, no subscriber | 5.94 | 1.62 | 0.27 |
| signal, batch subscriber | 7.84 | 7.56 | 0.96 |
| signal then `getSnapshot` | 6.76 | 7.08 | 1.05 |
| create a container with a custom state | 6.45 | 10.55 | 1.64 |
| `applyBatch` of a custom replace | 6.22 | 8.21 | 1.32 |
| `applyBatch` of a custom replace, batch subscriber | 6.23 | 8.31 | 1.33 |

The two slower rows are the price of the contract, not of the implementation: at creation and at reception `hydrate` gets a copy made for the call (before, the received or input object itself, shared with the known state) and the known state is owned as text, so one `JSON.stringify` and one `JSON.parse` are due (about 2 to 4 us for this state). The bench has no `applyBatch` case of a custom field (its `applyBatch` cases are those of the base cases), so this row only exists in the micro-driver.

### Other cases (judge, `crafter` and `crafterSub`, both n; rule: LOSS = above 1.05 and the ranges of the passes do not overlap)

- Run 1 (`main`, `co`, `apply`, `sub-main`, 3 passes): 3 LOSS lines, all in cases that do not touch `custom` (n = 2 000 `crafterSub` insert at head 1.18x, n = 50 000 `applyBatch move one element` 1.14x, n = 50 000 `insert at head` 1.25x), with the witness VOID.
- Run 2 (`main`, `apply`, 5 passes, same builds): **no LOSS**; above 5 % with overlapping ranges: `applyBatch insert at head` 1.06x (n = 2 000), `applyBatch move one element` 1.07x (n = 2 000) and 1.13x (n = 50 000), `element field` 1.29x (n = 2 000, `1.35 -> 1.74 us`). These cases do not run any `custom` code (only `instanceof CRec` in `handOver`, unchanged); they read as noise, but the `move one element` pair in `applyBatch` appears in both runs and deserves a look by the judge on a quiet machine.
- Root field (`crafter`): 0.89 -> 0.89 us (n = 2 000), 1.31 -> 1.30 us (n = 50 000). Push / pop: 3.88 -> 4.03, 4.83 -> 4.75. World creation: 5.3 -> 5.5 ms, 69.9 -> 72.7 ms. `opaque write` 0.94 -> 0.99, 0.99 -> 1.08 (overlap).

## 4. Left to do

- Measure `custom signal` again on a quiet machine to settle the MobX + 2 us criterion.
- Add an `applyBatch custom replace` and a custom creation case to `bench/bench.js` (outside this lot).
