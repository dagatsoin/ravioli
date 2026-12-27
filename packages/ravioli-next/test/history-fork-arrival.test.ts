/**
 * Time travel, lot 2: the arrival of a fork (spec/TIME-TRAVEL.md, TL6, TL10b, TL11; tests F23 to F31 and F33). Written before the
 * code: red until the members exist. `fork` is read on values typed `any`.
 *
 * The tags `[Daniel-1]` (what a reaction is given at a fork) and `[Daniel-2]` (a fork where nothing was undone) mark the tests
 * that change if Daniel takes choice B of one of the two open points; they are written for choice A.
 */
import { start } from './awaited-rig'
import type { Write } from './awaited-rig'
import { counts, hist, pair, sorted } from './history-rig'
import {
  batchesOf, boardBase, boardInput, collecting, counting, deferred, is, nowOf, quiet, rejected, repOf, settle, thrown,
} from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const down = new Error('the database is down')
const last = (list: any[]): any => list[list.length - 1]

/** The actions of T53, with their gates. */
function inFlight(): { gates: Record<'cancelable' | 'plain' | 'gated', ReturnType<typeof deferred>>; base: any } {
  const gates = { cancelable: deferred(), plain: deferred(), gated: deferred() }
  const base = boardBase().addActions({
    cancelable: { isAsync: true, isCancelable: true, action: async () => { await gates.cancelable.promise; return [{ type: 'setNote', payload: 'cancelable' }] } },
    plain: { isAsync: true, action: async () => { await gates.plain.promise; return [{ type: 'setNote', payload: 'plain' }] } },
    gated: {
      isAsync: true,
      isAllowed: ({ controlStates }: any) => controlStates.includes('POSITIVE'),
      action: async () => { await gates.gated.promise; return [{ type: 'setNote', payload: 'gated' }] },
    },
  })
  return { gates, base }
}

/** History on with the actions of T53, after five `setCount` steps. */
async function fiveInFlight(): Promise<{ f: any; journal: any[]; gates: ReturnType<typeof inFlight>['gates'] }> {
  const { gates, base } = inFlight()
  const run = hist(true, base)
  await counts(run.f, 5)
  return { f: run.f, journal: run.journal, gates }
}

/** One step of the adventurer whose write is ended at once. */
async function stepOf(writes: Write[], call: () => Promise<void>): Promise<void> {
  const p = call()
  await settle()
  writes[writes.length - 1].done()
  await p
}

