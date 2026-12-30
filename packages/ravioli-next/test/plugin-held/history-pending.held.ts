/**
 * PLUGIN, NOT THE CORE, AND NOT RUN (the name is no `.test.ts`). The sixteen tests of `history-pending.test.ts` of lot 4
 * (commits fede040, e9c508e) and P42 of `history-local-fork.test.ts` that spec/K1-OPEN-HISTORY.md, j), gives to the plugin:
 * P3, P6, P7 (a) to (e), P8, P9, P10 (two), P11, P12, P15, P42, P45 (two). Bodies as lot 4 wrote them. Its contract is to
 * settle: P7 (a) to (e) are its own or withdrawn with TL32's form of a proposal; P45 is to be written again (`trim` is refused
 * while detached: a confirmation received then trims after `fastForward()`). The core's nine are in `history-open.test.ts` and
 * `history-at.test.ts`.
 */
import { copy, counts, stepOf } from '../history-rig'
import { all, compose } from '../rig'
import { boardBase, counting, getSnapshot, is, isnt, onModel, quiet as silence, thrown } from '../r5-rig'
import { pendingOf, pred, quiet, twin } from './rig'

beforeEach(silence)
afterEach(() => { jest.restoreAllMocks() })

const ns = (f: any): number[] => f.pending.map((p: any) => p.id.n)

const frozen = (...values: any[]): void => {
  for (const v of values) expect(Object.isFrozen(v)).toBe(true)
}

/** An item of `pending`, and everything Ravioli made in it, is frozen. */
function frozenItem(item: any): void {
  frozen(item, item.id, item.on, item.proposal, item.actions)
  for (const part of item.proposal) {
    frozen(part)
    if (part.all !== undefined) frozen(part.all, ...part.all)
  }
  for (const names of item.actions) if (names !== null) frozen(names)
}

