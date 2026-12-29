/**
 * K1, the open history: `localFork(step, batch?)` (spec/K1-OPEN-HISTORY.md, b), f), h) and j)). The tests of lot 4 that stay in
 * the core keep their P number (P27 to P31, P33 to P37, P39 to P41, P43), edited as j) says, and P32 is written from the held
 * list; then KT36 to KT49. P38 is withdrawn; P42 is the plugin's (test/plugin-held/). Written before any code of K1.
 */
import {
  code, copy, counts, mirrorOf, open, same, sees, stampIn, stampOf, stepOf, still, twin,
} from './history-rig'
import { createContainer } from './rig'
import {
  batchesOf, Board, boardBase, boardInput, build, collecting, counting, deferred, getSnapshot, is, model, nowOf, num, onModel,
  persist, quiet as silence, refuse, settle, thrown,
} from './r5-rig'
import type { Write } from './r5-rig'

beforeEach(silence)
afterEach(() => { jest.restoreAllMocks() })

const last = (list: any[]): any => list[list.length - 1]

/** The batch of the first step `setCount(n)` of a board whose history is not open. */
const batchOfCount = async (n: number, options: any = {}, base: any = boardBase()): Promise<any> =>
  stepOf(twin(options, base).f, t => t.actions.setCount(n))

/** The base of P40: the board, plus an asynchronous action that waits for `gate`. */
const slowBase = (gate: { promise: Promise<void> }, isCancelable: boolean): any =>
  boardBase().addActions({
    slow: { isAsync: true, isCancelable, action: async () => { await gate.promise; return [{ type: 'setTitle', payload: 's' }] } },
  })

describe('the first judgments of localFork', () => {
  it('P27 [TL11] from a computed: TRANSACTION_IN_COMPUTED; from an observer a step woke: INSTANCE_BUSY', async () => {
    const run = open()
    const f: any = run.f
    await f.actions.setCount(1)
    const inComputed = f.container.computed(() => { f.localFork(f.history.tip); return 1 })
    expect(still(run, () => inComputed.get())?.code).toBe('TRANSACTION_IN_COMPUTED')

    let armed = false
    const told: any[] = []
    f.container.autorun(() => {
      if (f.model.count === 2 && armed) {
        armed = false
        told.push(thrown(() => f.localFork(f.history.tip)))
      }
    })
    armed = true
    await f.actions.setCount(2)
    expect(told.map(e => e?.code)).toEqual(['INSTANCE_BUSY'])
    expect(told[0]?.message).toContain('localFork')
    expect(f.stepId).toBe(2)
  })

  it('P27 [TL11] while a step is held: INSTANCE_BUSY', async () => {
    const writes: Write[] = []
    const run = open({}, boardBase().addStepReaction(persist(writes)))
    const f: any = run.f
    const call = f.actions.setCount(1)
    await settle()
    const error = still(run, () => f.localFork(f.history.tip))
    expect(error?.code).toBe('INSTANCE_BUSY')
    expect(error?.message).toContain('localFork')
    writes[0].done()
    await call
  })

  it('P27 [TL11] what is no batch of a step: INVALID_VALUE', async () => {
    const run = open()
    const f: any = run.f
    const refused = (batch: unknown): void => {
      expect(still(run, () => f.localFork(f.history.tip, batch))?.code).toBe('INVALID_VALUE')
    }

    for (const bad of [3, {}, { patches: 'x' }]) refused(bad)

    const t: any = twin().f
    await t.actions.setCount(1)
    const forks = batchesOf(t.container)
    t.fork()
    expect(forks).toHaveLength(1)
    refused(forks[0])

    const off: any = build(boardBase(), boardInput()).f
    refused(await stepOf(off, off => off.actions.setCount(1)))

    const b = await batchOfCount(1)
    const { inverse, ...bare } = b
    refused(bare)
    refused({ ...b, inverse: [] })
    refused({ ...b, inverse: [...inverse, inverse.find((p: any) => p.path === '/stamp')] })
  })
})

describe('a local fork on the path of the instance', () => {
  it('P28 [TL11] a history that is not open: INVALID_VALUE naming open, at the head and detached', async () => {
    const b = await batchOfCount(1)
    const run = twin()
    const f: any = run.f
    await counts(f, 5)
    const refused = (): void => {
      for (const call of [() => f.localFork(2), () => f.localFork(2, b)]) {
        const error = still(run, call)
        expect(error?.code).toBe('INVALID_VALUE')
        expect(error?.message).toContain('open')
      }
    }
    refused()
    f.rewindTo(2)
    refused()
  })

  it('P28 [TL11] below the oldest step that stays: OUT_OF_BUFFER; on the oldest step it returns', async () => {
    const run = open()
    const f: any = run.f
    await counts(f, 5)
    f.history.trim(3)
    expect(still(run, () => f.localFork(2))?.code).toBe('OUT_OF_BUFFER')

    expect(thrown(() => f.localFork(3))).toBeUndefined()
    expect([f.history.tip, f.history.length]).toEqual([3, 0])
  })

  it('P29 [TL11, TL6, TL32] the cut: the branch above the step leaves, the instance stays at its head', async () => {
    const c = counting()
    const f: any = open({}, boardBase().setRepresentation(c.fn)).f
    const s = await counts(f, 5)
    const kept = batchesOf(f.container)
    const id = f.container.batchId
    const p = f.lastProposal
    const transformed = c.calls.n
    const readers = [
      () => f.detached, () => f.history.tip, () => f.history.length, () => f.stepId, () => f.epoch, () => f.model.count,
    ].map(read => onModel(f, () => { void read() }))

    f.localFork(3)
    expect(f.detached).toBe(false)
    expect([f.history.tip, f.history.length]).toEqual([3, 3])
    expect([f.stepId, f.epoch]).toEqual([3, 0])
    expect(getSnapshot(f.model)).toEqual(s[3])
    expect(kept).toHaveLength(1)
    expect(kept[0].id).toBe(f.history.lastStepBatch)
    expect(f.container.batchId).not.toBe(id)
    is(f.lastProposal, p)
    expect(readers.map(r => r.runs())).toEqual([1, 2, 2, 2, 1, 2])
    expect(c.calls.n).toBe(transformed + 1)
    expect(code(() => f.fastForward(4))).toBe('OUT_OF_BUFFER')
    expect(code(() => f.history.at(4))).toBe('OUT_OF_BUFFER')

    await f.actions.setCount(9)
    expect(f.stepId).toBe(4)
    expect([stampOf(f).n, stampOf(f).on]).toEqual([6, { epoch: 0, step: 3 }])
  })

  it('P30 [TL11] at the tip localFork(tip) does nothing', async () => {
    const run = open()
    const f: any = run.f
    await counts(f, 2)
    const kept = batchesOf(f.container)
    expect(still(run, () => f.localFork(f.history.tip))).toBeUndefined()
    expect(kept).toHaveLength(0)
  })
})

