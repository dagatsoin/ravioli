# @warfog/ravioli-next

```bash
npm install @warfog/ravioli-next
```

**Ravioli 2.0**: state management on the [SAM pattern](https://sam.js.org/), on Crafter's own reactive core, without
MobX. An action proposes, acceptors accept or refuse and write the model, control states and guards say what is
allowed, step reactions decide what comes next. Each change of the model is one numbered step, all or nothing, and
gives one batch of patches that a mirror, a store or a log can follow.

It installs [`@warfog/crafter`](https://www.npmjs.com/package/@warfog/crafter) (the core) and
[`@warfog/projections`](https://www.npmjs.com/package/@warfog/projections) (the engine of views) at the exact same
version. Ravioli 1.x, built on MobX, is another package, `@warfog/ravioli`; the
[guide from 1.x to 2.0](https://github.com/dagatsoin/ravioli/blob/2.0.1/MIGRATING-1.x-TO-2.0.md) says what changes.

## A first example

```js
import { createContainer, model, num, refuse } from '@warfog/ravioli-next'

// The model is declared by a schema; Ravioli infers its types from it.
const Counter = model('Counter', { count: num })

// A factory: acceptors say what may change the model and write it; actions propose.
const counterFactory = createContainer(Counter)
  .addAcceptor('increment', {
    condition: (model, { by }) => by > 0 || refuse('NOT_POSITIVE'),
    mutator: (model, { by }) => { model.count += by },
  })
  .addActions({
    increment: (by) => [{ type: 'increment', payload: { by } }],
  })

const counter = counterFactory.create({ count: 0 })

// Observe the model, and receive the patches of each step.
counter.container.autorun(() => console.log('count:', counter.representation.count))
counter.container.subscribe(batch => console.log('batch', batch.id, JSON.stringify(batch.patches)))

await counter.actions.increment(2)
console.log('step', counter.stepId, counter.lastProposal.status)

await counter.actions.increment(-1)
console.log('step', counter.stepId, counter.lastProposal.status, counter.lastProposal.rejected[0].reason.code)
```

Run as an ES module (`counter.mjs`), it prints:

```
count: 0
batch 1 [{"op":"replace","path":"/count","value":2}]
count: 2
step 1 stepped
step 1 rejected NOT_POSITIVE
```

In CommonJS: `const { createContainer, model, num, refuse } = require('@warfog/ravioli-next')`, with the `await`
lines inside an `async` function.

A bound action (`counter.actions.increment`) returns a `Promise<void>` that resolves once its proposal and the
reactions of its step are done; what became of it is `counter.lastProposal` (`stepped`, `unchanged`, `rejected`,
`discarded` or `undone`), and the option `journal` of `create` receives every outcome. `counter.container` is a read
facade of the model's Crafter container: it observes, it never writes.

## Entries

- `@warfog/ravioli-next`: `createContainer`, `all`, `compose`, `refuse`, `isRefusal`, `model`, `num`, `str`,
  `list`, `ReasonCode`, `RavioliCode`, and the types.
- `@warfog/ravioli-next/views`: `view`, `rowId`, `rowKey`, for views in the representation. An app that never imports
  it never loads `@warfog/projections`.
- `@warfog/ravioli-next/standalone`: one ES module file holding both entries and the copy of Crafter they were bundled
  with, exported as `crafter` (for Deno, for example). Take Crafter from there only when you use this entry.

## The history: experimental

The option `history` of `create` and what goes with it (`rewindTo`, `fastForward`, `detached`, `fork()`,
`localFork`, `history.at`, `history.trim`, the stamp) are experimental, off by default, and not part of what 2.0
promises: they may change or leave in a later version.

## Links

- A tour of 2.0, with an example of each part (control states, reactions, groups, the representation, views,
  mirrors, `restore` and `reset`):
  [README of the repository](https://github.com/dagatsoin/ravioli/blob/2.0.1/README.md)
- The contract of Ravioli 2.0:
  [`packages/ravioli-next/spec/RAVIOLI-NEXT.md`](https://github.com/dagatsoin/ravioli/blob/2.0.1/packages/ravioli-next/spec/RAVIOLI-NEXT.md)
- Views: [`packages/ravioli-next/spec/VIEWS.md`](https://github.com/dagatsoin/ravioli/blob/2.0.1/packages/ravioli-next/spec/VIEWS.md),
  and the README of [`@warfog/projections`](https://github.com/dagatsoin/ravioli/blob/2.0.1/packages/projections/README.md)
- The lint rules of view functions: [`@warfog/eslint-plugin-ravioli`](https://www.npmjs.com/package/@warfog/eslint-plugin-ravioli)
- From 1.x: [`MIGRATING-1.x-TO-2.0.md`](https://github.com/dagatsoin/ravioli/blob/2.0.1/MIGRATING-1.x-TO-2.0.md)
- Release notes: [`RELEASE-NOTES-2.0.1.md`](https://github.com/dagatsoin/ravioli/blob/2.0.1/RELEASE-NOTES-2.0.1.md)

## License

MIT
