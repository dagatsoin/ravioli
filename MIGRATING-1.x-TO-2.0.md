# From Ravioli 1.x to 2.0

Ravioli 1.x is `@warfog/ravioli`, on MobX. Ravioli 2.0 is `@warfog/ravioli-next`, on Crafter, Ravioli's own reactive
core. 2.0 is a set of new packages: 1.x stays on npm under its name, and both can live in one app while it moves.
The form of 1.x is kept (a builder, acceptors, actions, control states, step reactions, a representation), so most
of a container moves line by line. This page says what is renamed or gone, shows the 2.0 form of each example of the
[1.x README](README-1.x.md), and lists what has no equivalent.

Every example below runs as it is, as an ES module, on `@warfog/ravioli-next` 2.0.1.

## Install: MobX is no longer needed

```bash
# 1.x
npm install mobx @warfog/ravioli
# 2.0
npm install @warfog/ravioli-next
```

2.0 has no MobX dependency, peer or not. Observation is Crafter's: `instance.container.autorun`, `computed`,
`subscribe`. An app that uses MobX elsewhere keeps it for that; a MobX `autorun` does not see a Ravioli 2.0 model.

## What changes, at a glance

| 1.x | 2.0 |
|---|---|
| `createContainer<Model>()`, then `create(plainObject)` | `createContainer(schema)`, the schema a Crafter `model(...)`; `create(input)` checks the input against it, and the types are inferred from the schema |
| the model: a MobX observable of plain objects, arrays, maps, sets, class instances, dates | a Crafter tree declared by the schema: `num`, `str`, `bool`, `list`, `map`, `set`, `date`, `nullable`, `reference`, `frozen`, `custom`, `opaque`, ... (`bool`, `map` and the others are imported from `@warfog/crafter`) |
| arrays of the model: `items[0]`, `items.filter(...)` | a Crafter `List`: `items.at(0)`, `items.length`, `items.toArray()`, iteration, `items.getById(id)`. `items[0]` reads `undefined` |
| each builder call returned the same factory, changed | each builder call returns a new frozen factory; the one it was called on is unchanged |
| `condition` returns a `boolean` or a `Reason` | `condition` returns `true`, or `refuse(reason)`. Anything else refuses with `CONDITION_FAILED`: `false`, nothing, and **a `Reason` object returned as it is** (its code is lost; return `refuse({ code, message })`) |
| a mutator could not refuse | `return refuse(reason)` from a mutator undoes its writes and refuses the mutation |
| an acceptor that throws undoes the whole proposal | an acceptor that throws undoes its own writes (its whole group in `all`); the rest of the proposal goes on, and the mutation is in `lastProposal.failed` with the error |
| `[...payTax(), ...buy()]` | `compose(payTax(), buy())`; `all(...)` makes a group accepted whole or not at all |
| `container.actions.x()` returns nothing | it returns a `Promise<void>`, resolved once the proposal and the reactions of its step are done; it never carries the outcome |
| `container.attempt.x()`, `attempt(composer)`, `Attempt`, `settled`, `undone` | gone: `await instance.actions.x()`, then read `instance.lastProposal`; or the option `journal` of `create`, which receives every record in order |
| `lastAttempt` | gone: `lastProposal` |
| `lastProposal: { outcome, seq, stepId, patches?, warnings }` | `lastProposal: { proposalId, seq, step, status, accepted, rejected, failed }`; `status` is `stepped`, `unchanged`, `rejected`, `discarded` (with `action` and `reason`) or `undone` (with `error`) |
| `lastProposalBox` with MobX `observe`, for every outcome | the option `journal: (outcome) => void` of `create` |
| `container.compose(composer)` | `instance.compose(composer)`, which returns a `Promise<void>` |
| `controlStates`: a MobX array | `instance.controlStates`: a frozen array, observed with `instance.container.autorun` |
| `stepId` | `stepId` (the same name), beside `epoch`, which counts the jumps |
| a step reaction receives `{ delta, data, representation, actions, compose }`; `when` receives `{ delta, data }` | `when` and `do` receive `{ data, controlStates, previousControlStates, outcome, actions, compose, representation }`. `delta.controlStates` is `controlStates`; `delta.acceptedMutations` is `outcome.accepted`, each `{ path, mutation }` |
| `delta.patches`, `delta.inversePatches` (RFC 6902, paths by index), `jsonCopy`, `applyPatch` | the batches of the container: `instance.container.subscribe(batch => ...)`, `lastBatch`, `getHydration()`; replayed by a Crafter container (`applyBatch`). Crafter's patches name the items of a list by id (see "The patches of a step" below) |
| `representation`: MobX observable; the transformation may return nodes of the model | the transformation returns plain data, copies (a node of the model is refused, `INVALID_VALUE`); the result lives in its own container, `instance.representationContainer`, observed with its own `autorun`. Its arrays are `List`s |
| the transformation receives `{ data, controlStates }` | the same, and `enabled`, the state of each action; `setRepresentation(controlState, transformation)` binds a transformation to a control state |
| `restore({ data, delta })`, `reset(data)` | `restore({ data, controlStates, previousControlStates?, outcome? })`, `reset(data)`. A jump lands on the step number of `outcome.step` (0 without it) in a new epoch |
| `ReasonCode`, `RejectionCode` | `ReasonCode` (no `REACTION_THREW`: a reaction that throws is an error; new: `MUTATOR_REFUSED`, `TRANSACTION_REFUSED`, `MALFORMED_ITEM`, `NOT_SERIALISABLE`, `UNREGISTERED_PART`); errors thrown are `CrafterError` with a code, Ravioli's in `RavioliCode` |
| types `Container`, `ContainerFactory`, `Step`, `StepDelta`, `ActionDeclaration`, ... | `RavioliInstance`, `Factory`, `ProposalOutcome`, `ActionDecl`, `Acceptor`, `Transformation`, `ReadContainer`, ... |
| the names deprecated in 1.8 (`rollback`, `representationRef`, `addTransformation`, `addStaticTransformation`, `addControlStatePredicate`, `awaitAsync`, `IInstance`, `IContainerFactory`, ...) | gone |

