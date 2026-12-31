# Ravioli

## Stop doing spaghetti code.

Ravioli is a state management library built on the [SAM pattern](https://sam.js.org/) (State, Action, Model). An
action proposes, the model accepts or refuses, the representation is derived from the model, and step reactions
decide what comes next. Each change of the model is one numbered **step**, all or nothing.

**Ravioli 2.0** (this page) runs on its own reactive core, Crafter, **without MobX**. Each step gives one numbered
batch of JSON patches and their inverse, so a server, a mirror, a store or a log can follow a model step by step.

**Ravioli 1.x** is the package `@warfog/ravioli` on npm, built on MobX. It stays published as it is, under its own
name: its documentation is [README-1.x.md](README-1.x.md). Moving from 1.x to 2.0 is described in
[MIGRATING-1.x-TO-2.0.md](MIGRATING-1.x-TO-2.0.md).

## The packages of 2.0

| Package | What it is | Who installs it |
|---|---|---|
| `@warfog/ravioli-next` | Ravioli 2.0: the SAM container (acceptors, actions, control states, guards, step reactions, representation, `restore`, `reset`), and the views entry `@warfog/ravioli-next/views` | an app that uses Ravioli. It brings the two packages below |
| `@warfog/crafter` | the reactive core: schemas (`model`, `num`, `str`, `bool`, `list`, `map`, `set`, `date`, `reference`, ...), containers, transactions, batches of patches, observers (`autorun`, `computed`) | an app that needs a name Ravioli does not export again (`bool`, `map`, `getSnapshot`, a mirror container, ...), or the core without SAM |
| `@warfog/projections` | the engine of incremental views | nobody directly: `@warfog/ravioli-next/views` loads it |
| `@warfog/eslint-plugin-ravioli` | the lint rules of view functions, and the command `ravioli-lint-views` | an app that writes views |

```bash
npm install @warfog/ravioli-next
# when you import from Crafter too (install the version @warfog/ravioli-next depends on: 2.0.1 for 2.0.1)
npm install @warfog/crafter@2.0.1
# when you write views
npm install --save-dev @warfog/eslint-plugin-ravioli
```

Keep one copy of Crafter in an app: a node of the model belongs to the copy that made it. `@warfog/ravioli-next`
depends on an exact version of `@warfog/crafter` and of `@warfog/projections`; install that same version, and npm
keeps one copy.

The packages ship CommonJS with TypeScript declarations; `import` works from an ES module too. For an environment
that takes one ES module file (Deno, for example), `@warfog/ravioli-next/standalone` is the whole of
`@warfog/ravioli-next`, its views entry, and the one copy of Crafter it was bundled with, exported as `crafter`.

## A first example

`counter.mjs`:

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

`node counter.mjs` prints:

```
count: 0
batch 1 [{"op":"replace","path":"/count","value":2}]
count: 2
step 1 stepped
step 1 rejected NOT_POSITIVE
```

In CommonJS the first line is `const { createContainer, model, num, refuse } = require('@warfog/ravioli-next')`, and
the `await` lines go inside an `async` function.

What happened:

- `model('Counter', { count: num })` is a Crafter schema. `create(input)` checks the input against it.
- An **acceptor** has an optional `condition`, which returns `true` to accept or `refuse(reason)` to refuse (any other
  value refuses with `CONDITION_FAILED`), and a `mutator`, which writes the model. The model is written only there:
  a write anywhere else throws `WRITE_OUTSIDE_STEP`.
- An **action** is a pure function that returns a proposal: a list of mutations `{ type, payload }`. Its bound form,
  `counter.actions.increment(...)`, returns a `Promise<void>` that resolves once the proposal is processed, its
  reactions included. It never carries the outcome.
- The outcome is `counter.lastProposal`: `status` is `stepped` (the model changed: a step, one batch), `unchanged`
  (accepted, nothing differs: no step), `rejected` (refused: no step), `discarded` (never presented, for example not
  allowed) or `undone` (an awaited reaction failed, the step was taken back). `accepted`, `rejected` and `failed`
  list the mutations, each with its path in the proposal. The option `journal` of `create` receives every outcome,
  in order.
- `counter.container` is a read facade of the Crafter container of the model: `autorun`, `computed`, `subscribe`,
  `getSnapshot`, `getHydration`, `lastBatch`, ... Its writing members (`transaction`, `hold`, `applyBatch`,
  `reconcile`, ...) throw `CONTAINER_READ_ONLY`.

With TypeScript, give the payload a type in the acceptor, `mutator: (model, { by }: { by: number }) => { ... }`:
the type of the mutation `increment`, of the action and of `model` follow from it and from the schema.

## Control states, guards and step reactions

```js
import { createContainer, model, num } from '@warfog/ravioli-next'

const Hero = model('Hero', { hp: num })

const hero = createContainer(Hero)
  .addAcceptor('changeHp', { mutator: (model, { amount }) => { model.hp += amount } })
  .addControlState('ALIVE', ({ data }) => data.hp > 0)
  .addControlState('DEAD', { not: 'ALIVE' })
  .addActions({
    hit: {
      isAllowed: ({ controlStates }) => controlStates.includes('ALIVE'),
      action: (damage) => [{ type: 'changeHp', payload: { amount: -damage } }],
    },
    revive: {
      isAllowed: ({ controlStates }) => controlStates.includes('DEAD'),
      action: () => [{ type: 'changeHp', payload: { amount: 10 } }],
    },
  })
  .addStepReaction({
    when: ({ controlStates, previousControlStates }) =>
      controlStates.includes('DEAD') && !previousControlStates.includes('DEAD'),
    do: () => console.log('the hero died'),
  })
  .create({ hp: 5 })

await hero.actions.hit(7)                   // logs: the hero died
console.log(hero.controlStates)             // [ 'DEAD' ]
console.log(hero.actions.hit.enabled)       // false

await hero.actions.hit(1)                   // not allowed: nothing is proposed
console.log(hero.lastProposal.status, hero.lastProposal.reason.code) // discarded UNAUTHORIZED

await hero.actions.revive()
console.log(hero.model.hp, hero.controlStates) // 8 [ 'ALIVE' ]
```

- A control state is a predicate of `{ data, previousControlStates, acceptedMutations }`, or a tree of other control
  states: a name, `{ not }`, `{ and: [...] }`, `{ or: [...] }`, `{ previous }`. `addExclusion(['A', 'B'])` says two
  control states are never true together: `create` and every step check it (`EXCLUSION_VIOLATED`).
- An action may be a function, `{ isAllowed?, isCancelable?, action }`, `{ isAsync: true, isCancelable?, action }`
  (its function returns a promise of the proposal), or the name of an acceptor (`addActions({ rename: 'setName' })`
  proposes that mutation with the argument as payload). `isAllowed` reads the control states of the last step; each
  bound action has `enabled`, observable.
- A step reaction runs after each step, and at creation unless `runOnInit: false`. It receives
  `{ data, controlStates, previousControlStates, outcome, actions, compose, representation }`. It never writes the
  model: it proposes through `actions`, and what its reactions propose is the next step. Options: `when`, `do`,
  `runOnInit` (default `true`), `once`, `awaited`, `debugName` (each run is then logged with `console.info`). After 50
  steps in a row proposed by reactions, the chain is cut with `REACTIONS_DID_NOT_SETTLE`.
- Calls never interleave: a call made while a step runs waits its turn, in order, and is a step of its own.

### An awaited reaction: the step and its save, together

```js
import { createContainer, model, num } from '@warfog/ravioli-next'

const Counter = model('Counter', { count: num })

// a stand-in for a database: the second save fails
const db = {
  saved: [],
  async save(step, count) {
    await new Promise(resolve => setTimeout(resolve, 10))
    if (step === 2) throw new Error('disk full')
    this.saved.push({ step, count })
  },
}

const counter = createContainer(Counter)
  .addAcceptor('increment', { mutator: (model) => { model.count += 1 } })
  .addActions({ increment: 'increment' })
  .addStepReaction({
    awaited: true,     // the step waits for this promise before the next one is presented
    runOnInit: false,  // not at creation
    do: async ({ data, outcome }) => { await db.save(outcome.step, data.count) },
  })
  .create({ count: 0 }, { onError: (error) => console.log('told:', error.message) })

await counter.actions.increment()
console.log(counter.model.count, counter.stepId, db.saved)  // 1 1 [ { step: 1, count: 1 } ]

await counter.actions.increment()                           // told: disk full
console.log(counter.lastProposal.status)                    // undone
console.log(counter.model.count, counter.stepId)            // 1 1: the step was taken back
```

While an awaited reaction runs, the batch of its step is held: no subscriber receives it, and the representation
does not show it. If the reaction fails, the step is taken back and its number is given back. Without `onError`,
the error rejects the promise of the call.

### Groups: all or nothing

A plain list is accepted item by item. `all(...)` makes a group that is accepted whole or not at all; `compose(...)`
joins the proposals of several actions into one list.

```js
import { createContainer, model, num, str, list, refuse, compose, all } from '@warfog/ravioli-next'

const Player = model('Player', { gold: num, capacity: num, inventory: list(str) })

const payTax = (rate) => [{ type: 'payTax', payload: { rate } }]
const buy = (item, price) => [
  { type: 'pay', payload: { amount: price } },
  { type: 'store', payload: { item } },
]

const shop = createContainer(Player)
  .addAcceptor('payTax', { mutator: (m, { rate }) => { m.gold -= Math.round(m.gold * rate) } })
  .addAcceptor('pay', {
    condition: (m, { amount }) => m.gold >= amount || refuse('GOLD_SHORT'),
    mutator: (m, { amount }) => { m.gold -= amount },
  })
  .addAcceptor('store', {
    condition: (m) => m.inventory.length < m.capacity || refuse('INVENTORY_FULL'),
    mutator: (m, { item }) => { m.inventory.push(item) },
  })
  .addActions({
    buyTaxedLoose: (item, price) => compose(payTax(0.1), buy(item, price)),  // each part on its own
    buyTaxedAtomic: (item, price) => all(payTax(0.1), buy(item, price)),     // all or nothing
  })

const full = { gold: 100, capacity: 1, inventory: ['shield'] }

const loose = shop.create(full)
await loose.actions.buyTaxedLoose('sword', 50)
console.log(loose.model.gold, loose.lastProposal.status)     // 40 stepped: the tax and the payment stand
console.log(loose.lastProposal.rejected.map(r => r.reason.code)) // [ 'INVENTORY_FULL' ]

const atomic = shop.create(full)
await atomic.actions.buyTaxedAtomic('sword', 50)
console.log(atomic.model.gold, atomic.lastProposal.status)   // 100 rejected: the whole group is undone
```

Each builder call returns a new frozen factory: a factory can be exported and extended elsewhere without changing
it, and one factory makes any number of independent instances.

A mutator that throws undoes its own writes (its whole group inside `all`), and the rest of the proposal goes on:
the mutation is in `lastProposal.failed`, with the error. Acceptors must be deterministic: no clock, no random number,
no call outside. What varies is computed by the action and travels in the payload, as plain data; side effects live
in step reactions.

## The representation, and views

With no declaration, `instance.representation` is the model itself. `setRepresentation(({ data, controlStates }) =>
result)` derives a plain object once each chain of steps is over, reconciled into a container of its own,
`instance.representationContainer`, which is observed with its own `autorun`. `setStaticRepresentation(({ data,
actions }) => value)` is called once, at creation, and may hold functions.

A **view** keeps a derived list by deltas instead of computing it again at each step. It is written at a key of the
root of the result, and imported from the views entry:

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

A list of Crafter is not an array: read it with `at(i)`, `length`, `toArray()`, iteration or `getById(id)`. A view
takes `with(value)`, `join(...)`, `where`, `map`, then `orderBy(key, dir?)` or `count()`. Its functions read their
item and what `with` gives, and nothing else: the eslint plugin checks it. When a view pays, and when a plain array
is better, is in the README of [`@warfog/projections`](packages/projections/README.md).

## Following a model from elsewhere

A mirror is a plain Crafter container made from the hydration of an instance and fed its batches. Both are JSON:

```js
import { createContainer, model, num } from '@warfog/ravioli-next'
import * as crafter from '@warfog/crafter'

const Counter = model('Counter', { count: num })
const counter = createContainer(Counter)
  .addAcceptor('increment', { mutator: (m) => { m.count += 1 } })
  .addActions({ increment: 'increment' })
  .create({ count: 0 })

// What a server sends to a client: the hydration once, then each batch (both are JSON).
const hydration = JSON.parse(JSON.stringify(counter.container.getHydration()))
const mirror = crafter.createContainer(Counter, { hydration })
counter.container.subscribe(batch => mirror.applyBatch(JSON.parse(JSON.stringify(batch))))

await counter.actions.increment()
await counter.actions.increment()
console.log(mirror.getSnapshot(), mirror.batchId) // { count: 2 } 2
```

A batch arriving out of order is refused with `BATCH_GAP` and changes nothing. A received batch is read-only in the
types (`ReadonlyBatch`); do not write into one.

## `restore` and `reset`

```js
import { createContainer, model, num } from '@warfog/ravioli-next'

const Counter = model('Counter', { count: num })
const counter = createContainer(Counter)
  .addAcceptor('increment', { mutator: (m) => { m.count += 1 } })
  .addActions({ increment: 'increment' })
  .create({ count: 0 })

await counter.actions.increment()
// what to keep to come back here: the data, the control states, and the record of the step
const saved = {
  data: counter.container.getSnapshot(),
  controlStates: counter.controlStates,
  outcome: counter.lastProposal,
}
await counter.actions.increment()
await counter.actions.increment()

counter.restore(saved)
console.log(counter.model.count, counter.stepId, counter.epoch) // 1 1 1: back at step 1, in a new epoch

counter.reset({ count: 0 })
console.log(counter.model.count, counter.stepId, counter.epoch) // 0 0 2
```

A jump is not a proposal: no acceptor runs, and it sends one ordinary batch, which a mirror applies. It lands on the
step number of the given state (`outcome.step`, 0 without `outcome`) in a new epoch: the pair (`epoch`, `stepId`)
never goes back. It throws `INSTANCE_BUSY` while a step or a chain runs.

## Errors

Every error Ravioli and Crafter throw is a `CrafterError` (exported by `@warfog/crafter`) with a `code`: Crafter's
own (`WRITE_OUTSIDE_STEP`, `INVALID_VALUE`, `BATCH_GAP`, ...), and Ravioli's, listed in `RavioliCode`
(`CONTAINER_READ_ONLY`, `INSTANCE_BUSY`, `EXCLUSION_VIOLATED`, ...). The reasons of a refusal are in `ReasonCode`
(`CONDITION_FAILED`, `UNKNOWN_ACCEPTOR`, `UNAUTHORIZED`, `STALE_PROPOSAL`, ...).

## The history and time travel: experimental

The history of an instance, and travel in it, are **experimental, off by default, and not part of what 2.0
promises**: they may change or leave in a later version. Turned on with the option `history` of `create`:

```js
import { createContainer, model, num } from '@warfog/ravioli-next'

const Counter = model('Counter', { count: num })
const counter = createContainer(Counter)
  .addAcceptor('increment', { mutator: (m) => { m.count += 1 } })
  .addActions({ increment: 'increment' })
  .create({ count: 0 }, { history: true })   // experimental: keeps the last 256 steps

await counter.actions.increment()
await counter.actions.increment()
await counter.actions.increment()

counter.rewindTo(1)
console.log(counter.model.count, counter.detached)  // 1 true: read-only, actions throw DETACHED_READONLY
counter.fastForward()
console.log(counter.model.count, counter.detached)  // 3 false
```

The experimental members are `history`, `rewindTo`, `fastForward`, `detached`, `fork()`, `localFork`,
`history.at`, `history.trim` and the stamp. Without the option, `instance.history` is `undefined`, and `rewindTo`,
`fastForward`, `fork` and `localFork` throw `HISTORY_DISABLED`.

## Reference

- The contract of Ravioli 2.0: [`packages/ravioli-next/spec/RAVIOLI-NEXT.md`](packages/ravioli-next/spec/RAVIOLI-NEXT.md)
  (rules by number: the builder F, the proposal N, the queue and reactions S, awaited reactions U, the
  representation V, `restore` and `reset` RS).
- The contract of Crafter (schemas, containers, transactions, batches, observers, error codes):
  [`packages/crafter/spec/API.md`](packages/crafter/spec/API.md).
- Views: [`packages/ravioli-next/spec/VIEWS.md`](packages/ravioli-next/spec/VIEWS.md), and beside it
  `VIEWS-ENTRY.md`, `VIEWS-JOIN.md` and `VIEWS-LINT.md`.
- The history (experimental): `packages/ravioli-next/spec/TIME-TRAVEL.md` and `K1-OPEN-HISTORY.md`.
- The README of each package: [`ravioli-next`](packages/ravioli-next/README.md),
  [`crafter`](packages/crafter/README.md), [`projections`](packages/projections/README.md),
  [`eslint-plugin-ravioli`](packages/eslint-plugin-ravioli/README.md).
- What changed in each version: [`RELEASE-NOTES-2.0.1.md`](RELEASE-NOTES-2.0.1.md) and the earlier
  `RELEASE-NOTES-2.0.0*.md`; what comes later: [`ROADMAP.md`](ROADMAP.md).

The specification files are the design record of 2.0: they keep the reasons and the history of each rule. Where one
of them and this page disagree on what ships, the code of the published version decides.

## The repository

A Yarn 1 workspace:

```
ravioli/
├── packages/
│   ├── crafter/                 @warfog/crafter (2.0)
│   ├── projections/             @warfog/projections (2.0)
│   ├── ravioli-next/            @warfog/ravioli-next (2.0)
│   ├── eslint-plugin-ravioli/   @warfog/eslint-plugin-ravioli (2.0)
│   └── ravioli/                 @warfog/ravioli (1.x, MobX)
├── examples/                    example projects of 1.x (outside the workspace)
├── doc/                         API documentation of 1.x (typedoc)
└── docs/design/                 design notes of 2.0
```

```bash
yarn install

# 2.0
yarn workspace @warfog/crafter build
yarn workspace @warfog/crafter test           # also: yarn test:crafter
yarn workspace @warfog/projections build      # builds Crafter first
yarn workspace @warfog/projections test
yarn workspace @warfog/ravioli-next build     # builds the projections and Crafter first
yarn workspace @warfog/ravioli-next build:esm # also the standalone ES module, dist/ravioli-next.mjs
yarn workspace @warfog/ravioli-next test
yarn workspace @warfog/eslint-plugin-ravioli test

# 1.x: the other scripts of the root package.json (build, test, test:production,
# test:coverage, measure, build:watch, release, doc) run @warfog/ravioli
yarn build
yarn test
```

## License

MIT
