/**
 * Time travel and the views, lot 3: the stamp feeds nothing (spec/TIME-TRAVEL-VIEWS.md, "Lot 3: the stamp", TV25 to TV28; tests
 * TV-T59 to TV-T63). Written before any code of lot 3: TV-T59 and TV-T61 are red, and the path sentence of TV-T62; TV-T60, the
 * rest of TV-T62 and TV-T63 are green before and after. White box in TV-T60: the dates, which nothing public reads, are spied on.
 */
import { named, noIds, timed, yard } from './history-view-rig'
import { isModelPath, onlyStamp, stampIn } from './history-rig'
import { is } from './r5-rig'
import { batchesOf, clear, newRuns, onRep, quiet, repOf, rowsOf, standard, textsOf } from './view-rig'

const mockDates: unknown[] = []

jest.mock('@warfog/projections/owner', () => {
  const actual = jest.requireActual('@warfog/projections/owner')
  return {
    ...actual,
    attachContainer: (...args: unknown[]) => {
      const feed = actual.attachContainer(...args)
      const flush = feed.flush
      feed.flush = (date: unknown) => { mockDates.push(date); return flush(date) }
      return feed
    },
  }
})

beforeEach(() => { quiet(); mockDates.length = 0 })
afterEach(() => { jest.restoreAllMocks() })

const last = (list: any[]): any => list[list.length - 1]

/** The five steps of history-views.test.ts. */
const FIVE: Array<(f: any) => Promise<void>> = [
  f => f.actions.setText(1, 'B'),
  f => f.actions.toggle(0),
  f => f.actions.setDue(2, 0),
  f => f.actions.addTodo('d', 2),
  f => f.actions.removeTodo(1),
]

const sameRows = (f: any, rows: any[]): void => {
  const now = rowsOf(f.representation.open)
  expect(now).toHaveLength(rows.length)
  expect(now.every((r, i) => r === rows[i])).toBe(true)
}

