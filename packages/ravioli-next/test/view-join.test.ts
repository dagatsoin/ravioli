/**
 * The join of the views in an instance, lot J2 (spec/VIEWS-JOIN.md, JN17, part J2; the sentences: VIEWS.md, VW15, "The
 * sentences of the join"). Written before any code.
 *
 * A target is found by its `$id` only. No case here gives, counts, refuses or ignores a fourth argument of `join`.
 */
import { bool, idOf, lazy, list, map, model, reference, set, str } from '@warfog/crafter'
import { isChain } from '@warfog/projections/owner'
import { createContainer } from '../src'
import {
  batchesOf, expectError, FaultSentence, onRep, quiet, repOf, rowId, rowsOf, Sentence, thrown, view as rigView, wireOf,
} from './view-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

// ---- the words of a chain, so that the functions below are written with no annotation --------------------------------

type Fn = (...args: any[]) => any
interface Words {
  with(value: unknown): Words
  join(name: unknown, collection: unknown, key: Fn): Words
  where(fn: Fn): Words
  map(fn: Fn): Words
  orderBy(key: string): Words
  count(): Words
  /** of the chain as a value (VW3): internal names */
  readonly links: any
  readonly shape: any
}
const view = (collection: unknown): Words => rigView(collection)

// ---- the sentences of VW15 ------------------------------------------------------------------------------------------

const Join = {
  name: "`join` takes first the name of the joined object, an identifier such as 'prefab': the functions that follow read the object under that name.",
  twice: 'Each `join` of a view has its own name: rename one of the two.',
  withKey: 'A `join` and a key of `with` cannot have the same name: rename one of the two.',
  notFunction:
    '`join` takes a function as its third argument, which gives the reference or the id of the object to find: give the function itself, not its result.',
  source: 'A `join` reads a list of models of this instance in this version: give that list, or write this list as a plain array.',
  key: 'The function of a `join` returns a reference of its item, the id of the object to find as a text, or null when there is nothing to find: return one of these.',
}

// ---- the model ------------------------------------------------------------------------------------------------------

const Prefab = model('Prefab', { name: str, archived: bool })
const Entity: any = model('Entity', {
  name: str,
  tag: str,
  prefab: reference(Prefab, { onDelete: 'nullify' }),
  inside: reference(lazy((): any => Entity) as any, { onDelete: 'nullify' }),
})
const Fixture = model('Fixture', { name: str, prefab: reference(Prefab) })
const Box = model('Box', { prefabs: list(Prefab) })
const World = model('World', {
  title: str,
  entities: list(Entity),
  prefabs: list(Prefab),
  fixtures: list(Fixture),
  byKey: map(Prefab),
  tags: set(str),
  box: Box,
})

const prefabOf = (name: string): any => ({ name, archived: false })
const entityOf = (name: string, tag = ''): any => ({ name, tag })
const worldInput = (names: string[] = ['a', 'b'], prefabs: string[] = []): any => ({
  title: 'World',
  entities: names.map(n => entityOf(n)),
  prefabs: prefabs.map(prefabOf),
  fixtures: [],
  byKey: { k1: prefabOf('keyed') },
  tags: ['x'],
  box: { prefabs: [prefabOf('boxed')] },
})

