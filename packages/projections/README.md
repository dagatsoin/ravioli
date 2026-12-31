# @warfog/projections (alpha, provisional name)

Incremental views for Ravioli 2.0. An app does not import this package itself; it reaches it through Ravioli's views
entry. The contract is [`VIEWS.md`](../ravioli-next/spec/VIEWS.md).

A view is written inside the function of `setRepresentation`, as the value of a key of its result, beside plain
arrays. It is imported from the views entry, not from the main one:

```ts
import { createContainer } from '@warfog/ravioli-next'
import { view } from '@warfog/ravioli-next/views'

// in the transformation of setRepresentation:
({ data }) => ({ open: view(data.todos).where(t => !t.done) })
```

An app that does not import `@warfog/ravioli-next/views` never loads this package
([`VIEWS-ENTRY.md`](../ravioli-next/spec/VIEWS-ENTRY.md)). `rowId`, `rowKey` and the `View*` types come from the
same entry. Its functions read their item and what `with` gives, and nothing else: a lint rule checks it
([`VIEWS-LINT.md`](../ravioli-next/spec/VIEWS-LINT.md)), and nothing checks it at run time. A row that needs an item of
another collection uses `join` ([`VIEWS-JOIN.md`](../ravioli-next/spec/VIEWS-JOIN.md)), by `$id`. A view stands at a
key of the root of the result only. A list with no `map` shows its items, which then must hold no reference. A
function of a view that throws does what a plain array that throws does: nothing of that step is shown, and the error
is told. The first version is a minimum (`VIEWS.md`, `VW15`): the views of an instance are those of its creation, and
what it does not do yet it refuses with a message.

## When to use a view, and when not

A view updates a derived list from the changes of a step. The plain way recomputes the whole array and lets Ravioli
reconcile it. A view pays per changed row; the plain array pays per element. A view also pays one full pass over its
source when the instance is created.

**The simple rule: few rows change in a step, use a view; about one row in ten or more, write the plain array.**
Between the two, the break-even has not been timed on this engine: the view still won at 2 % (below), older engines
broke even near 2 to 3 %. Time your own case there. On a short list a view can be slower.

> **Draft.** The figures below are from the engine that ships (`126ed86`, views entry) on the cells of one small
> measure. The full grid (VIEWS-COST-ARBITRATION §8.2 and §9.5) has not been timed on it yet, and is still owed before
> this section is published (relay, 2026-12-27).

### What was timed

The engine as it ships: `126ed86`, merged into `dev` as `32250cc` (lot 1 of the views, joins by `$id`, the views
entry). One machine: AMD Ryzen 5 2600, Node 22.23.5, `--expose-gc`. Medians per step, alternated with the other
side, after warm-up: time over 10 passes, in µs; memory over 3 passes.

The list: `n` model items, one in four left out by `where`, each kept item mapped to three fields, sorted by a score.
The plain side is the same list written as an array: `toArray().filter().map().sort()`, each row with an `$id`, so
Ravioli reconciles it by id. Per step, `k` items change: **edit** rewrites a shown field; **move** changes the score,
so the row moves in the order. A ratio is view / plain: under 1 the view is faster.

### Time per step

| n | k | case | plain | view | ratio |
|---|---|---|---|---|---|
| 10 000 | 1 | edit | 4 299 | 51 | 0.012 |
| 10 000 | 1 | move | 8 047 | 232 | 0.029 |
| 10 000 | 1 000 (10 %) | edit | 5 203 | 11 541 | 2.22 |
| 10 000 | 1 000 (10 %) | move | 8 874 | 28 109 | 3.17 |
| 50 000 | 1 | edit | 29 349 | 55 | 0.0019 |
| 50 000 | 1 | move | 64 220 | 760 | 0.012 |
| 50 000 | 1 000 (2 %) | edit | 36 629 | 14 755 | 0.40 |
| 50 000 | 1 000 (2 %) | move | 65 442 | 55 373 | 0.85 |

One changed row: the view is about 35 to over 500 times faster. A tenth of the list: it is 2 to 3.2 times slower.
At 2 % it still wins, by less when the rows move.

### Memory allocated per step

| n | k | case | plain | view | ratio |
|---|---|---|---|---|---|
| 10 000 | 1 | edit | 1 133 981 B | 24 632 B | 0.022 |
| 10 000 | 1 | move | 1 972 029 B | 33 333 B | 0.017 |
| 10 000 | 1 000 (10 %) | edit | 1 162 846 B | 7 408 830 B | 6.37 |
| 10 000 | 1 000 (10 %) | move | 1 976 475 B | 14 901 084 B | 7.54 |
| 50 000 | 1 | edit | 5 557 955 B | 24 995 B | 0.0045 |
| 50 000 | 1 | move | 10 289 962 B | 33 796 B | 0.0033 |
| 50 000 | 1 000 (2 %) | edit | 5 581 514 B | 7 457 621 B | 1.34 |
| 50 000 | 1 000 (2 %) | move | 10 383 170 B | 15 037 686 B | 1.45 |

A view allocates per changed row, about 7 to 15 KB per row here: at 2 % of the list it is already faster but
allocates more than the plain array.

### An app with no view pays nothing

The same app with no view, before the views lot (`d49665e`) and with the engine that ships: time within 0.994 to
1.020 at n = 10, 10 000 and 50 000, and the same bytes per step (at most +200 B at n = 50 000). The app measured does
not import the views entry, and the main entry does not load this package; an app that imports the views entry loads
it.

### Earlier figures, older engines

Before the engine shipped, a fuller grid was timed on engines that are not the one above (`4344377`, with an internal
correction since removed, and older; figures from VIEWS-COST-ARBITRATION). They gave the same picture: break-even
near 2 to 3 % of the elements changed (2.1 % at n = 1 000, 3.0 % at n = 10 000); at n = 100 the view took up to 1.5
times as long; when a value every row depends on changes at each step (a moving viewpoint), the view was 2 to 3 times slower (10 000 and 100: 2.79; 50 000
and 500: 2.05). In that case, write the plain array.

### Not measured

The full grid on the engine that ships; other machines, other runtimes (browsers included) and other row shapes (the
rows here have three simple fields); joins (their index memory).