Unchanged names and forms: `addAcceptor`, `addControlState` (a function of `{ data, previousControlStates,
acceptedMutations }`, or a tree: a name, `not`, `and`, `or`, `previous`), `addExclusion`, `addActions` (a function,
`{ isAllowed, isCancelable, action }`, `{ isAsync: true, action }`, or the name of an acceptor), `setRepresentation`,
`setStaticRepresentation`, `addStepReaction` with `when`, `do`, `runOnInit` (default `true`), `once`, `awaited`,
`debugName`, the factory's `Mutations` phantom, and the cut after 50 steps proposed in a row by reactions
(`REACTIONS_DID_NOT_SETTLE`).

## The 1.x examples, in 2.0

### The basic example

```js
import { createContainer, model, str } from '@warfog/ravioli-next'

const User = model('User', { name: str })

const user = createContainer(User)
  // How the model is mutated
  .addAcceptor('setName', {
    mutator(data, { name }) {
      data.name = name
    },
  })
  // An action named after an acceptor proposes that mutation, with the argument as payload
  .addActions({ rename: 'setName' })
  .create({ name: 'Fraktos' })

// Crafter's autorun, on the container of the instance: no MobX
user.container.autorun(() => console.log(user.representation.name))

await user.actions.rename({ name: 'Fraktar' })
// Logs:
// Fraktos
// Fraktar
```

### Condition and mutator

```js
import { createContainer, model, num, refuse } from '@warfog/ravioli-next'

const MAX_POINT = 100
const Player = model('Player', { health: num })

const player = createContainer(Player)
  .addAcceptor('addHp', {
    // 1.x: a boolean (or a Reason). 2.0: true, or refuse(reason)
    condition: (data, { hp }) =>
      (data.health > 0 && hp < MAX_POINT) || refuse({ code: 'HP_REFUSED', message: 'dead, or too many points' }),
    mutator: (data, { hp }) => { data.health += hp },
  })
  .addActions({ heal: (hp) => [{ type: 'addHp', payload: { hp } }] })
  .create({ health: 1 })

await player.actions.heal(3)
console.log(player.model.health)                          // 4
await player.actions.heal(500)
console.log(player.lastProposal.rejected[0].reason)       // { code: 'HP_REFUSED', message: 'dead, or too many points' }
```

