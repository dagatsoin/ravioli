# D7 loss on `push / pop` (and `element field`): cause, fix, measure

GLaDOS only. Judge `bench/judge/judge.sh` + `judge-agg.js`, reference `ac97e21` (before D7). Fix commits: `773df25` (push / pop), `d90665c` (element field). Results kept on GLaDOS in `~/crafter-judge/{bis-*,pp-main,pp-branch,pp-branch2,pp2-main,pp2-branch}`.

## 1. Where the loss comes from

Bisect, set `main`, 14 passes, `ac97e21` against each commit, `crafter` without subscriber, `push / pop`:

| commit | n = 2 000 | n = 50 000 |
|---|---|---|
| `838d2b5` reconcile (feat) | 1.232x (3.95 -> 4.87) | 1.087x |
| `f6d5e29` review fixes | 1.263x | 1.145x |
| `2391a6f` predicates | 1.284x | 1.167x |
| `17bd2ba` dates | 1.351x LOSS | 1.271x LOSS |

The loss is there from the first commit (`838d2b5`) and stays; it is not one of the predicates (`replacesOccupant`, `byIdentity`, `primVal`, `dateToForm` are not on the `push` path).

Not a single function: the profile (`--cpu-prof`) of `push / pop` shows no new hot function, only the same functions a little more expensive (`fromInput`, `prepare`, `hasNet`, `escapeId`, `buildSlot` no longer inlined). The loss shows only when `push / pop` runs in the process after other cases (alone it is 3.7 us on both builds), and the figure per process is bimodal on the slow builds (3.9 to 6.3 us) where `ac97e21` is tight (3.7 to 3.9). It is a JIT effect of the shape of `ListNode.push`: hybrids on `838d2b5` and on the tip settle it:

- `nodes.ts` and `slots.ts` of `ac97e21` in `838d2b5`: back to `ac97e21` (3.7 to 4.8 us).
- the tip with the `nodes.ts` of `ac97e21`: back to `ac97e21` (3.6 to 5.0).
- the tip with only `push` written as before D7 (`items.map(prep)`, attach, insert; `prep` without entry): back to `ac97e21` (3.6 to 4.1).
- not the cause (each measured, still slow): `isRec` on the path (replaced by `instanceof`), the module cycle `nodes.ts` -> `reconcile.ts` (removed alone), a one-instance fast path, `prep` shared between instances and entries, the `$parent` check in the loop.
- 838d2b5 itself also paid `itemsCtx` (names of the items) on every `push` of a model list; `f6d5e29` removed that, which was not enough.

## 2. Fix

`773df25`: `push`, `unshift`, `insert` take the direct path when no item is an entry (`namesOf` is `undefined`): `prepPlain` / `placePlain` / `putPlain`, exactly the pre-D7 shape (prepare all, attach all, insert all), with the `ALREADY_IN_LIST` check for the same instance twice in a call kept. Entries take the sequential `put` as before. `replacesOccupant` moved to `leaf.ts` (`nodes.ts` no longer imports `reconcile.ts`). Behavior unchanged.

`d90665c`: `computeChanged` (date test of `17bd2ba`) runs `instanceof CrafterDate` on every touched field of every model, observed or not; `typeof cur === 'object'` first. `element field` n = 2 000, 8 runs of the main set: `773df25` 1.4 to 2.4 us, `d90665c` 1.3 to 1.5 us, `ac97e21` 1.2 to 1.4.

## 3. Guards

At `773df25` and at `d90665c` (clean worktree on GLaDOS): jest without `observable-*` and `tracker`: 37 suites, **1 851 tests passed**. `tsc --noEmit -p tsconfig.json` and `-p test/types`, files `observable-*` and `tracker` left out: no error.

## 4. Measure (`ac97e21` against `d90665c`, `main` and `sub-main`, 14 passes, n = 2 000 and 50 000)

| case | n = 2 000 | n = 50 000 |
|---|---|---|
| `crafter push / pop` | 3.92 -> 4.01 us, 1.022x ok (was 1.35x LOSS) | 4.73 -> 4.86 us, 1.028x ok (was 1.27x LOSS) |
| `crafter element field` | 1.28 -> 1.42 us, 1.105x, ranges overlap (not a loss by the rule) | 1.90 -> 1.98 us, 1.041x ok |
| `crafterSub push / pop` | 1.052x overlap | 0.980x ok |
| `crafterSub element field` | 1.067x overlap | 1.064x overlap |

LOSSES by the rule: none. Two other runs at `773df25` (`pp-main`): `crafterSub element field` n = 2 000 1.087x LOSS (2.26 -> 2.46), which `d90665c` brings to 1.067x with overlap. Residual: `element field` stays 4 to 10 % above `ac97e21` with overlapping ranges (noisy, the case is bimodal); the cost is in `computeChanged` (loop over the touched fields of unobserved models, no longer skipped since the dates), not in the lists. Witness `root field` n = 2 000: before 1.08 us (reference 0.9), 21 % away, the aggregator says VOID?: the range of the `before` passes is 0.88 to 1.59 (bimodal run), the n = 50 000 witness is ok (4 %).

Branch (reconcile keeps its figures), `17bd2ba` against `d90665c`, sets `branch` and `sub-branch`, 10 passes: no LOSS; `branch plain identical` 6.6 to 7.3 us (was 6.9 to 7.2), one field changed 9.8 to 10.1, all changed 15.1 to 15.7; one ratio above 1.05 with overlap (`plain one field changed` n = 50 000, 1.055x). Against `ac97e21` (`branch replace ...`, 10 passes at `773df25`): no LOSS.
