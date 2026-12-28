/**
 * Time travel, lot 2: `fork()` (spec/TIME-TRAVEL.md, TL6, TL8, TL11, TL16, TL21; tests F1 to F12 and F40 to F42). Written before
 * the code: red until the members exist. `fork` and `forkFrom` are read on `f`, which is `any`.
 *
 * The tags `[Daniel-1]` and `[Daniel-2]` mark the tests that change if Daniel takes choice B of one of the two open points
 * ("Lot 2: two points for Daniel"); they are written for choice A.
 */
import { accepted, persist } from './awaited-rig'
import type { Write } from './awaited-rig'
import { code, counts, hist, pair, sorted, still } from './history-rig'
import {
  batchesOf, boardBase, boardInput, build, collecting, getSnapshot, is, nowOf, onModel, quiet, settle, thrown,
} from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

/** History on, five steps `setCount(1)` to `setCount(5)`. */
async function five(history: unknown = true, base: any = boardBase(), options: any = {}): Promise<{ run: any; f: any; journal: any[]; s: any[] }> {
  const run = hist(history, base, boardInput(), options)
  const s = await counts(run.f, 5)
  return { run, f: run.f, journal: run.journal, s }
}

const last = (list: any[]): any => list[list.length - 1]

describe('fork() opens an epoch where the instance stands', () => {
  it('F1 [TL11, TL21] a fork from the past: the state, the step and the control states stay, the epoch moves, the instance is attached', async () => {
    const { f, s } = await five()
    f.rewindTo(2)
    const states = f.controlStates
    expect(f.fork()).toBeUndefined()
    expect(getSnapshot(f.model)).toEqual(s[2])
    expect(f.stepId).toBe(2)
    expect(f.epoch).toBe(1)
    expect(f.detached).toBe(false)
    expect([f.history.tip, f.history.length, f.history.oldest]).toEqual([2, 2, 0])
    expect(f.lastProposal).toBeUndefined()
    expect(sorted(f.controlStates)).toEqual(['POSITIVE'])
    is(f.controlStates, states)
    expect(pair(f.container)).toEqual([1, 2])
    expect(f.container.forkFrom).toBe(2)
  })

  it('F2 [TL11] [Daniel-2] at the tip, twice: the state and the path stay, each fork opens one epoch', async () => {
    const { f, s } = await five()
    for (const epoch of [1, 2]) {
      f.fork()
      expect(getSnapshot(f.model)).toEqual(s[5])
      expect(f.stepId).toBe(5)
      expect(f.epoch).toBe(epoch)
      expect([f.history.length, f.history.tip, f.history.oldest]).toEqual([5, 5, 0])
      expect(f.detached).toBe(false)
      expect(f.lastProposal).toBeUndefined()
      expect(pair(f.container)).toEqual([epoch, 5])
      expect(f.container.forkFrom).toBe(5)
    }
  })

  it('F3 [TL6, TL11] at the base of a full history', async () => {
    const { f } = await five(2)
    expect(f.history.oldest).toBe(3)
    f.rewindTo(3)
    f.fork()
    expect([f.history.length, f.history.oldest, f.history.tip, f.stepId, f.epoch]).toEqual([0, 3, 3, 3, 1])
    expect(f.detached).toBe(false)
    expect(code(() => f.rewindTo(2))).toBe('OUT_OF_BUFFER')
  })

  it('F4 [TL6, TL11, TL16] the branch ahead is dropped, the path below is kept', async () => {
    const { run, f, s } = await five()
    f.rewindTo(2)
    f.fork()
    expect(still(run, () => f.fastForward(3))?.code).toBe('OUT_OF_BUFFER')
    const batches = batchesOf(f.container)
    const batchId = f.container.batchId
    f.fastForward()
    expect(batches).toHaveLength(0)
    expect(f.container.batchId).toBe(batchId)
    f.rewindTo(0)
    expect(getSnapshot(f.model)).toEqual(s[0])
    expect([f.stepId, f.detached, f.epoch]).toEqual([0, true, 1])
    expect(sorted(f.controlStates)).toEqual([])
    f.fastForward(1)
    expect(getSnapshot(f.model)).toEqual(s[1])
    f.fastForward()
    expect(getSnapshot(f.model)).toEqual(s[2])
    expect([f.stepId, f.detached]).toEqual([2, false])
  })

  it('F5 [TL6, TL11, TL21] the new path: a step after the fork, and a walk across the fork step', async () => {
    const { f, journal, s } = await five()
    f.rewindTo(2)
    f.fork()
    await f.actions.setCount(9)
    expect([f.stepId, f.epoch, f.history.length, f.history.tip, f.model.count]).toEqual([3, 1, 3, 3, 9])
    expect([last(journal).status, last(journal).step]).toEqual(['stepped', 3])
    expect(pair(f.container)).toEqual([1, 3])
    f.rewindTo(2)
    expect(getSnapshot(f.model)).toEqual(s[2])
    expect(f.epoch).toBe(1)
    f.rewindTo(1)
    expect(getSnapshot(f.model)).toEqual(s[1])
    expect(f.epoch).toBe(1)
    f.fastForward()
    expect([f.model.count, f.stepId, f.detached, f.epoch]).toEqual([9, 3, false, 1])
  })

  it('F6 [TL11] the refusals and their order: off, from a computed, busy, an argument', async () => {
    // (a) the history is off
    const off = build(boardBase(), boardInput()).f
    await off.actions.setCount(1)
    await off.actions.setCount(2)
    const offBatches = batchesOf(off.container)
    const read = (): any => [getSnapshot(off.model), off.stepId, off.epoch, off.container.batchId, off.container.epoch, offBatches.length]
    const before = read()
    const disabled = thrown(() => off.fork())
    expect(disabled?.code).toBe('HISTORY_DISABLED')
    expect(disabled?.message).toContain('history')
    expect(read()).toEqual(before)

    // (b) from a computed
    const on = hist(true).f
    await counts(on, 2)
    const inComputed = on.container.computed(() => { on.fork(); return 1 })
    expect(code(() => inComputed.get())).toBe('TRANSACTION_IN_COMPUTED')
    const offComputed = off.container.computed(() => { off.fork(); return 1 })
    expect(code(() => offComputed.get())).toBe('HISTORY_DISABLED')

    // (c) busy: the five places of T51, and (f) busy with an argument
    const writes: Write[] = []
    const told: Array<[string, any]> = []
    const withArgument: any[] = []
    let f: any
    const attempt = (label: string): void => {
      told.push([label, thrown(() => f.fork())])
      withArgument.push(thrown(() => f.fork(3)))
    }
    f = hist(true, boardBase()
      .addAcceptor('jump', { mutator: (m: any, label: string) => { m.note = label; attempt(label) } })
      .addActions({ jump: (label: string) => [{ type: 'jump', payload: label }] })
      .addStepReaction({ runOnInit: false, when: accepted('setNote'), do: () => { attempt('reaction') } })
      .addStepReaction(persist(writes, { when: accepted('setTitle') }))).f
    await f.actions.jump('mutator')
    await f.actions.setNote('n')
    f.container.autorun(() => { if (f.model.count === 9) attempt('observer') })
    await f.actions.setCount(9)
    const saving = f.actions.setTitle('saving')
    await settle()
    attempt('during a save')
    writes[0].done()
    await saving
    const held = f.actions.setTitle('held')
    const waited = f.actions.jump('waited')
    await settle()
    writes[1].done()
    await held
    await waited
    await settle()
    expect(told.map(([label]) => label)).toEqual(['mutator', 'reaction', 'observer', 'during a save', 'waited'])
    for (const [label, error] of told) {
      expect([label, error?.code]).toEqual([label, 'INSTANCE_BUSY'])
      expect(error?.message).toContain('fork')
    }
    expect(withArgument.map(e => e?.code)).toEqual(told.map(() => 'INSTANCE_BUSY'))
    expect([f.epoch, f.stepId, f.model.count, f.history.length, f.detached]).toEqual([0, 6, 9, 6, false])

    // (d) from a computed read while the instance is busy
    const w: Write[] = []
    const g: any = hist(true, boardBase().addStepReaction(persist(w, { when: accepted('setTitle') }))).f
    const busy: Array<[string, string | undefined]> = []
    const tryFork = (label: string): number => { busy.push([label, thrown(() => g.fork())?.code]); return g.model.count }
    await g.actions.setCount(9)
    const heldG = g.actions.setTitle('held')
    await settle()
    g.container.computed(() => tryFork('held')).get()
    const whileWaking = g.container.computed(() => (g.model.note === 'wake' ? tryFork('wake') : -1))
    g.container.autorun(() => { void whileWaking.get() })
    w[0].done()
    await heldG
    const waking = g.actions.setNote('wake')
    await settle()
    for (const other of w.slice(1)) other.done()
    await waking
    await settle()
    expect(busy.map(([label]) => label)).toContain('held')
    expect(busy.map(([label]) => label)).toContain('wake')
    for (const [label, c] of busy) expect([label, c]).toEqual([label, 'TRANSACTION_IN_COMPUTED'])
    expect(g.epoch).toBe(0)

    // (e) an argument, attached then detached; `undefined` forks
    const run = hist(true)
    const h: any = run.f
    await counts(h, 3)
    const refuseArguments = (): void => {
      for (const bad of [3, null, {}]) {
        const error = still(run, () => h.fork(bad))
        expect([String(bad), error?.code]).toEqual([String(bad), 'INVALID_VALUE'])
        expect(error?.message).toContain('rewindTo')
      }
    }
    refuseArguments()
    h.rewindTo(1)
    refuseArguments()
    h.fork(undefined)
    expect([h.epoch, h.stepId, h.detached]).toEqual([1, 1, false])
  })

  it('F7 [TL10b, TL11] the ways out of a detached instance name fork(), and fork() is one', async () => {
    const probe = { n: 0 }
    const base = boardBase().addActions({ probe: () => { probe.n++; return [{ type: 'setNote', payload: 'probe' }] } })
    const { f } = await five(true, base)
    f.rewindTo(2)
    const refused = thrown(() => f.actions.probe())
    expect(refused?.message).toContain('fastForward')
    expect(refused?.message).toContain('fork')
    expect(code(() => f.restore(nowOf(f)))).toBe('DETACHED_READONLY')
    f.fork()
    await f.actions.probe()
    expect(probe.n).toBe(1)
    f.restore(nowOf(f))
    expect(f.epoch).toBe(2)
  })

  it('F8 [TL11, TL22; RS8] a fork makes no record; the next record takes the next seq and proposal number, with no epoch', async () => {
    const { f, journal } = await five()
    const before = f.lastProposal
    f.rewindTo(2)
    const lines = journal.length
    f.fork()
    expect(journal).toHaveLength(lines)
    expect(f.lastProposal).toBeUndefined()
    await f.actions.setCount(9)
    expect(journal).toHaveLength(lines + 1)
    const record = last(journal)
    expect([record.seq, record.step, record.proposalId.n]).toEqual([before.seq + 1, 3, 6])
    expect('epoch' in record).toBe(false)
  })

  it('F9 [TL8, TL11] [Daniel-2] who wakes: the epoch, what the dropped branch changes, and lastProposal when it had one', async () => {
    const readers = (f: any): Record<string, { runs(): number }> => ({
      count: onModel(f, () => { void f.model.count }),
      stepId: onModel(f, () => { void f.stepId }),
      controlStates: onModel(f, () => { void f.controlStates }),
      epoch: onModel(f, () => { void f.epoch }),
      detached: onModel(f, () => { void f.detached }),
      length: onModel(f, () => { void f.history.length }),
      tip: onModel(f, () => { void f.history.tip }),
      oldest: onModel(f, () => { void f.history.oldest }),
      lastProposal: onModel(f, () => { void f.lastProposal }),
      all: onModel(f, () => {
        void f.model.count; void f.stepId; void f.controlStates; void f.epoch; void f.detached
        void f.history.length; void f.history.tip; void f.history.oldest; void f.lastProposal
      }),
    })
    const counted = (r: Record<string, { runs(): number }>): Record<string, number> =>
      Object.keys(r).reduce((all: Record<string, number>, k) => { all[k] = r[k].runs(); return all }, {})
    const woken = (r: Record<string, { runs(): number }>, call: () => void): Record<string, number> => {
      const before = counted(r)
      call()
      const after = counted(r)
      return Object.keys(after).reduce((all: Record<string, number>, k) => { if (after[k] !== before[k]) all[k] = after[k] - before[k]; return all }, {})
    }
    const { f } = await five()
    const r = readers(f)
    f.rewindTo(2)
    expect(woken(r, () => f.fork())).toEqual({ epoch: 1, detached: 1, length: 1, tip: 1, lastProposal: 1, all: 1 })

    const { f: tip } = await five()
    const atTip = readers(tip)
    expect(woken(atTip, () => tip.fork())).toEqual({ epoch: 1, lastProposal: 1, all: 1 })
    expect(woken(atTip, () => tip.fork())).toEqual({ epoch: 1, all: 1 })
  })

  it('F10 [TL6] the size still bounds the path after a fork', async () => {
    const { f, s } = await five(3)
    expect(f.history.oldest).toBe(2)
    f.rewindTo(3)
    f.fork()
    expect([f.history.length, f.history.oldest, f.history.tip]).toEqual([1, 2, 3])
    for (const n of [7, 8, 9]) await f.actions.setCount(n)
    expect([f.history.length, f.history.oldest, f.history.tip]).toEqual([3, 3, 6])
    f.rewindTo(3)
    expect(getSnapshot(f.model)).toEqual(s[3])
    expect(code(() => f.rewindTo(2))).toBe('OUT_OF_BUFFER')
  })

  it('F11 [TL21] two forks, and a walk across both', async () => {
    const { f, s } = await five()
    f.rewindTo(2)
    f.fork()
    await f.actions.setCount(7)
    const t3 = getSnapshot(f.model)
    await f.actions.setCount(8)
    f.rewindTo(3)
    f.fork()
    expect(f.epoch).toBe(2)
    expect(pair(f.container)).toEqual([2, 3])
    expect([f.container.forkFrom, f.history.tip]).toEqual([3, 3])
    f.rewindTo(0)
    expect(getSnapshot(f.model)).toEqual(s[0])
    expect(f.epoch).toBe(2)
    for (const expected of [s[1], s[2], t3]) {
      f.fastForward(f.stepId + 1)
      expect(getSnapshot(f.model)).toEqual(expected)
    }
    expect(f.detached).toBe(false)
    expect(code(() => f.fastForward(4))).toBe('OUT_OF_BUFFER')
  })

  it('F12 [TL11; Finding 13] a fork asked by an observer of a navigation is INSTANCE_BUSY', async () => {
    const { errors, options } = collecting()
    const { f } = await five(true, boardBase(), options)
    let armed = false
    f.container.autorun(() => {
      const count = f.model.count
      if (armed && count === 2) { armed = false; f.fork() }
    })
    armed = true
    f.rewindTo(2)
    expect(errors.map(e => e.code)).toEqual(['INSTANCE_BUSY'])
    expect([f.epoch, f.detached, f.history.tip]).toEqual([0, true, 5])
  })

  it('F40 [TL11; RS3] an observer that a fork woke asks for a fork, a rewind or a restore: INSTANCE_BUSY each', async () => {
    const { options } = collecting()
    const { f } = await five(true, boardBase(), options)
    let armed = false
    const codes: Array<string | undefined> = []
    f.container.autorun(() => {
      const epoch = f.epoch
      if (armed && epoch === 1) {
        armed = false
        for (const call of [() => f.fork(), () => f.rewindTo(0), () => f.restore(nowOf(f))]) codes.push(thrown(call)?.code)
      }
    })
    f.rewindTo(2)
    const batches = batchesOf(f.container)
    armed = true
    f.fork()
    expect(codes).toEqual(['INSTANCE_BUSY', 'INSTANCE_BUSY', 'INSTANCE_BUSY'])
    expect([f.epoch, f.stepId, f.detached, f.history.tip]).toEqual([1, 2, false, 2])
    expect(batches).toHaveLength(1)
    expect(batches[0].forkFrom).toBe(2)
  })

  it('F41 [TL6, TL11, TL20] [Daniel-2] a restore, then a fork(): one more epoch on the state given, the path still cut', async () => {
    const run = hist(true)
    const f: any = run.f
    await f.actions.setCount(1)
    const given = nowOf(f, { outcome: f.lastProposal })
    const s1 = getSnapshot(f.model)
    await f.actions.setCount(2)
    await f.actions.setCount(3)
    const batches = batchesOf(f.container)
    f.restore(given)
    expect([f.epoch, f.history.length, f.history.oldest, f.history.tip]).toEqual([1, 0, 1, 1])
    f.fork()
    expect([f.epoch, f.stepId]).toEqual([2, 1])
    expect([f.history.length, f.history.oldest, f.history.tip]).toEqual([0, 1, 1])
    expect(f.detached).toBe(false)
    expect(pair(f.container)).toEqual([2, 1])
    expect(f.container.forkFrom).toBe(1)
    const forked = last(batches)
    expect([forked.id, forked.epoch, forked.forkFrom]).toEqual([1, 2, 1])
    expect(forked.base).toEqual({ epoch: 1, id: 1 })
    expect(code(() => f.rewindTo(0))).toBe('OUT_OF_BUFFER')
    await f.actions.setCount(9)
    expect(f.stepId).toBe(2)
    expect([last(batches).id, last(batches).epoch]).toEqual([2, 2])
    f.rewindTo(1)
    expect(getSnapshot(f.model)).toEqual(s1)
  })

  it('F42 [TL8, TL11, TL20] [Daniel-2] a fork() on an instance that never stepped: the fork batch of step 0', async () => {
    const f: any = hist(true).f
    const batches = batchesOf(f.container)
    expect(f.history.lastStepBatch).toBeUndefined()
    f.fork()
    expect(batches).toHaveLength(1)
    expect([batches[0].id, batches[0].epoch, batches[0].forkFrom]).toEqual([0, 1, 0])
    expect(batches[0].base).toEqual({ epoch: 0, id: 0 })
    expect(f.history.lastStepBatch).toBe(0)
    expect([f.stepId, f.history.length, f.history.tip, f.container.forkFrom]).toEqual([0, 0, 0, 0])
    await f.actions.setCount(1)
    expect([last(batches).id, last(batches).epoch]).toEqual([1, 1])
    expect(f.history.lastStepBatch).toBe(1)
  })
})
