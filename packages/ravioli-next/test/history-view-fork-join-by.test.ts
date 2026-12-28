/**
 * Time travel, lot 2, and a join with a `by`: across a `fork()`, a `go` and a `restore` (spec/TIME-TRAVEL-VIEWS.md, TV16,
 * TV18; spec/VIEWS-JOIN.md, JK1 to JK6, JK12). The world is that of `history-view-join-by.test.ts`; the view has two joins
 * with a `by`, one of them on the main list itself, and beside them one join of three arguments, found by `$id`. After every
 * move the rows equal a plain array transformation of the model as it stands: same ids, same order, same fields.
 */
import { frozen, idOf, list, model, str } from '@warfog/crafter'
import { createContainer } from '../src'
import { generator, go, idsOf } from './history-view-rig'
import { batchesOf, quiet, rowId, rowsOf, view, wireOf } from './view-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const Card = model('Card', { _id: str, doc: frozen<any>({}) })
const World = model('World', { title: str, entities: list(Card), prefabs: list(Card) })

type ListName = 'entities' | 'prefabs'
const worldBase = (): any =>
  (createContainer(World) as any)
    .addAcceptor('pushCard', { mutator: (m: any, [l, _id, doc]: [ListName, string, any]) => { m[l].push({ _id, doc }) } })
    .addAcceptor('patch', { mutator: (m: any, [l, i, fields]: [ListName, number, any]) => { m[l].at(i).doc = { ...m[l].at(i).doc, ...fields } } })
    .addAcceptor('point', { mutator: (m: any, [i, j]: [number, number]) => { m.entities.at(i).doc = { ...m.entities.at(i).doc, near: idOf(m.prefabs.at(j)) } } })
    .addAcceptor('setId', { mutator: (m: any, [l, i, _id]: [ListName, number, string]) => { m[l].at(i)._id = _id } })
    .addAcceptor('removeCard', { mutator: (m: any, [l, i]: [ListName, number]) => { m[l].splice(i, 1) } })
    .addAcceptor('reverse', { mutator: (m: any, l: ListName) => { m[l].reverse() } })
    .addActions({
      pushCard: (l: ListName, _id: string, doc: any) => [{ type: 'pushCard', payload: [l, _id, doc] }],
      patch: (l: ListName, i: number, fields: any) => [{ type: 'patch', payload: [l, i, fields] }],
      point: (i: number, j: number) => [{ type: 'point', payload: [i, j] }],
      setId: (l: ListName, i: number, _id: string) => [{ type: 'setId', payload: [l, i, _id] }],
      removeCard: (l: ListName, i: number) => [{ type: 'removeCard', payload: [l, i] }],
      reverse: (l: ListName) => [{ type: 'reverse', payload: l }],
    })

const NONE = 'introuvable'
/** The `by` of both joins: a hidden card has no key (JK4). */
const keyOf = (card: any): string | null => (card.doc.cache ? null : card._id)

/** `runs` takes a line for each call of a function of the view. */
const shown = (runs: string[]) => ({ data }: any): any => ({
  title: data.title,
  entities: (view(data.entities) as any)
    .join('prefab', data.prefabs,
      (e: any) => { runs.push('key'); return e.doc.prefab },
      (p: any) => { runs.push('by'); return keyOf(p) })
    .join('near', data.prefabs, (e: any) => { runs.push('id key'); return e.doc.near })
    .join('twin', data.entities,
      (e: any) => { runs.push('twin key'); return e.doc.prefab },
      (o: any) => { runs.push('twin by'); return keyOf(o) })
    .map((e: any, { prefab, near, twin }: any) => {
      runs.push('map')
      return { nom: e.doc.nom, prefab: prefab?.doc.nom ?? NONE, near: near?.doc.nom ?? NONE, twin: twin?.doc.nom ?? NONE }
    }),
})

/** The same rows, written with plain arrays from the model. */
const plain = (f: any): any[] => {
  const entities: any[] = f.model.entities.toArray()
  const prefabs: any[] = f.model.prefabs.toArray()
  const found = (cards: any[], key: unknown): string =>
    (typeof key === 'string' ? cards.find(c => keyOf(c) === key)?.doc.nom : undefined) ?? NONE
  return entities.map(e => ({
    nom: e.doc.nom,
    prefab: found(prefabs, e.doc.prefab),
    near: prefabs.find(p => f.idOf(p) === e.doc.near)?.doc.nom ?? NONE,
    twin: found(entities, e.doc.prefab),
  }))
}

const rows = (f: any): any[] =>
  rowsOf(f.representation.entities).map(r => ({ nom: r.nom, prefab: r.prefab, near: r.near, twin: r.twin }))

interface World2 { f: any; errors: any[]; runs: string[] }

