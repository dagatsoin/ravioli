/**
 * The rig of the tests of time travel meeting the views (spec/TIME-TRAVEL-VIEWS.md, "The tests to write"). It builds on
 * `view-rig.ts` and `history-rig.ts` and adds nothing to the engine. No test compares a batch of the model, a path of a patch
 * or a hydration with a literal (TL3).
 */
import { idOf, lazy, list, model, reference, str } from '@warfog/crafter'
import { createContainer } from '../src'
import { code, sorted, unmoved } from './history-rig'
import { settle } from './queue-rig'
import { gameBase, gameInput, rowsOf, standard, textsOf, view } from './view-rig'

export { code, settle, sorted, unmoved }

// ---- instances ------------------------------------------------------------------------------------------------------

export interface Timed { f: any; errors: any[]; journal: any[] }

function create(factory: any, input: any, options: any): Timed {
  const errors: any[] = []
  const journal: any[] = []
  const f = factory.create(input, {
    journal: (o: any) => { journal.push(o) }, onError: (e: unknown) => { errors.push(e) }, history: true, ...options,
  })
  return { f, errors, journal }
}

/** The game of `view-rig`, with a history. */
export function timed(
  transformation: unknown = standard(), options: any = {}, extend: (factory: any) => any = x => x, input: any = gameInput(),
): Timed {
  return create(extend(gameBase().setRepresentation(transformation)), input, options)
}

/** The acceptor that puts a todo back, its `$id` included: `f.actions.all({ type: 'putTodo', payload })`. */
export const putTodo = (factory: any): any =>
  factory.addAcceptor('putTodo', { mutator: (m: any, entry: any) => { m.todos.push(entry) } })

/** Lot 2: a reaction that proposes the action `name` at every arrival (no `outcome`) and at no step. */
export const arriving = (name: string, ...args: unknown[]) => (factory: any): any =>
  factory.addStepReaction({
    runOnInit: false,
    when: ({ outcome }: any) => outcome === undefined,
    do: ({ actions }: any) => { void actions[name](...args) },
  })

// ---- the game: its transformations and its random steps (those of view-equivalence.test.ts) -------------------------

const open = (t: any): boolean => !t.done
const row = (t: any): any => ({ text: t.text, due: t.due })
const close = (u: any, c: any): boolean => Math.abs(u.x - c.px) < 50
const unit = (u: any, c: any): any => ({ name: u.name, dx: u.x - c.px })

export const withViews = ({ data }: any): any => ({
  title: data.title,
  open: view(data.todos).where(open).map(row).orderBy('due'),
  latest: view(data.todos).map(row).orderBy('due', 'desc'),
  texts: view(data.todos).map(row),
  openCount: view(data.todos).where(open).count(),
  near: view(data.units).with({ px: data.player.x }).where(close).map(unit),
})

export const withArrays = ({ data }: any): any => {
  const todos = data.todos.toArray()
  const c = { px: data.player.x }
  return {
    title: data.title,
    open: todos.filter(open).map(row).sort((a: any, b: any) => a.due - b.due),
    latest: todos.map(row).sort((a: any, b: any) => b.due - a.due),
    texts: todos.map(row),
    openCount: todos.filter(open).length,
    near: data.units.toArray().filter((u: any) => close(u, c)).map((u: any) => unit(u, c)),
  }
}

export const noIds = (v: any): any => JSON.parse(JSON.stringify(v, (key, value) => (key === '$id' ? undefined : value)))

/** A fixed generator: a failure names its seed. */
export function generator(seed: number): (n: number) => number {
  let s = seed
  return n => {
    // exact in a double: s < 2^31 and 48271 < 2^16
    s = (s * 48271) % 2147483647
    return Math.floor((s / 2147483647) * n)
  }
}

/** One step of the game, as a list of arguments that both instances take. */
export function draw(next: (n: number) => number, size: number): [string, ...unknown[]] {
  const i = size === 0 ? 0 : next(size)
  switch (next(9)) {
    case 0: return ['addTodo', 't' + next(100), next(5)]
    case 1: return size === 0 ? ['setTitle', 'e'] : ['removeTodo', i]
    case 2: return size === 0 ? ['setTitle', 'f'] : ['toggle', i]
    case 3: return size === 0 ? ['setTitle', 'g'] : ['setText', i, 'x' + next(100)]
    case 4: return size === 0 ? ['setTitle', 'h'] : ['setDue', i, next(5)]
    case 5: return ['reverse']
    case 6: return ['movePlayer', next(120), 0]
    case 7: return ['moveUnit', next(3), next(120), 0]
    default: return ['setTitle', 'title' + next(4)]
  }
}

