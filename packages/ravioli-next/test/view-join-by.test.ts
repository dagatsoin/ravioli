/**
 * The fourth argument of `join` in an instance (spec/VIEWS-JOIN.md, JK14, the 12 cases; the sentences: JK7). The model is
 * Wizar's: a card has a text `_id` and a frozen `doc`. Written before any code.
 */
import { frozen, idOf, list, map, model, str } from '@warfog/crafter'
import { createContainer } from '../src'
import {
  batchesOf, expectError, FaultSentence, onRep, quiet, repOf, rowsOf, Sentence, thrown, view as rigView,
} from './view-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

type Fn = (...args: any[]) => any
interface Words {
  join(name: unknown, collection: unknown, key: Fn, by?: Fn): Words
  where(fn: Fn): Words
  map(fn: Fn): Words
  readonly links: any
  readonly shape: any
}
const view = (collection: unknown): Words => rigView(collection)

const Join = {
  notFunction:
    '`join` takes a function as its fourth argument, which gives the text by which an object of the collection is found: give the function itself, or leave it out to find by id.',
  by: 'The fourth argument of a `join` returns a text for each object of the collection, or null for an object that is never found: return one of these.',
  source: 'A `join` reads a list of models of this instance in this version: give that list, or write this list as a plain array.',
}

// ---- the model ------------------------------------------------------------------------------------------------------

const Card = model('Card', { _id: str, doc: frozen<any>({}) })
const World = model('World', { title: str, entities: list(Card), prefabs: list(Card), byKey: map(Card) })

const card = (_id: string, doc: any): any => ({ _id, doc })
const worldInput = (entities: any[] = [], prefabs: any[] = []): any => ({ title: 'World', entities, prefabs, byKey: {} })

type ListName = 'entities' | 'prefabs'
const worldBase = (): any =>
  (createContainer(World) as any)
    .addAcceptor('setTitle', { mutator: (m: any, t: string) => { m.title = t } })
    .addAcceptor('pushCard', { mutator: (m: any, [l, _id, doc]: [ListName, string, any]) => { m[l].push({ _id, doc }) } })
    .addAcceptor('setDoc', { mutator: (m: any, [l, i, doc]: [ListName, number, any]) => { m[l].at(i).doc = doc } })
    .addAcceptor('setId', { mutator: (m: any, [l, i, _id]: [ListName, number, string]) => { m[l].at(i)._id = _id } })
    .addAcceptor('removeCard', { mutator: (m: any, [l, i]: [ListName, number]) => { m[l].splice(i, 1) } })
    .addAcceptor('reversePrefabs', { mutator: (m: any) => { m.prefabs.reverse() } })
    .addActions({
      setTitle: (t: string) => [{ type: 'setTitle', payload: t }],
      pushCard: (l: ListName, _id: string, doc: any) => [{ type: 'pushCard', payload: [l, _id, doc] }],
      setDoc: (l: ListName, i: number, doc: any) => [{ type: 'setDoc', payload: [l, i, doc] }],
      setId: (l: ListName, i: number, _id: string) => [{ type: 'setId', payload: [l, i, _id] }],
      removeCard: (l: ListName, i: number) => [{ type: 'removeCard', payload: [l, i] }],
      reversePrefabs: () => [{ type: 'reversePrefabs' }],
      all: (...items: any[]) => items,
    })

function build(transformation: unknown, input: any = worldInput()): { f: any; errors: any[] } {
  const errors: any[] = []
  const f = worldBase().setRepresentation(transformation).create(input, { journal: () => {}, onError: (e: unknown) => { errors.push(e) } })
  return { f, errors }
}

const column = (f: any, field: string): unknown[] => rowsOf(f.representation.entities).map(r => r[field])
const noIds = (v: any): any => JSON.parse(JSON.stringify(v, (key, value) => (key === '$id' ? undefined : value)))

/** The chain at the head of the section, `by` given. */
const chainOf = (data: any, by: Fn): Words =>
  view(data.entities)
    .join('prefab', data.prefabs, e => e.doc.prefab, by)
    .map((e, { prefab }) => ({ nom: e.doc.nom, prefab: prefab?.doc.nom ?? 'prefab introuvable' }))
