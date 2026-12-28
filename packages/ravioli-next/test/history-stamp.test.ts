/**
 * Time travel, lot 3: the stamp (spec/TIME-TRAVEL.md, TL3, TL4, TL24, TL25, TL27, TL28, TL37, TL38; tests S1 to S22, S34, S36
 * and S37). Written before the code (S37 excepted: added at its review): red until `factory.historySchema` and the root model
 * exist, but S5, S19, S20, S21, S34 (c), S34 (i) and S34 (k), which pin or guard what an instance does today.
 *
 * The tags `[Daniel-1]`, `[Daniel-2]`, `[Daniel-3]`, `[Daniel-4]`, `[Daniel-6]` and `[Daniel-7]` mark what stands on an answer retained by the relay, changeable by Daniel
 * ("Questions for Daniel (lot 3)"); the tests of one answer are grouped. A test compares a stamp by value, the keys of a
 * hydration and the path `/stamp`, never an id with a literal (TL20; S34 (j) builds one id from another).
 */
import { accepted, rejected, start } from './awaited-rig'
import type { Write } from './awaited-rig'
import {
  code, copy, counts, hist, isModelPath, mirrorOf, onlyStamp, same, sorted, stampBefore, stampIn, stampOf, still,
} from './history-rig'
import { all } from './rig'
import {
  batchesOf, boardBase, boardInput, build, collecting, getSnapshot, is, nowOf, onModel, quiet, settle, thrown, wireOf, deferred,
} from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const last = (list: any[]): any => list[list.length - 1]

/** The stamp at creation and after each of `n` steps `setCount(1)` to `setCount(n)`. */
async function stamps(f: any, n: number): Promise<any[]> {
  const st = [stampOf(f)]
  for (let i = 1; i <= n; i++) {
    await f.actions.setCount(i)
    st.push(stampOf(f))
  }
  return st
}

/** A JSON copy of the state of the hydration. */
const stateOf = (f: any): any => copy(f.container.getHydration().state)

const AT_CREATION = { step: 0, origin: null, n: null, from: null, on: null }

/** The same composed call on a board whose history is on and on one whose history is off; `c` set first on both. */
async function composed(c: number): Promise<{ on: any; off: any; kept: any[] }> {
  const on: any = hist(true).f
  const off: any = build(boardBase(), boardInput()).f
  if (c !== 0) for (const f of [on, off]) await f.actions.setCount(c)
  return { on, off, kept: batchesOf(on.container) }
}

describe('the stamp', () => {
  it('S1 [TL3, TL25] at creation: the stamp, the keys of the state and of the hydration, and the model has no stamp', () => {
    const f: any = hist(true).f
    expect(stampOf(f)).toEqual(AT_CREATION)
    expect(sorted(Object.keys(f.container.getHydration().state))).toEqual(['$id', 'model', 'stamp'])
    expect(sorted(Object.keys(f.container.getHydration()))).toEqual(['batch', 'state'])
    const twin: any = build(boardBase(), boardInput()).f
    expect(Object.keys(getSnapshot(f.model))).not.toContain('stamp')
    expect(getSnapshot(f.model)).toEqual(getSnapshot(twin.model))
  })

  it('S2 [TL3, TL4] a step: the stamp names the proposal and the position it was made on', async () => {
    const f: any = hist(true).f
    await f.actions.setCount(1)
    expect(stampOf(f)).toEqual({ step: 1, origin: 'o', n: 1, from: 'action', on: { epoch: 0, step: 0 } })
    expect(stampOf(f).n).toBe(f.lastProposal.proposalId.n)
    expect(stampOf(f).step).toBe(f.stepId)

    const x: any = hist(true, boardBase(), boardInput(), { origin: 'x' }).f
    await x.actions.setCount(1)
    expect(stampOf(x).origin).toBe('x')
  })

  it('S3 [TL3, TL25] one replace of /stamp per step, in patches and in inverse; every other path is of the model', async () => {
    const f: any = hist(true).f
    const kept = batchesOf(f.container)
    const st = [stampOf(f)]
    for (const act of [() => f.actions.setCount(1), () => f.actions.addTodo('d'), () => f.actions.toggle(0)]) {
      await act()
      st.push(stampOf(f))
    }
    expect(kept).toHaveLength(3)
    kept.forEach((batch: any, i: number) => {
      expect(stampIn(batch)).toEqual(st[i + 1])
      expect(stampBefore(batch)).toEqual(st[i])
      for (const p of [...batch.patches, ...batch.inverse]) {
        if (p.path !== '/stamp') expect([p.path, isModelPath(p.path)]).toEqual([p.path, true])
      }
    })
  })

  it('S4 [TL3, TL4] a rejected proposal: no batch, the stamp of creation; the next step takes n 2 and step 1', async () => {
    const f: any = hist(true).f
    const kept = batchesOf(f.container)
    const st0 = stampOf(f)
    await f.actions.never()
    expect(kept).toHaveLength(0)
    expect(stampOf(f)).toEqual(st0)
    await f.actions.setCount(1)
    expect([stampOf(f).n, stampOf(f).step]).toEqual([2, 1])
  })
})