// ---- the yard: the world of view-join.test.ts, reduced --------------------------------------------------------------

type Fn = (...args: any[]) => any
export interface Words {
  with(value: unknown): Words
  join(name: unknown, collection: unknown, key: Fn): Words
  where(fn: Fn): Words
  map(fn: Fn): Words
}
const joinable = (collection: unknown): Words => view(collection)

const Prefab = model('Prefab', { name: str })
const Entity: any = model('Entity', {
  name: str,
  prefab: reference(Prefab, { onDelete: 'nullify' }),
  inside: reference(lazy((): any => Entity) as any, { onDelete: 'nullify' }),
})
const Yard = model('Yard', { title: str, entities: list(Entity), prefabs: list(Prefab) })

export const yardInput = (names: string[] = ['a', 'b'], prefabs: string[] = []): any => ({
  title: 'World',
  entities: names.map(name => ({ name })),
  prefabs: prefabs.map(name => ({ name })),
})

const yardBase = (): any =>
  (createContainer(Yard) as any)
    .addAcceptor('setTitle', { mutator: (m: any, t: string) => { m.title = t } })
    .addAcceptor('setPrefab', { mutator: (m: any, [i, j]: [number, number | null]) => { m.entities.at(i).prefab = j === null ? null : m.prefabs.at(j) } })
    .addAcceptor('setInside', { mutator: (m: any, [i, k]: [number, number | null]) => { m.entities.at(i).inside = k === null ? null : m.entities.at(k) } })
    .addAcceptor('renameEntity', { mutator: (m: any, [i, name]: [number, string]) => { m.entities.at(i).name = name } })
    .addAcceptor('addEntity', { mutator: (m: any, name: string) => { m.entities.push({ name }) } })
    .addAcceptor('removeEntity', { mutator: (m: any, i: number) => { m.entities.splice(i, 1) } })
    .addAcceptor('reverse', { mutator: (m: any) => { m.entities.reverse() } })
    .addAcceptor('renamePrefab', { mutator: (m: any, [j, name]: [number, string]) => { m.prefabs.at(j).name = name } })
    .addAcceptor('removePrefab', { mutator: (m: any, j: number) => { m.prefabs.splice(j, 1) } })
    .addAcceptor('addPrefab', {
      mutator: (m: any, [id, name]: [string, string]) => {
        const there = m.prefabs.getById(id)
        if (there) there.name = name
        else m.prefabs.push({ $id: id, name })
      },
    })
    .addActions({
      setTitle: (t: string) => [{ type: 'setTitle', payload: t }],
      setPrefab: (i: number, j: number | null) => [{ type: 'setPrefab', payload: [i, j] }],
      setInside: (i: number, k: number | null) => [{ type: 'setInside', payload: [i, k] }],
      renameEntity: (i: number, name: string) => [{ type: 'renameEntity', payload: [i, name] }],
      addEntity: (name: string) => [{ type: 'addEntity', payload: name }],
      removeEntity: (i: number) => [{ type: 'removeEntity', payload: i }],
      reverse: () => [{ type: 'reverse' }],
      renamePrefab: (j: number, name: string) => [{ type: 'renamePrefab', payload: [j, name] }],
      removePrefab: (j: number) => [{ type: 'removePrefab', payload: j }],
      addPrefab: (id: string, name: string) => [{ type: 'addPrefab', payload: [id, name] }],
    })

export function yard(transformation: unknown, options: any = {}, input: any = yardInput()): Timed {
  return create(yardBase().setRepresentation(transformation), input, options)
}

/** Two joins, one of them on the main list. */
export const found = ({ data }: any): any => ({
  title: data.title,
  entities: joinable(data.entities)
    .join('prefab', data.prefabs, e => e.prefab)
    .join('container', data.entities, e => e.inside)
    .map((e, { prefab, container }) => ({ name: e.name, prefab: prefab?.name ?? null, inside: container?.name ?? null })),
})

export const written = ({ data }: any): any => ({
  title: data.title,
  entities: data.entities.toArray().map((e: any) => ({ name: e.name, prefab: e.prefab?.name ?? null, inside: e.inside?.name ?? null })),
})

/** Each entity with the name of its prefab, the runs of `key` and `map` counted. */
export const named = (runs: { key: string[]; map: string[] }) => ({ data }: any): any => ({
  title: data.title,
  entities: joinable(data.entities)
    .join('prefab', data.prefabs, e => { runs.key.push(e.name); return e.prefab })
    .map((e, { prefab }) => { runs.map.push(e.name); return { name: e.name, prefab: prefab?.name ?? '…' } }),
})