const worldBase = (): any =>
  (createContainer(World) as any)
    .addAcceptor('setTitle', { mutator: (m: any, t: string) => { m.title = t } })
    .addAcceptor('setPrefab', { mutator: (m: any, [i, j]: [number, number | null]) => { m.entities.at(i).prefab = j === null ? null : m.prefabs.at(j) } })
    .addAcceptor('setInside', { mutator: (m: any, [i, k]: [number, number | null]) => { m.entities.at(i).inside = k === null ? null : m.entities.at(k) } })
    .addAcceptor('setTag', { mutator: (m: any, [i, tag]: [number, string]) => { m.entities.at(i).tag = tag } })
    .addAcceptor('renameEntity', { mutator: (m: any, [i, name]: [number, string]) => { m.entities.at(i).name = name } })
    .addAcceptor('addEntity', { mutator: (m: any, name: string) => { m.entities.push({ name, tag: '' }) } })
    .addAcceptor('removeEntity', { mutator: (m: any, i: number) => { m.entities.splice(i, 1) } })
    .addAcceptor('reverse', { mutator: (m: any) => { m.entities.reverse() } })
    .addAcceptor('renamePrefab', { mutator: (m: any, [j, name]: [number, string]) => { m.prefabs.at(j).name = name } })
    .addAcceptor('removePrefab', { mutator: (m: any, j: number) => { m.prefabs.splice(j, 1) } })
    .addAcceptor('addPrefab', {
      mutator: (m: any, [id, name]: [string, string]) => {
        const there = m.prefabs.getById(id)
        if (there) there.name = name
        else m.prefabs.push({ $id: id, name, archived: false })
      },
    })
    .addAcceptor('archive', { mutator: (m: any, [j, archived]: [number, boolean]) => { m.prefabs.at(j).archived = archived } })
    .addAcceptor('addFixture', { mutator: (m: any, [name, j]: [string, number]) => { m.fixtures.push({ name, prefab: { $ref: idOf(m.prefabs.at(j)) } }) } })
    .addAcceptor('replacePrefabs', { mutator: (m: any, prefabs: any[]) => { m.prefabs = prefabs } })
    // a fresh `$id`: the box and its list are replaced, not kept
    .addAcceptor('replaceBox', { mutator: (m: any, id: string) => { m.box = { $id: id, prefabs: [prefabOf('other')] } } })
    .addActions({
      setTitle: (t: string) => [{ type: 'setTitle', payload: t }],
      setPrefab: (i: number, j: number | null) => [{ type: 'setPrefab', payload: [i, j] }],
      setInside: (i: number, k: number | null) => [{ type: 'setInside', payload: [i, k] }],
      setTag: (i: number, tag: string) => [{ type: 'setTag', payload: [i, tag] }],
      renameEntity: (i: number, name: string) => [{ type: 'renameEntity', payload: [i, name] }],
      addEntity: (name: string) => [{ type: 'addEntity', payload: name }],
      removeEntity: (i: number) => [{ type: 'removeEntity', payload: i }],
      reverse: () => [{ type: 'reverse' }],
      renamePrefab: (j: number, name: string) => [{ type: 'renamePrefab', payload: [j, name] }],
      removePrefab: (j: number) => [{ type: 'removePrefab', payload: j }],
      addPrefab: (id: string, name: string) => [{ type: 'addPrefab', payload: [id, name] }],
      archive: (j: number, archived: boolean) => [{ type: 'archive', payload: [j, archived] }],
      addFixture: (name: string, j: number) => [{ type: 'addFixture', payload: [name, j] }],
      replacePrefabs: (prefabs: any[]) => [{ type: 'replacePrefabs', payload: prefabs }],
      replaceBox: (id: string) => [{ type: 'replaceBox', payload: id }],
      all: (...items: any[]) => items,
    })

// ---- instances, runs and transformations ----------------------------------------------------------------------------

function build(transformation: unknown, input: any = worldInput()): { f: any; errors: any[] } {
  const errors: any[] = []
  const f = worldBase().setRepresentation(transformation).create(input, { journal: () => {}, onError: (e: unknown) => { errors.push(e) } })
  return { f, errors }
}

interface Runs { key: string[]; map: string[]; where: string[] }
const newRuns = (): Runs => ({ key: [], map: [], where: [] })
const clear = (runs: Runs): void => { runs.key.length = 0; runs.map.length = 0; runs.where.length = 0 }

/** Each entity with the name of its prefab, the runs of `key` and `map` counted. */
const named = (runs: Runs) => ({ data }: any): any => ({
  title: data.title,
  entities: view(data.entities)
    .join('prefab', data.prefabs, e => { runs.key.push(e.name); return e.prefab })
    .map((e, { prefab }) => { runs.map.push(e.name); return { name: e.name, prefab: prefab?.name ?? '…' } }),
})

const column = (f: any, field: string, key = 'entities'): unknown[] => rowsOf(f.representation[key]).map(r => r[field])
const noIds = (v: any): any => JSON.parse(JSON.stringify(v, (key, value) => (key === '$id' ? undefined : value)))
const sorted = (xs: string[]): string[] => xs.slice().sort()

/** `title`, and `shown` as the chain `make` gives. */
const shows = (make: (data: any) => unknown) => ({ data }: any): any => ({ title: data.title, shown: make(data) })
const names = (data: any): Words => view(data.entities).map(e => ({ name: e.name }))

// ---- the example ----------------------------------------------------------------------------------------------------

it('JN16 VW15 the example shown to Daniel: an entity, the name of its prefab; a prefab that is absent, then set, then renamed, then deleted', async () => {
  // word for word
  const example = build(({ data }: any) => ({ entities: view(data.entities).join('prefab', data.prefabs, e => e.prefab).map((e, { prefab }) => ({ name: e.name, prefab: prefab?.name ?? '…' })) }), worldInput(['a', 'b'], ['Oak']))
  // the same chain with its runs counted, taken through the same steps
  const runs = newRuns()
  const twin = build(named(runs), worldInput(['a', 'b'], ['Oak']))
  const { f, errors } = example
  const plain = (): unknown[] => f.model.entities.toArray().map((e: any) => ({ name: e.name, prefab: e.prefab?.name ?? '…' }))
  const batches = batchesOf(f.representationContainer)
  const first = onRep(f, () => { void f.representation.entities.at(0).prefab })
  const second = onRep(f, () => { void f.representation.entities.at(1).prefab })
  expect(column(f, 'prefab')).toEqual(['…', '…'])
  expect(noIds(repOf(f)).entities).toEqual(plain())

  const steps: Array<[string, unknown[], string[], string[], string[]]> = [
    ['setPrefab', [0, 0], ['Oak', '…'], ['a'], ['a']],
    ['renamePrefab', [0, 'Elm'], ['Elm', '…'], [], ['a']],
    ['removePrefab', [0], ['…', '…'], ['a'], ['a']],
  ]
  let count = 0
  for (const [name, args, shown, keys, maps] of steps) {
    clear(runs)
    await f.actions[name](...args)
    await twin.f.actions[name](...args)
    count++
    expect([name, column(f, 'prefab')]).toEqual([name, shown])
    expect([name, column(twin.f, 'prefab')]).toEqual([name, shown])
    expect([name, noIds(repOf(f)).entities]).toEqual([name, plain()])
    expect([name, batches.length]).toEqual([name, count])
    expect([name, runs.key, runs.map]).toEqual([name, keys, maps])
    expect([name, first.runs(), second.runs()]).toEqual([name, count + 1, 1])
  }
  expect(errors).toEqual([])
  expect(twin.errors).toEqual([])
})