describe('[Daniel-1] an accepted proposal that changes nothing: on as off', () => {
  it.each<[string, boolean]>([['on', true], ['off', false]])(
    'S5 [TL24] [Daniel-1] history %s: unchanged, no batch, no reader, no reaction, no control state run (a pin, it reads no stamp)',
    async (_name, history) => {
      let predicate = 0
      let reacted = 0
      const base = boardBase()
        .addControlState('RUNS', () => { predicate++; return false })
        .addStepReaction({ runOnInit: false, do: () => { reacted++ } })
      const run = history ? hist(true, base, boardInput()) : build(base, boardInput())
      const f: any = run.f
      const count = onModel(f, () => { void f.model.count })
      const stepId = onModel(f, () => { void f.stepId })
      const kept = batchesOf(f.container)
      const predicates = predicate

      await f.actions.setCount(0)
      expect([last(run.journal).status, last(run.journal).step]).toEqual(['unchanged', 0])
      expect(f.stepId).toBe(0)
      expect(kept).toHaveLength(0)
      expect([count.runs(), stepId.runs()]).toEqual([1, 1])
      expect(reacted).toBe(0)
      expect(predicate).toBe(predicates)
      if (history) expect([f.history.length, f.history.tip]).toEqual([0, 0])

      // the case of the contradictor's M1: a reaction that asks again for a value already there settles
      const { errors, options } = collecting()
      const again = boardBase().addStepReaction({ runOnInit: false, do: ({ actions }: any) => { void actions.setCount(1) } })
      const loop = history ? hist(true, again, boardInput(), options) : build(again, boardInput(), options)
      const g: any = loop.f
      await g.actions.setCount(1)
      await settle()
      expect(loop.journal.map((o: any) => o.status)).toEqual(['stepped', 'unchanged'])
      expect(errors).toEqual([])
    },
  )

  it('S6 [TL24, TL3, TL4] [Daniel-1] the stamp across such a proposal: unmoved, and its number is taken', async () => {
    const f: any = hist(true).f
    await f.actions.setCount(1)
    const st1 = stampOf(f)
    const state = stateOf(f)
    await f.actions.setCount(1)
    expect(f.lastProposal.status).toBe('unchanged')
    expect(stampOf(f)).toEqual(st1)
    expect(stateOf(f)).toEqual(state)
    await f.actions.setCount(2)
    expect(stampOf(f)).toEqual({ step: 2, origin: 'o', n: 3, from: 'action', on: { epoch: 0, step: 1 } })
  })

  it('S7 (a) [TL24, TL3] [Daniel-1] a refused item and a write of the value there: unchanged, no batch, the stamp as it was, as off', async () => {
    const { on, off, kept } = await composed(0)
    const before = stampOf(on)
    const call = (f: any): Promise<void> => f.compose((a: any) => [a.never(), a.setCount(0)])
    await call(on)
    await call(off)
    expect(on.lastProposal.status).toBe('unchanged')
    expect(on.lastProposal.status).toBe(off.lastProposal.status)
    expect(kept).toHaveLength(0)
    expect(stampOf(on)).toEqual(before)
  })

  it('S7 (e) [TL24, TL3] [Daniel-1] mutations that cancel each other: unchanged, no batch, the stamp and stepId as they were, as off', async () => {
    const { on, off, kept } = await composed(3)
    const before = stampOf(on)
    const step = on.stepId
    const call = (f: any): Promise<void> => f.compose((a: any) => [a.setCount(7), a.setCount(3)])
    await call(on)
    await call(off)
    expect(on.lastProposal.status).toBe('unchanged')
    expect(on.lastProposal.status).toBe(off.lastProposal.status)
    expect(kept).toHaveLength(0)
    expect(stampOf(on)).toEqual(before)
    expect(on.stepId).toBe(step)
  })
})

describe('lists and groups, whatever the answer to question 1', () => {
  it('S7 (b) [TL24, TL3] a group refused alone: rejected, no batch, the stamp and the count as they were, as off', async () => {
    const { on, off, kept } = await composed(0)
    const before = stampOf(on)
    const call = (f: any): Promise<void> => f.compose((a: any) => all(a.setCount(5), a.never()))
    await call(on)
    await call(off)
    expect(on.lastProposal.status).toBe('rejected')
    expect(on.lastProposal.status).toBe(off.lastProposal.status)
    expect(kept).toHaveLength(0)
    expect(stampOf(on)).toEqual(before)
    expect(on.model.count).toBe(0)
  })

  it('S7 (c) [TL24, TL3] a refused group, then a change: stepped, one /stamp patch', async () => {
    const { on, kept } = await composed(0)
    await on.compose((a: any) => [all(a.setCount(5), a.never()), a.setTitle('t')])
    expect(on.lastProposal.status).toBe('stepped')
    expect([on.model.count, on.model.title]).toEqual([0, 't'])
    expect(kept).toHaveLength(1)
    expect(stampIn(kept[0])).toEqual(stampOf(on))
  })

  it('S7 (d) [TL24, TL3] two changes in one proposal: one /stamp patch', async () => {
    const { on, kept } = await composed(0)
    await on.compose((a: any) => [a.setCount(1), a.setTitle('u')])
    expect(kept).toHaveLength(1)
    expect(stampIn(kept[0])).toEqual(stampOf(on))
  })

  it('S7 (f) [TL24, TL3] mutations that cancel inside a group, then a change: stepped, one /stamp patch, the stamp of that proposal', async () => {
    const { on, kept } = await composed(3)
    await on.compose((a: any) => [all(a.setCount(7), a.setCount(3)), a.setTitle('v')])
    expect(on.lastProposal.status).toBe('stepped')
    expect(kept).toHaveLength(1)
    expect(stampIn(kept[0])).toEqual(stampOf(on))
    expect(stampOf(on).n).toBe(on.lastProposal.proposalId.n)
  })

  it('S7 (g) [TL24, TL3] a change, then a group that is refused: stepped, one /stamp patch, the count as it was', async () => {
    const { on, kept } = await composed(3)
    await on.compose((a: any) => [a.setTitle('w'), all(a.setCount(7), a.never())])
    expect(on.lastProposal.status).toBe('stepped')
    expect(kept).toHaveLength(1)
    expect(stampIn(kept[0])).toEqual(stampOf(on))
    expect(on.model.count).toBe(3)
  })
})

