/**
 * Time travel and the views: the landing that waits, the cut and a failure (spec/TIME-TRAVEL-VIEWS.md, TV7 to TV10; tests
 * TV-T17 to TV-T22). The contract expects them green with no change of `src`: a red one is a finding.
 */
import { code, noIds, timed } from './history-view-rig'
import {
  batchesOf, expectError, FaultSentence, getSnapshot, quiet, repOf, standard, textsOf, thrown, view, wireOf,
} from './view-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

async function threeSteps(f: any): Promise<any[]> {
  const r: any[] = [noIds(repOf(f))]
  const acts: Array<() => Promise<void>> = [
    () => f.actions.setText(0, 'A'),
    () => f.actions.toggle(1),
    () => f.actions.setTitle('t'),
  ]
  for (const act of acts) {
    await act()
    r.push(noIds(repOf(f)))
  }
  return r
}

/** "The run": the first run of an autorun of the representation that reads the screen, and makes its calls once. */
function theRun(f: any, calls: () => void): void {
  let made = false
  f.representationContainer.autorun(() => {
    void f.representation.title
    void textsOf(f.representation.open)
    if (!made) {
      made = true
      calls()
    }
  })
}

async function ready(): Promise<{ f: any; errors: any[]; r: any[]; batches: any[] }> {
  const { f, errors } = timed()
  const r = await threeSteps(f)
  return { f, errors, r, batches: batchesOf(f.representationContainer) }
}

describe('a navigation where a landing must wait', () => {
  it('TV-T17 [TV10; DV25, 2] rewindTo(1) in the run: the model moved at once, one landing when the run is over', async () => {
    const { f, errors, r, batches } = await ready()
    let during: unknown
    theRun(f, () => {
      f.rewindTo(1)
      during = [f.stepId, f.detached, textsOf(f.representation.open)]
    })
    expect(during).toEqual([1, true, ['A', 'c']])
    expect(noIds(repOf(f))).toEqual(r[1])
    expect(batches).toHaveLength(1)
    expect(errors).toEqual([])
  })

  it('TV-T18 [TV10] rewindTo(0) then fastForward() in the run: the last call is shown, at most one batch', async () => {
    const { f, errors, r, batches } = await ready()
    theRun(f, () => {
      f.rewindTo(0)
      f.fastForward()
    })
    expect(noIds(repOf(f))).toEqual(r[3])
    expect(f.detached).toBe(false)
    expect(batches.length).toBeLessThanOrEqual(1)
    expect(errors).toEqual([])
  })

  it('TV-T18 [TV10] an action then rewindTo(2) in the run: the step is taken, step 2 is shown in one batch', async () => {
    const { f, errors, r, batches } = await ready()
    theRun(f, () => {
      void f.actions.setTitle('u')
      f.rewindTo(2)
    })
    expect(noIds(repOf(f))).toEqual(r[2])
    expect(f.history.tip).toBe(4)
    expect(f.detached).toBe(true)
    expect(batches).toHaveLength(1)
    expect(errors).toEqual([])
  })
})

describe('the cut beside the landing', () => {
  it('TV-T19 [TV8] a restore in the run: the history is cut while the screen still shows the rows of before', async () => {
    const { f, errors } = timed()
    const start = wireOf(f)
    await threeSteps(f)
    const batches = batchesOf(f.representationContainer)
    let during: unknown
    theRun(f, () => {
      f.restore(start)
      during = [f.history.length, f.history.oldest, f.history.tip, f.epoch, textsOf(f.representation.open)]
    })
    expect(during).toEqual([0, 0, 0, 1, ['A', 'c']])
    expect(textsOf(f.representation.open)).toEqual(['a', 'b', 'c'])
    expect(batches).toHaveLength(1)
    expect(code(() => f.fastForward(1))).toBe('OUT_OF_BUFFER')
    expect(errors).toEqual([])
  })

  it('TV-T20 [TV9, a] a restore that is refused gives the cut back and does not touch the landing that waits', async () => {
    const { f, r, batches } = await ready()
    const twin = timed()
    await threeSteps(twin.f)
    await twin.f.actions.toggle(0)
    let error: unknown
    let during: unknown
    theRun(f, () => {
      void f.actions.toggle(0)
      error = thrown(() => f.restore({ data: { title: 7 }, controlStates: [] }))
      during = f.history.length
    })
    expect(error).toBeDefined()
    expect(during).toBe(4)
    expect(f.history.length).toBe(4)
    expect(noIds(repOf(f))).toEqual(noIds(repOf(twin.f)))
    expect(batches).toHaveLength(1)
    f.rewindTo(1)
    expect(noIds(repOf(f))).toEqual(r[1])
  })

  it('TV-T21 [TV9, b] a transformation that throws at a restore: the path stays cut, the representation whole, the next landing shows the model', async () => {
    const inner = standard()
    let broken = false
    const { f, errors } = timed((args: any) => {
      if (broken) throw new Error('broke')
      return inner(args)
    })
    const start = wireOf(f)
    const first = noIds(getSnapshot(f.model))
    await threeSteps(f)
    const before = repOf(f)
    broken = true
    f.restore(start)
    expect(f.history.length).toBe(0)
    expect(f.epoch).toBe(1)
    expect(noIds(getSnapshot(f.model))).toEqual(first)
    expect(repOf(f)).toEqual(before)
    expect(errors).toHaveLength(1)

    broken = false
    const batches = batchesOf(f.representationContainer)
    await f.actions.setTitle('n')
    expect(batches).toHaveLength(1)
    expect(textsOf(f.representation.open)).toEqual(['a', 'b', 'c'])
    expect(f.representation.title).toBe('n')
    expect(f.history.length).toBe(1)
    expect(errors).toHaveLength(1)
  })

  it('TV-T22 [TV7] a view that faults at a step visited: the navigation stands, the representation whole, told once per visit', async () => {
    const { f, errors } = timed(({ data }: any) => ({
      title: data.title,
      open: view(data.todos).map((t: any) => { if (t.text === 'boom') throw new Error('boom'); return { text: t.text } }),
    }))
    await f.actions.setText(0, 'boom')
    expect(errors).toHaveLength(1)
    await f.actions.setText(0, 'ok')
    const before = repOf(f)
    const batches = batchesOf(f.representationContainer)

    f.rewindTo(1)
    expect(f.stepId).toBe(1)
    expect(f.detached).toBe(true)
    expect(f.model.todos.at(0).text).toBe('boom')
    expect(repOf(f)).toEqual(before)
    expect(batches).toHaveLength(0)
    expect(errors).toHaveLength(2)
    expectError(errors[1], 'PROJECTION_FUNCTION_THREW', FaultSentence.PROJECTION_FUNCTION_THREW)

    f.rewindTo(0)
    expect(textsOf(f.representation.open)).toEqual(['a', 'b', 'c'])
    expect(batches).toHaveLength(1)

    f.fastForward()
    expect(noIds(repOf(f))).toEqual(noIds(before))
    expect(errors).toHaveLength(2)
  })
})