describe('a step that arrives', () => {
  it('P31 [TL34] at the tip: the state and the stamp of the other node, one batch of this container', async () => {
    const f: any = open({ origin: 'f' }).f
    const t: any = twin({ origin: 'a' }).f
    const b = await stepOf(t, t => t.actions.setCount(4))
    const kept = batchesOf(f.container)

    f.localFork(f.history.tip, b)
    expect(f.stepId).toBe(1)
    expect(getSnapshot(f.model)).toEqual(getSnapshot(t.model))
    expect(stampOf(f)).toEqual(stampOf(t))
    expect(stampOf(f).origin).toBe('a')
    expect(f.history.tip).toBe(1)
    expect(kept).toHaveLength(1)
    expect(kept[0].id).toBe(f.history.lastStepBatch)
    expect(kept[0].origin).toBe('f')
    expect(copy(kept[0].patches)).toEqual(copy(b.patches))
  })

  it('P31 [TL34; TL37 of lot 3] a stamp with a field that is not known is written whole, and is not in the next step', async () => {
    const f: any = open({ origin: 'f' }).f
    const t: any = twin({ origin: 'a' }).f
    const b = await stepOf(t, t => t.actions.setCount(4))
    const e = copy(b)
    const value = e.patches.find((p: any) => p.path === '/stamp').value
    value.extra = { deep: [1] }
    value.on.more = 'x'
    const kept = batchesOf(f.container)

    f.localFork(f.history.tip, e)
    const s1 = stampOf(f)
    expect(f.stepId).toBe(1)
    expect(getSnapshot(f.model)).toEqual(getSnapshot(t.model))
    expect(s1).toEqual(stampIn(e))
    expect(s1.extra).toEqual({ deep: [1] })
    expect(s1.on.more).toBe('x')
    const known = copy(s1)
    delete known.extra
    delete known.on.more
    expect(known).toEqual(stampOf(t))
    expect(kept).toHaveLength(1)
    expect(stampIn(kept[0])).toEqual(s1)

    const b2 = await stepOf(t, t => t.actions.setCount(2))
    f.localFork(f.history.tip, b2)
    expect(f.stepId).toBe(2)
    expect(stampOf(f)).toEqual(stampOf(t))

    const keys = (): void => {
      expect(Object.keys(stampOf(f)).sort()).toEqual(['from', 'n', 'on', 'origin', 'step'])
      expect(Object.keys(stampOf(f).on).sort()).toEqual(['epoch', 'step'])
    }
    await f.actions.addTodo('x')
    expect(f.stepId).toBe(3)
    keys()
    f.rewindTo(1)
    expect(stampOf(f)).toEqual(s1)
    f.fastForward()
    keys()
  })

  it('P32 (1) [TL34, TL44] after a step of another node the reactions are asked once; no acceptor condition and no isAllowed', async () => {
    const a = arrival()
    const c = counting()
    const run = open({ origin: 'f' }, a.base.setRepresentation(c.fn))
    const f: any = run.f
    const t: any = twin({ origin: 'a' }, arrival().base).f
    const b = await stepOf(t, t => t.actions.setCount(4))
    const p = f.lastProposal
    const lines = run.journal.length
    const before = [...f.controlStates]
    const counted = { ...a.n }
    const transformed = c.calls.n
    const reader = onModel(f, () => { void f.model.count })
    a.given.length = 0

    f.localFork(f.history.tip, b)
    expect(f.stepId).toBe(1)
    expect(a.n.condition).toBe(counted.condition)
    expect(a.n.allowed).toBe(counted.allowed)
    expect(run.journal).toHaveLength(lines)
    is(f.lastProposal, p)
    expect(a.n.predicate).toBeGreaterThan(counted.predicate)
    expect(reader.runs()).toBe(2)
    expect(a.n.reaction).toBe(counted.reaction + 1)
    expect(a.given).toHaveLength(1)
    expect(a.given[0].outcome).toBeUndefined()
    expect(a.given[0].count).toBe(4)
    expect(a.given[0].previousControlStates).toEqual(before)
    expect(c.calls.n).toBe(transformed + 1)

    await settle()
    expect(a.n.reaction).toBe(counted.reaction + 1)
    await f.actions.setTitle('own')
    expect(a.n.reaction).toBe(counted.reaction + 2)
    expect(last(a.given).outcome).not.toBeUndefined()
  })

  it('P32 (2) [TL34, TL44] what a reaction proposes at the arrival is a step of its own, from a reaction', async () => {
    const a = arrival()
    const c = counting()
    const base = a.base
      .addStepReaction({
        runOnInit: false,
        when: ({ data }: any) => data.count === 4 && data.title !== 'r',
        do: ({ actions }: any) => actions.setTitle('r'),
      })
      .setRepresentation(c.fn)
    const f: any = open({ origin: 'f' }, base).f
    const t: any = twin({ origin: 'a' }).f
    const b = await stepOf(t, t => t.actions.setCount(4))
    const transformed = c.calls.n

    f.localFork(f.history.tip, b)
    expect(f.stepId).toBe(2)
    expect(f.history.at(2).calls).toEqual([{ name: 'setTitle', args: ['r'] }])
    expect(f.history.at(2).stamp.from).toBe('reaction')
    expect(f.history.at(2).stamp.on).toEqual({ epoch: 0, step: 1 })
    expect(c.calls.n).toBe(transformed + 1)
  })

  it('P32 (3) [TL34, TL44] after the copy of its own proposal the reaction does not run again', async () => {
    const a = arrival()
    const f: any = open({ origin: 'f' }, a.base).f
    const g: any = twin({ origin: 'f' }, arrival().base).f
    const before = a.n.reaction
    await f.actions.setCount(1)
    expect(a.n.reaction).toBe(before + 1)
    const b = await stepOf(g, g => g.actions.setCount(1))

    f.localFork(0, b)
    await settle()
    expect(f.stepId).toBe(1)
    expect(a.n.reaction).toBe(before + 1)
  })

  it('P32 (4) [TL34, TL44] an awaited reaction at an arrival holds no step, keeps the instance busy; a once one runs once', async () => {
    const writes: Write[] = []
    const ran = { once: 0 }
    const c = collecting()
    const base = boardBase()
      .addStepReaction({ runOnInit: false, once: true, do: () => { ran.once++ } })
      .addStepReaction(persist(writes, { when: ({ outcome }: any) => outcome === undefined }))
    const f: any = open({ origin: 'f', ...c.options }, base).f
    const t: any = twin({ origin: 'a' }).f
    const b = await stepOf(t, t => t.actions.setCount(4))
    const b2 = await stepOf(t, t => t.actions.setCount(2))
    const down = new Error('down')

    f.localFork(f.history.tip, b)
    await settle()
    expect(f.stepId).toBe(1)
    expect(writes).toHaveLength(1)
    // CONTRACT-QUESTION: the lot 4 text read `confirm` (INSTANCE_BUSY, then it returns); `confirm` leaves the core, so `busy`
    // is read by `trim(history.oldest)`, which does nothing at rest (d), judgments 3 and 6)
    expect(code(() => f.history.trim(f.history.oldest))).toBe('INSTANCE_BUSY')
    writes[0].fail(down)
    await settle()
    expect(c.errors).toContain(down)
    expect(f.stepId).toBe(1)
    expect(code(() => f.history.trim(f.history.oldest))).toBeUndefined()

    expect(ran.once).toBe(1)
    f.localFork(f.history.tip, b2)
    await settle()
    expect(ran.once).toBe(1)
    writes[1].done()
    await settle()
  })

  it('P33 [TL34] the control states are computed from the state written, and walked with the step', async () => {
    const base = (): any => boardBase().addControlState('OVER3', ({ data }: any) => data.count > 3)
    const f: any = open({}, base()).f
    const t: any = twin({}, base()).f
    const before = [...f.controlStates]
    const b = await stepOf(t, t => t.actions.setCount(4))

    f.localFork(f.history.tip, b)
    expect([...f.controlStates]).toEqual([...t.controlStates])
    expect([...f.controlStates]).toContain('OVER3')
    f.rewindTo(0)
    expect([...f.controlStates]).toEqual(before)
    f.fastForward()
    expect([...f.controlStates]).toEqual([...t.controlStates])
  })

  it('P34 [TL34, TL6] below the tip: the branch above the step leaves and the batch is written, two batches', async () => {
    const f: any = open({ origin: 'f' }).f
    await f.actions.setCount(1)
    await f.actions.setTitle('x')
    const t: any = twin({ origin: 'a' }).f
    const b = await stepOf(t, t => t.actions.setCount(4))

    const kept = batchesOf(f.container)
    f.localFork(0, b)
    expect(kept).toHaveLength(2)
    expect(f.stepId).toBe(1)
    expect([f.model.count, f.model.title]).toEqual([4, 'Board'])
    expect(getSnapshot(f.model)).toEqual(getSnapshot(t.model))
    expect(stampOf(f)).toEqual(stampOf(t))
    expect([f.history.tip, f.detached]).toEqual([1, false])
    expect(code(() => f.fastForward(2))).toBe('OUT_OF_BUFFER')
  })
})

