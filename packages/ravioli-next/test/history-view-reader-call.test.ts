/**
 * Time travel and the views: a reader's call in the past (spec/TIME-TRAVEL-VIEWS.md, TV11 to TV13; tests TV-T23 to TV-T28,
 * TV-T36 and TV-T37).
 * The contract expects them green with no change of `src`: a red one is a finding.
 */
import { noIds, settle, timed, unmoved, wakeOnce } from './history-view-rig'
import type { Reader } from './history-view-rig'
import { batchesOf, gameInput, getSnapshot, quiet, repOf, standard, thrown, wireOf } from './view-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const READERS: Reader[] = ['autorun', 'subscribe', 'tracker']

interface Scene { f: any; errors: any[]; journal: any[]; s: any[]; r: any[]; probe: { runs: number } }

/** Five steps on the game with one action more, `probe`; `s[k]` the model, `r[k]` the representation. */
async function fiveSteps(): Promise<Scene> {
  const probe = { runs: 0 }
  const { f, errors, journal } = timed(standard(), {}, x =>
    x.addActions({ probe: () => { probe.runs++; return [{ type: 'setTitle', payload: 'probe' }] } }))
  const s: any[] = [getSnapshot(f.model)]
  const r: any[] = [noIds(repOf(f))]
  const acts: Array<() => Promise<void>> = [
    () => f.actions.setText(1, 'B'),
    () => f.actions.toggle(0),
    () => f.actions.setDue(2, 0),
    () => f.actions.addTodo('d', 2),
    () => f.actions.removeTodo(1),
  ]
  for (const act of acts) {
    await act()
    s.push(getSnapshot(f.model))
    r.push(noIds(repOf(f)))
  }
  return { f, errors, journal, s, r, probe }
}

describe('a reader that calls while the instance is detached', () => {
  it.each(READERS)('TV-T23 [TV11] an action called by a reader (%s) that the landing of rewindTo(2) woke: DETACHED_READONLY into the reader, nothing queued', async kind => {
    const { f, errors, journal, s, r, probe } = await fiveSteps()
    const reader = wakeOnce(f, kind, () => { void f.actions.probe() })
    const batches = batchesOf(f.representationContainer)
    const lines = journal.length
    const last = f.lastProposal
    reader.arm()
    f.rewindTo(2)
    expect(errors.map(e => e.code)).toEqual(['DETACHED_READONLY'])
    expect(errors[0].message).toContain('(epoch 0, step 2)')
    expect(errors[0].message).toContain('fastForward')
    expect(probe.runs).toBe(0)
    expect(journal).toHaveLength(lines)
    expect(f.lastProposal === last).toBe(true)
    expect(noIds(repOf(f))).toEqual(r[2])
    expect(batches).toHaveLength(1)

    f.fastForward()
    await settle()
    expect(getSnapshot(f.model)).toEqual(s[5])
    expect(f.stepId).toBe(5)
    expect(probe.runs).toBe(0)
  })

  const calls: Array<[string, (f: any) => unknown]> = [
    ['compose', f => f.compose(({ probe }: any) => [probe()])],
    ['restore', f => f.restore(wireOf(f))],
    ['reset', f => f.reset(gameInput())],
  ]
  const cases: Array<[string, Reader, (f: any) => unknown]> = []
  for (const [name, call] of calls) for (const kind of READERS) cases.push([name, kind, call])

  it.each(cases)('TV-T24 [TV11] %s called by a reader (%s) that the landing of rewindTo(2) woke: one DETACHED_READONLY', async (_name, kind, call) => {
    const { f, errors, probe } = await fiveSteps()
    const reader = wakeOnce(f, kind, () => { void call(f) })
    reader.arm()
    f.rewindTo(2)
    expect(errors.map(e => e.code)).toEqual(['DETACHED_READONLY'])
    expect(probe.runs).toBe(0)
    expect(f.stepId).toBe(2)
    expect(f.epoch).toBe(0)
  })

  it('TV-T25 [TV11] the first run of a new autorun calls an action while detached: DETACHED_READONLY, nothing moves', async () => {
    const { f, probe } = await fiveSteps()
    f.rewindTo(2)
    let error: any
    unmoved(f, () => {
      let made = false
      f.representationContainer.autorun(() => {
        void f.representation.title
        if (!made) {
          made = true
          error = thrown(() => f.actions.probe())
        }
      })
    })
    expect(error?.code).toBe('DETACHED_READONLY')
    expect(probe.runs).toBe(0)
  })
})

