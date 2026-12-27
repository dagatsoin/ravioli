/**
 * Time travel and the views: a join shows the state visited (spec/TIME-TRAVEL-VIEWS.md, TV1 to TV4; tests TV-T13 to
 * TV-T16). The contract expects them green with no change of `src`: a red one is a finding.
 */
import { go, idsOf, named, yard } from './history-view-rig'
import type { Timed } from './history-view-rig'
import { is } from './r5-rig'
import { batchesOf, onRep, quiet, rowsOf } from './view-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

interface Keyed { key: string[]; map: string[] }
const newKeyed = (): Keyed => ({ key: [], map: [] })
const clear = (runs: Keyed): void => { runs.key.length = 0; runs.map.length = 0 }

/** The column `prefab` of `a` after step k; that of `b` is '…' throughout. */
const c = ['…', '…', 'One', 'Uno', '…', '…', 'Back']
const column = (f: any): unknown[] => rowsOf(f.representation.entities).map(r => r.prefab)

const acts = (f: any): Array<() => Promise<void>> => [
  () => f.actions.addPrefab('p1', 'One'),
  () => f.actions.setPrefab(0, 0),
  () => f.actions.renamePrefab(0, 'Uno'),
  () => f.actions.removePrefab(0),
  () => f.actions.addPrefab('p1', 'Back'),
  () => f.actions.setPrefab(0, 0),
]

/** `a` and `b`, then the first `n` of the six steps. */
async function steps(n = 6, runs: Keyed = newKeyed()): Promise<Timed> {
  const t = yard(named(runs))
  for (const act of acts(t.f).slice(0, n)) await act()
  return t
}

describe('a join at the steps visited', () => {
  it('TV-T13 [TV1, TV3; JN4, JN5] each step visited, back and forward: the column is that of the step, a batch only when it differs', async () => {
    const t = yard(named(newKeyed()))
    const { f, errors } = t
    expect(column(f)).toEqual([c[0], '…'])
    let k = 0
    for (const act of acts(f)) {
      await act()
      k++
      expect([k, column(f)]).toEqual([k, [c[k], '…']])
    }
    const batches = batchesOf(f.representationContainer)
    for (const step of [5, 4, 3, 2, 1, 0, 1, 2, 3, 4, 5, 6]) {
      const from = f.stepId
      const before = batches.length
      go(f, step)
      expect([from, step, column(f)]).toEqual([from, step, [c[step], '…']])
      expect([from, step, batches.length - before]).toEqual([from, step, c[step] === c[from] ? 0 : 1])
    }
    expect(errors).toEqual([])
  })

  it('TV-T14 [TV1, TV3; AP8] a target removed and added again under its id, crossed in one call: two batches of the model or more, one of the representation', async () => {
    const { f, errors } = await steps()
    const model = batchesOf(f.container)
    const shown = batchesOf(f.representationContainer)
    const calls: Array<[() => void, string]> = [
      [() => f.rewindTo(3), 'Uno'],
      [() => f.fastForward(), 'Back'],
      [() => f.rewindTo(3), 'Uno'],
    ]
    for (const [call, shownName] of calls) {
      const before = model.length
      const lands = shown.length
      call()
      expect(column(f)).toEqual([shownName, '…'])
      expect(model.length - before).toBeGreaterThanOrEqual(2)
      expect(shown.length - lands).toBe(1)
    }
    expect(errors).toEqual([])
  })

  it('TV-T15 [TV4; JN8] the ids of the rows are the same at every step visited; the row of `b` is one object, its reader ran once', async () => {
    const { f, errors } = await steps()
    const ids = idsOf(f, 'entities')
    const b = rowsOf(f.representation.entities)[1]
    const reader = onRep(f, () => { void b.name; void b.prefab })
    const same = (): void => {
      expect([f.stepId, idsOf(f, 'entities')]).toEqual([f.stepId, ids])
      is(rowsOf(f.representation.entities)[1], b)
    }
    for (const step of [5, 4, 3, 2, 1, 0, 1, 2, 3, 4, 5, 6, 3, 6, 0, 6]) {
      go(f, step)
      same()
    }
    expect(reader.runs()).toBe(1)
    expect(errors).toEqual([])
  })

  it('TV-T16 [TV2; JN5] coming back to a step runs the functions of the join as the step did on a twin', async () => {
    const twinRuns = newKeyed()
    const twin = await steps(2, twinRuns)
    clear(twinRuns)
    await acts(twin.f)[2]()

    const runs = newKeyed()
    const { f, errors } = await steps(3, runs)
    f.rewindTo(2)
    clear(runs)
    f.fastForward()
    // the premise: the step ran something
    expect(twinRuns.map.length).toBeGreaterThan(0)
    expect(runs.key).toEqual(twinRuns.key)
    expect(runs.map).toEqual(twinRuns.map)
    expect(errors).toEqual([])
    expect(twin.errors).toEqual([])
  })
})