/** A base whose reaction, condition, `isAllowed` and predicate count their runs (P32). */
function arrival(): { base: any; n: { reaction: number; condition: number; allowed: number; predicate: number }; given: any[] } {
  const n = { reaction: 0, condition: 0, allowed: 0, predicate: 0 }
  const given: any[] = []
  const base = boardBase()
    .addAcceptor('checked', { condition: () => { n.condition++; return true }, mutator: () => undefined })
    .addActions({ gated: { isAllowed: () => { n.allowed++; return true }, action: () => [{ type: 'checked' }] } })
    .addControlState('COUNTED', () => { n.predicate++; return true })
    .addStepReaction({
      runOnInit: false,
      do: ({ data, outcome, previousControlStates }: any) => {
        n.reaction++
        given.push({ outcome, count: data.count, previousControlStates: [...previousControlStates] })
      },
    })
  return { base, n, given }
}

describe('the batch must follow the step given', () => {
  /** An open board and a node of another origin that made two steps, with their batches. */
  async function two(): Promise<{ run: ReturnType<typeof open>; f: any; t: any; b1: any; b2: any }> {
    const run = open({ origin: 'f' })
    const t: any = twin({ origin: 'a' }).f
    const b1 = await stepOf(t, t => t.actions.setCount(1))
    const b2 = await stepOf(t, t => t.actions.setCount(2))
    return { run, f: run.f, t, b1, b2 }
  }
  const gap = (run: any, call: () => unknown): void => { expect(still(run, call)?.code).toBe('BATCH_GAP') }

  it('P35 (a) [TL34] a step too far: BATCH_GAP', async () => {
    const { run, f, b2 } = await two()
    gap(run, () => f.localFork(f.history.tip, b2))
  })

  it('P35 (b) [TL34] the same batch twice: BATCH_GAP', async () => {
    const { run, f, b1 } = await two()
    f.localFork(f.history.tip, b1)
    gap(run, () => f.localFork(f.history.tip, b1))
  })

  it('P35 (c) [TL34] a batch of another epoch: BATCH_GAP', async () => {
    const { run, f, t } = await two()
    t.restore(nowOf(t))
    const b = await stepOf(t, t => t.actions.setCount(3))
    gap(run, () => f.localFork(f.history.tip, b))
  })

  it('P35 (d) [TL34] a navigation batch that passes through the position: BATCH_GAP, by its inverse', async () => {
    const { run, f, t } = await two()
    const kept = batchesOf(t.container)
    t.rewindTo(1)
    expect(kept).toHaveLength(1)
    gap(run, () => f.localFork(f.history.tip, kept[0]))
  })

  it('P35 (e) [TL34] a batch made on another step of the same height: BATCH_GAP', async () => {
    const { run, f, b2 } = await two()
    await f.actions.setTitle('mine')
    gap(run, () => f.localFork(f.history.tip, b2))
  })

  it('P35 (f) [TL34] a fastForward of one step, from the step before, is that step: accepted', async () => {
    const run = open({ origin: 'f' })
    const f: any = run.f
    const t: any = twin({ origin: 'a' }).f
    await t.actions.setCount(1)
    const snapshot = getSnapshot(t.model)
    const stamp = stampOf(t)
    await t.actions.setCount(2)
    t.rewindTo(0)
    const b = await stepOf(t, t => t.fastForward(1))

    f.localFork(f.history.tip, b)
    expect(getSnapshot(f.model)).toEqual(snapshot)
    expect(stampOf(f)).toEqual(stamp)
  })

  it('P35 (g) [TL34] a batch with no inverse: INVALID_VALUE', async () => {
    const { run, f, b1 } = await two()
    const { inverse: _inverse, ...bare } = b1
    expect(still(run, () => f.localFork(f.history.tip, bare))?.code).toBe('INVALID_VALUE')
  })

  it('P36 [TL34] a write that fails: BAD_PATCH, and the branch is given back', async () => {
    const run = open()
    const f: any = run.f
    await counts(f, 5)
    const t: any = twin().f
    await t.actions.setCount(1)
    const good = await stepOf(t, t => t.actions.setCount(2))
    const b = copy(good)
    b.patches.push({ op: 'remove', path: '/model/nope' })
    const batches = [2, 3, 4, 5].map(k => f.history.at(k).batch)
    const snapshot = getSnapshot(f.model)

    expect(thrown(() => f.localFork(1, b))?.code).toBe('BAD_PATCH')
    expect(getSnapshot(f.model)).toEqual(snapshot)
    expect([f.stepId, f.history.tip]).toEqual([5, 5])
    ;[2, 3, 4, 5].forEach((k, i) => is(f.history.at(k).batch, batches[i]))
  })

  it('P36 KT48 [TL34; f)] an exclusion that the batch breaks: the error of a step refused at its commit', async () => {
    const run = open({}, boardBase().addExclusion(['POSITIVE', 'BIG']))
    const f: any = run.f
    const b = await batchOfCount(7)
    expect(still(run, () => f.localFork(f.history.tip, b))?.code).toBe('EXCLUSION_VIOLATED')
  })

  it('P37 [TL34; FREE-RANK FR6] the ids are those of the patches, also the second time, and for a mirror', async () => {
    const f: any = open().f
    const t: any = twin().f
    const b = await stepOf(t, t => t.actions.addTodo('d'))
    const id = t.idOf(t.model.todos.at(3))
    const m = mirrorOf(f)

    f.localFork(f.history.tip, b)
    expect(f.idOf(f.model.todos.at(3))).toBe(id)
    same(f, m)

    f.localFork(0, b)
    expect(f.idOf(f.model.todos.at(3))).toBe(id)
    same(f, m)
  })
})

