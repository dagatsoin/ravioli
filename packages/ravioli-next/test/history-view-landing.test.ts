/**
 * Time travel and the views: the landing that waits, the cut and a failure (spec/TIME-TRAVEL-VIEWS.md, TV7 to TV10; tests
 * TV-T17 to TV-T22, TV-T35 and TV-T38). The contract expects them green with no change of `src`: a red one is a finding.
 */
import { CrafterError } from '@warfog/crafter'
import { code, noIds, pinned, timed, unmoved } from './history-view-rig'
import {
  batchesOf, expectError, FaultSentence, getSnapshot, quiet, repOf, rowsOf, standard, textsOf, thrown, view, wireOf,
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

  it('TV-T20 [TV9, a] a restore refused in its call: no cut is made, the landing that waits is not touched', async () => {
    const { f, r, batches } = await ready()
    const twin = timed()
    await threeSteps(twin.f)
    await twin.f.actions.toggle(0)
    const refused = (): any => ({ data: { title: 7 }, controlStates: [] })
    // the error of the same call on the twin at rest
    const expected = thrown(() => twin.f.restore(refused()))
    expect(expected?.code).toBeDefined()
    let error: any
    let during: unknown
    theRun(f, () => {
      void f.actions.toggle(0)
      error = thrown(() => f.restore(refused()))
      during = f.history.length
    })
    expect(error).toBeInstanceOf(CrafterError)
    expect(error.code).toBe(expected.code)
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

  type Broken = (inner: (args: any) => any) => (args: any) => any
  it.each<[string, Broken]>([
    ['throws', inner => args => { if (args.data.title === 'bad') throw new Error('bad'); return inner(args) }],
    ['gives an invalid result', inner => args => (args.data.title === 'bad' ? { ...inner(args), fn: () => 1 } : inner(args))],
  ])('TV-T38 [TV7; V21, DV26] the transformation %s at a step visited: told as at the step, the representation whole', async (_what, broken) => {
    const { f, errors } = timed(broken(standard()))
    const r0 = noIds(repOf(f))
    await f.actions.setTitle('bad')
    expect(errors).toHaveLength(1)
    const told = errors[0]
    await f.actions.setTitle('ok')
    await f.actions.toggle(0)
    const before = repOf(f)
    const batches = batchesOf(f.representationContainer)

    f.rewindTo(1)
    expect(f.stepId).toBe(1)
    expect(f.detached).toBe(true)
    expect(f.model.title).toBe('bad')
    expect(errors).toHaveLength(2)
    expect([errors[1].code, errors[1].message]).toEqual([told.code, told.message])
    expect(repOf(f)).toEqual(before)
    expect(batches).toHaveLength(0)

    f.rewindTo(0)
    expect(noIds(repOf(f))).toEqual(r0)
    expect(batches).toHaveLength(1)

    f.fastForward()
    expect(noIds(repOf(f))).toEqual(noIds(before))
    expect(errors).toHaveLength(2)
  })
})

/** `pin(0)`, `renameItem(1, 'B')`, `setTitle('t')` under a history of 2; `s[k]` and `r[k]` for k from 1 to 3. */
async function pinnedSteps(): Promise<any> {
  const runs: string[] = []
  const { f, errors, transformed } = pinned(runs, { history: 2 })
  const s: any[] = []
  const r: any[] = []
  const acts: Array<() => Promise<void>> = [
    () => f.actions.pin(0),
    () => f.actions.renameItem(1, 'B'),
    () => f.actions.setTitle('t'),
  ]
  let k = 0
  for (const act of acts) {
    await act()
    k++
    s[k] = getSnapshot(f.model)
    r[k] = noIds(repOf(f))
  }
  expect(f.history.oldest).toBe(1)
  // the state shown with the items emptied and the pin kept: taken by the call, refused at its commit
  const given = { data: { ...getSnapshot(f.model), items: [] }, controlStates: [] }
  return { f, errors, runs, transformed, s, r, given }
}

describe('a restore refused at its commit: the cut is given back', () => {
  it('TV-T35 [TV9, a] (i) at rest: nothing moves, no reader of the history wakes, the entries are back', async () => {
    const { f, errors, runs, transformed, s, r, given } = await pinnedSteps()
    let woken = 0
    f.container.autorun(() => {
      woken++
      void f.history.length
      void f.history.oldest
      void f.history.tip
      void f.epoch
    })
    const kept = batchesOf(f.container)
    const shown = batchesOf(f.representationContainer)
    const last = f.history.lastStepBatch
    runs.length = 0
    transformed.n = 0

    unmoved(f, () => expect(code(() => f.restore(given))).toBe('DANGLING_REFERENCE'))
    expect(kept).toHaveLength(0)
    expect(shown).toHaveLength(0)
    expect(woken).toBe(1)
    expect(transformed.n).toBe(0)
    expect(runs).toEqual([])
    expect(f.history.lastStepBatch).toBe(last)
    expect(errors).toEqual([])

    for (const k of [2, 1]) {
      f.rewindTo(k)
      expect([k, getSnapshot(f.model)]).toEqual([k, s[k]])
      expect([k, noIds(repOf(f))]).toEqual([k, r[k]])
    }
    expect(code(() => f.rewindTo(0))).toBe('OUT_OF_BUFFER')
    f.fastForward()
    expect(getSnapshot(f.model)).toEqual(s[3])
    expect(noIds(repOf(f))).toEqual(r[3])
    await f.actions.setTitle('u')
    expect([f.history.tip, f.history.oldest, f.history.length]).toEqual([4, 2, 2])
    expect(errors).toEqual([])
  })

  it('TV-T35 [TV9, a] (ii) while a landing waits: it lands what it held, and the step that pushed stays in the path', async () => {
    const { f, errors, r, given } = await pinnedSteps()
    const batches = batchesOf(f.representationContainer)
    let made = false
    let refused: string | undefined
    let during: unknown
    f.representationContainer.autorun(() => {
      void f.representation.title
      void rowsOf(f.representation.items).map((row: any) => row.name)
      if (!made) {
        made = true
        void f.actions.setTitle('u')
        refused = code(() => f.restore(given))
        during = [f.history.tip, f.history.length]
      }
    })
    expect(refused).toBe('DANGLING_REFERENCE')
    expect(during).toEqual([4, 2])
    expect(f.representation.title).toBe('u')
    expect(batches).toHaveLength(1)
    expect(errors).toEqual([])
    f.rewindTo(3)
    expect(noIds(repOf(f))).toEqual(r[3])
  })
})