describe('plugin: at creation and the list', () => {
  it('P3 [TL31, TL32, TL33] at creation: confirmed 0, pending empty, not provisional, step 0', () => {
    const f: any = pred().f
    expect(f.history.confirmed).toBe(0)
    expect(f.pending).toHaveLength(0)
    expect(f.provisional).toBe(false)
    expect(f.stepId).toBe(0)
  })

  it('P6 [TL32] the order is that of the steps, and a new list is made at a change', async () => {
    const f: any = pred().f
    await f.actions.setCount(1)
    await f.actions.setCount(2)
    const second = f.pending
    await f.actions.setCount(3)
    expect(ns(f)).toEqual([1, 2, 3])
    expect(f.pending.map((p: any) => p.on.step)).toEqual([0, 1, 2])
    isnt(f.pending, second)
  })

  /** What (a) and (e) keep of the objects the actions `both` and `keep` gave. */
  const given: { list?: any; mutation?: any; payload?: any } = {}

  const declared = (): any => boardBase()
    .addAcceptor('put', { mutator: (m: any, p: { text: string }) => { m.note = p.text } })
    .addActions({
      keep: () => {
        given.payload = { text: 'kept' }
        given.mutation = { type: 'put', payload: given.payload }
        return [given.mutation]
      },
    })
    .addActions(({ actions }: any) => ({ both: () => (given.list = compose(actions.setCount(7), actions.setTitle('h'))) }))

  const stands = (f: any, actions: any): any => {
    expect(f.pending).toHaveLength(1)
    const item = f.pending[0]
    expect(item.actions).toEqual(actions)
    frozen(f.pending)
    frozenItem(item)
    expect(pendingOf(f)).toEqual(f.pending)
    return item
  }

  it('P7 (a) [TL32] an action of the function form: the handed action, then the outer one', async () => {
    const f: any = pred({}, declared()).f
    await f.actions.both()
    const item = stands(f, [['setCount', 'both'], ['setTitle', 'both']])
    expect(copy(item.proposal)).toEqual([{ type: 'setCount', payload: 7 }, { type: 'setTitle', payload: 'h' }])
    isnt(item.proposal, given.list)
    item.proposal.forEach((m: any, i: number) => isnt(m, given.list[i]))
  })

  it('P7 (b) [TL32] compose with a group: two items of the proposal, three lists of names', async () => {
    const f: any = pred({}, declared()).f
    let gave: any
    await f.compose((a: any) => (gave = [a.setCount(1), all(a.setTitle('t'), a.addTodo('d'))]))
    const item = stands(f, [['setCount'], ['setTitle'], ['addTodo']])
    expect(copy(item.proposal)).toEqual([
      { type: 'setCount', payload: 1 },
      { all: [{ type: 'setTitle', payload: 't' }, { type: 'addTodo', payload: 'd' }] },
    ])
    isnt(item.proposal[0], gave[0][0])
    isnt(item.proposal[1], gave[1])
    isnt(item.proposal[1].all, gave[1].all)
    item.proposal[1].all.forEach((m: any, i: number) => isnt(m, gave[1].all[i]))
  })

  it('P7 (c) [TL32] a mutation made by hand beside a handed part: null, and the mutation is in the proposal', async () => {
    const f: any = pred({}, declared()).f
    const hand = { type: 'setTitle', payload: 'hand' }
    let gave: any
    await f.compose((a: any) => (gave = [a.setCount(1), hand]))
    expect(f.lastProposal.status).toBe('stepped')
    const item = stands(f, [['setCount'], null])
    expect(copy(item.proposal[1])).toEqual(hand)
    isnt(item.proposal[0], gave[0][0])
    isnt(item.proposal[1], hand)
  })

  it('P7 (d) [TL32] a part whose action is disabled keeps the list of its names', async () => {
    const f: any = pred({}, declared()).f
    let gave: any
    await f.compose((a: any) => (gave = [a.setCount(1), a.blocked()]))
    expect(f.lastProposal.status).toBe('stepped')
    const item = stands(f, [['setCount'], ['blocked']])
    expect(copy(item.proposal[1])).toEqual({ type: 'setNote', payload: 'blocked' })
    isnt(item.proposal[0], gave[0][0])
    isnt(item.proposal[1], gave[1][0])
  })

  it('P7 (e) [TL32] no item of the proposal is an object the action gave; an object payload is the one it gave', async () => {
    const f: any = pred({}, declared()).f
    await f.actions.keep()
    const item = stands(f, [['keep']])
    isnt(item.proposal[0], given.mutation)
    is(item.proposal[0].payload, given.payload)
  })
})