describe('the gate, calls in flight, followers and wakes', () => {
  it('P39 [TL10b, TL11, TL35; a)] the message of the detached gate', async () => {
    const f: any = open().f
    await counts(f, 2)
    f.rewindTo(1)
    const error = thrown(() => f.actions.setCount(1))
    expect(error?.code).toBe('DETACHED_READONLY')
    expect(error?.message).toContain('fastForward()')
    expect(error?.message).not.toContain('localFork')
    expect(error?.message).not.toContain('fork()')

    const s: any = twin().f
    await counts(s, 2)
    s.rewindTo(1)
    expect(thrown(() => s.actions.setCount(1))?.message).not.toContain('localFork()')
  })

  it.each<[string, boolean]>([['cancelable', true], ['not cancelable', false]])(
    'P40 [TL34] a %s asynchronous action in flight across localFork(tip, batch)',
    async (_name, isCancelable) => {
      const gate = deferred()
      const run = open({}, slowBase(gate, isCancelable))
      const f: any = run.f
      const b = await batchOfCount(4, {}, slowBase(gate, isCancelable))

      const call = f.actions.slow()
      f.localFork(f.history.tip, b)
      gate.resolve()
      await call
      await settle()
      if (isCancelable) {
        expect(last(run.journal).status).toBe('discarded')
        expect(last(run.journal).reason.code).toBe('STALE_PROPOSAL')
        expect(f.stepId).toBe(1)
      } else {
        expect(f.stepId).toBe(2)
        expect(f.history.at(2).stamp.on).toEqual({ epoch: 0, step: 1 })
      }
    },
  )

  it('P41 [TL34, TL16] a mirror follows each call', async () => {
    const f: any = open().f
    const t: any = twin().f
    const b = await stepOf(t, t => t.actions.setTitle('theirs'))
    const m = mirrorOf(f)

    await f.actions.setCount(1)
    same(f, m)
    f.localFork(0, b)
    same(f, m)
    await f.actions.setCount(2)
    same(f, m)
    f.localFork(1)
    same(f, m)
  })

  it('P43 [TL34] who wakes at a step that arrives', async () => {
    // no control state of this base reads the count
    const base = (): any => (createContainer(Board) as any)
      .addAcceptor('setTitle', { mutator: (m: any, title: string) => { m.title = title } })
      .addAcceptor('setCount', { mutator: (m: any, count: number) => { m.count = count } })
      .addControlState('TITLED', ({ data }: any) => data.title !== '')
      .addActions({
        setTitle: (t: string) => [{ type: 'setTitle', payload: t }],
        setCount: (n: number) => [{ type: 'setCount', payload: n }],
      })
    const f: any = open({}, base(), boardInput()).f
    const b = await batchOfCount(4, {}, base())
    const readers = [
      () => f.stepId, () => f.history.tip, () => f.history.length, () => f.controlStates, () => f.detached, () => f.model.title,
    ].map(read => onModel(f, () => { void read() }))

    f.localFork(f.history.tip, b)
    expect(readers.map(r => r.runs())).toEqual([2, 2, 2, 1, 1, 1])
  })
})

