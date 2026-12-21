# D7 full proof: reconcile by id (choice 55, method (b)), judge and suite

Parent `ac97e21` (last commit before D7 on the branch; `febf4d6` docs and `f6e685e` tests sit between it and `838d2b5`, `src/` changes only in `838d2b5` and later). Measured tip: **`17bd2ba`** (D7 lot `838d2b5`, then `f6d5e29` review fixes, `2391a6f` one predicate per provisional reading, `17bd2ba` dates). `582f2f1` on top is a doc change of `spec/API.md` only, `src/` identical.

The first run was on `838d2b5` (name `d7-full`, 3 passes of 10 done); the coordinator moved the target to the tip, so it was stopped and is not used. Every figure below is the tip. GLaDOS, node v22.23.4, `flock ~/crafter.lock nice -n 10`, judge `bench/judge/judge.sh`, 10 alternated passes (fixed by the A/A, `AA-PASS.md`), all sets, n = 2 000 and 50 000, results in `~/crafter-judge/d7-tip`; aggregate `judge-agg.js`. Witnesses ok (root field 0.90 / 1.33 us, types x8 field write 1.34 / 1.29 us).

## Verdict

Rule: LOSS = median ratio above 1.05 and non-overlapping ranges.

- Run of 10 passes, all sets: **one LOSS**, `crafterSub element field` n = 50 000, 1.057x (2.80 -> 2.96 us; ranges touch at 2.89 us). No gain of 10 %. About 60 other cases with ratio above 1.05 and overlapping ranges ("slow?", most of them 1.05 to 1.10, the reorder cells up to 1.4x with spreads of 3x).
- Re-run of sets `main` and `sub-main` alone, **14 passes** (`~/crafter-judge/d7-tip-pp`), both n:
  - `crafter push / pop` n = 2 000: **1.253x, 3.98 -> 4.99 us, ranges 3.82..4.39 against 4.49..6.00: LOSS.** n = 50 000: 1.232x (4.70 -> 5.79 us), ranges overlap. The 10-pass run gave 1.244x and 1.148x. The three measures agree: **a real loss of about 1 us (+15 to +25 %) on `push / pop` without subscriber.**
  - `crafterSub push / pop`: 1.192x (10 passes) then 1.051x at n = 2 000, 1.041x then 1.077x at n = 50 000, all overlapping: the 1.20x seen after `2391a6f` is not reproduced with 14 passes (about +0.6 us at most, inside the spread); not a proven loss, but the sign is the same as the main case (never below 1.04).
  - `crafterSub element field` n = 50 000: 1.024x at 14 passes, ok (the LOSS of the 10-pass run is noise).
  - `crafter element field`: 1.147x / 1.178x (n = 2 000), 1.086x (n = 50 000), overlapping, always above 1: probably the same cause as push / pop (a slower path; to profile), not proven alone.
  - `set member` n = 50 000 1.206x overlap (a known noisy case, 1.024x at n = 2 000), `set member (rotating)` sub 1.184x overlap at 14 passes (0.95x at 10): noise.
- Everything else is ok: root field, map value, move one element, insert at head, step without change, types x1/4/8/16, frozen, reference, custom, opaque, applyBatch (the 1.06 to 1.12 are overlapping), inverse, computed, creation (world creation 5.5 -> 6.4 ms at n = 2 000 in the 10-pass run, 0.97x at 14 passes: noise), reorder grid (bytes identical everywhere).

**Answer: yes, one loss above 5 %: `push / pop` of the `crafter` variant (no subscriber), about 1.25x.** Needs a profile of the push path (suspects: the reconcile hook in `nodes.ts` / `slots.ts` / `core.ts` run on every list insertion).

## Branch replacement (rebuild family, `838d2b5` lineage, tip `17bd2ba`), the judge sets `branch`, `branch-vs`, `sub-branch`

Rebuild family (`branch replace ...`, instance made by `c.create`), before -> after, all ratios between 0.96x and 1.07x, none a LOSS; the three "slow?" (1.06 to 1.07x: one field changed, all changed, with and without 20 readers, n = 2 000) overlap. At n = 50 000 all ok (0.97x to 1.03x). MobX control (same process) 0.98x to 1.01x: the machine is stable.

## `branch plain` (plain input reconciled by id), median of the 10 passes, us per step, tip `17bd2ba`