describe('the arrival of a fork is replayed', () => {
  it('F23 [TL11; RS10] [Daniel-1] [Daniel-2] the reactions are given the control states of the position, those of the step before and no outcome; a spent once reaction does not run', async () => {
    const seen: any[] = []
    const onceRuns = { n: 0 }
    const reacting = (): any => boardBase()
      .addStepReaction({ debugName: 'seen', runOnInit: false, do: (args: any) => { seen.push({ cs: sorted(args.controlStates), prev: [...args.previousControlStates], outcome: args.outcome, data: args.data }) } })
      .addStepReaction({ debugName: 'once', runOnInit: false, once: true, do: () => { onceRuns.n++ } })
    const three = async (f: any): Promise<void> => {
      await f.actions.setCount(1)
      await f.actions.setCount(7)
      await f.actions.setCount(0)
    }

    const f: any = hist(true, reacting()).f
    await three(f)
    expect(onceRuns.n).toBe(1)
    let n = seen.length
    f.rewindTo(2)
    expect(seen).toHaveLength(n)
    expect(onceRuns.n).toBe(1)
    f.fork()
    expect(seen).toHaveLength(n + 1)
    expect(last(seen).cs).toEqual(['BIG', 'POSITIVE'])
    expect(last(seen).prev).toEqual(['POSITIVE'])
    expect(last(seen).outcome).toBeUndefined()
    is(last(seen).data, f.model)
    expect(onceRuns.n).toBe(1)

    // the oldest step: the base keeps the control states of the step before it
    const g: any = hist(1, reacting()).f
    await three(g)
    expect(g.history.oldest).toBe(2)
    g.rewindTo(2)
    g.fork()
    expect(last(seen).prev).toEqual(['POSITIVE'])

    // no step at all
    const h: any = hist(true, reacting()).f
    h.fork()
    expect(last(seen).prev).toEqual([])

    // after a restore given the previous control states
    const i: any = hist(true, reacting()).f
    i.restore({ ...nowOf(i), previousControlStates: ['BIG'] })
    n = seen.length
    i.fork()
    expect(seen).toHaveLength(n + 1)
    expect(last(seen).prev).toEqual(['BIG'])

    // the idiom "at creation", with no runOnInit option (Finding 16)
    const creation = { n: 0 }
    const k: any = hist(true, boardBase().addStepReaction({ when: ({ outcome }: any) => outcome === undefined, do: () => { creation.n++ } })).f
    expect(creation.n).toBe(1)
    k.fork()
    expect(creation.n).toBe(2)
    k.fork()
    expect(creation.n).toBe(3)

    const onceAtCreation = { n: 0 }
    const l: any = hist(true, boardBase().addStepReaction({ once: true, when: ({ outcome }: any) => outcome === undefined, do: () => { onceAtCreation.n++ } })).f
    expect(onceAtCreation.n).toBe(1)
    l.fork()
    expect(onceAtCreation.n).toBe(1)
  })

  it('F24 [TL11; RS10] [Daniel-1] what the reactions of the arrival propose is the next step, before what an observer sent when it saw the fork', async () => {
    const run = hist(true, boardBase().addStepReaction({
      runOnInit: false,
      when: ({ outcome }: any) => outcome === undefined,
      do: ({ actions }: any) => { void actions.setNote('reaction') },
    }))
    const f: any = run.f
    let armed = false
    f.container.autorun(() => {
      const epoch = f.epoch
      if (armed && epoch === 1) { armed = false; void f.actions.setTitle('observer') }
    })
    const batches = batchesOf(f.container)
    await counts(f, 5)
    f.rewindTo(2)
    armed = true
    const before = batches.length
    f.fork()
    await settle()
    const note = run.journal[run.journal.length - 2]
    const title = last(run.journal)
    expect([note.status, note.step, note.accepted[0].mutation.payload]).toEqual(['stepped', 3, 'reaction'])
    expect([title.status, title.step, title.accepted[0].mutation.payload]).toEqual(['stepped', 4, 'observer'])
    expect([f.epoch, f.history.tip]).toEqual([1, 4])
    const after = batches.slice(before)
    expect(after[0].forkFrom).toBe(2)
    expect(after.slice(1).map((b: any) => [b.id, b.epoch])).toEqual([[3, 1], [4, 1]])
  })

  it('F25 [TL6, TL11; RS12, U7] [Daniel-1] a held step after a fork is undone to the fork; a step the arrival proposes too', async () => {
    const writes: Write[] = []
    const run = start(writes, {}, { history: true, ...collecting().options })
    const f: any = run.f
    const batches = batchesOf(f.container)
    await stepOf(writes, () => f.actions.setHP(9))
    await stepOf(writes, () => f.actions.setHP(8))
    f.rewindTo(1)
    const before = writes.length
    f.fork()
    expect(writes).toHaveLength(before + 1) // the save replays the arrival, and fork() has returned
    expect([f.epoch, f.detached]).toEqual([1, false])
    expect(thrown(() => f.fork())?.code).toBe('INSTANCE_BUSY')
    expect(thrown(() => f.rewindTo(0))?.code).toBe('INSTANCE_BUSY')
    last(writes).done()
    await settle()

    const sent = batches.length
    void f.actions.setHP(5)
    await settle()
    expect([f.stepId, f.history.tip]).toEqual([2, 2])
    expect(pair(f.container)).toEqual([1, 2])
    last(writes).fail(down)
    await settle()
    expect([f.stepId, f.epoch, f.model.hp, f.history.length, f.history.tip, f.detached]).toEqual([1, 1, 9, 1, 1, false])
    expect(pair(f.container)).toEqual([1, 1])
    expect(batches).toHaveLength(sent)
    await stepOf(writes, () => f.actions.setHP(4))
    expect([last(batches).id, last(batches).epoch]).toEqual([2, 1])

    // the step the arrival itself proposes
    const w: Write[] = []
    const second = start(w, { before: [{ runOnInit: false, when: ({ outcome }: any) => outcome === undefined, do: ({ actions }: any) => { void actions.setHP(7) } }] }, { history: true, ...collecting().options })
    const g: any = second.f
    const sentG = batchesOf(g.container)
    await stepOf(w, () => g.actions.setHP(9))
    await stepOf(w, () => g.actions.setHP(8))
    g.rewindTo(1)
    g.fork()
    const atFork = sentG.length
    last(w).done()
    await settle()
    expect([g.stepId, g.model.hp]).toEqual([2, 7])
    expect(pair(g.container)).toEqual([1, 2])
    last(w).fail(down)
    await settle()
    expect([g.stepId, g.epoch, g.model.hp, g.history.length, g.history.tip, g.detached]).toEqual([1, 1, 9, 1, 1, false])
    expect(pair(g.container)).toEqual([1, 1])
    expect(last(second.journal).status).toBe('undone')
    expect(sentG).toHaveLength(atFork)
    expect(last(sentG).forkFrom).toBe(1)
  })

  it('F26 [TL11; RS12] an awaited reaction that fails while it replays the arrival: the fork stands', async () => {
    const writes: Write[] = []
    const { errors, options } = collecting()
    const f: any = start(writes, {}, { history: true, ...options }).f
    await stepOf(writes, () => f.actions.setHP(9))
    await stepOf(writes, () => f.actions.setHP(8))
    f.rewindTo(1)
    f.fork()
    last(writes).fail(down)
    await settle()
    expect([f.epoch, f.stepId, f.model.hp, f.detached]).toEqual([1, 1, 9, false])
    expect(pair(f.container)).toEqual([1, 1])
    expect(errors).toContain(down)
    await stepOf(writes, () => f.actions.setHP(3))
    expect(f.stepId).toBe(2)
  })

  it('F27 [TL11; RS14, S2] [Daniel-2] in flight, not cancelable: presented on the state of the fork, the guard asked again', async () => {
    // (a) after a rewind
    const a = await fiveInFlight()
    const p = a.f.actions.plain()
    a.f.rewindTo(2)
    a.f.fork()
    a.gates.plain.resolve()
    await p
    expect([a.f.model.note, a.f.model.count, a.f.stepId, a.f.epoch]).toEqual(['plain', 2, 3, 1])
    expect(last(a.journal).status).toBe('stepped')
    // (b) a fork at the tip
    const b = await fiveInFlight()
    const q = b.f.actions.plain()
    b.f.fork()
    b.gates.plain.resolve()
    await q
    expect([b.f.stepId, b.f.epoch]).toEqual([6, 1])
    // (c) gated: the state of the fork does not allow it
    const c = await fiveInFlight()
    const r = c.f.actions.gated()
    c.f.rewindTo(0)
    c.f.fork()
    c.gates.gated.resolve()
    await r
    expect([last(c.journal).status, last(c.journal).reason.code]).toEqual(['discarded', 'UNAUTHORIZED'])
    expect(c.f.stepId).toBe(0)
  })

  it('F28 [TL11; RS14] [Daniel-2] in flight, cancelable: discarded STALE_PROPOSAL, also when the fork was at the tip', async () => {
    const a = await fiveInFlight()
    const p = a.f.actions.cancelable()
    a.f.rewindTo(2)
    a.f.fork()
    a.gates.cancelable.resolve()
    await p
    expect([last(a.journal).status, last(a.journal).reason.code, last(a.journal).reason.meta]).toEqual(['discarded', 'STALE_PROPOSAL', { proposalStepId: 5 }])
    expect([a.f.model.note, a.f.stepId]).toEqual(['', 2])

    const b = await fiveInFlight()
    const q = b.f.actions.cancelable()
    b.f.fork()
    b.gates.cancelable.resolve()
    await q
    expect([last(b.journal).status, last(b.journal).reason.code, last(b.journal).reason.meta]).toEqual(['discarded', 'STALE_PROPOSAL', { proposalStepId: 5 }])
    expect([b.f.model.note, b.f.stepId]).toEqual(['', 5])
  })

  it('F29 [TL10b, TL11] resolved while detached, before the fork: rejected then, and the fork brings nothing of it back', async () => {
    const a = await fiveInFlight()
    const p = a.f.actions.plain()
    a.f.rewindTo(2)
    a.gates.plain.resolve()
    expect((await rejected(p))?.code).toBe('DETACHED_READONLY')
    const lines = a.journal.length
    a.f.fork()
    await settle()
    expect(a.journal).toHaveLength(lines)
    expect([a.f.model.note, a.f.stepId]).toEqual(['', 2])
  })

  it('F30 [TL11; S4, RS14] [Daniel-2] an action function that forks: not cancelable at the tip it is presented; cancelable after a rewind it is stale', async () => {
    let f: any
    const run = hist(true, boardBase().addActions({
      forkThen: () => { f.fork(); return [{ type: 'setNote', payload: 'after' }] },
    }))
    f = run.f
    await counts(f, 5)
    await f.actions.forkThen()
    expect([f.epoch, f.model.note, f.stepId]).toEqual([1, 'after', 6])

    let g: any
    const second = hist(true, boardBase().addActions({
      rewindThenFork: { isCancelable: true, action: () => { g.rewindTo(2); g.fork(); return [{ type: 'setNote', payload: 'after' }] } },
    }))
    g = second.f
    await counts(g, 5)
    await g.actions.rewindThenFork()
    const line = last(second.journal)
    expect([line.status, line.reason.code, line.reason.meta]).toEqual(['discarded', 'STALE_PROPOSAL', { proposalStepId: 5 }])
    expect([g.epoch, g.stepId, g.model.note]).toEqual([1, 2, ''])
  })

  it('F31 [TL11; RS13, S16] [Daniel-1] the errors after the landing go to onError, fork() returns and the fork stands', async () => {
    const fromObserver = new Error('the observer threw')
    const fromReaction = new Error('the reaction threw')
    const { errors, options } = collecting()
    const f: any = hist(true, boardBase().addStepReaction({
      runOnInit: false,
      when: ({ outcome }: any) => outcome === undefined,
      do: () => { throw fromReaction },
    }), boardInput(), options).f
    let armed = false
    f.container.autorun(() => {
      const epoch = f.epoch
      if (armed && epoch === 1) { armed = false; throw fromObserver }
    })
    await counts(f, 5)
    f.rewindTo(2)
    armed = true
    f.fork()
    expect(errors).toHaveLength(2)
    expect(errors).toContain(fromObserver)
    expect(errors).toContain(fromReaction)
    expect([f.epoch, f.detached]).toEqual([1, false])
    await f.actions.setCount(9)
    expect(f.stepId).toBe(3)
  })

  it('F33 [TL11; RS11] [Daniel-1] a reaction that proposes on the arrival: the transformation runs once for the whole chain', async () => {
    const c = counting()
    const f: any = hist(true, boardBase()
      .addStepReaction({ runOnInit: false, when: ({ outcome }: any) => outcome === undefined, do: ({ actions }: any) => { void actions.setCount(8) } })
      .setRepresentation(c.fn)).f
    await counts(f, 3)
    f.rewindTo(1)
    const n = c.calls.n
    f.fork()
    await settle()
    expect(c.calls.n).toBe(n + 1)
    expect(repOf(f).count).toBe(8)
  })
})
