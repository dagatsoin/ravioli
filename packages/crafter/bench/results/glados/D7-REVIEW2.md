# D7 review, second round: key rank with an instance item, error order in list calls

GLaDOS only. Judge `bench/judge/judge.sh` + `judge-agg.js` (aggregated on the Mac after `scp`), reference `284accc`.

## Change

- `1c40f31`: an instance item of `push` / `unshift` / `insert` / `splice` calls `rcSnap` (the map that holds it is read before the item leaves it) when the call has names (an entry is among the items); `itemsCtx` no longer names the same instance twice (the second place gives `ALREADY_IN_LIST` in order); `placePlain` and `splice` validate the items in order (the first fault met gives its code).
- `42039c6`: `placePlain` goes back to the shape `push` always had (prepare all, attach all); the ordered walk is the cold path, taken only when a prepare faults (`placeUntilFault`). The first version (`1c40f31`) walked item by item on the hot path and measured `push / pop` 1.22x (n = 2 000) and 1.35x (n = 50 000) with overlapping ranges.

## Guards (GLaDOS clean worktrees)

- `test/named/reconcile.test.ts`: 96 / 96 (was 84 / 96).
- Whole suite at `42039c6`: 1 976 passed, 68 failed, 2 044 total; the 68 are all in `observable-actions`, `observable-infer`, `observable-open-shape`, `tracker` (same count as at `1c40f31`: 1 959 passed, 68 failed, 2 027 total).
- `tsc --noEmit -p tsconfig.json` and `-p test/types`: no error, at both commits.

## Measure

Sets `main` and `sub-main`, 14 passes, n = 2 000 and 50 000, `284accc` against `42039c6` (`~/crafter-judge/d7r2b-main`): LOSSES by the rule: none.

| case | n = 2 000 | n = 50 000 |
|---|---|---|
| `crafter push / pop` | 4.11 -> 4.22 us, 1.025x ok | 4.85 -> 4.94 us, 1.017x ok |
| `crafterSub push / pop` | 11.99 -> 11.97 us, 0.998x ok | 12.06 -> 11.91 us, 0.988x ok |

Above 5 % with overlapping ranges (not a loss): `crafter set member (rotating)` n = 2 000 1.268x (1.66 -> 2.10 us), n = 50 000 1.073x; `set member` n = 2 000 1.055x; `crafterSub set member` n = 2 000 1.060x; `crafterSub insert at head` n = 50 000 1.063x. The code of the sets is not touched by this change; the tip also holds other authors' commits (`0ab6bcc`, `ae261ca`). Witness `root field` n = 2 000: before 1.10 us against 0.9 (22 %), the aggregator says VOID?; n = 50 000 ok (8 %).

First run at `1c40f31` (`~/crafter-judge/d7r2-main`): no LOSS by the rule, but `push / pop` 1.218x and 1.352x with overlap: the reason for `42039c6`.

Set `branch`, 10 passes, `284accc` against `1c40f31` (`~/crafter-judge/d7r2-branch`; `42039c6` changes only the list shape, not measured again on `branch`): no LOSS; one ratio above 1.05 with overlap (`branch plain identical (20 readers)` n = 2 000, 1.060x, 6.58 -> 6.98 us).