// ---- KT36 to KT45: what an observer sees ------------------------------------------------------------------------------------

/**
 * The setup of KT37: `t` and `f`, no `origin`; both make `setCount(1)`; `b` is the batch of the second step of `t`; `f` makes
 * `setCount(7)`, `setCount(8)` and stands at the head 3.
 */
async function forked(
  made: { base?: () => any; fBase?: () => any; second?: (t: any) => unknown } = {},
): Promise<{ run: ReturnType<typeof open>; f: any; t: any; b: any }> {
  const base = made.base ?? boardBase
  const run = open({}, (made.fBase ?? base)())
  const f: any = run.f
  const t: any = twin({}, base()).f
  await t.actions.setCount(1)
  await f.actions.setCount(1)
  const b = await stepOf(t, made.second ?? (t => t.actions.setTitle('a')))
  await f.actions.setCount(7)
  await f.actions.setCount(8)
  return { run, f, t, b }
}

/** An observer woken by the cut: it acts once, at the first run where the count reads 1 after it was armed. */
function onTheCut(f: any, act: () => void): void {
  let armed = false
  f.container.autorun(() => {
    const count = f.model.count
    if (armed && count === 1) {
      armed = false
      act()
    }
  })
  armed = true
}

describe('localFork and the observer', () => {
  it('KT36 [b)] the cut: one entry seen, on the step given as the head; detached never read true', async () => {
    const f: any = open().f
    const s = await counts(f, 3)
    const view = sees(f)
    const kept = batchesOf(f.container)
    const detached = onModel(f, () => { void f.detached })
    const before = view.seen.length

    f.localFork(1)
    expect(view.seen.slice(before)).toEqual([[1, 1, false, s[1]]])
    expect(kept).toHaveLength(1)
    expect(detached.runs()).toBe(1)
  })

  it('KT37 [b)] the cut and the write: two entries seen, both at the head; two batches', async () => {
    const run = open()
    const f: any = run.f
    const t: any = twin().f
    await t.actions.setCount(1)
    await f.actions.setCount(1)
    const step1 = getSnapshot(f.model)
    const b = await stepOf(t, t => t.actions.setTitle('a'))
    await f.actions.setCount(7)
    await f.actions.setCount(8)
    expect(f.history.tip).toBe(3)
    const view = sees(f)
    const kept = batchesOf(f.container)
    const detached = onModel(f, () => { void f.detached })
    const before = view.seen.length

    f.localFork(1, b)
    expect(view.seen.slice(before)).toEqual([[1, 1, false, step1], [2, 2, false, getSnapshot(t.model)]])
    expect(kept).toHaveLength(2)
    expect(detached.runs()).toBe(1)
    expect(f.history.at(2).stamp).toEqual(stampIn(b))
  })

  it('KT38 [b)] between the two commits: the branch has left, and the acts on time are INSTANCE_BUSY', async () => {
    const { f, b } = await forked()
    const told: Array<string | undefined> = []
    onTheCut(f, () => {
      told.push(
        code(() => f.history.at(2)), code(() => f.rewindTo(0)), code(() => f.history.trim(1)), code(() => f.localFork(1)),
      )
    })

    f.localFork(1, b)
    expect(told).toEqual(['OUT_OF_BUFFER', 'INSTANCE_BUSY', 'INSTANCE_BUSY', 'INSTANCE_BUSY'])
  })

  // CONTRACT-QUESTION: h) says the trial `history-detached-queue` gains KT39 to KT41; j), group 6, puts them in this file, with
  // the setup of KT37. They are here; the trial is brought as it is (c730fe7)
  it('KT39 [h)] a call made by an observer the cut woke waits, and is presented on the state written', async () => {
    const { f, b } = await forked()
    let call: Promise<unknown> | undefined
    let error: unknown
    onTheCut(f, () => { error = thrown(() => { call = f.actions.setNote('late') }) })

    f.localFork(1, b)
    await call
    await settle()
    expect(error).toBeUndefined()
    expect(call).toBeDefined()
    expect(f.stepId).toBe(3)
    expect(f.model.note).toBe('late')
    expect(f.history.at(3).stamp.on.step).toBe(2)
  })

  it.each<[string, boolean]>([['cancelable', true], ['not cancelable', false]])(
    'KT40 [h)] a %s asynchronous action in flight across the cut and the write',
    async (_name, isCancelable) => {
      const gate = deferred()
      const { run, f, b } = await forked({ base: () => slowBase(gate, isCancelable) })

      const call = f.actions.slow()
      f.localFork(1, b)
      gate.resolve()
      await call
      await settle()
      if (isCancelable) {
        expect(last(run.journal).status).toBe('discarded')
        expect(last(run.journal).reason.code).toBe('STALE_PROPOSAL')
        expect(f.stepId).toBe(2)
      } else {
        expect(f.stepId).toBe(3)
        expect(f.history.at(3).stamp.on).toEqual({ epoch: 0, step: 2 })
      }
    },
  )

  it('KT41 [h)] the arrival: a call that resolves while the awaited reaction of the arrival waits is queued', async () => {
    const t: any = twin({ origin: 'a' }).f
    const b = await stepOf(t, t => t.actions.setCount(4))
    const gate = deferred()
    const writes: Write[] = []
    const base = slowBase(gate, false)
      .addStepReaction(persist(writes, { when: ({ outcome }: any) => outcome === undefined }))
    const f: any = open({}, base).f
    const view = sees(f)

    const call = f.actions.slow()
    f.localFork(0, b)
    await settle()
    expect(writes).toHaveLength(1)
    gate.resolve()
    await settle()
    expect(f.stepId).toBe(1)
    writes[0].done()
    await call
    await settle()
    expect(f.stepId).toBe(2)
    expect(f.model.title).toBe('s')
    expect(f.history.at(2).stamp.on).toEqual({ epoch: 0, step: 1 })
    expect(writes).toHaveLength(1)
    expect(view.seen.filter(entry => entry[2] === true)).toEqual([])
  })

  it('KT42 [b)] the representation sees one landing', async () => {
    const c = counting()
    const { f, b } = await forked({ fBase: () => boardBase().setRepresentation(c.fn) })
    const before = c.calls.n

    f.localFork(1, b)
    expect(c.calls.n).toBe(before + 1)
  })

  it('KT43 [b), why two commits] the batch adds a row under the id of a row the cut removes', async () => {
    const f: any = open({ origin: 'a' }).f
    const t: any = twin({ origin: 'a' }).f
    await f.actions.addTodo('d')
    const b = await stepOf(t, t => t.actions.addTodo('e'))
    const id = f.idOf(f.model.todos.at(3))
    expect(t.idOf(t.model.todos.at(3))).toBe(id)

    f.localFork(0, b)
    expect(f.idOf(f.model.todos.at(3))).toBe(id)
    expect(f.model.todos.at(3).label).toBe('e')
  })

  it('KT44 [b), all or nothing] a write that fails after the cut: the branch is given back, and the observer saw both', async () => {
    const { f, b } = await forked({ second: t => t.actions.setCount(5) })
    const bad = copy(b)
    bad.patches.find((p: any) => p.path.endsWith('/count')).value = 'five'
    const snapshot = getSnapshot(f.model)
    const batches = [f.history.at(2).batch, f.history.at(3).batch]
    const view = sees(f)
    const before = view.seen.length

    expect(thrown(() => f.localFork(1, bad))?.code).toBe('BAD_PATCH')
    expect(getSnapshot(f.model)).toEqual(snapshot)
    expect([f.stepId, f.history.tip]).toEqual([3, 3])
    is(f.history.at(2).batch, batches[0])
    is(f.history.at(3).batch, batches[1])
    expect(view.seen.slice(before)).toHaveLength(2)
    expect(last(view.seen)).toEqual([3, 3, false, snapshot])
    expect(view.seen.filter(entry => entry[2] === true)).toEqual([])
  })

  it('KT45 [e)] a list of batches is refused', async () => {
    const { run, f, b } = await forked()
    expect(still(run, () => f.localFork(1, [b]))?.code).toBe('INVALID_VALUE')
  })
})

