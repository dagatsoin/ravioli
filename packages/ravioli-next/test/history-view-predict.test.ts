/**
 * Time travel and the views, lot 4: predicting (spec/TIME-TRAVEL-VIEWS.md, "Lot 4: predicting", TV30 to TV33; tests TV-T64 to
 * TV-T67). Written before any code of lot 4: red. The last sentence of TV-T65 is not written: it waits for question 3
 * (spec/LOT4-TESTS-HELD.md). White box: the dates, which nothing public reads, are spied on.
 *
 * K1: HELD, the four tests are skipped (spec/K1-OPEN-HISTORY.md, j), "The two other files"). They are to be read again with
 * TIME-TRAVEL-VIEWS.md, TV30 to TV33, after the contract's contradiction: `confirm` and `predicts` leave the core, a cut feeds
 * the views as a navigation does, and TV-T66 has one landing, not two. The bodies are those of lot 4, unchanged.
 */
import { noIds, timed } from './history-view-rig'
import { stepOf } from './history-rig'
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

const PREDICTS = { checkProposals: true, predicts: true }

const sameRows = (f: any, rows: any[]): void => {
  const now = rowsOf(f.representation.open)
  expect(now).toHaveLength(rows.length)
  expect(now.every((r, i) => r === rows[i])).toBe(true)
}

/** The eight calls of TV-T62; none needs a reaction. */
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

// held: written for an instance that predicts, which the core has not (header)
describe.skip('predicting and the views', () => {
  it('TV-T64 [TV30; TL31, TL11] confirm and localFork() feed nothing', async () => {
    const runs = newRuns()
    const inner = standard(runs)
    let transformed = 0
    const { f, errors } = timed((args: any) => { transformed++; return inner(args) }, PREDICTS)
    await f.actions.setText(1, 'B')
    await f.actions.addTodo('d', 2)
    await f.actions.toggle(0)

    const nothing = (call: () => void): void => {
      const rows = rowsOf(f.representation.open)
      const reader = onRep(f, () => { void textsOf(f.representation.open) })
      const kept = batchesOf(f.container)
      const shown = batchesOf(f.representationContainer)
      const ran = transformed
      const dates = mockDates.length
      clear(runs)

      call()
      expect(kept).toHaveLength(0)
      expect(shown).toHaveLength(0)
      expect(runs).toEqual({ where: [], map: [], count: [] })
      expect(transformed).toBe(ran)
      expect(reader.runs()).toBe(1)
      expect(mockDates).toHaveLength(dates)
      sameRows(f, rows)
      reader.stop()
    }

    nothing(() => f.confirm(2))
    f.rewindTo(2)
    nothing(() => f.localFork())
    expect(errors).toEqual([])
  })

  it('TV-T65 [TV31] a step that arrives: one batch, one landing, the same rows, one date', async () => {
    const runs = newRuns()
    const { f, errors } = timed(standard(runs), PREDICTS)
    const { f: t } = timed(standard(), { checkProposals: true })
    const b = await stepOf(t, t => t.actions.setText(1, 'Z'))
    const rows = rowsOf(f.representation.open)
    const kept = batchesOf(f.container)
    const shown = batchesOf(f.representationContainer)
    clear(runs)
    mockDates.length = 0

    f.localFork(b)
    expect(kept).toHaveLength(1)
    expect(shown).toHaveLength(1)
    expect(runs).toEqual({ where: ['Z'], map: ['Z'], count: ['Z'] })
    sameRows(f, rows)
    expect(mockDates).toEqual([[0, 1]])
    expect(noIds(repOf(f))).toEqual(noIds(repOf(t)))
    expect(errors).toEqual([])
  })

  it('TV-T66 [TV32, TV33] a prediction replaced by hand: two landings, the rows that live through both, a date that names other rows', async () => {
    const { f, errors } = timed(standard(), PREDICTS)
    const { f: t } = timed(standard(), { checkProposals: true })
    mockDates.length = 0
    await f.actions.addTodo('mine', 4)
    const predicted = last(mockDates)
    expect(predicted).toEqual([0, 1])
    await f.actions.setText(0, 'X')
    const b = await stepOf(t, t => t.actions.setText(1, 'Z'))

    const rows = rowsOf(f.representation.open)
    expect(textsOf(f.representation.open)).toEqual(['X', 'b', 'c', 'mine'])
    const shown = batchesOf(f.representationContainer)
    mockDates.length = 0

    f.rewindTo(0)
    expect(shown).toHaveLength(1)
    sameRows(f, rows.slice(0, 3))

    f.localFork(b)
    expect(shown).toHaveLength(2)
    expect(noIds(repOf(f))).toEqual(noIds(repOf(t)))
    // the rows of the three items of the creation are still the objects of before the two calls
    sameRows(f, rows.slice(0, 3))
    expect(mockDates).toEqual([[0, 0], [0, 1]])
    expect(mockDates[1]).toEqual(predicted)
    expect(errors).toEqual([])
  })

  it('TV-T67 [TV30; TL30] predicting against stand-alone, with views, on a base with no reaction', async () => {
    const runsOn = newRuns()
    const runsOff = newRuns()
    const on = timed(standard(runsOn), PREDICTS)
    const off = timed(standard(runsOff), { checkProposals: true })
    expect(on.f.history.confirmed).toBe(0)
    const shownOn = batchesOf(on.f.representationContainer)
    const shownOff = batchesOf(off.f.representationContainer)
    for (let i = 0; i < EIGHT.length; i++) {
      clear(runsOn)
      clear(runsOff)
      mockDates.length = 0
      await EIGHT[i](on.f)
      const datesOn = mockDates.splice(0)
      await EIGHT[i](off.f)
      const datesOff = mockDates.splice(0)
      expect([i, noIds(repOf(on.f))]).toEqual([i, noIds(repOf(off.f))])
      expect([i, runsOn]).toEqual([i, runsOff])
      expect([i, shownOn.length]).toEqual([i, shownOff.length])
      expect([i, datesOn]).toEqual([i, datesOff])
    }
    expect(on.errors).toEqual([])
    expect(off.errors).toEqual([])
  })
})