describe('plugin: confirm', () => {
  it('P8 [TL31, TL32] confirm moves confirmed and lets the confirmed proposals leave; nothing else moves', async () => {
    const c = counting()
    const run = pred({}, boardBase().setRepresentation(c.fn))
    const f: any = run.f
    await counts(f, 5)
    const kept: any[] = []
    f.container.subscribe((b: any) => { kept.push(b) })
    const reader = onModel(f, () => { void f.model.count })
    const p = f.lastProposal
    const batchId = f.container.batchId
    const lines = run.journal.length
    const transformed = c.calls.n

    f.confirm(2)
    expect(f.history.confirmed).toBe(2)
    expect(ns(f)).toEqual([3, 4, 5])
    expect(f.provisional).toBe(true)

    f.confirm(5)
    expect(f.history.confirmed).toBe(5)
    expect(f.pending).toHaveLength(0)
    expect(f.provisional).toBe(false)

    expect(kept).toHaveLength(0)
    expect(f.container.batchId).toBe(batchId)
    expect(f.stepId).toBe(5)
    is(f.lastProposal, p)
    expect(run.journal).toHaveLength(lines)
    expect(c.calls.n).toBe(transformed)
    expect(reader.runs()).toBe(1)
  })

  it('P9 [TL31, TL33] who wakes, once', async () => {
    const f: any = pred().f
    const readers = [
      () => f.history.confirmed, () => f.pending, () => f.provisional, () => f.stepId, () => f.history.tip, () => f.history.oldest,
    ].map(read => onModel(f, () => { void read() }))
    await counts(f, 5)
    const runs = (): number[] => readers.map(r => r.runs())
    const since = (before: number[]): number[] => runs().map((n, i) => n - before[i])

    let before = runs()
    f.confirm(2)
    expect(since(before)).toEqual([1, 1, 0, 0, 0, 0])

    before = runs()
    f.confirm(5)
    expect(since(before)).toEqual([1, 1, 1, 0, 0, 0])
  })

  it('P10 [TL31] the judgments of confirm: from a computed, and from an observer a step woke', async () => {
    const run = pred()
    const f: any = run.f
    await f.actions.setCount(1)
    const inComputed = f.container.computed(() => { f.confirm('x'); return 1 })
    expect(quiet(run, () => inComputed.get())?.code).toBe('TRANSACTION_IN_COMPUTED')

    let armed = false
    const told: any[] = []
    f.container.autorun(() => {
      if (f.model.count === 2 && armed) {
        armed = false
        told.push(thrown(() => f.confirm(99)))
      }
    })
    armed = true
    await f.actions.setCount(2)
    expect(told.map(e => e?.code)).toEqual(['INSTANCE_BUSY'])
    expect(told[0]?.message).toContain('confirm')
    expect(f.history.confirmed).toBe(0)
  })

  it('P10 [TL31] the judgments of confirm: the argument, the tip, and a word that comes twice or late', async () => {
    const run = pred()
    const f: any = run.f
    await counts(f, 5)
    for (const bad of [undefined, -1, 1.5, '2']) {
      const error = quiet(run, () => (bad === undefined ? f.confirm() : f.confirm(bad)))
      expect([String(bad), error?.code]).toEqual([String(bad), 'INVALID_VALUE'])
    }
    expect(quiet(run, () => f.confirm(6))?.code).toBe('OUT_OF_BUFFER')

    f.confirm(3)
    expect(f.history.confirmed).toBe(3)
    expect(quiet(run, () => f.confirm(3))).toBeUndefined()
    expect(quiet(run, () => f.confirm(1))).toBeUndefined()
  })

  it('P11 [TL31, TL33, TL35] detached: confirm runs, provisional follows the position, no navigation moves confirmed', async () => {
    const f: any = pred().f
    await counts(f, 5)
    const mark = onModel(f, () => { void f.provisional })
    const pending = onModel(f, () => { void f.pending })
    /** The runs that the reader of `provisional` made at this call: one when the value changes (TL33). */
    let seen = mark.runs()
    const woke = (): number => {
      const n = mark.runs() - seen
      seen += n
      return n
    }

    f.rewindTo(1)
    expect([f.provisional, woke()]).toEqual([true, 0])
    expect(pending.runs()).toBe(1)

    f.confirm(3)
    expect(f.history.confirmed).toBe(3)
    expect([f.provisional, woke()]).toEqual([false, 1])
    expect(ns(f)).toEqual([4, 5])
    expect([f.detached, f.stepId]).toEqual([true, 1])
    const runs = pending.runs()

    f.fastForward()
    expect([f.provisional, woke()]).toEqual([true, 1])
    f.rewindTo(3)
    expect([f.provisional, woke()]).toEqual([false, 1])
    f.rewindTo(0)
    expect(woke()).toBe(0)
    f.fastForward(4)
    expect([f.provisional, woke()]).toEqual([true, 1])
    expect(f.history.confirmed).toBe(3)
    expect(pending.runs()).toBe(runs)
  })

  it('P12 [TL33] [Daniel-4.1] the mark switched off: always false, its reader never runs again; the rest is as ever', async () => {
    const f: any = pred({ provisional: false }).f
    const reader = onModel(f, () => { void f.provisional })
    const read = (): void => { expect(f.provisional).toBe(false) }
    for (let i = 1; i <= 3; i++) {
      await f.actions.setCount(i)
      read()
    }
    f.confirm(1)
    read()
    f.rewindTo(0)
    read()
    f.fastForward()
    read()
    expect(reader.runs()).toBe(1)
    expect(ns(f)).toEqual([2, 3])
    expect(f.history.confirmed).toBe(1)
  })
})