// ---- KT46, KT47, KT49: what a written batch is checked for (KT48 is P36, above) ---------------------------------------------

describe('what a written batch is checked for', () => {
  it('KT46 [f)] the type: a path that names no field, or an added todo that lacks its $id: BAD_PATCH', async () => {
    const run = open()
    const f: any = run.f
    const t: any = twin().f
    const b = await stepOf(t, t => t.actions.addTodo('d'))

    const unknown = copy(b)
    unknown.patches.push({ op: 'replace', path: '/model/nope', value: 1 })
    expect(still(run, () => f.localFork(f.history.tip, unknown))?.code).toBe('BAD_PATCH')

    const bare = copy(b)
    const added = bare.patches.find((p: any) => p.value !== null && typeof p.value === 'object' && p.value.label === 'd')
    expect(added.value.$id).toBeDefined()
    delete added.value.$id
    expect(still(run, () => f.localFork(f.history.tip, bare))?.code).toBe('BAD_PATCH')
  })

  it('KT47 [f)] not the acceptors: a written step may hold what the acceptor of the instance refuses', async () => {
    const strict = (createContainer(Board) as any)
      .addAcceptor('setCount', {
        condition: (_m: any, n: number) => n >= 0 || refuse('NEGATIVE'),
        mutator: (m: any, n: number) => { m.count = n },
      })
      .addControlState('POSITIVE', ({ data }: any) => data.count > 0)
      .addControlState('BIG', ({ data }: any) => data.count > 5)
      .addActions({ setCount: (n: number) => [{ type: 'setCount', payload: n }] })
    const f: any = open({}, strict).f
    await f.actions.setCount(-1)
    expect(f.lastProposal.status).toBe('rejected')
    const t: any = twin().f
    const b = await stepOf(t, t => t.actions.setCount(-5))

    f.localFork(f.history.tip, b)
    expect(f.model.count).toBe(-5)
  })

  /** A node of origin `a` whose step 1 carries the number 3: two proposals that make no step, then `setCount(5)`. */
  async function third(): Promise<any> {
    const t: any = twin({ origin: 'a' }).f
    await t.actions.never()
    await t.actions.setCount(0)
    const b = await stepOf(t, t => t.actions.setCount(5))
    expect([stampIn(b).step, stampIn(b).n]).toEqual([1, 3])
    return b
  }

  it('KT49 [b), the count] the count of the proposals stays above what the stamp written names', async () => {
    const b = await third()
    const f: any = open({ origin: 'a' }).f
    f.localFork(0, b)
    await f.actions.setCount(1)
    expect(f.history.at(2).stamp.n).toBe(4)
  })

  it('KT49 [b), the count] a write that fails leaves the count', async () => {
    const bad = copy(await third())
    bad.patches.find((p: any) => p.path.endsWith('/count')).value = 'five'
    const g: any = open({ origin: 'a' }).f
    expect(thrown(() => g.localFork(0, bad))?.code).toBe('BAD_PATCH')
    await g.actions.setCount(1)
    expect(g.history.at(1).stamp.n).toBe(1)
  })
})

