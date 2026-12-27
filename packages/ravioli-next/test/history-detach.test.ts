/**
 * Time travel, lot 1: the detached instance is read-only (spec/TIME-TRAVEL.md, TL10, TL10b, TL11; tests H30 to H40). Written before
 * the code: red until the members exist.
 */
import { accepted, persist } from './awaited-rig'
import type { Write } from './awaited-rig'
import { code, counts, hist, unmoved } from './history-rig'
import {
  boardBase, boardInput, build, collecting, deferred, getSnapshot, is, nowOf, quiet, rejected, settle, thrown,
} from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

/** History on, five steps, then `rewindTo(2)`. */
async function detached(base: any = boardBase(), options: any = {}): Promise<{ f: any; journal: any[]; s: any[] }> {
  const { f, journal } = hist(true, base, boardInput(), options)
  const s = await counts(f, 5)
  f.rewindTo(2)
  return { f, journal, s }
}

describe('a detached instance refuses every write', () => {
  it('H30 [TL10b] an action throws at the call: the function is not run, nothing is recorded or queued', async () => {
    const probe = { n: 0 }
    const base = boardBase().addActions({ probe: () => { probe.n++; return [{ type: 'setNote', payload: 'probe' }] } })
    const { f, journal, s } = await detached(base)
    const lines = journal.length
    const last = f.lastProposal
    const error = unmoved(f, () => f.actions.probe())
    expect(error?.code).toBe('DETACHED_READONLY')
    expect(error?.message).toContain('fastForward')
    expect(probe.n).toBe(0)
    expect(journal).toHaveLength(lines)
    is(f.lastProposal, last)
    f.fastForward()
    await settle()
    expect(getSnapshot(f.model)).toEqual(s[5])
  })

  it('H31 [TL10b] restore and reset throw DETACHED_READONLY and change nothing', async () => {
    const { f } = await detached()
    expect(unmoved(f, () => f.restore(nowOf(f)))?.code).toBe('DETACHED_READONLY')
    expect(unmoved(f, () => f.reset(boardInput()))?.code).toBe('DETACHED_READONLY')
  })

  it('H32 [TL10b, TL11] after fastForward() the instance takes actions again', async () => {
    const { f } = await detached()
    f.fastForward()
    await f.actions.setCount(9)
    expect(f.stepId).toBe(6)
    expect(f.detached).toBe(false)
  })

  it('H33 [TL10b] an isAsync action resolved while detached: the promise rejects DETACHED_READONLY, nothing is recorded or queued', async () => {
    const gate = deferred()
    const base = boardBase().addActions({
      slow: { isAsync: true, action: async () => { await gate.promise; return [{ type: 'setNote', payload: 'slow' }] } },
    })
    const { f, journal } = hist(true, base)
    const s = await counts(f, 5)
    const lines = journal.length
    const call = f.actions.slow()
    f.rewindTo(2)
    gate.resolve()
    expect((await rejected(call))?.code).toBe('DETACHED_READONLY')
    expect(journal).toHaveLength(lines)
    expect(getSnapshot(f.model)).toEqual(s[2])
    f.fastForward()
    await settle()
    expect(getSnapshot(f.model)).toEqual(s[5])
    expect(f.stepId).toBe(5)
  })

  it('H34 [TL10, TL10b] an isAsync action resolved after the return is presented; a cancelable one is discarded STALE_PROPOSAL', async () => {
    for (const isCancelable of [false, true]) {
      const gate = deferred()
      const base = boardBase().addActions({
        slow: { isAsync: true, isCancelable, action: async () => { await gate.promise; return [{ type: 'setCount', payload: 9 }] } },
      })
      const { f, journal } = hist(true, base)
      await counts(f, 5)
      const call = f.actions.slow()
      f.rewindTo(2)
      f.fastForward()
      gate.resolve()
      await call
      if (!isCancelable) {
        expect(f.stepId).toBe(6)
        expect(f.model.count).toBe(9)
      } else {
        const line = journal[journal.length - 1]
        expect(line.status).toBe('discarded')
        expect(line.reason.code).toBe('STALE_PROPOSAL')
        expect(f.stepId).toBe(5)
      }
    }
  })

  it('H35 [TL10b] the facade while detached: a transaction is CONTAINER_READ_ONLY, a write of a node is WRITE_OUTSIDE_STEP', async () => {
    const { f, s } = await detached()
    expect(unmoved(f, () => f.container.transaction(() => undefined))?.code).toBe('CONTAINER_READ_ONLY')
    expect(unmoved(f, () => { f.model.count = 1 })?.code).toBe('WRITE_OUTSIDE_STEP')
    expect(f.container.getSnapshot()).toEqual(s[2])
  })

  it('H36 [TL10b] applyPatches throws CONTAINER_READ_ONLY, history off or on, attached or detached, and is not a key of the facade', async () => {
    const off = build(boardBase(), boardInput()).f
    const on = hist(true).f
    for (const f of [off, on]) {
      expect(code(() => f.container.applyPatches([]))).toBe('CONTAINER_READ_ONLY')
      expect(Object.keys(f.container)).not.toContain('applyPatches')
    }
    await counts(on, 2)
    on.rewindTo(1)
    expect(code(() => on.container.applyPatches([]))).toBe('CONTAINER_READ_ONLY')
    expect(Object.keys(on.container)).not.toContain('applyPatches')
  })

  it('H37 [TL11] from a computed: rewindTo and fastForward throw TRANSACTION_IN_COMPUTED; history off, HISTORY_DISABLED', async () => {
    const { f } = await detached()
    const off = build(boardBase(), boardInput()).f
    for (const call of [(i: any) => i.rewindTo(0), (i: any) => i.fastForward()]) {
      const on = f.container.computed(() => { call(f); return 1 })
      expect(code(() => on.get())).toBe('TRANSACTION_IN_COMPUTED')
      const without = off.container.computed(() => { call(off); return 1 })
      expect(code(() => without.get())).toBe('HISTORY_DISABLED')
    }
  })

  it('H38 [TL11] busy: from a mutator, a reaction, an observer a step woke, during a save and from a call that waited, INSTANCE_BUSY and nothing changes', async () => {
    const writes: Write[] = []
    const told: Array<[string, string | undefined]> = []
    let f: any
    const attempt = (label: string): void => {
      told.push([`${label} rewindTo`, thrown(() => f.rewindTo(0))?.code])
      told.push([`${label} fastForward`, thrown(() => f.fastForward())?.code])
    }
    const run = hist(true, boardBase()
      .addAcceptor('jump', { mutator: (m: any, label: string) => { m.note = label; attempt(label) } })
      .addActions({ jump: (label: string) => [{ type: 'jump', payload: label }] })
      .addStepReaction({ runOnInit: false, when: accepted('setNote'), do: () => { attempt('reaction') } })
      .addStepReaction(persist(writes, { when: accepted('setTitle') })))
    f = run.f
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
    const labels = ['mutator', 'reaction', 'observer', 'during a save', 'waited']
    expect(told).toEqual(labels.flatMap(label => [[`${label} rewindTo`, 'INSTANCE_BUSY'], [`${label} fastForward`, 'INSTANCE_BUSY']]))
    expect(f.model.count).toBe(9)
    expect(f.stepId).toBe(6)
    expect(f.history.length).toBe(6)
    expect(f.detached).toBe(false)
  })

  it('H39 [TL10, TL10b] an observer that calls an action while a rewind wakes it gets DETACHED_READONLY; the rewind returns', async () => {
    const { errors, options } = collecting()
    const { f } = hist(true, boardBase(), boardInput(), options)
    await counts(f, 5)
    let armed = false
    f.container.autorun(() => {
      const count = f.model.count
      if (armed && count === 2) { armed = false; void f.actions.setTitle('x') }
    })
    armed = true
    f.rewindTo(2)
    expect(errors.map(e => e.code)).toEqual(['DETACHED_READONLY'])
    expect(f.stepId).toBe(2)
    expect(f.detached).toBe(true)
    expect(f.model.title).toBe('Board')
  })

  it('H40 [TL10] an observer that calls an action while the return wakes it: the call waits its turn and is a step', async () => {
    const { f, journal } = await detached()
    let armed = false
    f.container.autorun(() => {
      const count = f.model.count
      if (armed && count === 5) { armed = false; void f.actions.setTitle('late') }
    })
    armed = true
    f.fastForward()
    await settle()
    expect(f.model.title).toBe('late')
    expect(f.stepId).toBe(6)
    expect(f.detached).toBe(false)
    expect(journal[journal.length - 1].status).toBe('stepped')
  })
})
