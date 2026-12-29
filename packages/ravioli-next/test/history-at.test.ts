/**
 * K1, the open history: `history.at(step)` and the calls kept (spec/K1-OPEN-HISTORY.md, c) and j)): P4, P5, P13 and P18 of lot
 * 4, edited as j) says, P17 and P46 written from the held list, then KT10 to KT20. Written before any code of K1.
 */
import { accepted, persist, rejected } from './awaited-rig'
import type { Write } from './awaited-rig'
import { code, counts, hist, keeps, open, stampIn, stampOf, stepOf, twin } from './history-rig'
import { compose } from './rig'
import { batchesOf, boardBase, deferred, getSnapshot, is, quiet, settle } from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const frozen = (...values: any[]): void => {
  for (const v of values) expect(Object.isFrozen(v)).toBe(true)
}

describe('the steps of an open history, read', () => {
  it('P4 [c), TL32, TL3] a step: its stamp and its calls, frozen, the same list at two reads', async () => {
    const f: any = open().f
    await f.actions.setCount(1)
    const e = f.history.at(1)
    expect(Object.keys(e).sort()).toEqual(['batch', 'calls', 'stamp'])
    expect(e.stamp).toEqual(stampOf(f))
    expect([e.stamp.origin, e.stamp.n]).toEqual([f.lastProposal.proposalId.origin, f.lastProposal.proposalId.n])
    expect(e.calls).toEqual([{ name: 'setCount', args: [1] }])
    frozen(e, e.calls, e.calls[0], e.calls[0].args)
    is(f.history.at(1).calls, e.calls)
  })

  it('P5 [c), TL32, TL24] what makes no step is not on the path; the next step is, with the number 3', async () => {
    const f: any = open().f
    await f.actions.never()
    expect(f.lastProposal.status).toBe('rejected')
    await f.actions.setCount(0)
    expect(f.lastProposal.status).toBe('unchanged')
    expect(f.history.tip).toBe(0)

    await f.actions.setCount(1)
    expect(f.history.tip).toBe(1)
    expect(f.history.at(1).stamp.n).toBe(3)
  })

  it('P13 [c), TL32, TL6] a step refused at its commit leaves the path as it was, and gives its number back', async () => {
    const f: any = open({}, boardBase().addExclusion(['POSITIVE', 'BIG'])).f
    await f.actions.setCount(3)
    const kept = batchesOf(f.container)
    const read = (): any => ({
      snapshot: getSnapshot(f.model), stepId: f.stepId, epoch: f.epoch, batchId: f.container.batchId,
      length: f.history.length, oldest: f.history.oldest, tip: f.history.tip, detached: f.detached,
    })
    const before = read()

    expect((await rejected(f.actions.setCount(7)))?.code).toBe('EXCLUSION_VIOLATED')
    expect(read()).toEqual(before)
    expect(kept).toHaveLength(0)
    expect(code(() => f.history.at(2))).toBe('OUT_OF_BUFFER')

    await f.actions.setCount(2)
    expect(f.history.at(2).stamp.n).toBe(2)
  })

  it('P18 [c), TL32, TL3] an asynchronous action: its step is on the position it was examined on, and second', async () => {
    const gate = deferred()
    const base = boardBase().addActions({
      slow: { isAsync: true, action: async () => { await gate.promise; return [{ type: 'setTitle', payload: 's' }] } },
    })
    const f: any = open({}, base).f
    const call = f.actions.slow()
    await f.actions.setCount(1)
    gate.resolve()
    await call
    await settle()
    expect(f.history.tip).toBe(2)
    expect(f.history.at(2).stamp.on).toEqual({ epoch: 0, step: 1 })
    expect(f.history.at(2).calls).toEqual([{ name: 'slow', args: [] }])
    expect(f.history.at(1).calls).toEqual([{ name: 'setCount', args: [1] }])
  })

  it('P17 [TL30, TL44] an open history runs the reactions of its factory, and a factory that declares none runs none', async () => {
    const reacting = (): { base: any; ran: { counted: number; atInit: number; awaited: number } } => {
      const ran = { counted: 0, atInit: 0, awaited: 0 }
      const base = boardBase()
        .addStepReaction({
          runOnInit: false, when: accepted('setCount'),
          do: ({ actions }: any) => { ran.counted++; actions.setTitle('r') },
        })
        .addStepReaction({ do: () => { ran.atInit++ } })
        .addStepReaction({ runOnInit: false, awaited: true, do: () => { ran.awaited++; return Promise.resolve() } })
      return { base, ran }
    }
    const a = reacting()
    const b = reacting()
    const f: any = open({}, a.base).f
    expect(a.ran.atInit).toBe(1)
    const t: any = twin({}, b.base).f

    await f.actions.setCount(1)
    await t.actions.setCount(1)
    await settle()
    expect(a.ran).toEqual(b.ran)
    expect([f.stepId, f.history.tip]).toEqual([2, 2])
    expect([f.history.at(1).stamp.from, f.history.at(2).stamp.from]).toEqual(['action', 'reaction'])
    expect([f.history.at(1).stamp.n, f.history.at(2).stamp.n]).toEqual([1, 2])
    expect(f.history.at(2).calls).toEqual([{ name: 'setTitle', args: ['r'] }])
    expect(f.model.title).toBe('r')
    expect(stampOf(f).from).toBe('reaction')

    const g: any = open().f
    await g.actions.setCount(1)
    expect([g.stepId, g.history.tip]).toEqual([1, 1])
    expect(g.history.at(1).stamp.from).toBe('action')
    expect(g.model.title).toBe('Board')
  })

  it('P46 [TL32, TL30] several calls joined into one step by the reactions are one entry, its calls in their order', async () => {
    const base = boardBase()
      .addStepReaction({ runOnInit: false, when: accepted('setCount'), do: ({ actions }: any) => actions.setTitle('r') })
      .addStepReaction({ runOnInit: false, when: accepted('setCount'), do: ({ actions }: any) => actions.setNote('s') })
    const f: any = open({}, base).f
    await f.actions.setCount(1)
    expect([f.stepId, f.history.tip]).toEqual([2, 2])
    const e = f.history.at(2)
    expect(e.stamp.from).toBe('reaction')
    expect(e.calls).toEqual([{ name: 'setTitle', args: ['r'] }, { name: 'setNote', args: ['s'] }])
    expect(JSON.parse(JSON.stringify(e.calls))).toEqual(e.calls)
  })
})