describe('plugin: [Daniel-4.2] the history keeps what is not confirmed', () => {
  it('P15 [TL31, TL6] [Daniel-4.2] entries beyond the size stay until confirmed; on a stand-alone instance at most size (a pin)', async () => {
    const f: any = pred({ history: 3 }).f
    await counts(f, 5)
    expect([f.history.length, f.history.oldest, f.history.tip, f.pending.length]).toEqual([5, 0, 5, 5])
    f.rewindTo(0)
    expect(f.stepId).toBe(0)
    f.fastForward()
    expect(f.stepId).toBe(5)

    f.confirm(4)
    expect([f.history.oldest, f.history.length]).toEqual([2, 3])
    await f.actions.setCount(6)
    expect(f.history.oldest).toBe(3)
    f.confirm(6)
    expect([f.history.oldest, f.history.length]).toEqual([3, 3])

    const t: any = twin({ history: 3 }).f
    await counts(t, 5)
    expect([t.history.length, t.history.oldest]).toEqual([3, 2])
  })

  it('P45 [TL31] [Daniel-4.2] a confirm made while detached keeps the way back', async () => {
    const f: any = pred({ history: 3 }).f
    const s = await counts(f, 5)
    f.rewindTo(0)
    f.confirm(5)
    expect(f.history.confirmed).toBe(5)
    expect([f.history.oldest, f.history.length, f.pending.length]).toEqual([0, 5, 0])
    expect([f.stepId, f.detached]).toEqual([0, true])

    f.fastForward()
    expect(f.stepId).toBe(5)
    expect(getSnapshot(f.model)).toEqual(s[5])
    expect([f.history.oldest, f.history.length]).toEqual([0, 5])
    f.rewindTo(0)
    expect(f.stepId).toBe(0)
    f.fastForward()

    await f.actions.setCount(6)
    expect([f.history.oldest, f.history.length]).toEqual([3, 3])
  })

  it('P45 [TL31] [Daniel-4.2] detached on the oldest step that stays: the entries at or below both leave', async () => {
    const f: any = pred({ history: 3 }).f
    await counts(f, 5)
    f.rewindTo(2)
    f.confirm(4)
    expect([f.history.oldest, f.history.length]).toEqual([2, 3])
    f.fastForward()
    expect(f.stepId).toBe(5)
  })
})

describe('plugin: the round', () => {
  it('P42 [TL31, TL34] the round, by hand', async () => {
    const f: any = pred({ origin: 'f' }).f
    const t: any = twin({ origin: 'a' }).f
    f.localFork(await stepOf(t, t => t.actions.setCount(1)))
    f.confirm(1)
    expect(f.history.confirmed).toBe(1)

    const three = async (): Promise<void> => {
      await f.actions.setTitle('x')
      await f.actions.setNote('n')
      await f.actions.addTodo('z')
    }
    await three()
    expect(f.stepId).toBe(4)
    const b = await stepOf(t, t => t.actions.setCount(2))

    expect(f.history.compareTo(1, b.patches).equal).toBe(false)
    f.rewindTo(1)
    f.localFork(b)
    f.confirm(2)
    expect(f.pending).toHaveLength(0)
    expect(f.provisional).toBe(false)
    expect(f.stepId).toBe(2)

    await three()
    expect(f.stepId).toBe(5)
    expect(f.pending).toHaveLength(3)
    expect(f.provisional).toBe(true)
  })
})