describe('who made the step, and the position it was made on', () => {
  /** A reaction that proposes once, after the first step that accepted a `setCount`. */
  const once = (propose: (actions: any) => void): any => ({
    runOnInit: false, once: true, when: accepted('setCount'), do: ({ actions }: any) => { propose(actions) },
  })
  const action = { step: 1, origin: 'o', n: 1, from: 'action', on: { epoch: 0, step: 0 } }
  const reaction = { step: 2, origin: 'o', n: 2, from: 'reaction', on: { epoch: 0, step: 1 } }

  it('S8 (a) [TL3] a step of an action, then one of a reaction that calls actions', async () => {
    const f: any = hist(true, boardBase().addStepReaction(once(actions => { void actions.setTitle('r') }))).f
    const kept = batchesOf(f.container)
    await f.actions.setCount(1)
    await settle()
    expect(kept).toHaveLength(2)
    expect([stampIn(kept[0]), stampIn(kept[1])]).toEqual([action, reaction])
  })

  it('S8 (b) [TL3] the same reaction calling through compose: from reaction', async () => {
    let f: any
    f = hist(true, boardBase().addStepReaction(once(() => { void f.compose((a: any) => [a.setTitle('r')]) }))).f
    const kept = batchesOf(f.container)
    await f.actions.setCount(1)
    await settle()
    expect(kept).toHaveLength(2)
    expect([stampIn(kept[0]), stampIn(kept[1])]).toEqual([action, reaction])
  })

  it('S8 (c) [TL3] a reaction run at creation proposes: from reaction, on the creation', async () => {
    const f: any = hist(true, boardBase().addStepReaction({
      runOnInit: true, do: ({ outcome, actions }: any) => { if (outcome === undefined) void actions.setCount(1) },
    })).f
    await settle()
    expect(stampOf(f)).toEqual({ step: 1, origin: 'o', n: 1, from: 'reaction', on: { epoch: 0, step: 0 } })
  })

  it('S8 (d) [TL3] an observer that calls an action: from action', async () => {
    const f: any = hist(true).f
    let called = false
    f.container.autorun(() => {
      if (f.model.count === 1 && !called) { called = true; void f.actions.setTitle('o') }
    })
    await f.actions.setCount(1)
    await settle()
    expect(stampOf(f)).toEqual({ step: 2, origin: 'o', n: 2, from: 'action', on: { epoch: 0, step: 1 } })
  })

  it('S8 (e) [TL3] a call of compose by the application: from action', async () => {
    const f: any = hist(true).f
    await f.compose((a: any) => [a.setCount(2)])
    expect(stampOf(f).from).toBe('action')
  })

  it('S9 [TL3] [Daniel-2] an asynchronous action: on is the position it was examined on, not that of the call', async () => {
    const gate = deferred()
    const base = boardBase().addActions({
      slow: { isAsync: true, action: async () => { await gate.promise; return [{ type: 'setTitle', payload: 's' }] } },
    })
    const f: any = hist(true, base).f
    const call = f.actions.slow()
    await f.actions.setCount(1)
    gate.resolve()
    await call
    await settle()
    expect(stampOf(f)).toEqual({ step: 2, origin: 'o', n: 2, from: 'action', on: { epoch: 0, step: 1 } })
  })
})