describe('the stamp and the views', () => {
  it('TV-T59 [TV25, TV26] a step is followed by its changes, with the stamp in its batch', async () => {
    const runs = newRuns()
    const { f, errors } = timed(standard(runs))
    const r: any[] = [noIds(repOf(f))]
    for (const act of FIVE) {
      await act(f)
      r.push(noIds(repOf(f)))
    }
    const shown = batchesOf(f.representationContainer)
    const kept = batchesOf(f.container)
    clear(runs)

    await f.actions.setText(1, 'Z')
    expect(runs).toEqual({ where: ['Z'], map: ['Z'], count: ['Z'] })
    expect(shown).toHaveLength(1)
    const batch = last(kept)
    stampIn(batch)
    for (const p of batch.patches) {
      if (p.path !== '/stamp') expect([p.path, isModelPath(p.path)]).toEqual([p.path, true])
    }
    expect(errors).toEqual([])

    f.rewindTo(2)
    expect(noIds(repOf(f))).toEqual(r[2])
    f.fastForward()
    expect(textsOf(f.representation.open)).toContain('Z')
  })

  it.each<[string, boolean]>([['on', true], ['off', false]])(
    'TV-T60 [TV27; TL24] [Daniel-1] history %s: a proposal that changes nothing of the model runs nothing (a pin)',
    async (_name, history) => {
      const runs = newRuns()
      const inner = standard(runs)
      let transformed = 0
      const { f, errors, journal } = timed((args: any) => { transformed++; return inner(args) }, { history })
      // the premise: the spy sees the flush of the creation
      expect(mockDates.length).toBeGreaterThan(0)
      const rows = rowsOf(f.representation.open)
      const rep = f.representation
      const reader = onRep(f, () => {
        void f.representation.title; void textsOf(f.representation.open); void f.representation.openCount
      })
      const kept = batchesOf(f.container)
      const shown = batchesOf(f.representationContainer)
      const step = f.stepId
      const ran = transformed
      mockDates.length = 0
      clear(runs)

      await f.actions.setTitle(f.model.title)
      expect(last(journal).status).toBe('unchanged')
      expect(f.stepId).toBe(step)
      expect(kept).toHaveLength(0)
      expect(shown).toHaveLength(0)
      expect(transformed).toBe(ran)
      expect(runs).toEqual({ where: [], map: [], count: [] })
      expect(reader.runs()).toBe(1)
      sameRows(f, rows)
      is(f.representation, rep)
      expect(mockDates).toEqual([])
      expect(errors).toEqual([])
    },
  )

  it('TV-T61 [TV26; TL28] a visit that changes the stamp alone: one batch of the model\'s container, nothing of the views', async () => {
    const runs = newRuns()
    const { f, errors } = timed(standard(runs))
    const title = f.model.title
    await f.actions.setTitle('x')
    await f.actions.setTitle(title)
    const rows = rowsOf(f.representation.open)
    const model = batchesOf(f.container)
    const shown = batchesOf(f.representationContainer)
    clear(runs)

    const visit = (call: () => void, count: number, detached: boolean): void => {
      call()
      expect(model).toHaveLength(count)
      onlyStamp(last(model))
      expect(shown).toHaveLength(0)
      expect(runs).toEqual({ where: [], map: [], count: [] })
      sameRows(f, rows)
      expect(f.detached).toBe(detached)
    }
    visit(() => f.rewindTo(f.stepId - 2), 1, true)
    visit(() => f.fastForward(), 2, false)
    expect(errors).toEqual([])
  })

  /** Eight calls, none that changes nothing. */
  const EIGHT: Array<(f: any) => Promise<void>> = [
    f => f.actions.setText(1, 'B'),
    f => f.actions.toggle(0),
    f => f.actions.addTodo('d', 2),
    f => f.actions.setTitle('t'),
    f => f.actions.removeTodo(1),
    f => f.actions.setDue(0, 7),
    f => f.actions.reverse(),
    f => f.actions.movePlayer(10, 0),
  ]
  /** The six steps of history-view-join.test.ts. */
  const SIX_JOIN: Array<(f: any) => Promise<void>> = [
    f => f.actions.addPrefab('p1', 'One'),
    f => f.actions.setPrefab(0, 0),
    f => f.actions.renamePrefab(0, 'Uno'),
    f => f.actions.removePrefab(0),
    f => f.actions.addPrefab('p1', 'Back'),
    f => f.actions.setPrefab(0, 0),
  ]

  it('TV-T62 [TV25, TV28] on against off, with views and with a join: the same representation, runs and batches', async () => {
    const runsOn = newRuns()
    const runsOff = newRuns()
    const on = timed(standard(runsOn))
    const off = timed(standard(runsOff), { history: false })
    const shownOn = batchesOf(on.f.representationContainer)
    const shownOff = batchesOf(off.f.representationContainer)
    for (let i = 0; i < EIGHT.length; i++) {
      clear(runsOn)
      clear(runsOff)
      await EIGHT[i](on.f)
      await EIGHT[i](off.f)
      expect([i, noIds(repOf(on.f))]).toEqual([i, noIds(repOf(off.f))])
      expect([i, runsOn]).toEqual([i, runsOff])
      expect([i, shownOn.length]).toEqual([i, shownOff.length])
    }

    const keyedOn = { key: [] as string[], map: [] as string[] }
    const keyedOff = { key: [] as string[], map: [] as string[] }
    const joinOn = yard(named(keyedOn))
    const joinOff = yard(named(keyedOff), { history: false })
    for (let i = 0; i < SIX_JOIN.length; i++) {
      await SIX_JOIN[i](joinOn.f)
      await SIX_JOIN[i](joinOff.f)
      expect([i, keyedOn]).toEqual([i, keyedOff])
    }
    for (const t of [on, off, joinOn, joinOff]) expect(t.errors).toEqual([])
  })

  it('TV-T62 [TV25, TV28; TL25] with the history on, every path of every patch is /stamp, of the model or a limbo path', async () => {
    const on = timed(standard())
    const join = yard(named({ key: [], map: [] }))
    const kept = batchesOf(on.f.container)
    const joined = batchesOf(join.f.container)
    for (const act of EIGHT) await act(on.f)
    for (const act of SIX_JOIN) await act(join.f)
    expect(kept.length).toBeGreaterThan(0)
    expect(joined.length).toBeGreaterThan(0)
    for (const batch of [...kept, ...joined]) {
      for (const p of batch.patches) {
        expect([p.path, p.path === '/stamp' || isModelPath(p.path)]).toEqual([p.path, true])
      }
    }
  })

  /** A transformation that records its `data`. */
  const recording = (): { transformation: (args: any) => any; seen: any[] } => {
    const seen: any[] = []
    const inner = standard()
    return { seen, transformation: (args: any) => { seen.push(args.data); return inner(args) } }
  }

  it('TV-T63 [TV25; TL25] what the views are given is the model: at creation, after a step, a visit and a fork()', async () => {
    const { transformation, seen } = recording()
    const { f, errors } = timed(transformation)
    await f.actions.toggle(0)
    f.rewindTo(0)
    const beforeFork = seen.length
    expect(beforeFork).toBeGreaterThanOrEqual(3)
    f.fork()
    // the arrival of the fork runs the transformation (RS11): at least one call was made after it
    expect(seen.length).toBeGreaterThan(beforeFork)
    for (const data of seen) is(data, f.model)
    expect(errors).toEqual([])
  })

  it('TV-T63 [TV25; TL25] [Daniel-3] the list a chain is written on is the same node by the facade or the instance', () => {
    const { f } = timed(standard())
    is(f.container.root, f.model)
    is(f.container.root.todos, f.model.todos)
  })
})