describe('history.at and the calls', () => {
  it('KT10 [c)] a history that keeps the calls: batch, calls, stamp; frozen; the same calls and batch at two reads', async () => {
    const f: any = keeps().f
    const kept = batchesOf(f.container)
    await f.actions.setCount(1)
    const e = f.history.at(1)
    expect(Object.keys(e).sort()).toEqual(['batch', 'calls', 'stamp'])
    expect(e.calls).toEqual([{ name: 'setCount', args: [1] }])
    frozen(e, e.calls, e.calls[0], e.calls[0].args)
    is(e.batch, kept[0])
    const again = f.history.at(1)
    is(again.calls, e.calls)
    is(again.batch, e.batch)
  })

  it('KT11 [c)] a history that does not keep the calls: calls undefined, stamp and batch there', async () => {
    const f: any = hist(true).f
    await f.actions.setCount(1)
    const e = f.history.at(1)
    expect(e.calls).toBeUndefined()
    expect(e.stamp).toEqual(stampOf(f))
    expect(e.batch).toBeDefined()
  })

  it('KT12 [c)] the refusals', async () => {
    const f: any = keeps().f
    await counts(f, 2)
    for (const step of [0, 3]) expect([step, code(() => f.history.at(step))]).toEqual([step, 'OUT_OF_BUFFER'])
    for (const bad of [-1, 1.5, '1']) {
      expect([String(bad), code(() => f.history.at(bad))]).toEqual([String(bad), 'INVALID_VALUE'])
    }
    expect(code(() => f.history.at())).toBe('INVALID_VALUE')
  })

  it('KT13 [c)] a plain read: a computed does not run again; allowed in an observer a step woke, and while detached', async () => {
    const f: any = keeps().f
    await f.actions.setCount(1)

    let runs = 0
    const computed = f.container.computed(() => { runs++; return f.history.at(1).stamp.step })
    f.container.autorun(() => { void computed.get() })
    expect(computed.get()).toBe(1)
    const before = runs

    let armed = false
    const told: number[] = []
    f.container.autorun(() => {
      if (f.model.count === 2 && armed) {
        armed = false
        told.push(f.history.at(1).stamp.step)
      }
    })
    armed = true
    await f.actions.setCount(2)
    expect(told).toEqual([1])
    expect(runs).toBe(before)

    f.rewindTo(0)
    expect(f.history.at(2).stamp.step).toBe(2)
  })

  it('KT14 [c)] what makes no step keeps nothing (a pin, green)', async () => {
    const f: any = hist(true).f
    await f.actions.never()
    try { await f.actions.blocked() } catch { /* what a refused guard does is not asserted */ }
    expect(f.history.tip).toBe(0)
  })

  it('KT15 [c)] a call discarded at its turn is not among the calls', async () => {
    const base = boardBase()
      .addStepReaction({ runOnInit: false, when: accepted('setCount'), do: ({ actions }: any) => actions.setTitle('r') })
      .addStepReaction({ runOnInit: false, when: accepted('setCount'), do: ({ actions }: any) => actions.blocked() })
    const f: any = keeps({}, base).f
    await f.actions.setCount(1)
    await settle()
    expect(f.history.at(2).calls).toEqual([{ name: 'setTitle', args: ['r'] }])
  })

  it('KT16 [c)] a held step: the calls are there, the batch after the release; an undone step leaves', async () => {
    const writes: Write[] = []
    const f: any = keeps({}, boardBase().addStepReaction(persist(writes))).f
    const first = f.actions.setCount(1)
    await settle()
    expect(f.history.at(1).batch).toBeUndefined()
    expect(f.history.at(1).calls).toEqual([{ name: 'setCount', args: [1] }])
    writes[0].done()
    await first
    expect(f.history.at(1).batch).toBeDefined()

    const second = rejected(f.actions.setCount(2))
    await settle()
    writes[1].fail(new Error('down'))
    await second
    await settle()
    expect(code(() => f.history.at(2))).toBe('OUT_OF_BUFFER')
  })

  it('KT17 [c)] a step refused at its commit leaves no entry, and the next one has the calls of its own call only', async () => {
    const f: any = keeps({}, boardBase().addExclusion(['POSITIVE', 'BIG'])).f
    await f.actions.setCount(3)
    expect((await rejected(f.actions.setCount(7)))?.code).toBe('EXCLUSION_VIOLATED')
    expect(code(() => f.history.at(2))).toBe('OUT_OF_BUFFER')
    await f.actions.setCount(2)
    expect(f.history.at(2).calls).toEqual([{ name: 'setCount', args: [2] }])
  })

  it('KT18 [c)] a step made by compose: calls undefined', async () => {
    const f: any = keeps().f
    await f.compose((a: any) => [a.setCount(1), a.setTitle('x')])
    expect(f.history.tip).toBe(1)
    expect(f.history.at(1).calls).toBeUndefined()
  })

  it('KT18 [c), the function form] one call, under its own name and with its own arguments', async () => {
    const base = boardBase()
      .addActions(({ actions }: any) => ({ both: () => compose(actions.setCount(7), actions.setTitle('h')) }))
    const f: any = keeps({}, base).f
    await f.actions.both()
    expect(f.history.at(1).calls).toEqual([{ name: 'both', args: [] }])
    expect([f.model.count, f.model.title]).toEqual([7, 'h'])
  })

  it('KT19 [c)] a step written by localFork: calls undefined, the stamp of the batch', async () => {
    const f: any = open().f
    const t: any = twin().f
    const b = await stepOf(t, t => t.actions.setCount(4))
    f.localFork(f.history.tip, b)
    const e = f.history.at(1)
    expect(e.calls).toBeUndefined()
    expect(e.stamp).toEqual(stampIn(b))
  })

  it('KT20 [c), g)] the arguments are the values of the caller, by reference and not frozen', async () => {
    const base = boardBase().addActions({ mark: (o: { text: string }) => [{ type: 'setNote', payload: o.text }] })
    const f: any = keeps({}, base).f
    const o = { text: 'marked' }
    await f.actions.mark(o)
    const arg = f.history.at(1).calls[0].args[0]
    is(arg, o)
    expect(Object.isFrozen(o)).toBe(false)
  })

  it.each<[string, typeof keeps]>([['{ calls: true }', keeps], ['{ open: true }', open]])(
    'KT58 [c)] %s: nothing of a refused step of several calls leaks; a step of several calls has each of them, in order',
    async (_name, make) => {
      const base = boardBase()
        .addExclusion(['POSITIVE', 'BIG'])
        // two calls joined into one step, refused at its commit by the exclusion (count 7)
        .addStepReaction({
          runOnInit: false, when: accepted('reverse'),
          do: ({ actions }: any) => { actions.setTitle('lost'); actions.setCount(7) },
        })
        // three calls joined into one step, which stands
        .addStepReaction({
          runOnInit: false, when: accepted('toggle'),
          do: ({ actions }: any) => { actions.setTitle('r'); actions.setCount(2); actions.setNote('s') },
        })
      const f: any = make({}, base).f

      await rejected(f.actions.reverse())
      await settle()
      expect([f.history.tip, f.model.title, f.model.count]).toEqual([1, 'Board', 0])
      await f.actions.setTitle('z')
      expect(f.history.tip).toBe(2)
      expect(f.history.at(2).calls).toEqual([{ name: 'setTitle', args: ['z'] }])
      expect(f.history.at(2).calls).toHaveLength(1)

      await f.actions.toggle(0)
      await settle()
      expect(f.history.tip).toBe(4)
      const calls = f.history.at(4).calls
      expect(calls).toHaveLength(3)
      for (let i = 0; i < 3; i++) {
        expect([i, i in calls, calls[i] !== undefined]).toEqual([i, true, true])
        frozen(calls[i], calls[i].args)
      }
      expect(calls.map((c: any) => [c.name, c.args])).toEqual([['setTitle', ['r']], ['setCount', [2]], ['setNote', ['s']]])
      frozen(calls)
    },
  )
})