describe('navigations, landings and the stamp', () => {
  it('S10 [TL28] a visit puts the stamp of the step back, and its batch carries it', async () => {
    const f: any = hist(true).f
    const st = await stamps(f, 5)
    const kept = batchesOf(f.container)
    const visit = (call: () => void, k: number): void => {
      call()
      expect([k, stampOf(f)]).toEqual([k, st[k]])
      expect([k, stampIn(last(kept))]).toEqual([k, st[k]])
      expect([k, stampOf(f).step]).toEqual([k, f.stepId])
    }
    visit(() => f.rewindTo(2), 2)
    visit(() => f.fastForward(4), 4)
    visit(() => f.rewindTo(0), 0)
    visit(() => f.fastForward(), 5)
  })

  it('S11 [TL28] steps that cancel each other: one batch of the stamp alone, no reader of the model', async () => {
    const f: any = hist(true).f
    await f.actions.setCount(1)
    await f.actions.setCount(0)
    const count = onModel(f, () => { void f.model.count })
    const kept = batchesOf(f.container)
    const batchId = f.container.batchId
    f.rewindTo(0)
    expect(kept).toHaveLength(1)
    onlyStamp(kept[0])
    expect(f.container.batchId).toBe(batchId + 1)
    expect(count.runs()).toBe(1)
    expect(f.stepId).toBe(0)
  })

  it('S12 [TL27, TL17] a fork() writes the stamp of a landing, alone, and the next step follows it', async () => {
    const f: any = hist(true).f
    const s = await counts(f, 5)
    f.rewindTo(2)
    const count = onModel(f, () => { void f.model.count })
    const kept = batchesOf(f.container)
    f.fork()
    expect(stampOf(f)).toEqual({ step: 2, origin: null, n: null, from: 'fork', on: { epoch: 0, step: 2 } })
    expect(kept).toHaveLength(1)
    expect(kept[0].forkFrom).toBe(2)
    onlyStamp(kept[0])
    expect(getSnapshot(f.model)).toEqual(s[2])
    expect(count.runs()).toBe(1)

    f.fork()
    expect(stampOf(f).on).toEqual({ epoch: 1, step: 2 })
    expect(kept).toHaveLength(2)
    onlyStamp(kept[1])

    await f.actions.setCount(9)
    expect(stampOf(f)).toEqual({ step: 3, origin: 'o', n: 6, from: 'action', on: { epoch: 2, step: 2 } })
  })

  it('S13 [TL27] a restore and a reset write the stamp of a landing', async () => {
    const f: any = hist(true).f
    await f.actions.setCount(1)
    const given = nowOf(f, { outcome: f.lastProposal })
    await f.actions.setCount(2)
    await f.actions.setCount(3)
    const kept = batchesOf(f.container)

    f.restore(given)
    expect(stampOf(f)).toEqual({ step: 1, origin: null, n: null, from: 'fork', on: { epoch: 0, step: 3 } })
    expect(stampIn(last(kept))).toEqual(stampOf(f))

    f.restore(wireOf(f))
    expect(stampOf(f)).toEqual({ step: 0, origin: null, n: null, from: 'fork', on: { epoch: 1, step: 1 } })
    onlyStamp(last(kept))

    await f.actions.setCount(4)
    f.reset(boardInput())
    expect(stampOf(f)).toEqual({ step: 0, origin: null, n: null, from: 'fork', on: { epoch: 2, step: 1 } })
  })

  it('S14 [TL28, TL16; Finding 18] one pair, one content, at a fork step: however the step is reached', async () => {
    const f: any = hist(true).f
    const st = await stamps(f, 5)
    const m = mirrorOf(f)
    const act = (call: () => void): void => { call(); same(f, m) }

    act(() => f.rewindTo(2))
    act(() => f.fork())
    const h = stateOf(f)
    await f.actions.setCount(9)
    same(f, m)
    const st9 = stampOf(f)

    act(() => f.rewindTo(2))
    expect(stateOf(f)).toEqual(h)
    act(() => f.rewindTo(1))
    expect(stampOf(f)).toEqual(st[1])
    act(() => f.fastForward(2))
    expect(stampOf(f).from).toBe('fork')
    expect(stateOf(f)).toEqual(h)
    act(() => f.rewindTo(0))
    act(() => f.fastForward())
    expect(stampOf(f)).toEqual(st9)
  })

  it('S14 [TL28, TL16; Finding 18] the fork at the tip, then a walk: the state of the fork', async () => {
    const f: any = hist(true).f
    await counts(f, 5)
    f.fork()
    const h = stateOf(f)
    f.rewindTo(3)
    f.fastForward()
    expect(stateOf(f)).toEqual(h)
  })
})

describe('what restore takes', () => {
  it('S15 [TL27] [Daniel-6] the entry of the model: a snapshot, a wire form, with or without its own $id; never the whole state', async () => {
    const run = hist(true)
    const f: any = run.f
    await f.actions.addTodo('d')
    const d = f.model.todos.at(3)
    const model = f.model

    const landing = (call: () => void): void => {
      const epoch = f.epoch
      const step = f.stepId
      call()
      is(f.model, model)
      expect(stampOf(f)).toEqual({ step: f.stepId, origin: null, n: null, from: 'fork', on: { epoch, step } })
    }

    landing(() => f.restore(nowOf(f))) // (a)
    landing(() => f.restore(wireOf(f))) // (b)
    is(f.model.todos.at(3), d)

    // (c) the whole state of a hydration
    const whole = { data: f.container.getHydration().state, controlStates: [...f.controlStates] }
    const error = still(run, () => f.restore(whole))
    expect(error?.code).toBe('INVALID_VALUE')
    expect(error?.message).toContain('state.model')

    // (d) a top $id that is not that of the model
    const given = wireOf(f)
    const other = { ...given, data: { ...given.data, $id: 'nobody' } }
    expect(still(run, () => f.restore(other))?.code).toBe('INVALID_VALUE')

    // (e) the wire form less its top $id
    const { $id: _top, ...content } = given.data
    landing(() => f.restore({ ...given, data: content }))
  })

  it('S16 [TL27; Finding 17] a wire form does not pass between on and off; a snapshot does', async () => {
    const run = hist(true)
    const f: any = run.f
    const g: any = build(boardBase(), boardInput()).f

    expect(still(run, () => f.restore(wireOf(g)))?.code).toBe('INVALID_VALUE')

    const read = (): any => [getSnapshot(g.model), g.stepId, g.epoch, g.container.batchId]
    const before = read()
    expect(code(() => g.restore(wireOf(f)))).toBe('INVALID_VALUE')
    expect(read()).toEqual(before)

    expect(thrown(() => f.restore(nowOf(g)))).toBeUndefined()
    expect(thrown(() => g.restore(nowOf(f)))).toBeUndefined()
  })
})

