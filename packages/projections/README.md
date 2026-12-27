# @warfog/projections (alpha, provisional name)

Incremental views for Ravioli 2.0. The package is private and exports nothing yet; the contract is
[`VIEWS.md`](../ravioli-next/spec/VIEWS.md).

A view will be written inside the function of `setRepresentation`, as the value of a key of its result, beside
plain arrays: `open: view(data.todos).where(t => !t.done)` (`VIEWS.md`, part "Declaration", the amendment of
2026-12-27; not built). Its functions read their item and what `with` gives, and nothing else: a lint rule checks
it ([`VIEWS-LINT.md`](../ravioli-next/spec/VIEWS-LINT.md)), and nothing checks it at run time. A row that needs an
item of another collection uses `join` ([`VIEWS-JOIN.md`](../ravioli-next/spec/VIEWS-JOIN.md), the lot after).
A view stands at a key of the root of the result only. A list with no `map` shows its items, which then must hold
no reference. A function of a view that throws does what a plain array that throws does: nothing of that step is
shown, and the error is told. The first version is a minimum (`VIEWS.md`, `VW15`): the views of an instance are
those of its creation, and what it does not do yet it refuses with a message.

## When to use a view, and when not

A view updates a derived list from the changes of a step. The plain way recomputes the whole array and lets Ravioli
reconcile it. Roughly, **a view pays per changed row, the plain array pays per element.** Use a view for a large list
where each step changes a small share of it.

> **Draft.** Every figure below is from engines that are not the one that ships. Before this section is published, its
> figures are replaced by the full grid timed on the engine that ships (VIEWS-COST-ARBITRATION §8.2 and §9.5).
> **Condition of publication:** that grid is run once, on the engine as it will really ship (it may change if the
> views are wired under `setRepresentation`), and before any publication; not before (relay, 2026-12-27).

### What was timed

Times are medians in µs per step, on one machine (AMD Ryzen 5 2600, Node 22.21.1). Both sides write the displayed
model. The list is filtered and, unless said otherwise, sorted by id; in the tables about 2 % of the elements are in
it. `n` is the number of elements in the source, `k` the number changed per step. A ratio is view / plain: under 1 the
view is faster.

The engine timed (`4344377`) **had an internal correction, K3, that was removed afterwards. The engine without it has
not been timed, on any cell.** Nor have the later Crafter changes merged from `dev`.

### It pays

The cell that decided, n = 5 000, k = 100 (2 % changed per step), K3 in: plain recompute **423** (419 to 455), view
**359** (352 to 380), ratio 0.85. Without K3 this cell is expected near 347 µs, the time of an intermediate build that had
neither K3 nor two later corrections. That is not a measure of the engine as it is now.

The other sizes passed these thresholds, on an **older engine** than the one above:

| n, k | result |
|---|---|
| 50 000, 1 | view at least 20 times faster |
| 50 000, 100 and 10 000, 1 | view at least 5 times faster |
| 50 000, 500 and 10 000, 100 | view not slower |
| 1 000, 1 | view at least 2 times faster |
| 1 000, 10 | view not slower |
| 100, 1 | view takes at most 1.5 times as long: do not expect a gain on a short list |

On that older engine, the break-even share of changed elements was 2.1 % at n = 1 000 and 3.0 % at n = 10 000 (the
second less precisely).

Adding and removing 1 % of the elements per step, in an unsorted list (K3 in), the view was also faster: 147 against
209 at n = 1 000, 5 556 against 6 396 at n = 10 000.

### It does not pay

**Many rows change in a step** (K3 in):

| n, k | plain | view | ratio |
|---|---|---|---|
| 10 000, 300 (3 %) | 1 144 | 1 221 | 1.07 |
| 10 000, 1 000 (10 %) | 2 088 | 3 945 | 1.89 |
| 50 000, 5 000 (10 %) | 20 877 | 29 509 | 1.41 |
| 1 000, 100 (10 %) | not established | not established | between 1.81 and 2.39 |

**A step moves or rewrites the whole list**, for instance when a value every row depends on (a moving viewpoint)
changes at each step (K3 in):

| n, k | plain | view | ratio |
|---|---|---|---|
| 10 000, 100 | 1 350 | 3 762 | 2.79 |
| 50 000, 500 | 12 475 | 25 525 | 2.05 |

In that case, write the plain array.

### Not measured

The engine as it is now; memory; other machines, other runtimes (browsers included) and other row shapes (the rows
here have four simple fields). Timed but too unstable to quote: the moving viewpoint at n = 100 and 1 000, adding and
removing at n = 50 000.