const shown = (by: Fn = p => p._id) => ({ data }: any): any => ({ title: data.title, entities: chainOf(data, by) })

/** The plain array of the same transformation. */
const plainOf = (model_: any): unknown[] => model_.entities.toArray().map((e: any) => ({
  nom: e.doc.nom,
  prefab: model_.prefabs.toArray().find((p: any) => p._id === e.doc.prefab)?.doc.nom ?? 'prefab introuvable',
}))

const entity = (nom: string, prefab: string, _id = nom.toLowerCase()): any => card(_id, { nom, prefab })
const prefabCard = (_id: string, nom: string): any => card(_id, { nom })

// ---- the cases ------------------------------------------------------------------------------------------------------

it('JK1 the shape { _id, doc }: an entity shows the name of the prefab its doc names, found by p => p._id', async () => {
  const input = (): any => worldInput([entity('A', 'p1'), entity('B', 'nowhere')], [prefabCard('p2', 'Frêne')])
  // the chain at the head of the section, word for word
  const example = build(({ data }: any) => ({
    entities: view(data.entities)
      .join('prefab', data.prefabs, e => e.doc.prefab, p => p._id)
      .map((e, { prefab }) => ({ nom: e.doc.nom, prefab: prefab?.doc.nom ?? 'prefab introuvable' })),
  }), input())
  const runs = { key: [] as string[], by: [] as string[], map: [] as string[] }
  const clear = (): void => { runs.key.length = 0; runs.by.length = 0; runs.map.length = 0 }
  const twin = build(({ data }: any) => ({
    entities: view(data.entities)
      .join('prefab', data.prefabs, e => { runs.key.push(e.doc.nom); return e.doc.prefab }, (p: any) => { runs.by.push(p.doc.nom); return p._id })
      .map((e, { prefab }) => { runs.map.push(e.doc.nom); return { nom: e.doc.nom, prefab: prefab?.doc.nom ?? 'prefab introuvable' } }),
  }), input())
  const { f, errors } = example
  const batches = batchesOf(f.representationContainer)
  expect(column(f, 'prefab')).toEqual(['prefab introuvable', 'prefab introuvable'])
  expect(noIds(repOf(f)).entities).toEqual(plainOf(f.model))
  expect(runs).toEqual({ key: ['A', 'B'], by: ['Frêne'], map: ['A', 'B'] })

  // [action, arguments, the prefab of A after it, batches it makes, key, by, map]
  const steps: Array<[string, unknown[], string, number, string[], string[], string[]]> = [
    ['pushCard', ['prefabs', 'p1', { nom: 'Chêne' }], 'Chêne', 1, [], ['Chêne'], ['A']],
    ['setDoc', ['prefabs', 1, { nom: 'Orme' }], 'Orme', 1, [], ['Orme'], ['A']],
    ['setDoc', ['entities', 0, { nom: 'A', prefab: 'p2' }], 'Frêne', 1, ['A'], [], ['A']],
    ['removeCard', ['prefabs', 0], 'prefab introuvable', 1, [], [], ['A']],
    ['pushCard', ['prefabs', 'p2', { nom: 'Frêne bis' }], 'Frêne bis', 1, [], ['Frêne bis'], ['A']],
    // a prefab that no row names: nothing shown differs
    ['setDoc', ['prefabs', 0, { nom: 'Tilleul' }], 'Frêne bis', 0, [], ['Tilleul'], []],
  ]
  const oldId = idOf(f.model.prefabs.at(0))
  let count = 0
  for (const [name, args, a, more, keys, bys, maps] of steps) {
    clear()
    await f.actions[name](...args)
    await twin.f.actions[name](...args)
    count += more
    expect([name, column(f, 'prefab')]).toEqual([name, [a, 'prefab introuvable']])
    expect([name, column(twin.f, 'prefab')]).toEqual([name, [a, 'prefab introuvable']])
    expect([name, noIds(repOf(f)).entities]).toEqual([name, plainOf(f.model)])
    expect([name, batches.length]).toEqual([name, count])
    expect([name, runs.key, runs.by, runs.map]).toEqual([name, keys, bys, maps])
  }
  expect(idOf(f.model.prefabs.at(1))).not.toBe(oldId)
  expect(errors).toEqual([])
  expect(twin.errors).toEqual([])
})