/** One step of the yard, as a list of arguments that both instances take. */
export function drawYard(next: (n: number) => number, entities: number, prefabs: number): [string, ...unknown[]] {
  const i = entities === 0 ? 0 : next(entities)
  const j = prefabs === 0 ? 0 : next(prefabs)
  const some = entities > 0
  switch (next(10)) {
    case 0: return ['addEntity', 'e' + next(100)]
    case 1: return some ? ['removeEntity', i] : ['setTitle', 'e']
    case 2: return some ? ['renameEntity', i, 'r' + next(100)] : ['setTitle', 'f']
    case 3:
    case 4: return some ? ['setPrefab', i, prefabs === 0 || next(5) === 0 ? null : j] : ['setTitle', 'g']
    case 5: return some ? ['setInside', i, next(5) === 0 ? null : next(entities)] : ['setTitle', 'h']
    case 6: return prefabs > 0 ? ['renamePrefab', j, 'n' + next(100)] : ['setTitle', 'i']
    case 7: return prefabs > 0 ? ['removePrefab', j] : ['setTitle', 'j']
    case 8: return ['addPrefab', 'x' + next(6), 'p' + next(100)]
    default: return ['reverse']
  }
}

// ---- a refused patch, and a document with a plain reference ----------------------------------------------------------

/** The patch of history-rewind.test.ts that Crafter refuses in the call (`BAD_PATCH`): no document has this field. */
export const nope = (): any => ({ op: 'replace', path: '/nope', value: 1 })

const Item = model('Item', { name: str })
/** A plain reference, with no `onDelete`: removing its target and keeping it is refused at the commit. */
const Pin = model('Pin', { item: reference(Item) })
const Doc = model('Doc', { title: str, pins: list(Pin), items: list(Item) })

const pinnedBase = (): any =>
  (createContainer(Doc) as any)
    .addAcceptor('setTitle', { mutator: (m: any, t: string) => { m.title = t } })
    .addAcceptor('renameItem', { mutator: (m: any, [i, name]: [number, string]) => { m.items.at(i).name = name } })
    .addAcceptor('pin', { mutator: (m: any, i: number) => { m.pins.push({ item: { $ref: idOf(m.items.at(i)) } }) } })
    .addActions({
      setTitle: (t: string) => [{ type: 'setTitle', payload: t }],
      renameItem: (i: number, name: string) => [{ type: 'renameItem', payload: [i, name] }],
      pin: (i: number) => [{ type: 'pin', payload: i }],
    })

/** `title` and a view of the items; `runs` takes the names its `map` is run on, `transformed.n` counts the transformation. */
export function pinned(runs: string[], options: any = {}): Timed & { transformed: { n: number } } {
  const transformed = { n: 0 }
  const transformation = ({ data }: any): any => {
    transformed.n++
    return {
      title: data.title,
      items: view(data.items).map((item: any) => { runs.push(item.name); return { name: item.name } }),
    }
  }
  const input = { title: 'Doc', pins: [], items: [{ name: 'a' }, { name: 'b' }] }
  return { ...create(pinnedBase().setRepresentation(transformation), input, options), transformed }
}

// ---- time and readers -----------------------------------------------------------------------------------------------

/** `rewindTo` or `fastForward` by the side `step` is on; nothing when it is the position. */
export function go(f: any, step: number): void {
  if (step < f.stepId) f.rewindTo(step)
  else if (step > f.stepId) f.fastForward(step)
}

export const idsOf = (f: any, key: string): string[] => rowsOf(f.representation[key]).map((r: any) => f.idOf(r))

/** What a reader of `wakeOnce` reads. */
export const read = (f: any): void => { void f.representation.title; void textsOf(f.representation.open) }

export type Reader = 'autorun' | 'subscribe' | 'tracker'

/** Calls `act` once, when a landing wakes the reader, after `arm` (that of view-reader-call.test.ts). */
export function wakeOnce(f: any, kind: Reader, act: () => void): { arm(): void } {
  let armed = false
  const fire = (): void => { if (armed) { armed = false; act() } }
  const container = f.representationContainer
  if (kind === 'autorun') container.autorun(() => { read(f); fire() })
  else if (kind === 'subscribe') container.subscribe(() => fire())
  else {
    const tracker = container.tracker(() => fire())
    tracker.track(() => read(f))
  }
  return { arm: () => { armed = true } }
}