function timed(): World2 {
  const errors: any[] = []
  const runs: string[] = []
  const input = {
    title: 'World',
    // one `_id` in the two lists (JK6)
    entities: [{ _id: 'p1', doc: { nom: 'A', prefab: 'p1' } }, { _id: 'b', doc: { nom: 'B', prefab: 'p2' } }],
    prefabs: [{ _id: 'p1', doc: { nom: 'One' } }, { _id: 'p2', doc: { nom: 'Two' } }],
  }
  const f = worldBase().setRepresentation(shown(runs)).create(input, {
    journal: () => {}, onError: (e: unknown) => { errors.push(e) }, history: 32,
  })
  return { f, errors, runs }
}

/** The view is the plain one of the state: fields, ids and order. */
const same = (w: World2, where: string): void => {
  const { f } = w
  expect([where, rows(f)]).toEqual([where, plain(f)])
  expect([where, idsOf(f, 'entities')]).toEqual([where, f.model.entities.toArray().map((e: any) => rowId('entities', f.idOf(e)))])
  expect([where, w.errors]).toEqual([where, []])
}

/** A `fork()`: the view shows the state forked on, each row the same object, no function runs, no batch leaves (TV16). */
const fork = (w: World2, where: string): void => {
  const { f, runs } = w
  const held = rowsOf(f.representation.entities)
  const before = plain(f)
  const batches = batchesOf(f.representationContainer)
  const representation = f.representation
  runs.length = 0
  const epoch = f.epoch
  f.fork()
  expect([where, f.epoch, f.detached]).toEqual([where, epoch + 1, false])
  same(w, where)
  expect([where, rows(f)]).toEqual([where, before])
  const after = rowsOf(f.representation.entities)
  expect([where, after.length]).toEqual([where, held.length])
  after.forEach((row, i) => { expect(row).toBe(held[i]) })
  expect(f.representation).toBe(representation)
  expect([where, runs, batches.length]).toEqual([where, [], 0])
}

/** Steps that move the key of a record, the key of a row, the first of two records with one key and the record with none. */
const acts = (f: any): Array<() => Promise<void>> => [
  () => f.actions.point(0, 1),
  () => f.actions.setId('prefabs', 0, 'p3'), // the key of a joined record (JK5): A finds no prefab
  () => f.actions.patch('entities', 0, { prefab: 'p3' }), // the key of a row: A finds One again, and no twin
  () => f.actions.setId('prefabs', 1, 'p3'), // two records with one key: the first of the list (JK3)
  () => f.actions.reverse('prefabs'), // the other one is first
  () => f.actions.patch('prefabs', 0, { cache: true }), // a record with no key (JK4)
]

/** Makes the steps; `states[k]` is what the view shows at step k. */
async function walked(): Promise<{ w: World2; states: any[] }> {
  const w = timed()
  same(w, 'at creation')
  const states = [rows(w.f)]
  for (const act of acts(w.f)) {
    await act()
    same(w, `step ${states.length}`)
    states.push(rows(w.f))
  }
  return { w, states }
}

/** Every step of the path, down and up again: the view is that of the step, as it was recorded. */
const walk = (w: World2, states: any[], where: string): void => {
  const tip = states.length - 1
  const steps = states.map((_, k) => k)
  for (const step of [...steps.slice().reverse(), ...steps]) {
    go(w.f, step)
    same(w, `${where}: step ${step}`)
    expect([where, step, rows(w.f)]).toEqual([where, step, states[step]])
  }
  expect(w.f.stepId).toBe(tip)
}

/** After a fork: one step on the `by` field of a record, one on the key of a row. */
async function goOn(w: World2, states: any[]): Promise<void> {
  for (const act of [
    () => w.f.actions.setId('prefabs', 0, 'p4'),
    () => w.f.actions.patch('entities', 1, { prefab: 'p4' }),
  ]) {
    await act()
    same(w, `new epoch, step ${w.f.stepId}`)
    states[w.f.stepId] = rows(w.f)
  }
}

it('TV16 TV18 JK1 JK4 JK5 JK6 a fork from the past: the rows of the state forked on, the same objects; the new epoch is followed', async () => {
  const { w, states } = await walked()
  // the premise: the steps change what is shown
  expect(states[2]).not.toEqual(states[1])
  expect(states[3]).not.toEqual(states[2])
  w.f.rewindTo(3)
  expect(rows(w.f)).toEqual(states[3])
  fork(w, 'fork at 3')
  states.length = 4
  await goOn(w, states)
  walk(w, states, 'after the fork from the past')
})

it('TV16 TV18 JK3 JK4 JK5 a fork at the tip, twice, two records with one key and one with none: nothing moves; the next steps are followed', async () => {
  const { w, states } = await walked()
  fork(w, 'first fork at the tip')
  fork(w, 'second fork at the tip')
  await goOn(w, states)
  walk(w, states, 'after the forks at the tip')
})

