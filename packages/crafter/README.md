# @warfog/crafter

```bash
npm install @warfog/crafter
```

The reactive core of Ravioli 2.0, without MobX. A Crafter **container** holds one model tree, declared by a schema.
Every write happens inside a **transaction**, all or nothing; each transaction that changes something gives one
numbered **batch** of patches, and wakes the observers once.

Most apps use Crafter through [`@warfog/ravioli-next`](https://www.npmjs.com/package/@warfog/ravioli-next), which
exports the common schema constructors again (`model`, `num`, `str`, `list`) and opens the transactions itself. An app
imports Crafter directly for the other constructors (`bool`, `map`, `set`, `date`, `nullable`, `reference`,
`frozen`, `lazy`, ...), for `getSnapshot` and `idOf`, for a mirror container that follows an instance of Ravioli, or
to use the core alone. Use the version `@warfog/ravioli-next` depends on, so that the app holds one copy of Crafter.

## A first example

```js
import { createContainer, model, str, bool, list } from '@warfog/crafter'

const Todo = model('Todo', { title: str, done: bool })
const Todos = model('Todos', { todos: list(Todo) })

const container = createContainer(Todos, { input: { todos: [] } })

container.autorun(() => {
  const open = container.root.todos.toArray().filter(todo => !todo.done)
  console.log('open:', open.map(todo => todo.title))
})
container.subscribe(batch => console.log('batch', batch.id, JSON.stringify(batch.patches)))

// every write is inside a transaction: one batch, one wake of the observers
container.transaction(root => {
  root.todos.push({ title: 'milk', done: false })
  root.todos.push({ title: 'bread', done: false })
})
container.transaction(root => { root.todos.at(0).done = true })

console.log(container.getSnapshot())

try {
  container.root.todos.at(0).done = false
} catch (error) {
  console.log(error.code) // a write outside a transaction
}
```

It prints:

```
open: []
batch 1 [{"op":"add","path":"/todos/o:1:0","value":{"$id":"o:1:0","title":"milk","done":false},"after":null},{"op":"add","path":"/todos/o:1:1","value":{"$id":"o:1:1","title":"bread","done":false},"after":"o:1:0"}]
open: [ 'milk', 'bread' ]
batch 2 [{"op":"replace","path":"/todos/o:1:0/done","value":true}]
open: [ 'bread' ]
{
  todos: [ { title: 'milk', done: true }, { title: 'bread', done: false } ]
}
WRITE_OUTSIDE_STEP
```

In CommonJS: `const { createContainer, model, str, bool, list } = require('@warfog/crafter')`.

- A model and every model in a list has an id, `$id`; a patch names an item of a list by its id, and an `add` says
  which item it comes `after`. The wire form (patches, `getHydration()`) carries the ids; `getSnapshot()` does not.
- A list is not an array: `at(i)`, `length`, `toArray()`, iteration, `getById(id)`, `push`, `splice`, `move`, ...
- `createContainer(schema, { hydration })` makes a container from `getHydration()` of another; `applyBatch(batch)`
  applies the batches of that other in order, and refuses one that does not follow with `BATCH_GAP`, changing
  nothing.
- `computed`, `untracked`, `tracker` and `createAtom` complete the observers; `createFreeContainer` holds a root
  without schema, written whole by its owner.
- Every error is a `CrafterError` with a `code`.

## Links

- The contract, with every rule and error code:
  [`packages/crafter/spec/API.md`](https://github.com/dagatsoin/ravioli/blob/2.0.1/packages/crafter/spec/API.md)
- Ravioli 2.0 and the other packages:
  [README of the repository](https://github.com/dagatsoin/ravioli/blob/2.0.1/README.md)
- Release notes:
  [`RELEASE-NOTES-2.0.1.md`](https://github.com/dagatsoin/ravioli/blob/2.0.1/RELEASE-NOTES-2.0.1.md)

## License

MIT