describe('[Daniel-6] S37 [TL27] the node of the model given back to a landing', () => {
  /** Two steps: `setCount(1)` (proposal 1), `addTodo('d')` (2). */
  async function twoSteps(): Promise<any> {
    const f: any = hist(true).f
    await f.actions.setCount(1)
    await f.actions.addTodo('d')
    return f
  }

  it.each<[string, (f: any) => void]>([
    ['(a) restore', f => f.restore({ data: f.model, controlStates: [...f.controlStates] })],
    ['(b) reset', f => f.reset(f.model)],
  ])('S37 %s [TL27] [Daniel-6] with its own node of the model: the model is as it was, the batch is the stamp alone', async (_name, land) => {
    const f = await twoSteps()
    const model = f.model
    const before = getSnapshot(f.model)
    const kept = batchesOf(f.container)

    expect(thrown(() => land(f))).toBeUndefined()

    is(f.model, model)
    expect(getSnapshot(f.model)).toEqual(before)
    const stamp = { step: 0, origin: null, n: null, from: 'fork', on: { epoch: 0, step: 2 } }
    expect(kept).toHaveLength(1)
    expect(onlyStamp(kept[0])).toEqual(stamp)
    expect(stampOf(f)).toEqual(stamp)
    expect([f.epoch, f.stepId]).toEqual([1, 0])

    await f.actions.setCount(9)
    expect(f.lastProposal.proposalId.n).toBe(3)
    expect([stampOf(f).step, stampOf(f).n]).toEqual([1, 3])
  })

  it.each<[string, boolean]>([['on', true], ['off', false]])(
    'S37 (c) [TL27] [Daniel-6] history %s: the node of another instance and a sub-node of the model are INVALID_VALUE, nothing moved',
    async (_name, history) => {
      const make = (): any => (history ? hist(true) : build(boardBase(), boardInput())).f
      const f = make()
      const other = make()
      await f.actions.setCount(1)
      await f.actions.addTodo('d')
      const kept = batchesOf(f.container)
      const read = (): any => [getSnapshot(f.model), f.stepId, f.epoch, f.container.batchId]
      const before = read()

      for (const data of [other.model, f.model.todos.at(0)]) {
        expect(code(() => f.restore({ data, controlStates: [...f.controlStates] }))).toBe('INVALID_VALUE')
        expect(code(() => f.reset(data))).toBe('INVALID_VALUE')
      }
      expect(read()).toEqual(before)
      expect(kept).toHaveLength(0)
    },
  )
})

describe('a step that does not stand leaves the stamp', () => {
  it('S17 (a) [TL3, TL4] a held step that is undone: the stamp of before; the number of the step is given back, the n is not', async () => {
    const writes: Write[] = []
    const run = start(writes, {}, { history: true })
    const f: any = run.f
    void f.actions.setHP(9)
    await settle()
    writes[0].done()
    await settle()
    const before = stampOf(f)

    void f.actions.setHP(8)
    await settle()
    writes[1].fail(new Error('the database is down'))
    await settle()
    expect(last(run.journal).status).toBe('undone')
    expect(stampOf(f)).toEqual(before)
    const undone: number = last(run.journal).proposalId.n

    void f.actions.setHP(7)
    await settle()
    writes[2].done()
    await settle()
    expect([stampOf(f).step, stampOf(f).n]).toEqual([before.step + 1, undone + 1])
  })

  it('S17 (b) [TL3, TL4] a step refused at its commit: the stamp of before; the next step takes the n the refused one had', async () => {
    const f: any = hist(true, boardBase().addExclusion(['POSITIVE', 'BIG'])).f
    await f.actions.setCount(3)
    const before = stampOf(f)
    expect((await rejected(f.actions.setCount(7)))?.code).toBe('EXCLUSION_VIOLATED')
    expect(stampOf(f)).toEqual(before)
    await f.actions.setCount(2)
    expect([stampOf(f).step, stampOf(f).n]).toEqual([2, 2])
  })
})

