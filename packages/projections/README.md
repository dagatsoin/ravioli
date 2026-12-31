# @warfog/projections

```bash
npm install @warfog/ravioli-next   # brings @warfog/projections; an app does not install it alone
```

Incremental views for Ravioli 2.0. A view keeps a derived list (filtered, mapped, sorted, joined, counted) by the
changes of each step, instead of computing the whole list again. An app does not import this package itself: it
reaches it through the views entry of Ravioli, `@warfog/ravioli-next/views`, which exports `view`, `rowId`, `rowKey`
and the `View*` types. An app that does not import that entry never loads this package.

(`@warfog/projections` is a provisional name.)

## A first example

A view is written inside the function of `setRepresentation`, as the value of a key of its result, beside plain
values:

```js
import { createContainer, model, num, str, list } from '@warfog/ravioli-next'
import { view } from '@warfog/ravioli-next/views'

const Todo = model('Todo', { title: str, done: num })
const Todos = model('Todos', { todos: list(Todo) })

const app = createContainer(Todos)
  .addAcceptor('add', { mutator: (m, { title }) => { m.todos.push({ title, done: 0 }) } })
  .addAcceptor('finish', { mutator: (m, { title }) => {
    for (const todo of m.todos) if (todo.title === title) todo.done = 1
  } })
  .addActions({ add: 'add', finish: 'finish' })
  .setRepresentation(({ data }) => ({
    total: data.todos.length,                                   // a plain value, computed again at each step
    open: view(data.todos).where(t => t.done === 0).map(t => ({ title: t.title })), // a view, kept by deltas
  }))
  .create({ todos: [] })

app.representationContainer.autorun(() => {
  const { total, open } = app.representation
  console.log(total, open.toArray().map(row => row.title))
})
await app.actions.add({ title: 'milk' })
await app.actions.add({ title: 'bread' })
await app.actions.finish({ title: 'milk' })
// logs:
// 0 []
// 1 [ 'milk' ]
// 2 [ 'milk', 'bread' ]
// 2 [ 'bread' ]
```

- A chain starts with `view(collection)`, may take `with(value)` first and `join(name, collection, key, by?)` before
  its first `where` or `map`, then `where`, `map`, and ends with `orderBy(key, dir?)` or `count()`, or with nothing
  (the list in the order of its source).
- What stands at the key is a Crafter `List` of rows (`at`, `length`, `toArray()`, `getById`), or a number for
  `count()`.
- A view stands at a key of the root of the result only. A list with no `map` shows its items, which then must hold
  no reference.
- The functions of a view read their item and what `with` gives, and nothing else. Nothing checks it at run time:
  the lint rules of [`@warfog/eslint-plugin-ravioli`](https://www.npmjs.com/package/@warfog/eslint-plugin-ravioli)
  do. A row that needs an object of another collection uses `join`, by `$id` or by a key.
- A function of a view that throws does what a transformation that throws does: nothing of that step is shown, and
  the error is told.
- This is a first version: the views of an instance are those of its creation, and what it does not do yet (`sum`,
  `groupBy`) it refuses with a message.

## When to use a view, and when not

A view updates a derived list from the changes of a step. The plain way recomputes the whole array and lets Ravioli
reconcile it. A view pays per changed row; the plain array pays per element. A view also pays one full pass over its
source when the instance is created.

**The simple rule: few rows change in a step, use a view; about one row in ten or more, write the plain array.**
Between the two, the break-even has not been timed on this engine: the view still won at 2 % (below), older engines
broke even near 2 to 3 %. Time your own case there. On a short list a view can be slower.

The figures below come from one small measure on the engine that ships, not from a full grid.

### What was timed

The engine as it ships in 2.0. One machine: AMD Ryzen 5 2600, Node 22, `--expose-gc`. Medians per step,
alternated with the other side, after warm-up: time over 10 passes, in µs; memory over 3 passes.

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

The same app with no view, before views existed and with the engine that ships: time within 0.994 to 1.020 at
n = 10, 10 000 and 50 000, and the same bytes per step (at most +200 B at n = 50 000). The app measured does not
import the views entry, and the main entry does not load this package; an app that imports the views entry loads it.

### Earlier figures, older engines

Before the engine shipped, a fuller grid was timed on older engines. They gave the same picture: break-even near 2
to 3 % of the elements changed (2.1 % at n = 1 000, 3.0 % at n = 10 000); at n = 100 the view took up to 1.5 times
as long; when a value every row depends on changes at each step (a moving viewpoint), the view was 2 to 3 times
slower (10 000 and 100: 2.79; 50 000 and 500: 2.05). In that case, write the plain array.

### Not measured

The full grid on the engine that ships; other machines, other runtimes (browsers included) and other row shapes (the
rows here have three simple fields); joins (their index memory).

## Links

- The contract of views:
  [`VIEWS.md`](https://github.com/dagatsoin/ravioli/blob/2.0.1/packages/ravioli-next/spec/VIEWS.md), the views
  entry [`VIEWS-ENTRY.md`](https://github.com/dagatsoin/ravioli/blob/2.0.1/packages/ravioli-next/spec/VIEWS-ENTRY.md),
  joins [`VIEWS-JOIN.md`](https://github.com/dagatsoin/ravioli/blob/2.0.1/packages/ravioli-next/spec/VIEWS-JOIN.md),
  the lint rules [`VIEWS-LINT.md`](https://github.com/dagatsoin/ravioli/blob/2.0.1/packages/ravioli-next/spec/VIEWS-LINT.md)
- Ravioli 2.0: [README of the repository](https://github.com/dagatsoin/ravioli/blob/2.0.1/README.md)

## License

MIT