### Control states and exclusions

```js
import { createContainer, model, str } from '@warfog/ravioli-next'

const Door = model('Door', { door: str })

const factory = createContainer(Door)
  .addAcceptor('setDoor', { mutator: (data, state) => { data.door = state } })
  .addControlState('OPEN', ({ data }) => data.door === 'open')
  .addControlState('LOCKED', ({ data }) => data.door === 'locked')
  .addExclusion(['OPEN', 'LOCKED'])
  .addActions({ lock: () => [{ type: 'setDoor', payload: 'locked' }] })

const door = factory.create({ door: 'closed' })
await door.actions.lock()
console.log(door.controlStates)                      // [ 'LOCKED' ]  (1.x: myApp.state.controlStates)
```

`create` refuses an exclusion broken in the initial state, and a step that breaks one throws
`EXCLUSION_VIOLATED` and writes nothing, as in 1.x.

### Actions: `hit` and `drinkHealthPotion`

```js
import { createContainer, model, num, str, list, refuse, all } from '@warfog/ravioli-next'

const Hero = model('Hero', { hp: num, inventory: list(str) })

const hit = () => [{ type: 'updateHp', payload: { amount: -3 } }]
// 1.x: a list, each mutation accepted on its own. all(...) makes it all or nothing.
const drinkHealthPotion = () => all(
  { type: 'dropItem', payload: { item: 'potion' } },
  { type: 'updateHp', payload: { amount: 10 } },
)

const hero = createContainer(Hero)
  .addAcceptor('dropItem', {
    condition: (data, { item }) => data.inventory.indexOf(item) >= 0 || refuse('NO_SUCH_ITEM'),
    mutator: (data, { item }) => { data.inventory.splice(data.inventory.indexOf(item), 1) },
  })
  .addAcceptor('updateHp', { mutator: (data, { amount }) => { data.hp += amount } })
  .addActions({ hit, drinkHealthPotion })
  .create({ hp: 5, inventory: ['potion'] })

await hero.actions.hit()
await hero.actions.drinkHealthPotion()
console.log(hero.container.getSnapshot())            // { hp: 12, inventory: [] }
await hero.actions.drinkHealthPotion()               // no potion left: the whole group is refused
console.log(hero.model.hp, hero.lastProposal.status) // 12 rejected
```

A plain list keeps the 1.x rule, each mutation accepted or refused on its own.

### Chained actions

The 1.x example reads the same in 2.0, and every bound action now returns a promise, so each one can be awaited:

```js
player.actions.shotGun()
await player.actions.rocketShot()
player.actions.shotGun()
```

### An automatic action (step reaction)

```js
import { createContainer, model, num } from '@warfog/ravioli-next'

const Player = model('Player', { hp: num })

const player = createContainer(Player)
  .addAcceptor('updateHp', { mutator: (data, amount) => { data.hp += amount } })
  .addActions({
    hit: () => [{ type: 'updateHp', payload: -3 }],
    heal: () => [{ type: 'updateHp', payload: 2 }],
  })
  .addStepReaction({
    when: ({ data }) => data.hp < 2,
    do: ({ actions }) => actions.heal(),
  })
  .create({ hp: 4 })

await player.actions.hit()          // 4 - 3 = 1, then the reaction heals: one more step
console.log(player.model.hp, player.stepId)   // 3 2
```

`debugName` still logs each run, now with `console.info('[SAM] reaction:', name)`.

### An awaited step reaction

`awaited: true` works as in 1.x: the next proposal waits for the promise, and a reaction that fails takes the step
back (`lastProposal.status` is `undone`, the step number is given back). The batch of a held step leaves only once
its awaited reactions resolve. The example "An awaited reaction" of the [README](README.md) runs it. Two differences:
an `outcome` replaces the `delta` (`outcome.step` is the step number), and the error of the failed reaction rejects
the promise of the call, or goes to the option `onError` of `create` when it is given.

### `attempt`: knowing what became of an action