it('JK3 two prefabs with one _id: the first of the list is shown; the list reversed, the other is, in one batch; nothing is told', async () => {
  const { f, errors } = build(shown(), worldInput([entity('A', 'p1')], [prefabCard('p1', 'First'), prefabCard('p1', 'Second')]))
  expect(column(f, 'prefab')).toEqual(['First'])
  const batches = batchesOf(f.representationContainer)
  await f.actions.reversePrefabs()
  expect(column(f, 'prefab')).toEqual(['Second'])
  expect(batches).toHaveLength(1)
  expect(errors).toEqual([])
  expect(console.warn).not.toHaveBeenCalled()
  expect(console.error).not.toHaveBeenCalled()
})

it('JK4 a by that gives null for some cards (p => (p.doc.cache ? null : p._id)): such a prefab is never shown, with no error; its doc replaced, it is', async () => {
  const { f, errors } = build(
    shown(p => (p.doc.cache ? null : p._id)),
    worldInput([entity('A', 'p1')], [card('p1', { nom: 'Hidden', cache: true })]),
  )
  expect(column(f, 'prefab')).toEqual(['prefab introuvable'])
  expect(errors).toEqual([])
  await f.actions.setDoc('prefabs', 0, { nom: 'Seen', cache: false })
  expect(column(f, 'prefab')).toEqual(['Seen'])
  expect(errors).toEqual([])
})

it("JK5 the _id of a prefab is changed: the rows that named the old one show 'prefab introuvable', those that name the new one show it, in one batch; a reader of another row does not wake", async () => {
  const { f, errors } = build(shown(), worldInput(
    [entity('A', 'p1'), entity('B', 'p9'), entity('C', 'p7')],
    [prefabCard('p1', 'Moving'), prefabCard('p7', 'Still')],
  ))
  expect(column(f, 'prefab')).toEqual(['Moving', 'prefab introuvable', 'Still'])
  const other = onRep(f, () => { void f.representation.entities.at(2).prefab })
  const batches = batchesOf(f.representationContainer)
  await f.actions.setId('prefabs', 0, 'p9')
  expect(column(f, 'prefab')).toEqual(['prefab introuvable', 'Moving', 'Still'])
  expect(batches).toHaveLength(1)
  expect(other.runs()).toBe(1)
  expect(errors).toEqual([])
})

it('JK6 an entity and a prefab with one _id, a join on data.prefabs and a join on data.entities itself: each shows its own', () => {
  const { f, errors } = build(({ data }: any) => ({
    entities: view(data.entities)
      .join('prefab', data.prefabs, e => e.doc.prefab, p => p._id)
      .join('dans', data.entities, e => e.doc.dans, p => p._id)
      .map((e, { prefab, dans }) => ({ nom: e.doc.nom, prefab: prefab?.doc.nom ?? null, dans: dans?.doc.nom ?? null })),
  }), worldInput([card('x', { nom: 'House' }), card('y', { nom: 'Chair', prefab: 'x', dans: 'x' })], [prefabCard('x', 'Model')]))
  expect(noIds(repOf(f)).entities).toEqual([
    { nom: 'House', prefab: null, dans: null },
    { nom: 'Chair', prefab: 'Model', dans: 'House' },
  ])
  expect(errors).toEqual([])
})