// ---- what is found --------------------------------------------------------------------------------------------------

describe('what a join finds, and what is computed again (JN1 to JN6)', () => {
  it('JN1 JN3 several joins, one of them on the main collection: the prefab of an entity and the entity that contains it, each under its name', async () => {
    const { f, errors } = build(({ data }: any) => ({
      entities: view(data.entities)
        .join('prefab', data.prefabs, e => e.prefab)
        .join('container', data.entities, e => e.inside)
        .where((_e, { prefab }) => prefab?.archived !== true)
        .map((e, { prefab, container }) => ({
          name: e.name,
          prefab: prefab?.name ?? 'prefab introuvable',
          inside: container?.name ?? null,
        })),
    }), worldInput(['a', 'b'], ['Oak']))
    expect(column(f, 'prefab')).toEqual(['prefab introuvable', 'prefab introuvable'])
    await f.actions.setPrefab(0, 0)
    await f.actions.setInside(1, 0)
    expect(noIds(repOf(f)).entities).toEqual([
      { name: 'a', prefab: 'Oak', inside: null },
      { name: 'b', prefab: 'prefab introuvable', inside: 'a' },
    ])
    await f.actions.renameEntity(0, 'house')
    expect(column(f, 'name')).toEqual(['house', 'b'])
    expect(column(f, 'inside')).toEqual([null, 'house'])
    await f.actions.renamePrefab(0, 'Elm')
    expect(column(f, 'prefab')).toEqual(['Elm', 'prefab introuvable'])
    expect(errors).toEqual([])
  })

  it('JN2 the key gives the id as a text: e.prefab?.$ref, and a text field', async () => {
    const { f, errors } = build(({ data }: any) => ({
      entities: view(data.entities)
        .join('byRef', data.prefabs, e => e.prefab?.$ref)
        .join('byTag', data.prefabs, e => e.tag)
        .map((e, { byRef, byTag }) => ({ name: e.name, ref: byRef?.name ?? null, tag: byTag?.name ?? null })),
    }))
    await f.actions.addPrefab('p9', 'Nine')
    await f.actions.setTag(0, 'p9')
    await f.actions.setPrefab(1, 0)
    expect(column(f, 'ref')).toEqual([null, 'Nine'])
    expect(column(f, 'tag')).toEqual(['Nine', null])
    expect(errors).toEqual([])
  })

  it('JN4 a target that arrives after the rows that name it, and one that comes back under the same id', async () => {
    const runs = newRuns()
    const input = worldInput()
    input.entities = [entityOf('a', 'late'), entityOf('b')]
    const { f, errors } = build(({ data }: any) => ({
      entities: view(data.entities)
        .join('prefab', data.prefabs, e => { runs.key.push(e.name); return e.tag })
        .map((e, { prefab }) => { runs.map.push(e.name); return { name: e.name, prefab: prefab?.name ?? '…' } }),
    }), input)
    expect(column(f, 'prefab')).toEqual(['…', '…'])
    for (const [step, args, shown] of [
      ['addPrefab', ['late', 'Late'], 'Late'],
      ['removePrefab', [0], '…'],
      ['addPrefab', ['late', 'Back'], 'Back'],
    ] as Array<[string, unknown[], string]>) {
      clear(runs)
      await f.actions[step](...args)
      expect([step, column(f, 'prefab')]).toEqual([step, [shown, '…']])
      expect([step, runs.key, runs.map]).toEqual([step, [], ['a']])
    }
    expect(errors).toEqual([])
  })

  it('JN5 a target renamed: one batch, the readers of the rows that name it wake once, the others do not', async () => {
    const runs = newRuns()
    const { f } = build(named(runs), worldInput(['a', 'b', 'c'], ['Oak', 'Ash']))
    await f.actions.setPrefab(0, 0)
    await f.actions.setPrefab(1, 0)
    await f.actions.setPrefab(2, 1)
    const readers = [0, 1, 2].map(i => onRep(f, () => { void f.representation.entities.at(i).prefab }))
    const batches = batchesOf(f.representationContainer)
    clear(runs)
    await f.actions.renamePrefab(0, 'Elm')
    expect(column(f, 'prefab')).toEqual(['Elm', 'Elm', 'Ash'])
    expect(batches).toHaveLength(1)
    expect(readers.map(r => r.runs())).toEqual([2, 2, 1])
    expect(sorted(runs.map)).toEqual(['a', 'b'])
    expect(runs.key).toEqual([])
  })

  it('JN6 a where on the joined object: a row leaves when its prefab is archived and enters when it is not', async () => {
    const { f, errors } = build(({ data }: any) => ({
      entities: view(data.entities)
        .join('prefab', data.prefabs, e => e.prefab)
        .where((_e, { prefab }) => prefab?.archived !== true)
        .map(e => ({ name: e.name })),
    }), worldInput(['a', 'b', 'c'], ['Oak']))
    await f.actions.setPrefab(1, 0)
    const batches = batchesOf(f.representationContainer)
    await f.actions.archive(0, true)
    expect(column(f, 'name')).toEqual(['a', 'c'])
    expect(batches).toHaveLength(1)
    await f.actions.archive(0, false)
    expect(column(f, 'name')).toEqual(['a', 'b', 'c'])
    expect(batches).toHaveLength(2)
    expect(errors).toEqual([])
  })

  it('JN6 orderBy through the row: the rows move when their prefab is renamed', async () => {
    const { f, errors } = build(({ data }: any) => ({
      entities: view(data.entities)
        .join('prefab', data.prefabs, e => e.prefab)
        .map((e, { prefab }) => ({ name: e.name, prefab: prefab?.name ?? '' }))
        .orderBy('prefab'),
    }), worldInput(['a', 'b'], ['mike', 'alpha']))
    await f.actions.setPrefab(0, 0)
    await f.actions.setPrefab(1, 1)
    expect(column(f, 'name')).toEqual(['b', 'a'])
    await f.actions.renamePrefab(1, 'zulu')
    expect(column(f, 'name')).toEqual(['a', 'b'])
    expect(column(f, 'prefab')).toEqual(['mike', 'zulu'])
    expect(errors).toEqual([])
  })

  it('JN3 VW5 with and join: the fields of with and the joined objects in one second argument; a changed value of with reads the view once, the keys again, in one batch', async () => {
    const runs = newRuns()
    const { f, errors } = build(({ data }: any) => ({
      entities: view(data.entities)
        .with({ mark: data.title })
        .join('prefab', data.prefabs, e => { runs.key.push(e.name); return e.prefab })
        .map((e, { mark, prefab }) => { runs.map.push(e.name); return { name: e.name, mark, prefab: prefab?.name ?? '…' } }),
    }), worldInput(['a', 'b'], ['Oak']))
    await f.actions.setPrefab(0, 0)
    expect(noIds(repOf(f)).entities).toEqual([{ name: 'a', mark: 'World', prefab: 'Oak' }, { name: 'b', mark: 'World', prefab: '…' }])
    const batches = batchesOf(f.representationContainer)
    clear(runs)
    await f.actions.setTitle('new')
    expect(column(f, 'mark')).toEqual(['new', 'new'])
    expect(column(f, 'prefab')).toEqual(['Oak', '…'])
    expect(runs.key).toEqual(['a', 'b'])
    expect(runs.map).toEqual(['a', 'b'])
    expect(batches).toHaveLength(1)
    expect(errors).toEqual([])
  })

  it('JN2 a key reads the value of with', async () => {
    const { f, errors } = build(({ data }: any) => ({
      entities: view(data.entities)
        .with({ on: data.title !== 'off' })
        .join('prefab', data.prefabs, (e, c) => (c.on ? e.prefab : null))
        .map((e, { prefab }) => ({ name: e.name, prefab: prefab?.name ?? '…' })),
    }), worldInput(['a', 'b'], ['Oak']))
    await f.actions.setPrefab(0, 0)
    expect(column(f, 'prefab')).toEqual(['Oak', '…'])
    await f.actions.setTitle('off')
    expect(column(f, 'prefab')).toEqual(['…', '…'])
    await f.actions.setTitle('on')
    expect(column(f, 'prefab')).toEqual(['Oak', '…'])
    expect(errors).toEqual([])
  })

  it('JN5 a plain reference whose target is removed: the step is refused by Crafter, nothing changes, no function runs, no batch', async () => {
    const runs = newRuns()
    const { f, errors } = build(({ data }: any) => ({
      fixtures: view(data.fixtures)
        .join('prefab', data.prefabs, e => { runs.key.push(e.name); return e.prefab })
        .map((e, { prefab }) => { runs.map.push(e.name); return { name: e.name, prefab: prefab?.name ?? '…' } }),
    }), worldInput(['a'], ['Oak']))
    await f.actions.addFixture('door', 0)
    expect(column(f, 'prefab', 'fixtures')).toEqual(['Oak'])
    expect(errors).toEqual([])
    const before = repOf(f)
    const batches = batchesOf(f.representationContainer)
    clear(runs)
    await expect(f.actions.removePrefab(0)).rejects.toMatchObject({ code: 'DANGLING_REFERENCE' })
    expect(errors).toEqual([])
    expect(f.model.prefabs.length).toBe(1)
    expect(repOf(f)).toEqual(before)
    expect(runs).toEqual({ key: [], map: [], where: [] })
    expect(batches).toHaveLength(0)
  })

  it('JN5 VW5 an action replaces the joined collection by an array: only the rows whose target changed, left or arrived are computed', async () => {
    const runs = newRuns()
    const tagKeys: string[] = []
    const { f, errors } = build(({ data }: any) => ({
      entities: view(data.entities)
        .join('prefab', data.prefabs, e => { runs.key.push(e.name); return e.prefab })
        .join('tagged', data.prefabs, e => { tagKeys.push(e.name); return e.tag })
        .map((e, { prefab, tagged }) => { runs.map.push(e.name); return { name: e.name, prefab: prefab?.name ?? tagged?.name ?? '…' } }),
    }), worldInput(['a', 'b', 'c', 'd']))
    await f.actions.addPrefab('p1', 'One')
    await f.actions.addPrefab('p2', 'Two')
    await f.actions.addPrefab('p3', 'Three')
    for (const i of [0, 1, 2]) await f.actions.setPrefab(i, i)
    await f.actions.setTag(3, 'p9')
    expect(column(f, 'prefab')).toEqual(['One', 'Two', 'Three', '…'])
    clear(runs)
    tagKeys.length = 0
    await f.actions.replacePrefabs([
      { $id: 'p1', name: 'One', archived: false },
      { $id: 'p2', name: 'Deux', archived: false },
      { $id: 'p9', name: 'Nine', archived: false },
    ])
    expect(errors).toEqual([])
    expect(column(f, 'prefab')).toEqual(['One', 'Deux', '…', 'Nine'])
    expect(sorted(runs.map)).toEqual(['b', 'c', 'd'])
    // only `c` changed itself: its reference was emptied
    expect(runs.key).toEqual(['c'])
    expect(tagKeys).toEqual(['c'])
  })

  it('DV24 after a restore and after a reset, with a join: one landing, the rows right, a row whose item is in both states the same object', async () => {
    const { f, errors } = build(named(newRuns()))
    await f.actions.addPrefab('p1', 'One')
    await f.actions.addPrefab('p2', 'Two')
    await f.actions.setPrefab(0, 0)
    await f.actions.setPrefab(1, 1)
    const start = wireOf(f)
    for (const jump of [() => f.restore(start), () => f.reset(start.data)]) {
      await f.actions.setPrefab(0, 1)
      expect(column(f, 'prefab')).toEqual(['Two', 'Two'])
      const before = rowsOf(f.representation.entities)
      const batches = batchesOf(f.representationContainer)
      jump()
      expect(column(f, 'prefab')).toEqual(['One', 'Two'])
      expect(batches).toHaveLength(1)
      expect(rowsOf(f.representation.entities).every((r, i) => r === before[i])).toBe(true)
    }
    expect(errors).toEqual([])
  })

  it('VW4 the key of a later run is never called: the key kept is that of the creation', async () => {
    let run = 0
    const calls: number[] = []
    const { f, errors } = build(({ data }: any) => {
      const mine = ++run
      return {
        title: data.title,
        entities: view(data.entities)
          .join('prefab', data.prefabs, e => { calls.push(mine); return mine === 1 ? e.prefab : null })
          .map((e, { prefab }) => ({ name: e.name, prefab: prefab?.name ?? '…' })),
      }
    }, worldInput(['a', 'b'], ['Oak']))
    calls.length = 0
    await f.actions.setPrefab(0, 0)
    expect(run).toBe(2)
    expect(calls).toEqual([1])
    expect(column(f, 'prefab')).toEqual(['Oak', '…'])
    expect(errors).toEqual([])
  })

  it('JN8 DV16 the id of a row is its place and the id of its main item: a join changes neither, nor the order of the rows', async () => {
    const { f, errors } = build(named(newRuns()), worldInput(['a', 'b', 'c'], ['Oak']))
    const expected = (): string[] => f.model.entities.toArray().map((e: any) => rowId('entities', f.idOf(e)))
    const ids = (): string[] => rowsOf(f.representation.entities).map(r => f.idOf(r))
    expect(ids()).toEqual(expected())
    const before = ids()
    await f.actions.setPrefab(1, 0)
    await f.actions.renamePrefab(0, 'Elm')
    expect(ids()).toEqual(before)
    expect(column(f, 'name')).toEqual(['a', 'b', 'c'])
    await f.actions.removePrefab(0)
    expect(ids()).toEqual(before)
    expect(errors).toEqual([])
  })
})