describe('the key of a step', () => {
  const idOfFourth = (f: any): string => f.idOf(f.model.todos.at(3))

  it('S18 [TL4, rule K] the ids a step mints follow the proposal, not the step nor the batch number', async () => {
    const make = (): any => hist(true).f
    const a = make()
    await a.actions.addTodo('d')

    const b = make()
    await b.actions.never()
    await b.actions.addTodo('d')

    const c = make()
    await c.actions.setCount(1)
    await c.actions.addTodo('d')

    const d = make()
    await d.actions.setCount(1)
    d.rewindTo(0)
    d.fastForward()
    await d.actions.addTodo('d')

    const [idA, idB, idC, idD] = [a, b, c, d].map(idOfFourth)
    expect(idB).not.toBe(idA)
    expect(idC).toBe(idB)
    expect(idD).toBe(idB)

    b.rewindTo(0)
    b.fork()
    await b.actions.addTodo('e')
    const idE = idOfFourth(b)
    expect([idA, idB, idC, idD]).not.toContain(idE)
  })

  it('S19 [TL4, rule K; Finding 14] an origin that looks like an epoch: the landing meets no id of a step', async () => {
    const run = hist(true, boardBase(), boardInput(), { origin: '1' })
    const f: any = run.f
    await f.actions.setCount(1)
    await f.actions.addTodo('d')
    const d = f.model.todos.at(3)
    const given = nowOf(f, { outcome: f.lastProposal })
    given.data = copy(given.data)
    given.data.todos.push({ label: 'z', done: false })

    f.restore(given)
    expect([f.epoch, f.stepId]).toEqual([1, 2])
    expect(f.model.todos.length).toBe(5)
    is(f.model.todos.at(3), d)
    const ids = f.model.todos.toArray().map((t: any) => f.idOf(t))
    expect(new Set(ids).size).toBe(5)

    await f.actions.addTodo('f')
    expect(last(run.journal).status).toBe('stepped')
  })

  it('S20 [TL3] no clock, no chance: two instances given the same calls hold equal states, whatever the time and the draw', async () => {
    const f: any = hist(true).f
    jest.spyOn(Date, 'now').mockReturnValue(1234)
    jest.spyOn(Math, 'random').mockReturnValue(0.5)
    const g: any = hist(true).f
    jest.restoreAllMocks()
    quiet()
    const acts: Array<(i: any) => Promise<void>> = [
      i => i.actions.setCount(1),
      i => i.actions.addTodo('d'),
      i => i.actions.toggle(0),
      i => i.actions.removeFirst(),
      i => i.actions.never(),
      i => i.actions.setTitle('t'),
    ]
    for (const act of acts) {
      await act(f)
      jest.spyOn(Date, 'now').mockReturnValue(99999)
      jest.spyOn(Math, 'random').mockReturnValue(0.25)
      await act(g)
      jest.restoreAllMocks()
      quiet()
      expect(stateOf(g)).toEqual(stateOf(f))
    }
  })
})

describe('what the instance shows', () => {
  describe('[Daniel-3] the facade shows the model', () => {
    it('S21 [TL25] [Daniel-3] the facade and, with no transformation, the representation are the model', async () => {
      const f: any = hist(true).f
      await f.actions.setCount(1)
      is(f.container.root, f.model)
      expect(f.container.getSnapshot()).toEqual(getSnapshot(f.model))
      is(f.representation, f.model)
      is(f.representationContainer.root, f.model)
    })
  })

  it('S21 [TL25] what a reaction, a control-state predicate and an acceptor are given is the model', async () => {
    const seen: Record<'condition' | 'mutator' | 'predicate' | 'reaction', any[]> = {
      condition: [], mutator: [], predicate: [], reaction: [],
    }
    const base = boardBase()
      .addAcceptor('probe', {
        condition: (m: any) => { seen.condition.push(m); return true },
        mutator: (m: any) => { seen.mutator.push(m); m.note = 'p' },
      })
      .addControlState('SEEN', ({ data }: any) => { seen.predicate.push(data); return false })
      .addStepReaction({ runOnInit: true, do: ({ data }: any) => { seen.reaction.push(data) } })
      .addActions({ probe: () => [{ type: 'probe' }] })
    const f: any = hist(true, base).f
    await f.actions.probe()
    for (const [kind, given] of Object.entries(seen)) {
      expect([kind, given.length > 0]).toEqual([kind, true])
      for (const data of given) is(data, f.model)
    }
  })

  it('S21 [TL25] what a transformation and a static transformation are given is the model', async () => {
    const given: any[] = []
    const moving: any = hist(true, boardBase().setRepresentation((args: any) => { given.push(args.data); return { title: args.data.title } })).f
    await moving.actions.setTitle('n')
    expect(given.length).toBeGreaterThanOrEqual(2)
    for (const data of given) is(data, moving.model)

    const still_: any[] = []
    const fixed: any = hist(true, boardBase().setStaticRepresentation((args: any) => { still_.push(args.data); return { fixed: true } })).f
    expect(still_).toHaveLength(1)
    is(still_[0], fixed.model)
  })

  it('S21 [TL25] [Daniel-4] no member of the instance reads the stamp', () => {
    const f: any = hist(true).f
    expect('stamp' in f).toBe(false)
    expect(Object.keys(f.history)).not.toContain('stamp')
  })

  it('S22 [TL25] every path of every patch is /stamp, of the model, or a limbo path; never a path of an off instance', async () => {
    const f: any = hist(true).f
    const kept = batchesOf(f.container)
    await f.actions.addTodo('d')
    await f.actions.toggle(0)
    await f.actions.removeFirst()
    await f.actions.reverse()
    expect(kept).toHaveLength(4)
    for (const batch of kept) {
      for (const p of [...batch.patches, ...batch.inverse]) {
        for (const path of [p.path, p.from].filter(x => x !== undefined)) {
          expect([path, path === '/stamp' || isModelPath(path)]).toEqual([path, true])
          expect([path, path === '/count' || path.startsWith('/todos')]).toEqual([path, false])
        }
      }
    }
  })
})