describe('a reader at the head, and a reader that navigates', () => {
  it('TV-T26 [TV12] an action called by a reader that the landing of fastForward() woke: it waits its turn, a chain and a batch of its own', async () => {
    const { f, errors } = await fiveSteps()
    f.rewindTo(2)
    const reader = wakeOnce(f, 'autorun', () => { void f.actions.setTitle('late') })
    const batches = batchesOf(f.representationContainer)
    reader.arm()
    f.fastForward()
    await settle()
    expect(f.model.title).toBe('late')
    expect(f.representation.title).toBe('late')
    expect(f.stepId).toBe(6)
    expect(f.detached).toBe(false)
    expect(batches).toHaveLength(2)
    expect(errors).toEqual([])
  })

  it('TV-T27 [TV13] fastForward() called by a reader that the landing of rewindTo(2) woke: INSTANCE_BUSY, nothing changes', async () => {
    const { f, errors } = await fiveSteps()
    const reader = wakeOnce(f, 'autorun', () => { f.fastForward() })
    reader.arm()
    f.rewindTo(2)
    expect(errors.map(e => e.code)).toEqual(['INSTANCE_BUSY'])
    expect(f.stepId).toBe(2)
  })

  it('TV-T27 [TV13] rewindTo(0) called by a reader that the landing of a step woke: INSTANCE_BUSY, the instance stays at the tip', async () => {
    const { f, errors } = await fiveSteps()
    const reader = wakeOnce(f, 'autorun', () => { f.rewindTo(0) })
    reader.arm()
    await f.actions.setTitle('x')
    expect(errors.map(e => e.code)).toEqual(['INSTANCE_BUSY'])
    expect(f.stepId).toBe(6)
    expect(f.stepId).toBe(f.history.tip)
  })

  it('TV-T28 [TV10, TV11; DV25, 4] an action called by a reader that a landing which waited woke, detached: one DETACHED_READONLY', async () => {
    const { f, errors, r, probe } = await fiveSteps()
    const reader = wakeOnce(f, 'subscribe', () => { void f.actions.probe() })
    const batches = batchesOf(f.representationContainer)
    reader.arm()
    let made = false
    f.representationContainer.autorun(() => {
      void f.representation.title
      if (!made) {
        made = true
        f.rewindTo(2)
      }
    })
    expect(errors.map(e => e.code)).toEqual(['DETACHED_READONLY'])
    expect(probe.runs).toBe(0)
    expect(noIds(repOf(f))).toEqual(r[2])
    expect(batches).toHaveLength(1)
  })

  it.each(READERS)('TV-T36 [TV13, TV10; DV25, 4] rewindTo(2) called by a reader (%s) that a landing which waited woke: allowed, two batches', async kind => {
    const { f, errors, r } = await fiveSteps()
    let wokenOn: unknown
    const reader = wakeOnce(f, kind, () => {
      wokenOn = f.representation.title
      f.rewindTo(2)
    })
    const batches = batchesOf(f.representationContainer)
    reader.arm()
    let made = false
    f.representationContainer.autorun(() => {
      void f.representation.title
      if (!made) {
        made = true
        void f.actions.setTitle('x')
      }
    })
    // the premise: the landing that woke the reader is the one that waited
    expect(wokenOn).toBe('x')
    expect(errors).toEqual([])
    expect(f.stepId).toBe(2)
    expect(f.detached).toBe(true)
    expect(f.history.tip).toBe(6)
    expect(noIds(repOf(f))).toEqual(r[2])
    expect(batches).toHaveLength(2)
  })

  it('TV-T37 [TV13; DV25, 3] a pin of what is: rewindTo from a computed of the representation moves the model, the landing fails', async () => {
    const { f, errors, r } = await fiveSteps()
    const batches = batchesOf(f.representationContainer)
    f.representationContainer.computed(() => { f.rewindTo(2); return 1 }).get()
    await settle()
    expect(f.stepId).toBe(2)
    expect(f.detached).toBe(true)
    expect(errors.map(e => e.code)).toEqual(['TRANSACTION_IN_COMPUTED'])
    expect(noIds(repOf(f))).toEqual(r[5])
    expect(batches).toHaveLength(0)

    f.rewindTo(0)
    expect(noIds(repOf(f))).toEqual(r[0])
    expect(batches).toHaveLength(1)
    expect(errors).toHaveLength(1)
  })
})