// ---- random steps ---------------------------------------------------------------------------------------------------

/** A fixed generator: a failure names its seed. */
function generator(seed: number): (n: number) => number {
  let s = seed
  return n => {
    // exact in a double: s < 2^31 and 48271 < 2^16
    s = (s * 48271) % 2147483647
    return Math.floor((s / 2147483647) * n)
  }
}

/** One step, as a list of arguments that both instances take. */
function draw(next: (n: number) => number, entities: number, prefabs: number): [string, ...unknown[]] {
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

describe('equivalence with plain arrays', () => {
  const found = ({ data }: any): any => ({
    title: data.title,
    entities: view(data.entities)
      .join('prefab', data.prefabs, e => e.prefab)
      .join('container', data.entities, e => e.inside)
      .map((e, { prefab, container }) => ({ name: e.name, prefab: prefab?.name ?? null, inside: container?.name ?? null })),
  })
  const written = ({ data }: any): any => ({
    title: data.title,
    entities: data.entities.toArray().map((e: any) => ({ name: e.name, prefab: e.prefab?.name ?? null, inside: e.inside?.name ?? null })),
  })

  it.each([1, 2, 3, 4, 5])('JN13 on random steps the list of entities with its prefab and its container equals a twin written with plain arrays, seed %i, the ids apart; one batch per chain at most', async seed => {
    const next = generator(seed)
    const views = build(found, worldInput(['a', 'b', 'c'], ['Oak', 'Ash']))
    const arrays = build(written, worldInput(['a', 'b', 'c'], ['Oak', 'Ash']))
    const batches = batchesOf(views.f.representationContainer)
    expect(noIds(repOf(views.f))).toEqual(noIds(repOf(arrays.f)))
    for (let step = 0; step < 120; step++) {
      const [name, ...args] = draw(next, views.f.model.entities.length, views.f.model.prefabs.length)
      const before = batches.length
      await views.f.actions[name](...args)
      await arrays.f.actions[name](...args)
      expect([step, name, noIds(repOf(views.f))]).toEqual([step, name, noIds(repOf(arrays.f))])
      expect(batches.length - before).toBeLessThanOrEqual(1)
    }
    expect(views.errors).toEqual([])
    expect(arrays.errors).toEqual([])
  })
})

// ---- the chain as a value -------------------------------------------------------------------------------------------

describe('the chain as a value (no instance)', () => {
  const main = [{}]
  const other = [{}]
  const key = (e: any): any => e.tag
  const base = (): any => view(main)

  it('VW1 VW3 a chain with joins is a frozen chain, isChain is true, its links are a frozen list of frozen { name, source, key }, the collection as it was given', () => {
    const second = (e: any): any => e.prefab
    const chain = base().join('a', other, key).join('b', main, second)
    expect(Object.isFrozen(chain)).toBe(true)
    expect(isChain(chain)).toBe(true)
    expect(Object.isFrozen(chain.links)).toBe(true)
    expect(chain.links).toHaveLength(2)
    expect(chain.links.every((l: unknown) => Object.isFrozen(l))).toBe(true)
    expect(chain.links.map((l: any) => l.name)).toEqual(['a', 'b'])
    expect(chain.links[0].source).toBe(other)
    expect(chain.links[1].source).toBe(main)
    expect(chain.links[0].key).toBe(key)
    expect(chain.links[1].key).toBe(second)
  })

  it('VW3 JN8 the names of the joins are in the shape, in order: the same joins give one shape; another name, another order, a join more give another; neither the key nor the collection is in it', () => {
    const shape = (...joins: string[]): string => joins.reduce((c: any, n) => c.join(n, other, key), base()).shape
    const one = shape('a', 'b')
    expect(typeof one).toBe('string')
    expect(base().join('a', main, () => null).join('b', main, (e: any) => e).shape).toBe(one)
    const all = [one, shape('a', 'c'), shape('b', 'a'), shape('a', 'b', 'c'), shape('a'), shape()]
    expect(new Set(all).size).toBe(all.length)
  })

  it('DV5 join answers a new chain and changes none; any number of joins', () => {
    const start = base()
    const one = start.join('a', other, key)
    const two = one.join('b', other, key)
    const three = two.join('c', other, key)
    expect(new Set([start, one, two, three]).size).toBe(4)
    expect((start.links ?? []).length).toBe(0)
    expect(one.links).toHaveLength(1)
    expect(two.links).toHaveLength(2)
    expect(three.links).toHaveLength(3)
  })

  it('JN9 join is a method of view and of the chain after with and after join; it is not one after a where or a map, and with is not one after a join', () => {
    const f = (): boolean => true
    for (const chain of [base(), base().with({}), base().join('a', other, key), base().with({}).join('a', other, key)]) {
      expect(typeof chain.join).toBe('function')
    }
    const joined = base().join('a', other, key)
    for (const chain of [base().where(f), base().map(f), base().with({}).where(f), joined.where(f), joined.map(f)]) {
      expect(chain.join).toBeUndefined()
    }
    expect(joined.with).toBeUndefined()
    expect(typeof joined.where).toBe('function')
    expect(typeof joined.map).toBe('function')
    expect(typeof joined.orderBy).toBe('function')
    expect(typeof joined.count).toBe('function')
  })

  it.each<[string, unknown]>([
    ['the empty text', ''], ['a space', 'a b'], ['a digit first', '1a'], ['a dash', 'a-b'], ['__proto__', '__proto__'],
    ['a number', 7], ['undefined', undefined],
  ])('JN9 VW15 the name of a join, %s: PROJECTION_BAD_CHAIN with its sentence', (_what, name) => {
    const start = base()
    expect(typeof start.join).toBe('function')
    expectError(thrown(() => start.join(name, other, key)), 'PROJECTION_BAD_CHAIN', Join.name)
  })

  it.each(['prefab', '_p', '$p', 'p2'])('JN9 VW15 the name of a join %s is accepted', name => {
    expect(() => base().join(name, other, key)).not.toThrow()
  })

  it('JN9 VW15 two joins under one name: PROJECTION_BAD_CHAIN with its sentence', () => {
    for (const chain of [base().join('a', other, key), base().join('a', other, key).join('b', other, key)]) {
      expectError(thrown(() => chain.join('a', main, key)), 'PROJECTION_BAD_CHAIN', Join.twice)
    }
  })

  it('JN9 VW15 a join named as a key of with: PROJECTION_BAD_CHAIN with its sentence; a key of with given as undefined is absent, its name is free (VW2)', () => {
    const start = base().with({ prefab: 1 })
    expect(typeof start.join).toBe('function')
    expectError(thrown(() => start.join('prefab', other, key)), 'PROJECTION_BAD_CHAIN', Join.withKey)
    expect(() => base().with({ prefab: undefined }).join('prefab', other, key)).not.toThrow()
  })

  it.each<[string, unknown]>([
    ['undefined', undefined], ['null', null], ['a text', 'prefab'], ['a number', 1], ['an object', {}],
  ])('JN9 VW15 a third argument that is %s: PROJECTION_BAD_CHAIN with its sentence', (_what, given) => {
    const start = base()
    expect(typeof start.join).toBe('function')
    expectError(thrown(() => start.join('prefab', other, given)), 'PROJECTION_BAD_CHAIN', Join.notFunction)
  })

  it('VW8 join does not judge its collection: a bad collection is a failure of the run, not a throw of join', () => {
    for (const collection of [[1, 2], null, undefined, new Set()]) {
      expect(() => base().join('prefab', collection, key)).not.toThrow()
      expect(Object.isFrozen(base().join('prefab', collection, key))).toBe(true)
    }
    const bad = shows(d => view(d.entities).join('prefab', [1, 2], key).map(e => ({ name: e.name })))
    expectError(thrown(() => build(bad)), 'PROJECTION_BAD_SOURCE', Join.source)
  })
})

// ---- the errors -----------------------------------------------------------------------------------------------------

describe('in an instance: the errors (VW11, VW15)', () => {
  // `pfxQ` and `shownQ` are in no sentence: a message that holds them was given them
  const joined = (data: any, collection: unknown, name = 'pfxQ'): Words =>
    view(data.entities).join(name, collection, e => e.prefab).map((e, joins) => ({ name: e.name, found: joins[name]?.name ?? null }))

  const sources: Array<[string, (data: any) => unknown]> = [
    ['null', () => null],
    ['undefined', () => undefined],
    ['a plain array', d => d.prefabs.toArray()],
    ['a Set', d => d.tags],
    ['a Map (in this version)', d => d.byKey],
    ['a collection of another instance', () => worldBase().create(worldInput(['a'], ['Oak'])).model.prefabs],
  ]

  it.each(sources)('JN9 VW8 VW15 the collection of a join is %s: create throws PROJECTION_BAD_SOURCE with the sentence of the join and the key of the view', (_what, source) => {
    const error = thrown(() => build(({ data }: any) => ({ title: data.title, shownQ: joined(data, source(data)) })))
    expectError(error, 'PROJECTION_BAD_SOURCE', Join.source)
    expect(error.message).toContain('shownQ')
    expect(error.message).toContain('pfxQ')
  })

  it('JN9 VW8 the collection of a join is one of the representation, in a later run: PROJECTION_BAD_SOURCE, nothing is shown', async () => {
    let f: any
    const built = build(({ data }: any) => ({
      title: data.title,
      plain: [{ name: 'p' }],
      shownQ: joined(data, data.title === 'bad' ? f.representation.plain : data.prefabs),
    }))
    f = built.f
    const before = repOf(f)
    await f.actions.setTitle('bad')
    expect(built.errors).toHaveLength(1)
    expectError(built.errors[0], 'PROJECTION_BAD_SOURCE', Join.source)
    expect(built.errors[0].message).toContain('shownQ')
    expect(built.errors[0].message).toContain('pfxQ')
    expect(repOf(f)).toEqual(before)
  })

  it('JN9 a collection of a join that becomes bad in a later run: nothing of the run is shown, the views are as they were', async () => {
    let dead: any
    const { f, errors } = build(({ data }: any) => {
      if (dead === undefined) dead = data.box.prefabs
      return { title: data.title, shown: joined(data, data.title === 'bad' ? dead : data.box.prefabs) }
    })
    const box = f.model.box
    await f.actions.replaceBox('box2')
    // the premise: the box was replaced, and the list kept from creation is no longer the one of the model
    expect(f.model.box !== box).toBe(true)
    expect(dead !== f.model.box.prefabs).toBe(true)
    expect(errors).toEqual([])
    const before = repOf(f)
    const rows = rowsOf(f.representation.shown)
    await f.actions.setTitle('bad')
    expect(errors).toHaveLength(1)
    expectError(errors[0], 'PROJECTION_BAD_SOURCE', Join.source)
    expect(repOf(f)).toEqual(before)
    expect(rowsOf(f.representation.shown).every((r, i) => r === rows[i])).toBe(true)
  })

  /** A key that gives a number for an entity tagged `num`. */
  const numbered = shows(d => view(d.entities)
    .join('prefab', d.prefabs, e => (e.tag === 'num' ? 7 : e.prefab))
    .map(e => ({ name: e.name })))

  it('JN9 LK2 a key that gives a number: PROJECTION_BAD_JOIN_KEY with its sentence, the message holds the key of the view; nothing of the step is shown; mended by the data, the next chain lands', async () => {
    const { f, errors } = build(numbered)
    const before = repOf(f)
    const batches = batchesOf(f.representationContainer)
    await f.actions.all({ type: 'setTitle', payload: 'after' }, { type: 'setTag', payload: [0, 'num'] })
    expect(errors).toHaveLength(1)
    expectError(errors[0], 'PROJECTION_BAD_JOIN_KEY', Join.key)
    expect(errors[0].message).toContain('shown')
    expect(errors[0].message).toContain('join[0]')
    expect(repOf(f)).toEqual(before)
    expect(batches).toHaveLength(0)
    await f.actions.setTag(0, '')
    expect(errors).toHaveLength(1)
    expect(f.representation.title).toBe('after')
    expect(batches).toHaveLength(1)
  })

  it('JN9 LK2 a key that gives a number at creation: create throws PROJECTION_BAD_JOIN_KEY', () => {
    const input = worldInput()
    input.entities[0].tag = 'num'
    const error = thrown(() => build(numbered, input))
    expectError(error, 'PROJECTION_BAD_JOIN_KEY', Join.key)
    expect(error.message).toContain('shown')
  })

  const boom = new Error('boom in a key')

  it('VW11 DV27 a key that throws: PROJECTION_FUNCTION_THREW with its sentence, the value thrown as its cause', async () => {
    const { f, errors } = build(shows(d => view(d.entities)
      .join('prefab', d.prefabs, e => { if (e.tag === 'boom') throw boom; return e.prefab })
      .map(e => ({ name: e.name }))))
    const before = repOf(f)
    await f.actions.setTag(0, 'boom')
    expect(errors).toHaveLength(1)
    expectError(errors[0], 'PROJECTION_FUNCTION_THREW', FaultSentence.PROJECTION_FUNCTION_THREW)
    expect(errors[0].cause).toBe(boom)
    expect(errors[0].message).toContain('shown')
    expect(errors[0].message).toContain('join[0]')
    expect(repOf(f)).toEqual(before)
  })

  it.each<[string, (data: any) => Words]>([
    ['join[1]', d => view(d.entities)
      .join('a', d.prefabs, e => e.prefab)
      .join('b', d.prefabs, () => { throw boom })
      .map(e => ({ name: e.name }))],
    ['map[2]', d => view(d.entities)
      .join('a', d.prefabs, e => e.prefab)
      .join('b', d.prefabs, e => e.prefab)
      .map(() => { throw boom })],
  ])('RP4 the word in a message is its position in the chain, a join counted: %s', (word, make) => {
    const error = thrown(() => build(shows(make)))
    expectError(error, 'PROJECTION_FUNCTION_THREW', FaultSentence.PROJECTION_FUNCTION_THREW)
    expect(error.message).toContain(word)
  })

  /** The same map at each run: it reads no joined object, so that the chain with no join can run it. */
  const chainOf = (data: any, later: boolean, other: (data: any) => Words): Words =>
    later ? other(data) : view(data.entities).join('prefab', data.prefabs, e => e.prefab).map(e => ({ name: e.name }))

  it.each<[string, (data: any) => Words]>([
    ['another name', d => view(d.entities).join('model', d.prefabs, e => e.prefab).map(e => ({ name: e.name }))],
    ['another collection', d => view(d.entities).join('prefab', d.box.prefabs, e => e.prefab).map(e => ({ name: e.name }))],
    ['no join any more', names],
  ])('VW15 JN8 a later run whose join has %s: PROJECTION_VIEWS_CHANGED with its sentence, nothing of the run is shown, and the next run that gives the same set lands', async (_what, other) => {
    const { f, errors } = build(({ data }: any) => ({ title: data.title, shown: chainOf(data, data.title === 'bad', other) }))
    const before = repOf(f)
    const batches = batchesOf(f.representationContainer)
    await f.actions.all({ type: 'setTitle', payload: 'bad' }, { type: 'renameEntity', payload: [0, 'z'] })
    expect(errors).toHaveLength(1)
    expectError(errors[0], 'PROJECTION_VIEWS_CHANGED', Sentence.changed)
    expect(repOf(f)).toEqual(before)
    expect(batches).toHaveLength(0)
    await f.actions.setTitle('after')
    expect(errors).toHaveLength(1)
    expect(f.representation.title).toBe('after')
    expect(column(f, 'name', 'shown')).toEqual(['z', 'b'])
    expect(batches).toHaveLength(1)
  })

  it.todo('JN8 a join renamed, or pointed at another collection, is another view, built once (V1d)')
})
