/**
 * Time travel and the views, lot 2: a join across a fork (spec/TIME-TRAVEL-VIEWS.md, TV16, TV18, TV19; tests TV-T50 and
 * TV-T51). Written before any code of lot 2: red while `fork()` is missing.
 */
import { found, named, noIds, written, yard } from './history-view-rig'
import type { Timed } from './history-view-rig'
import { is } from './r5-rig'
import { batchesOf, quiet, repOf, rowsOf } from './view-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

interface Keyed { key: string[]; map: string[] }
const newKeyed = (): Keyed => ({ key: [], map: [] })
const clear = (runs: Keyed): void => { runs.key.length = 0; runs.map.length = 0 }

/** The column `prefab` of `a` after step k; that of `b` is '…' throughout. */
const c = ['…', '…', 'One', 'Uno', '…', '…', 'Back']
const column = (f: any): unknown[] => rowsOf(f.representation.entities).map(r => r.prefab)

/** `a` and `b`, then the first `n` of the six steps of history-view-join.test.ts. */
async function steps(n: number, runs: Keyed): Promise<Timed> {
  const t = yard(named(runs))
  const { f } = t
  const acts: Array<() => Promise<void>> = [
    () => f.actions.addPrefab('p1', 'One'),
    () => f.actions.setPrefab(0, 0),
    () => f.actions.renamePrefab(0, 'Uno'),
    () => f.actions.removePrefab(0),
    () => f.actions.addPrefab('p1', 'Back'),
    () => f.actions.setPrefab(0, 0),
  ]
  for (const act of acts.slice(0, n)) await act()
  return t
}

it('TV-T50 [TV16, TV18; JN5] a fork with a join: no function runs, the rows the same objects; the next step runs them as on a twin', async () => {
  const twinRuns = newKeyed()
  const twin = await steps(3, twinRuns)
  clear(twinRuns)
  await twin.f.actions.renamePrefab(0, 'Eins')

  const runs = newKeyed()
  const { f, errors } = await steps(6, runs)
  f.rewindTo(3)
  expect(column(f)).toEqual(['Uno', '…'])
  const rows = rowsOf(f.representation.entities)
  const shown = batchesOf(f.representationContainer)
  clear(runs)

  f.fork()
  expect(column(f)).toEqual([c[3], '…'])
  rowsOf(f.representation.entities).forEach((row, i) => is(row, rows[i]))
  expect(runs).toEqual({ key: [], map: [] })
  expect(shown).toHaveLength(0)
  expect(errors).toEqual([])

  clear(runs)
  await f.actions.renamePrefab(0, 'Eins')
  expect(column(f)).toEqual(['Eins', '…'])
  // the premise: the step ran something
  expect(twinRuns.map.length).toBeGreaterThan(0)
  expect(runs.key).toEqual(twinRuns.key)
  expect(runs.map).toEqual(twinRuns.map)
  expect(errors).toEqual([])
  expect(twin.errors).toEqual([])
})

it('TV-T51 [TV19; JN16, EP19] a join finds a target whose id carries the epoch', async () => {
  const views = yard(found)
  const twin = yard(written)
  const f = views.f
  await f.actions.addEntity('x')
  const idX = f.idOf(f.model.entities.at(2))
  await f.actions.setInside(0, 2)
  f.rewindTo(0)
  f.fork()
  await f.actions.addEntity('y')
  await f.actions.setInside(0, 2)
  await twin.f.actions.addEntity('y')
  await twin.f.actions.setInside(0, 2)

  expect(f.idOf(f.model.entities.at(2))).not.toBe(idX)
  expect(noIds(repOf(f))).toEqual(noIds(repOf(twin.f)))
  expect(rowsOf(f.representation.entities)[0].inside).toBe('y')

  const calls: Array<(g: any) => void> = [g => g.rewindTo(1), g => g.rewindTo(0), g => g.fastForward()]
  for (const call of calls) {
    call(f)
    call(twin.f)
    expect([f.stepId, noIds(repOf(f))]).toEqual([twin.f.stepId, noIds(repOf(twin.f))])
  }
  expect(views.errors).toEqual([])
  expect(twin.errors).toEqual([])
})