The judge skips these cases (n/a on `ac97e21`: the parent refuses a plain input), so they are read straight from the `after` json (`branch-vs` for Crafter against MobX in one process, `sub-branch` for the subscriber variant). "x MobX" = Crafter plain / MobX plain; "x rebuild" = Crafter plain / Crafter `branch replace` of the same kind.

n = 2 000

| case | Crafter plain | MobX plain | x MobX | Crafter rebuild | x rebuild | crafterSub plain | crafterSub rebuild |
|---|---|---|---|---|---|---|---|
| identical | 6.78 | 155.73 | 0.044 | 23.77 | 0.285 | 7.29 | 40.37 |
| identical, 20 readers | 6.99 | 197.96 | 0.035 | 53.45 | 0.131 | 7.16 | 71.53 |
| one field changed | 9.31 | 154.17 | 0.060 | 25.39 | 0.367 | 11.86 | 45.75 |
| one field changed, 20 readers | 16.12 | 199.76 | 0.081 | 56.73 | 0.284 | 16.30 | 71.93 |
| all changed | 14.79 | 155.86 | 0.095 | 28.19 | 0.525 | 23.68 | 50.42 |
| all changed, 20 readers | 36.38 | 203.72 | 0.179 | 56.32 | 0.646 | 44.90 | 72.41 |

n = 50 000

| case | Crafter plain | MobX plain | x MobX | Crafter rebuild | x rebuild | crafterSub plain | crafterSub rebuild |
|---|---|---|---|---|---|---|---|
| identical | 9.53 | 169.82 | 0.056 | 28.96 | 0.329 | 7.67 | 44.83 |
| identical, 20 readers | 9.20 | 217.64 | 0.042 | 58.73 | 0.157 | 7.54 | 74.52 |
| one field changed | 11.95 | 172.13 | 0.069 | 31.19 | 0.383 | 11.76 | 47.21 |
| one field changed, 20 readers | 18.19 | 216.05 | 0.084 | 60.74 | 0.299 | 16.68 | 74.25 |
| all changed | 16.97 | 172.00 | 0.099 | 32.88 | 0.516 | 23.99 | 48.40 |
| all changed, 20 readers | 36.93 | 218.24 | 0.169 | 60.87 | 0.607 | 45.43 | 75.18 |

With 20 readers: Crafter plain is 5.5x to 28x faster than MobX and 1.5x to 6.4x faster than the rebuild family; `identical` wakes nobody (6.99 us with readers against 6.78 without, n = 2 000).

## Full suite, exact tree `17bd2ba` (clone `~/crafter`, `git checkout --detach 17bd2ba`, `flock ~/crafter.lock nice -n 10 npx jest`, `packages/crafter`)

- **Tests: 1 851 passed, 0 failed, 0 todo, 1 851 total. Test Suites: 37 passed, 4 failed, 41 total.** (jest prints no `failed` or `todo` entry in the Tests line.)
- The 4 failed suites do not run (TypeScript error, no test counted): `test/named/observable-actions.test.ts`, `observable-infer.test.ts`, `observable-open-shape.test.ts`, `tracker.test.ts` (missing exports `action`, `autorun`, ...: the `observable()` and tracker code is not written yet; expected).
- No failing test: the W2 groups of `computed-sources-*`, the 7 fake dates and the two contested tests (`reconcile.test.ts` 56, `dates.test.ts` 24) are green on the tip, as is `reconcile-replay`.
- `tsc --noEmit -p tsconfig.json`: 114 errors, all in `test/named/observable-actions.test.ts` (13), `observable-infer.test.ts` (4), `observable-open-shape.test.ts` (9), `observable-rig.ts` (3), `tracker.test.ts` (9), `test/types/observable-open.ts` (74): the same missing code. `tsc -p test/types`: 74 errors, all in `test/types/observable-open.ts`. No error in `src/`.
- `packages/ravioli`: jest 33 suites passed, **939 / 939**.

### For the record: the lot commit `838d2b5` alone

Tests 315 failed, 1 521 passed, 0 todo, 1 836 total; suites 9 failed, 32 passed, 41. The failures: 298 + 7 of `computed-sources-*` W2, 8 of `dates.test.ts` (20b, 20d, 20e, 24, 25 to 28), 1 of `reconcile.test.ts` (the frozen `$id` key, 56), 1 of `reconcile-replay.test.ts` (the counter `displaced entries assigned` was 0, the 200 seeds themselves passed; fixed by `0d5a8e6`), and the 4 suites that do not run. All of it is fixed by the tip except the missing `observable()` code.