```js
import { createContainer, model, num } from '@warfog/ravioli-next'

const Counter = model('Counter', { count: num })
const records = []

const counter = createContainer(Counter)
  .addAcceptor('increment', { mutator: (data) => { data.count += 1 } })
  .addAcceptor('setCount', { mutator: (data, count) => { data.count = count } })
  .addActions({ increment: 'increment', setCount: 'setCount' })
  .create({ count: 0 }, { journal: (outcome) => records.push(outcome) })

// 1.x: const attempt = await counter.attempt.increment()
await counter.actions.increment()
const outcome = counter.lastProposal  // read it at once: it holds the last record, whoever made it
console.log(outcome.status, outcome.step)       // stepped 1

await counter.actions.setCount(1)               // accepted, but nothing differs: no step
console.log(counter.lastProposal.status, counter.stepId) // unchanged 1

// every record, in order, whoever made the call
console.log(records.map(r => `${r.seq}:${r.status}`)) // [ '1:stepped', '2:unchanged' ]
```

| 1.x `attempt` | 2.0 record |
|---|---|
| `status: 'accepted'`, `settled: true` | `status: 'stepped'`, or `'unchanged'` when nothing differs |
| `status: 'accepted'`, `undone: true` | `status: 'undone'`, with `error` |
| `status: 'rejected'` | `status: 'rejected'` |
| `status: 'discarded'`, `reason` | `status: 'discarded'`, `action`, `reason` |
| `stepId` | `step` (the step number once the proposal was examined) |

### The patches of a step

```js
import { createContainer, model, str, list } from '@warfog/ravioli-next'
import * as crafter from '@warfog/crafter'

const Hero = model('Hero', { inventory: list(str) })
const hero = createContainer(Hero)
  .addAcceptor('loot', { mutator: (data, item) => { data.inventory.push(item) } })
  .addActions({ loot: 'loot' })
  .create({ inventory: ['shield'] })

// 1.x: jsonCopy(data) as the first entry, then delta.patches in a step reaction.
// 2.0: the hydration as the first entry, then the batches.
const journal = { first: hero.container.getHydration(), batches: [] }
hero.container.subscribe(batch => journal.batches.push(JSON.parse(JSON.stringify(batch))))

await hero.actions.loot('sword')
await hero.actions.loot('axe')

// 1.x: entries.reduce(... applyPatch ...). 2.0: a container made from the first entry, fed the batches.
const replay = crafter.createContainer(Hero, { hydration: journal.first })
for (const batch of journal.batches) replay.applyBatch(batch)
console.log(replay.getSnapshot())                 // { inventory: [ 'shield', 'sword', 'axe' ] }
console.log(journal.batches[0].patches)           // Crafter's patches, with ids: see below
```

The last line prints `[ { op: 'add', path: '/inventory/o:1:0', value: 'sword', after: 'o:0:1' } ]`. A batch is
`{ id, origin, patches, inverse? }`, one per step that changed the model, numbered without a gap. Its patches are
Crafter's: an item of a list is named by its id and placed `after` another, not by its index as in RFC 6902; the
wire form carries the ids (`$id`), `getSnapshot()` leaves them out. `applyBatch` refuses a batch that does not follow
with `BATCH_GAP`. A step reaction is not given the patches: they come by the subscription, and with an awaited
reaction the batch leaves once the reaction resolves. The inverse patches come with the option `inverse: true` of
`create`.

### The representation

```js
import { createContainer, model, num, str, list } from '@warfog/ravioli-next'

const Item = model('Item', { id: str })
const Player = model('Player', { name: str, inventory: list(Item) })

const player = createContainer(Player)
  .addAcceptor('pick', { mutator: (data, id) => { data.inventory.push({ id }) } })
  .addActions({ pick: 'pick' })
  // return copies: plain data, never a node of the model (1.x could hand data.inventory itself)
  .setRepresentation(({ data }) => ({ name: data.name, loot: data.inventory.toArray().map(item => item.id) }))
  .create({ name: 'Fraktar', inventory: [] })

// the representation has its own container: observe it there
player.representationContainer.autorun(() => console.log(player.representation.loot.toArray()))
await player.actions.pick('sword')
console.log(player.representation.loot.at(0))  // sword (1.x: representation.loot[0])
// Logs:
// []
// [ 'sword' ]
// sword

const hp = createContainer(model('Hp', { hp: num }))
  .addAcceptor('setHealth', { mutator: (data, hp) => { data.hp = hp } })
  .addActions({ setHealth: 'setHealth' })
  .setStaticRepresentation(({ data, actions }) => ({
    useHealth: () => data.hp,
    setHealth: actions.setHealth,
  }))
  .create({ hp: 3 })
await hp.representation.setHealth(7)
console.log(hp.representation.useHealth())     // 7

const plain = createContainer(model('Plain', { hp: num })).create({ hp: 3 })
console.log(plain.representation.hp)           // 3: with no declaration, the representation is the model
```