it('JK8 VW3 the chain as a value: with a by the link is a frozen { name, source, key, by }, by the function given; a join of three arguments, and one with undefined as its fourth, have a link of exactly three keys and one shape; a by gives another shape; two different bys give one', () => {
  const main = [{}]
  const other = [{}]
  const key = (e: any): any => e.tag
  const by = (p: any): any => p._id
  const withBy = view(main).join('a', other, key, by)
  const link = withBy.links[0]
  expect(Object.isFrozen(link)).toBe(true)
  expect(Object.keys(link).sort()).toEqual(['by', 'key', 'name', 'source'])
  expect(link.by).toBe(by)
  expect(link.source).toBe(other)
  const three = view(main).join('a', other, key)
  const undef = view(main).join('a', other, key, undefined)
  for (const chain of [three, undef]) {
    expect(Object.keys(chain.links[0]).sort()).toEqual(['key', 'name', 'source'])
  }
  expect(undef.shape).toBe(three.shape)
  expect(withBy.shape).not.toBe(three.shape)
  expect(view(main).join('a', other, key, (p: any) => p.name).shape).toBe(withBy.shape)
})

it.each<[string, unknown]>([['a text', 'p'], ['a number', 1], ['null', null], ['an object', {}]])(
  'JK7 join given a text, a number, null, an object as its fourth argument: PROJECTION_BAD_CHAIN with its sentence: %s',
  (_what, given) => {
    const start = view([{}])
    expectError(thrown(() => start.join('prefab', [{}], e => e.tag, given as Fn)), 'PROJECTION_BAD_CHAIN', Join.notFunction)
  })

const numbered = shown(p => (p.doc.bad ? 7 : p._id))

it('JK7 a by that gives a number: PROJECTION_BAD_JOIN_KEY with its sentence; the message holds the key of the view and the $id of the record; nothing of the step is shown; mended by the data, the next chain lands; at creation, create throws', async () => {
  const input = worldInput([entity('A', 'p1')], [prefabCard('p1', 'One')])
  const { f, errors } = build(numbered, input)
  const id = idOf(f.model.prefabs.at(0)) as string
  const before = repOf(f)
  const batches = batchesOf(f.representationContainer)
  await f.actions.all(
    { type: 'setTitle', payload: 'after' },
    { type: 'setDoc', payload: ['prefabs', 0, { nom: 'One', bad: true }] },
  )
  expect(errors).toHaveLength(1)
  expectError(errors[0], 'PROJECTION_BAD_JOIN_KEY', Join.by)
  expect(errors[0].message).toContain('entities')
  expect(errors[0].message).toContain('join[0]')
  expect(errors[0].message).toContain(id)
  expect(repOf(f)).toEqual(before)
  expect(batches).toHaveLength(0)
  await f.actions.setDoc('prefabs', 0, { nom: 'Two' })
  expect(errors).toHaveLength(1)
  expect(f.representation.title).toBe('after')
  expect(column(f, 'prefab')).toEqual(['Two'])
  expect(batches).toHaveLength(1)

  const error = thrown(() => build(numbered, worldInput([entity('A', 'p1')], [card('p1', { bad: true })])))
  expectError(error, 'PROJECTION_BAD_JOIN_KEY', Join.by)
  expect(error.message).toContain('entities')
})

it('JK7 a by that throws: PROJECTION_FUNCTION_THREW with its sentence, the value thrown as its cause', async () => {
  const boom = new Error('boom in a by')
  const { f, errors } = build(
    shown(p => { if (p.doc.bad) throw boom; return p._id }),
    worldInput([entity('A', 'p1')], [prefabCard('p1', 'One')]),
  )
  const id = idOf(f.model.prefabs.at(0)) as string
  const before = repOf(f)
  await f.actions.setDoc('prefabs', 0, { bad: true })
  expect(errors).toHaveLength(1)
  expectError(errors[0], 'PROJECTION_FUNCTION_THREW', FaultSentence.PROJECTION_FUNCTION_THREW)
  expect(errors[0].cause).toBe(boom)
  expect(errors[0].message).toContain('entities')
  expect(errors[0].message).toContain('join[0]')
  expect(errors[0].message).toContain(id)
  expect(errors[0].message).toContain('boom in a by')
  expect(repOf(f)).toEqual(before)
})