// ---- KT51 to KT57: a cut in several transactions, and what fails (from the review of the code) --------------------------------

/** A patch that Crafter refuses in the call (`BAD_PATCH`): the board has no such field. */
const nope = (): any => ({ op: 'replace', path: '/nope', value: 1 })

/** A patch that Crafter takes in the call and refuses at the commit (`REQUIRED_SLOT_VACATED`), as T-c of `history-rewind`. */
const vacate = (): any => ({ op: 'remove', path: '/model/meta' })

/** The base of H51: the board, `putBack`, and a transformation; `more` actions when a case needs them. */
const putBackBase = (transformation: any, more: any = {}): any =>
  boardBase()
    .addAcceptor('putBack', { mutator: (m: any, entry: any) => { m.todos.push(entry) } })
    .addActions({ putBack: (entry: any) => [{ type: 'putBack', payload: entry }], ...more })
    .setRepresentation(transformation)

/**
 * An open instance of the base of H51 and its three steps (`removeFirst`, `putBack` of the removed id, `setCount(3)`), with the
 * four snapshots and the batches a subscriber was given: the walk to 0 is cut at step 1.
 */
async function removedAndPutBack(more: any = {}): Promise<any> {
  const c = counting()
  const run = open({}, putBackBase(c.fn, more))
  const f: any = run.f
  const kept = batchesOf(f.container)
  const idA = f.idOf(f.model.todos.at(0))
  const s: any[] = [getSnapshot(f.model)]
  const acts: Array<() => Promise<void>> = [
    () => f.actions.removeFirst(),
    () => f.actions.putBack({ $id: idA, label: 'a', done: false }),
    () => f.actions.setCount(3),
  ]
  for (const act of acts) {
    await act()
    s.push(getSnapshot(f.model))
  }
  expect(f.idOf(f.model.todos.at(2))).toBe(idA)
  return { run, f, s, kept, calls: c.calls }
}

/** The batch of `setTitle('x')`, the first step of a node of the base of H51. */
const titleBatch = async (): Promise<{ t: any; b: any }> => {
  const t: any = twin({}, putBackBase(counting().fn)).f
  const b = await stepOf(t, t => t.actions.setTitle('x'))
  return { t, b }
}

/** The base of T-c: a required node `meta`, and a cancelable `slow` that waits for `gate`. */
function metaBase(gate: { promise: Promise<void> } = deferred(), transformation?: any): any {
  const Meta = model('Meta', { v: num })
  const Doc = model('Doc', { count: num, meta: Meta })
  const base = (createContainer(Doc) as any)
    .addAcceptor('setCount', { mutator: (m: any, count: number) => { m.count = count } })
    .addActions({
      setCount: (n: number) => [{ type: 'setCount', payload: n }],
      slow: { isAsync: true, isCancelable: true, action: async () => { await gate.promise; return [{ type: 'setCount', payload: 9 }] } },
    })
  return transformation === undefined ? base : base.setRepresentation(transformation)
}
const metaInput = (): any => ({ count: 0, meta: { v: 1 } })

describe('a cut in several transactions', () => {
  it('KT51 [b), the cut] an id removed and added again: two batches, a real state between, one landing', async () => {
    const { f, s, calls } = await removedAndPutBack()
    const view = sees(f)
    const kept = batchesOf(f.container)
    const detached = onModel(f, () => { void f.detached })
    const before = view.seen.length
    const transformed = calls.n

    f.localFork(0)
    expect(getSnapshot(f.model)).toEqual(s[0])
    expect([f.stepId, f.history.tip, f.history.length]).toEqual([0, 0, 0])
    expect(kept).toHaveLength(2)
    expect(view.seen.slice(before)).toEqual([[1, 1, false, s[1]], [0, 0, false, s[0]]])
    expect(detached.runs()).toBe(1)
    expect(calls.n).toBe(transformed + 1)
    expect(code(() => f.history.at(1))).toBe('OUT_OF_BUFFER')

    await f.actions.setCount(9)
    expect(f.stepId).toBe(1)
    expect(f.history.at(1).stamp.on).toEqual({ epoch: 0, step: 0 })
  })

  it('KT52 [b), the cut and the write] the same cut, then the write: three batches', async () => {
    const { f, s } = await removedAndPutBack()
    const { t, b } = await titleBatch()
    const view = sees(f)
    const kept = batchesOf(f.container)
    const before = view.seen.length

    f.localFork(0, b)
    expect(kept).toHaveLength(3)
    expect(view.seen.slice(before)).toEqual([[1, 1, false, s[1]], [0, 0, false, s[0]], [1, 1, false, getSnapshot(t.model)]])
  })

  it('KT53 [b), all or nothing] a write that fails after that cut: the branch is given back through the same state between', async () => {
    const gate = deferred()
    const slow = { isAsync: true, isCancelable: true, action: async () => { await gate.promise; return [{ type: 'setTitle', payload: 's' }] } }
    const { run, f, s } = await removedAndPutBack({ slow })
    const { b } = await titleBatch()
    const bad = copy(b)
    // CONTRACT-QUESTION: the batch of `setTitle` holds no patch of `/count`; "'five' on /count" is read as one patch added
    bad.patches.push({ op: 'replace', path: '/model/count', value: 'five' })
    const batches = [1, 2, 3].map(k => f.history.at(k).batch)
    const view = sees(f)
    const before = view.seen.length
    const call = f.actions.slow()

    expect(thrown(() => f.localFork(0, bad))?.code).toBe('BAD_PATCH')
    expect(getSnapshot(f.model)).toEqual(s[3])
    expect([f.stepId, f.history.tip]).toEqual([3, 3])
    ;[1, 2, 3].forEach((k, i) => is(f.history.at(k).batch, batches[i]))
    expect(view.seen.slice(before).map(entry => entry[0])).toEqual([1, 0, 1, 3])
    expect(view.seen.filter(entry => entry[2] === true)).toEqual([])

    gate.resolve()
    await call
    await settle()
    expect(last(run.journal).status).toBe('discarded')
    expect(last(run.journal).reason.code).toBe('STALE_PROPOSAL')
  })
})