The transformation runs once a chain of steps is over (the step, its reactions, the steps they proposed), as in 1.x.
An item of a list in the result is followed by `$id` when it carries one. `stepId`, `controlStates` and `lastProposal`
are members of the instance, observed with `instance.container`, not with `representationContainer`. A derived list
that costs too much to compute again at each step can be a view (`@warfog/ravioli-next/views`).

### Reactivity

```js
// 1.x, MobX
autorun(() => render(player.representation))
// 2.0: the container that holds what is read
player.representationContainer.autorun(() => render(player.representation)) // with setRepresentation
player.container.autorun(() => render(player.model))                       // the model, stepId, controlStates
```

## What has no equivalent in 2.0

- **`create(data, { initialStepId })`.** Every instance is created at step 0. To put an instance on a stored state
  with its step number, `restore({ data, controlStates, outcome })`, `outcome` being the stored record of that step
  (its `step` is the number). The landing opens a new epoch, and it sends a batch.
- **`create(data, { orderedPaths, warnOnIgnoredChanges })`, and the comparison of 1.9 by content without order.**
  Whether a step changed the model is Crafter's net change (`API.md`, choice 66): a proposal whose writes leave the
  model as it was is `unchanged`. There is no option to ignore a reorder, and no warning.
- **`toRegexValue`, `toErrorValue`, `fromRegexValue`, `fromErrorValue`.** A regular expression or an error is kept
  as plain fields of the schema (`str`, `num`).
- **`createContainerFromJSON`, `ContainerConfig` and the registry** (`registerAcceptor`, `registerAction`,
  `registerControlStatePredicate`, `registerStepReaction`, `get*`, `clearRegistry`). A factory is a value: since each
  builder call returns a new factory and leaves the one it was called on as it is, a piece can be exported from one
  module and extended in another.
- **`attempt` and `lastAttempt`**: see above, `lastProposal` and `journal`.
- **`lastProposalBox`, `lastProposal.warnings`, `lastProposal.patches`**: the journal, and the batches.
- **`jsonCopy` and `applyPatch`** on a JSON copy: a mirror container (`getHydration()` and `applyBatch`).
- **Writing the model elsewhere than in a mutator.** 1.x wrote through MobX from anywhere; in 2.0 a write outside a
  step throws `WRITE_OUTSIDE_STEP`, and `instance.container` is read-only: its `transaction`, `hold`, `applyBatch`,
  `reconcile`, `applyPatches` and `fork` throw `CONTAINER_READ_ONLY`.
- **A class instance, a native `Date` or `RegExp` as such in the model.** A model holds what its schema declares:
  `date` for a date, `custom` for an object that holds its own state, `opaque` for a value Crafter does not follow.
- **A payload that is not plain data** is examined as any other by default; with the option `checkProposals: true`
  of `create`, Ravioli refuses it with `NOT_SERIALISABLE`.

## What is new in 2.0, and not in 1.x

The batches of each step and the hydration, for mirrors and stores; groups `all(...)`; a refusal from the mutator;
`failed` for an acceptor that throws; transformations bound to a control state; views
(`@warfog/ravioli-next/views`) and their lint rules (`@warfog/eslint-plugin-ravioli`); the epoch; and, experimental
and off by default, the history and time travel (option `history`: `rewindTo`, `fastForward`, `fork()`, ...), which
2.0 does not promise.

## TypeScript

The types come from the schema: the model, the payload of each acceptor (give it a type in the `condition` or the
`mutator`, `(model, { by }: { by: number }) => ...`), the union of the mutations, the actions, the control states and
the representation. A condition typed `boolean` does not compile: it is `true | Refusal`, which
`ok || refuse('CODE')` gives.