it('JK8 VW4 VW15 the by of a later run is never called; a later run whose join has no by: PROJECTION_VIEWS_CHANGED with its sentence', async () => {
  let run = 0
  const calls: number[] = []
  const { f, errors } = build(({ data }: any) => {
    const mine = ++run
    const by = (p: any): string => { calls.push(mine); return p._id }
    const start = view(data.entities)
    const joined = data.title === 'none'
      ? start.join('prefab', data.prefabs, e => e.doc.prefab)
      : start.join('prefab', data.prefabs, e => e.doc.prefab, by)
    return { title: data.title, entities: joined.map((e, { prefab }) => ({ nom: e.doc.nom, prefab: prefab?.doc.nom ?? null })) }
  }, worldInput([entity('A', 'p1')], [prefabCard('p1', 'One')]))
  calls.length = 0
  await f.actions.setDoc('prefabs', 0, { nom: 'Two' })
  expect(run).toBe(2)
  expect(calls).toEqual([1])
  expect(column(f, 'prefab')).toEqual(['Two'])
  expect(errors).toEqual([])

  const before = repOf(f)
  await f.actions.setTitle('none')
  expect(errors).toHaveLength(1)
  expectError(errors[0], 'PROJECTION_VIEWS_CHANGED', Sentence.changed)
  expect(repOf(f)).toEqual(before)
})

it('JK1 JN9 a Map as the joined collection, with a by: PROJECTION_BAD_SOURCE with the sentence of the join', () => {
  const error = thrown(() => build(({ data }: any) => ({
    entities: view(data.entities)
      .join('prefab', data.byKey, e => e.doc.prefab, p => p._id)
      .map(e => ({ nom: e.doc.nom })),
  }), worldInput([entity('A', 'p1')])))
  expectError(error, 'PROJECTION_BAD_SOURCE', Join.source)
})

// ---- equivalence with plain arrays ----------------------------------------------------------------------------------

/** A fixed generator: a failure names its seed. */
function generator(seed: number): (n: number) => number {
  let s = seed
  return n => {
    s = (s * 48271) % 2147483647
    return Math.floor((s / 2147483647) * n)
  }
}

/** One step, as a list of arguments that both instances take; the `_id`s are drawn among four, so they are shared. */
function draw(next: (n: number) => number, entities: number, prefabs: number): [string, ...unknown[]] {
  const list: ListName = next(2) === 0 ? 'entities' : 'prefabs'
  const size = list === 'entities' ? entities : prefabs
  const i = size === 0 ? 0 : next(size)
  const id = 'p' + next(4)
  const doc = { nom: 'n' + next(100), prefab: 'p' + next(4) }
  switch (next(6)) {
    case 0: return ['pushCard', list, id, doc]
    case 1: return size === 0 ? ['setTitle', 'a'] : ['removeCard', list, i]
    case 2: return size === 0 ? ['setTitle', 'b'] : ['setDoc', list, i, doc]
    case 3:
    case 4: return size === 0 ? ['setTitle', 'c'] : ['setId', list, i, id]
    default: return ['reversePrefabs']
  }
}

const arrays = ({ data }: any): any => ({ title: data.title, entities: plainOf(data) })

it.each([1, 2, 3, 4, 5])('JK3 JK5 equivalence with plain arrays: seed %i; after each chain the rows equal the twin, in one batch at most', async seed => {
  const next = generator(seed)
  const input = (): any => worldInput(
    [entity('A', 'p0'), entity('B', 'p1'), entity('C', 'p1')],
    [prefabCard('p0', 'Zero'), prefabCard('p1', 'One'), prefabCard('p1', 'Other')],
  )
  const views = build(shown(), input())
  const twin = build(arrays, input())
  const batches = batchesOf(views.f.representationContainer)
  expect(noIds(repOf(views.f))).toEqual(noIds(repOf(twin.f)))
  for (let step = 0; step < 120; step++) {
    const [name, ...args] = draw(next, views.f.model.entities.length, views.f.model.prefabs.length)
    const before = batches.length
    await views.f.actions[name](...args)
    await twin.f.actions[name](...args)
    expect([step, name, noIds(repOf(views.f))]).toEqual([step, name, noIds(repOf(twin.f))])
    expect(batches.length - before).toBeLessThanOrEqual(1)
  }
  expect(views.errors).toEqual([])
  expect(twin.errors).toEqual([])
})