describe('a cut, a put-back or a write that is refused', () => {
  it('KT54 [b), a cut that fails] refused at its commit: nothing moved, nothing told, a call in flight is not stale', async () => {
    const gate = deferred()
    const run = open({}, metaBase(gate), metaInput())
    const f: any = run.f
    const kept = batchesOf(f.container)
    await f.actions.setCount(1)
    await f.actions.setCount(2)
    kept[1].inverse.push(vacate())
    const second = f.history.at(2).batch
    const snapshot = getSnapshot(f.model)
    const batchId = f.container.batchId
    const reader = onModel(f, () => { void f.model.count; void f.stepId; void f.history.tip; void f.history.length })
    const call = f.actions.slow()

    expect(thrown(() => f.localFork(1))?.code).toBe('REQUIRED_SLOT_VACATED')
    expect(getSnapshot(f.model)).toEqual(snapshot)
    expect([f.stepId, f.history.tip, f.history.length]).toEqual([2, 2, 2])
    is(f.history.at(2).batch, second)
    expect(f.container.batchId).toBe(batchId)
    expect(reader.runs()).toBe(1)

    gate.resolve()
    await call
    await settle()
    expect(last(run.journal).status).toBe('stepped')
    expect(f.stepId).toBe(3)
    await f.actions.setCount(5)
    expect([f.stepId, f.model.count]).toEqual([4, 5])
  })

  it('KT55 [b), a cut that fails] refused after a first transaction committed: put back, as a navigation that fails', async () => {
    const { f, s, kept: given, calls } = await removedAndPutBack()
    given[0].inverse.push(nope())
    const batches = [1, 2, 3].map(k => f.history.at(k).batch)
    const batchId = f.container.batchId
    const view = sees(f)
    const before = view.seen.length
    const transformed = calls.n

    expect(thrown(() => f.localFork(0))?.code).toBe('BAD_PATCH')
    expect(getSnapshot(f.model)).toEqual(s[3])
    expect([f.stepId, f.history.tip]).toEqual([3, 3])
    expect(view.seen.filter(entry => entry[2] === true)).toEqual([])
    ;[1, 2, 3].forEach((k, i) => is(f.history.at(k).batch, batches[i]))
    expect(f.container.batchId).toBe(batchId + 2)
    expect(view.seen.slice(before).map(entry => entry[0])).toEqual([1, 3])
    // TL10, as T-b: the transformation of a navigation that fails does not run
    expect(calls.n).toBe(transformed)
  })

  it('KT56 [b), a put-back that fails] the instance stays, attached, on the step it reached, and the error is told', async () => {
    const c = collecting()
    const transformation = counting(({ data }: any) => ({ count: data.count }))
    const f: any = open(c.options, metaBase(deferred(), transformation.fn), metaInput()).f
    const t: any = twin({}, metaBase(), metaInput()).f
    const kept = batchesOf(f.container)
    await t.actions.setCount(1)
    await f.actions.setCount(1)
    const b = await stepOf(t, t => t.actions.setCount(5))
    await f.actions.setCount(7)
    const second = getSnapshot(f.model)
    await f.actions.setCount(8)
    const bad = copy(b)
    bad.patches.find((p: any) => p.path.endsWith('/count')).value = 'five'
    kept[2].patches.push(vacate())
    const transformed = transformation.calls.n

    expect(thrown(() => f.localFork(1, bad))?.code).toBe('BAD_PATCH')
    expect(c.errors.map((e: any) => e.code)).toEqual(['REQUIRED_SLOT_VACATED'])
    // CONTRACT-QUESTION: b) has the way back in one transaction as a rule, so a refusal at its commit would leave the instance
    // on step 1; step 2 supposes that the way back stops only before the entry that is refused
    expect([f.stepId, f.history.tip, f.detached]).toEqual([2, 2, false])
    expect(getSnapshot(f.model)).toEqual(second)
    expect(code(() => f.history.at(3))).toBe('OUT_OF_BUFFER')
    expect(transformation.calls.n).toBe(transformed + 1)

    await f.actions.setCount(9)
    expect(f.stepId).toBe(3)
  })

  it('KT57 [b), f)] a write refused at its commit: nothing changes at the tip; after a cut the branch is given back', async () => {
    const run = open({}, metaBase(), metaInput())
    const f: any = run.f
    const t: any = twin({}, metaBase(), metaInput()).f
    await t.actions.setCount(1)
    // three calls that make no step and take a number each: the stamp of the batch then names a number above the count of `f`
    for (let i = 0; i < 3; i++) await t.actions.setCount(1)
    const b = copy(await stepOf(t, t => t.actions.setCount(2)))
    expect(stampIn(b).n).toBe(5)
    b.patches.push(vacate())
    await f.actions.setCount(1)

    expect(still(run, () => f.localFork(f.history.tip, b))?.code).toBe('REQUIRED_SLOT_VACATED')

    await f.actions.setCount(7)
    await f.actions.setCount(8)
    const batches = [f.history.at(2).batch, f.history.at(3).batch]
    const snapshot = getSnapshot(f.model)

    expect(thrown(() => f.localFork(1, b))?.code).toBe('REQUIRED_SLOT_VACATED')
    expect(getSnapshot(f.model)).toEqual(snapshot)
    expect([f.stepId, f.history.tip]).toEqual([3, 3])
    is(f.history.at(2).batch, batches[0])
    is(f.history.at(3).batch, batches[1])

    await f.actions.setCount(9)
    expect(f.history.at(4).stamp.n).toBe(4)
  })
})