// ---- the two lives of S34 and S36 ----------------------------------------------------------------------------------------------

const ids = (f: any): string[] => f.model.todos.toArray().map((t: any) => f.idOf(t))

const life = (options: any = {}): { run: any; f: any } => {
  const run = hist(true, boardBase(), boardInput(), options)
  return { run, f: run.f }
}

/** Life 1: `setCount(1)` (proposal 1, it mints nothing), `addTodo('d')` (2), `addTodo('e')` (3). */
async function first(options: any = {}): Promise<{ run: any; f: any; saved: any; outcome: any }> {
  const { run, f } = life(options)
  await f.actions.setCount(1)
  await f.actions.addTodo('d')
  await f.actions.addTodo('e')
  return { run, f, saved: wireOf(f), outcome: f.lastProposal }
}

/** The new life goes on: the next step stands, fails nothing, mints a new id, and takes the number `n`. */
async function goesOn(run: any, n: number): Promise<void> {
  const f: any = run.f
  const given = ids(f)
  await f.actions.addTodo('x')
  expect(last(run.journal).status).toBe('stepped')
  expect(last(run.journal).failed).toEqual([])
  expect(f.model.todos.length).toBe(given.length + 1)
  expect(given).not.toContain(f.idOf(f.model.todos.at(given.length)))
  expect(f.lastProposal.proposalId.n).toBe(n)
}

/**
 * A copy of `saved` with one cell more in the list of todos per entry of `ends`: a copy of the last cell, in which every `$id`
 * equal to the id of that todo takes the entry in place of the digits that follow its `#`. The one place where a test builds an
 * id from another; it compares none with a literal.
 */
