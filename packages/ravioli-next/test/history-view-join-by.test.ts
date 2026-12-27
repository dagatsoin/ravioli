/**
 * Time travel and a join with a `by` (spec/VIEWS-JOIN.md, JK11, JK14; TIME-TRAVEL-VIEWS.md, TV1 to TV3). The world is
 * that of case 1 of `view-join-by.test.ts`, with a history, made as `yard` is.
 */
import { frozen, list, model, str } from '@warfog/crafter'
import { createContainer } from '../src'
import { go } from './history-view-rig'
import { batchesOf, quiet, rowsOf, view } from './view-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const Card = model('Card', { _id: str, doc: frozen<any>({}) })
const World = model('World', { title: str, entities: list(Card), prefabs: list(Card) })

type ListName = 'entities' | 'prefabs'
const worldBase = (): any =>
  (createContainer(World) as any)
    .addAcceptor('pushCard', { mutator: (m: any, [l, _id, doc]: [ListName, string, any]) => { m[l].push({ _id, doc }) } })
    .addAcceptor('setDoc', { mutator: (m: any, [l, i, doc]: [ListName, number, any]) => { m[l].at(i).doc = doc } })
    .addAcceptor('setId', { mutator: (m: any, [l, i, _id]: [ListName, number, string]) => { m[l].at(i)._id = _id } })
    .addAcceptor('removeCard', { mutator: (m: any, [l, i]: [ListName, number]) => { m[l].splice(i, 1) } })
    .addActions({
      pushCard: (l: ListName, _id: string, doc: any) => [{ type: 'pushCard', payload: [l, _id, doc] }],
      setDoc: (l: ListName, i: number, doc: any) => [{ type: 'setDoc', payload: [l, i, doc] }],
      setId: (l: ListName, i: number, _id: string) => [{ type: 'setId', payload: [l, i, _id] }],
      removeCard: (l: ListName, i: number) => [{ type: 'removeCard', payload: [l, i] }],
    })

interface Runs { key: string[]; by: string[]; map: string[] }
const newRuns = (): Runs => ({ key: [], by: [], map: [] })
const clear = (runs: Runs): void => { runs.key.length = 0; runs.by.length = 0; runs.map.length = 0 }

const shown = (runs: Runs) => ({ data }: any): any => ({
  title: data.title,
  entities: (view(data.entities) as any)
    .join('prefab', data.prefabs,
      (e: any) => { runs.key.push(e.doc.nom); return e.doc.prefab },
      (p: any) => { runs.by.push(p.doc.nom); return p._id })
    .map((e: any, { prefab }: any) => { runs.map.push(e.doc.nom); return { nom: e.doc.nom, prefab: prefab?.doc.nom ?? 'prefab introuvable' } }),
})

function timed(runs: Runs = newRuns()): { f: any; errors: any[] } {
  const errors: any[] = []
  const input = { title: 'World', entities: [{ _id: 'a', doc: { nom: 'A' } }, { _id: 'b', doc: { nom: 'B' } }], prefabs: [] }
  const f = worldBase().setRepresentation(shown(runs)).create(input, {
    journal: () => {}, onError: (e: unknown) => { errors.push(e) }, history: true,
  })
  return { f, errors }
}

const acts = (f: any): Array<() => Promise<void>> => [
  () => f.actions.pushCard('prefabs', 'p1', { nom: 'One' }),
  () => f.actions.setDoc('entities', 0, { nom: 'A', prefab: 'p1' }),
  () => f.actions.setDoc('prefabs', 0, { nom: 'Uno' }),
  () => f.actions.setId('prefabs', 0, 'p2'),
  () => f.actions.removeCard('prefabs', 0),
  () => f.actions.pushCard('prefabs', 'p1', { nom: 'Back' }),
]

/** The column `prefab` of `a` after step k; that of `b` is the same throughout. */
const none = 'prefab introuvable'
const c = [none, none, 'One', 'Uno', none, none, 'Back']
const column = (f: any): unknown[] => rowsOf(f.representation.entities).map(r => r.prefab)

it('JK11 TV1 TV3 each step visited: the column is that of the step, a batch only when it differs', async () => {
  const { f, errors } = timed()
  expect(column(f)).toEqual([c[0], none])
  let k = 0
  for (const act of acts(f)) {
    await act()
    k++
    expect([k, column(f)]).toEqual([k, [c[k], none]])
  }
  const batches = batchesOf(f.representationContainer)
  for (const step of [5, 4, 3, 2, 1, 0, 1, 2, 3, 4, 5, 6]) {
    const from = f.stepId
    const before = batches.length
    go(f, step)
    expect([from, step, column(f)]).toEqual([from, step, [c[step], none]])
    expect([from, step, batches.length - before]).toEqual([from, step, c[step] === c[from] ? 0 : 1])
  }
  expect(errors).toEqual([])
})

it('JK11 TV2 a visit is followed by its changes: coming back to the step that sets the _id runs key, by and map as on a twin', async () => {
  const twinRuns = newRuns()
  const twin = timed(twinRuns)
  for (const act of acts(twin.f).slice(0, 3)) await act()
  clear(twinRuns)
  await acts(twin.f)[3]()

  const runs = newRuns()
  const { f, errors } = timed(runs)
  for (const act of acts(f).slice(0, 4)) await act()
  f.rewindTo(3)
  clear(runs)
  f.fastForward()
  // the premise: the step ran something
  expect(twinRuns.by.length).toBeGreaterThan(0)
  expect(runs.key).toEqual(twinRuns.key)
  expect(runs.by).toEqual(twinRuns.by)
  expect(runs.map).toEqual(twinRuns.map)
  expect(errors).toEqual([])
  expect(twin.errors).toEqual([])
})