it('TV18 JK2 JK3 JK5 a go across the fork step, both ways and in one call: each step shows its own view', async () => {
  const { w, states } = await walked()
  w.f.rewindTo(2)
  fork(w, 'fork at 2')
  states.length = 3
  await goOn(w, states)
  for (const step of [0, 4, 1, 3, 2, 4]) {
    go(w.f, step)
    same(w, `go to ${step}`)
    expect([step, rows(w.f)]).toEqual([step, states[step]])
  }
  walk(w, states, 'across the fork step')
})

it('TV16 TV18 JK3 JK5 a restore of an earlier state, then steps, a go and a fork: the view is that of the state each time', async () => {
  const w = timed()
  const { f } = w
  await acts(f)[0]()
  await acts(f)[1]()
  const saved = wireOf(f)
  const savedRows = rows(f)
  for (const act of acts(f).slice(2)) await act()
  expect(rows(f)).not.toEqual(savedRows)

  f.restore(saved)
  expect([f.epoch, f.stepId]).toEqual([1, 0])
  same(w, 'restore')
  expect(rows(f)).toEqual(savedRows)
  const states = [savedRows]
  await goOn(w, states)
  walk(w, states, 'after the restore')
  f.rewindTo(1)
  fork(w, 'fork after the restore')
  states.length = 2
  await goOn(w, states)
  walk(w, states, 'after the fork that follows the restore')
})

// ---- a walk drawn, as TV-T55 ------------------------------------------------------------------------------------------

const KEYS = ['p1', 'p2', 'p3', '']

/** One step, drawn from the model as it stands. */
function drawn(next: (n: number) => number, f: any): [string, ...unknown[]] {
  const l: ListName = next(2) === 0 ? 'entities' : 'prefabs'
  const size = f.model[l].length
  const entities = f.model.entities.length
  const prefabs = f.model.prefabs.length
  const key = KEYS[next(KEYS.length)]
  const kind = next(8)
  if (size === 0 || (kind === 0 && size < 5)) return ['pushCard', l, key, { nom: 'n' + next(100), prefab: KEYS[next(KEYS.length)] }]
  const i = next(size)
  switch (kind) {
    case 1: return ['removeCard', l, i]
    case 2: return ['setId', l, i, key]
    case 3: return ['patch', l, i, { cache: next(2) === 0 }]
    case 4: return ['patch', l, i, { nom: 'r' + next(100) }]
    case 5: return ['reverse', l]
    case 6: return entities > 0 && prefabs > 0 ? ['point', next(entities), next(prefabs)] : ['reverse', l]
    default: return entities > 0 ? ['patch', 'entities', next(entities), { prefab: key }] : ['reverse', l]
  }
}

const seen = { pastForks: 0, tipForks: 0, forksCrossed: 0, restores: 0 }

it.each([1, 2, 3, 4, 5])('TV16 TV18 JK1 JK3 JK4 JK5 JK6 JK12 seed %i: steps, goes, forks and restores, the view equals the plain arrays', async seed => {
  const w = timed()
  const { f } = w
  const next = generator(seed)
  let saved = wireOf(f)
  let forkSteps: number[] = []
  for (let move = 1; move <= 300; move++) {
    const where = `seed ${seed}, move ${move}`
    // of 30: one restore (when attached), three forks, thirteen steps, thirteen goes
    const kind = next(30)
    if (kind === 0 && !f.detached) {
      f.restore(saved)
      saved = wireOf(f)
      forkSteps = []
      seen.restores++
      same(w, `${where}: restore`)
    } else if (kind >= 1 && kind <= 3) {
      if (f.detached) seen.pastForks++
      else seen.tipForks++
      fork(w, `${where}: fork() at ${f.stepId}`)
      forkSteps = forkSteps.filter(k => k < f.stepId).concat(f.stepId)
    } else if (kind <= 16 && !f.detached) {
      const [name, ...args] = drawn(next, f)
      await f.actions[name](...args)
      same(w, `${where}: ${name}(${JSON.stringify(args)})`)
      if (next(10) === 0) saved = wireOf(f)
    } else {
      const { oldest, tip } = f.history
      const from = f.stepId
      const to = oldest + next(tip - oldest + 1)
      go(f, to)
      same(w, `${where}: go from ${from} to ${to}`)
      if (forkSteps.some(k => Math.min(from, to) <= k && k < Math.max(from, to))) seen.forksCrossed++
    }
  }
})

it('TV16 TV18 coverage over seeds 1-5: a fork from the past, one at the tip, a go across a fork step, a restore', () => {
  expect(seen.pastForks).toBeGreaterThan(0)
  expect(seen.tipForks).toBeGreaterThan(0)
  expect(seen.forksCrossed).toBeGreaterThan(0)
  expect(seen.restores).toBeGreaterThan(0)
})