function withCells(saved: any, ...ends: string[]): any {
  const out = copy(saved)
  const cells = out.data.todos.$list
  const source = cells[cells.length - 1]
  const id: string = source.value.$id
  for (const end of ends) {
    const made = id.replace(/#\d+/, `#${end}`)
    expect(made).not.toBe(id)
    const cell = copy(source)
    const rename = (node: any): void => {
      if (node === null || typeof node !== 'object') return
      if (node.$id === id) node.$id = made
      Object.keys(node).forEach(k => rename(node[k]))
    }
    rename(cell)
    cells.push(cell)
  }
  return out
}

describe('[Daniel-7] S34 [TL4, TL27; Finding 24] a state saved and restored in a new life', () => {
  it('S34 (a) [TL4] [Daniel-7] with no outcome: the count goes on from the ids of the state', async () => {
    const one = await first()
    const two = life()
    two.f.restore(copy(one.saved))
    expect([two.f.epoch, two.f.stepId]).toEqual([1, 0])
    expect(ids(two.f)).toEqual(ids(one.f))
    await goesOn(two.run, 4)
    expect(stampOf(two.f).n).toBe(4)
  })

  it('S34 (b) [TL4] [Daniel-7] with the outcome: the same count', async () => {
    const one = await first()
    const two = life()
    two.f.restore({ ...copy(one.saved), outcome: one.outcome })
    expect([two.f.epoch, two.f.stepId]).toEqual([1, 3])
    await goesOn(two.run, 4)
  })

  it('S34 (c) [TL4] [Daniel-7] a state that names no number: no further than needed', async () => {
    const one = await first()
    const two = life()
    two.f.restore(nowOf(one.f))
    await goesOn(two.run, 1)
  })

  it('S34 (d) [TL4] [Daniel-7] a state saved right after a fork(), when lastProposal is absent', async () => {
    const one = await first()
    one.f.rewindTo(2)
    one.f.fork()
    expect(one.f.lastProposal).toBeUndefined()
    const saved = wireOf(one.f)
    const two = life()
    two.f.restore(copy(saved))
    await goesOn(two.run, 3)
  })

  it('S34 (e) [TL4] [Daniel-7] the count never goes down', async () => {
    const one = await first()
    const two = life()
    await counts(two.f, 5)
    two.f.restore(copy(one.saved))
    await goesOn(two.run, 6)
  })

  it('S34 (f) [TL4] [Daniel-7] by reset', async () => {
    const one = await first()
    const two = life()
    two.f.reset(copy(one.saved).data)
    await goesOn(two.run, 4)
  })

  it('S34 (g) [TL4] [Daniel-7] an origin that Crafter escapes: a colon and a backslash', async () => {
    const origin = { origin: 'a:b\\c' }
    const one = await first(origin)
    const two = life(origin)
    two.f.restore(copy(one.saved))
    await goesOn(two.run, 4)
  })

  it('S34 (h) [TL4] [Daniel-7] the ids of another origin move nothing', async () => {
    const one = await first()
    const two = life({ origin: 'other' })
    const saved = copy(one.saved)
    const { $id: _top, ...content } = saved.data
    two.f.restore({ ...saved, data: content })
    await goesOn(two.run, 1)
    expect(two.f.lastProposal.proposalId).toEqual({ origin: 'other', n: 1 })
  })

  it('S34 (i) [TL4, TL27] [Daniel-7] a landing that is refused leaves the count', async () => {
    const one = await first()
    const two = life()
    const saved = copy(one.saved)
    expect(code(() => two.f.restore({ ...saved, data: { ...saved.data, $id: 'nobody' } }))).toBe('INVALID_VALUE')
    await two.f.actions.setCount(1)
    expect(two.f.lastProposal.proposalId.n).toBe(1)
  })

  it('S34 (j) [TL4] [Daniel-7] the highest number, also from an id the application made', async () => {
    const one = await first()
    const two = life()
    two.f.restore(withCells(one.saved, '40'))
    expect(two.f.model.todos.length).toBe(one.f.model.todos.length + 1)
    await goesOn(two.run, 41)
  })

  it('S34 (k) [TL4, TL29] off, a pin: the flow of (b) on two boards whose history is off', async () => {
    const one: any = build(boardBase(), boardInput()).f
    await one.actions.setCount(1)
    await one.actions.addTodo('d')
    await one.actions.addTodo('e')
    const saved = wireOf(one)
    const outcome = one.lastProposal
    const two = build(boardBase(), boardInput())
    const g: any = two.f
    g.restore({ ...copy(saved), outcome })
    await g.actions.addTodo('x')
    expect(last(two.journal).status).toBe('stepped')
    expect(g.lastProposal.proposalId.n).toBe(1)
  })
})

describe('S36 [TL37, TL38; TL27, TL4] a field that is not known cannot enter by a landing; a reserved key counts by its number', () => {
  const FIVE = ['from', 'n', 'on', 'origin', 'step']
  const keysOf = (f: any): [string[], string[]] => [sorted(Object.keys(stampOf(f))), sorted(Object.keys(stampOf(f).on))]

  // red by construction: it reads `state.stamp`, and before the code the message names no `state.model`
  it('S36 (a) [TL37, TL27] [Daniel-6] the whole state, its stamp with a field more, is refused as the whole state is', async () => {
    const { run, f, saved } = await first()
    const h = copy(f.container.getHydration())
    const whole = { ...h.state, stamp: { ...h.state.stamp, extra: 'x' } }
    const kept = batchesOf(f.container)

    const withField = still(run, () => f.restore({ ...copy(saved), data: whole }))
    expect(withField?.code).toBe('INVALID_VALUE')
    expect(withField?.message).toContain('state.model')
    const without = still(run, () => f.restore({ ...copy(saved), data: h.state }))
    expect([without?.code, without?.message]).toEqual([withField?.code, withField?.message])

    expect(copy(f.container.getHydration())).toEqual(h)
    expect(kept).toHaveLength(0)
    await f.actions.setCount(6)
    expect(f.lastProposal.proposalId.n).toBe(4)
    expect(keysOf(f)).toEqual([FIVE, ['epoch', 'step']])
  })

  // red by construction: it reads the stamp
  it('S36 (b) [TL37, TL27] a landing writes its own stamp, and a step after it too: the five fields', async () => {
    const one = await first()
    const two = life()
    two.f.restore(copy(one.saved))
    expect([two.f.epoch, two.f.stepId]).toEqual([1, 0])
    expect(keysOf(two.f)).toEqual([FIVE, ['epoch', 'step']])
    await two.f.actions.addTodo('x')
    expect(keysOf(two.f)).toEqual([FIVE, ['epoch', 'step']])
  })

  // red by construction: the ids of today hold no `#`, and the count is not read
  it('S36 (c) [TL38, TL4] [Daniel-7] a key `40.1`, `40.zz` or `40.` is counted by its number: the next n is 41', async () => {
    const one = await first()
    for (const end of ['40.1', '40.zz', '40.']) {
      const two = life()
      two.f.restore(withCells(one.saved, end))
      expect([end, two.f.model.todos.length]).toEqual([end, one.f.model.todos.length + 1])
      await goesOn(two.run, 41)
    }
  })

  // red by construction, as (c)
  it('S36 (d) [TL38, TL4] [Daniel-7] the keys `x40` and `40.1#9` name no number; a `7` beside `x40` is counted', async () => {
    const one = await first()
    const cases: Array<[string[], number]> = [[['x40'], 4], [['40.1#9'], 4], [['x40', '7'], 8]]
    for (const [ends, n] of cases) {
      const two = life()
      two.f.restore(withCells(one.saved, ...ends))
      expect([ends, two.f.model.todos.length]).toEqual([ends, one.f.model.todos.length + ends.length])
      await goesOn(two.run, n)
    }
  })

  // red by construction, as S34 (a)
  it('S36 (e) [TL4] [Daniel-7] an origin that holds digits and a `#`: the count reads none of them', async () => {
    const origin = { origin: 'o7#9' }
    const one = await first(origin)
    const two = life(origin)
    two.f.restore(copy(one.saved))
    await goesOn(two.run, 4)
  })
})
