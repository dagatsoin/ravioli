/**
 * Lot R2b: the step state fixed on Crafter's `container.hasNetChange()` (R2-STEP-STATE-ARBITRATION.md, section 4.2 and the
 * "new tests for R2", numbered below; section 5 for the minor points). Written by a distinct author, against the R2 code that is
 * not committed yet: red for the reason each test names.
 *
 * Tagged `[C66b]`: the known reds of R2b. They go green only when the step state lives in atoms of the model container (R2c);
 * until then the second container stays a wake carrier, so an observer of the model and of the step state wakes twice, a computed
 * of the model container does not see what moved only in the step state, and an observer of the step state alone wakes after the
 * model's. They are written to fail now and are not to be loosened.
 *
 * Contract points that are read, not given (reported with the tests): see the end of the report.
 */
import { opaque } from '@warfog/crafter'
import { all, CrafterError, createContainer, Hero, heroBase, model, num, rejection, states } from './step-rig'
import { Item } from './rig'

// ---- a model with an opaque field --------------------------------------------------------------------------------------
const Boxed = model('Boxed', { hp: num, box: opaque('Box', () => ({ n: 1 })) })

const boxed = (extra: (f: any) => any = f => f): any =>
  extra(
    createContainer(Boxed)
      .addAcceptor('swap', { mutator: (m: any, n: number) => { m.box = { n } } })
      .addAcceptor('same', { mutator: (m: any) => { m.box = m.box } })
      .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
      .addActions({ raw: (...items: any[]) => items }),
  )

describe('[R2 test 1] net change: an opaque field replaced', () => {
  it('[R2 test 1] the object is replaced: the control states are recomputed, a predicate on its content flips', async () => {
    const f: any = boxed(x => x.addControlState('BIG',({ data }: any) => data.box.n > 3)).create({ hp: 1 })
    expect(states(f)).toEqual([])
    await f.actions.raw({ type: 'swap', payload: 9 })
    expect(f.lastProposal.status).toBe('stepped') // the wire does not show it (`{ $opaque }` both times), the commit counts it
    expect(f.stepId).toBe(1)
    expect(states(f)).toEqual(['BIG'])
  })

  it('[R2 test 1] a broken exclusion on the new object rejects the promise, and the step is undone', async () => {
    const f: any = boxed(x => x
      .addControlState('BIG', ({ data }: any) => data.box.n > 3)
      .addControlState('HUGE', ({ data }: any) => data.box.n > 8)
      .addExclusion(['BIG', 'HUGE'])).create({ hp: 1 })
    const error = await rejection(f.actions.raw({ type: 'swap', payload: 9 }))
    expect(error).toBeInstanceOf(CrafterError)
    expect(error.code).toBe('EXCLUSION_VIOLATED')
    expect(f.model.box.n).toBe(1)
    expect(f.stepId).toBe(0)
    expect(states(f)).toEqual([])
    await f.actions.raw({ type: 'swap', payload: 5 }) // the instance goes on
    expect(states(f)).toEqual(['BIG'])
  })
})

describe('[R2 test 2] net change: the predicates are called once for a step, never for an unchanged or an undone proposal', () => {
  const spied = (): { f: any; calls: () => number } => {
    let calls = 0
    const f: any = boxed(x => x.addControlState('SPY', ({ data }: any) => { calls++; return data.box.n > 3 })).create({ hp: 1 })
    return { f, calls: () => calls }
  }

  it('[R2 test 2] an opaque field replaced: once', async () => {
    const { f, calls } = spied()
    const atCreation = calls()
    await f.actions.raw({ type: 'swap', payload: 9 })
    expect(calls()).toBe(atCreation + 1)
  })

  it('[R2 test 2] an opaque field given back its own object: accepted, unchanged, not called', async () => {
    const { f, calls } = spied()
    const atCreation = calls()
    await f.actions.raw({ type: 'same' })
    expect(f.lastProposal.status).toBe('unchanged')
    expect(calls()).toBe(atCreation)
  })

  it('[R2 test 2] a group that is undone: nothing accepted, not called, and the opaque field is as it was', async () => {
    const { f, calls } = spied()
    const atCreation = calls()
    const before = f.model.box
    await f.actions.raw(all({ type: 'swap', payload: 9 }, { type: 'ghost' }))
    expect(f.lastProposal.status).toBe('rejected')
    expect(f.model.box).toBe(before)
    expect(calls()).toBe(atCreation)
  })

  it('[R2 test 2] a group undone beside an accepted item that changes nothing: not called (the net change, not the accepted list)', async () => {
    const { f, calls } = spied()
    const atCreation = calls()
    await f.actions.raw(all({ type: 'swap', payload: 9 }, { type: 'ghost' }), { type: 'same' })
    expect(f.lastProposal.status).toBe('unchanged')
    expect(calls()).toBe(atCreation)
  })

  it('[R2 test 2] a group undone beside an item that changes the model: once', async () => {
    const { f, calls } = spied()
    const atCreation = calls()
    await f.actions.raw(all({ type: 'swap', payload: 9 }, { type: 'ghost' }), { type: 'setHP', payload: 4 })
    expect(f.lastProposal.status).toBe('stepped')
    expect(f.model.box.n).toBe(1)
    expect(calls()).toBe(atCreation + 1)
    expect(states(f)).toEqual([]) // the undone swap left no trace in what the predicate read
  })
})

// ---- one step, one pair -------------------------------------------------------------------------------------------------
const heroWatched = (options: any = {}): any =>
  heroBase().addControlState('WOUNDED', ({ data }: any) => data.hp < 5).create({ hp: 10, mp: 5 }, options)

/** hp, and so the control states, of each step number of `[3, 8, 2]` taken from 10. */
const EXPECTED = [
  { hp: 10, cs: [] }, { hp: 3, cs: ['WOUNDED'] }, { hp: 8, cs: [] }, { hp: 2, cs: ['WOUNDED'] },
]

describe('[R2 test 3] one step, one pair: an observer of the model and of the step state', () => {
  it('[R2 test 3] every run reads control states and a step number that are those of the model it reads', async () => {
    const f = heroWatched()
    const runs: Array<{ hp: number; cs: string[]; step: number }> = []
    f.container.autorun(() => { runs.push({ hp: f.model.hp, cs: f.controlStates, step: f.stepId }) })
    await f.actions.setHP(3)
    await f.actions.setHP(8)
    await f.actions.setHP(2)
    for (const run of runs) expect({ hp: run.hp, cs: run.cs }).toEqual(EXPECTED[run.step]) // never a mixed pair
    expect(runs[runs.length - 1].step).toBe(3)
  })

  it('[R2 test 3][C66b] and it runs once per step: the creation run, then three', async () => {
    const f = heroWatched()
    let runs = 0
    f.container.autorun(() => { runs++; void f.model.hp; void f.controlStates; void f.stepId })
    await f.actions.setHP(3)
    await f.actions.setHP(8)
    await f.actions.setHP(2)
    expect(runs).toBe(4)
  })
})

describe('[R2 test 4] a batch subscriber of the model reads the state of its own step', () => {
  it('[R2 test 4] stepId, control states and lastProposal are those of the batch it receives', async () => {
    const f = heroWatched()
    const seen: Array<{ id: number; step: number; cs: string[]; last: number | undefined }> = []
    f.container.subscribe((b: any) => {
      seen.push({ id: b.id, step: f.stepId, cs: f.controlStates, last: f.lastProposal?.step })
    })
    await f.actions.setHP(3)
    await f.actions.setHP(8)
    expect(seen).toEqual([
      { id: 1, step: 1, cs: ['WOUNDED'], last: 1 },
      { id: 2, step: 2, cs: [], last: 2 },
    ])
  })
})

describe('[R2 test 5] a computed of the instance container that reads the model and the step state', () => {
  const pairOf = (f: any): any => f.container.computed(() => [f.model.hp, f.controlStates, f.lastProposal?.status])

  it('[R2 test 5] it is right after a step', async () => {
    const f = heroWatched()
    const c = pairOf(f)
    expect(c.get()).toEqual([10, [], undefined])
    await f.actions.setHP(3)
    expect(c.get()).toEqual([3, ['WOUNDED'], 'stepped'])
  })

  it('[R2 test 5][C66b] it is right after an unchanged proposal (nothing moved in the model)', async () => {
    const f = heroWatched()
    const c = pairOf(f)
    await f.actions.setHP(3)
    expect(c.get()[2]).toBe('stepped')
    await f.actions.setHP(3)
    expect(f.lastProposal.status).toBe('unchanged')
    expect(c.get()).toEqual([3, ['WOUNDED'], 'unchanged'])
  })

  it('[R2 test 5][C66b] it is right after a refused proposal (nothing moved in the model)', async () => {
    const f = heroWatched()
    const c = pairOf(f)
    await f.actions.setHP(3)
    expect(c.get()[2]).toBe('stepped')
    await f.actions.raw({ type: 'ghost' })
    expect(f.lastProposal.status).toBe('rejected')
    expect(c.get()).toEqual([3, ['WOUNDED'], 'rejected'])
  })
})

describe('[C66b] the order of the wake-ups', () => {
  it('[C66b] an observer of the step state alone, created before an observer of the model, wakes before it', async () => {
    const f = heroWatched()
    const order: string[] = []
    let first = true
    f.container.autorun(() => { void f.stepId; if (!first) order.push('state'); })
    f.container.autorun(() => { void f.model.hp; if (!first) order.push('model') })
    first = false
    await f.actions.setHP(3)
    expect(order).toEqual(['state', 'model'])
  })
})

// ---- a proposal undone whole --------------------------------------------------------------------------------------------
const Pair = model('Pair', { hp: num, a: Item, b: Item })

const undoable = (options: any = {}): any =>
  createContainer(Pair)
    .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
    .addAcceptor('vacate', { mutator: (m: any) => { m.a = m.b } }) // REQUIRED_SLOT_VACATED at the commit check
    .addControlState('HIGH', ({ data }: any) => data.hp >= 5)
    .addControlState('LOW', ({ data }: any) => data.hp < 5)
    .addControlState('SEVEN', ({ data }: any) => data.hp === 7)
    .addControlState('THROWS', ({ data }: any) => { if (data.hp === 13) throw new Error('P broke'); return false })
    .addExclusion(['HIGH', 'SEVEN'])
    .addActions({ raw: (...items: any[]) => items })
    .create({ hp: 10, a: { label: 'a' }, b: { label: 'b' } }, options)

/** The three proposals that are undone whole, each with a change of hp that would have shown if it had been kept. */
const UNDONE: Array<[string, any[], string | undefined]> = [
  ['a failed commit check', [{ type: 'setHP', payload: 2 }, { type: 'vacate' }], 'REQUIRED_SLOT_VACATED'],
  ['a predicate that throws', [{ type: 'setHP', payload: 13 }], 'CONTROL_STATE_FAILED'],
  ['a broken exclusion', [{ type: 'setHP', payload: 7 }], 'EXCLUSION_VIOLATED'],
]

describe('[R2 test 6] a proposal undone whole leaves the step state as it was', () => {
  it.each(UNDONE)('[R2 test 6] %s: control states, stepId, lastProposal are those of before; no observer ran; the next proposal is published', async (_name, items, code) => {
    const f = undoable()
    await f.actions.raw({ type: 'setHP', payload: 9 }) // a first step, so that there is a last proposal to compare
    const last = f.lastProposal
    expect(states(f)).toEqual(['HIGH'])
    const seen: unknown[] = []
    const stop = f.container.autorun(() => { seen.push([f.model.hp, f.controlStates, f.stepId, f.lastProposal]) })
    expect(seen).toHaveLength(1)

    const error = await rejection(f.actions.raw(...items))
    expect(error).toBeInstanceOf(CrafterError)
    expect(error.code).toBe(code)
    expect(f.model.hp).toBe(9)
    expect(states(f)).toEqual(['HIGH'])
    expect(f.stepId).toBe(1)
    expect(f.lastProposal).toBe(last)
    expect(seen).toHaveLength(1) // no observer of any of them ran

    await f.actions.raw({ type: 'setHP', payload: 3 })
    expect(f.stepId).toBe(2)
    expect(states(f)).toEqual(['LOW'])
    expect(f.lastProposal.status).toBe('stepped')
    expect(f.lastProposal).not.toBe(last)
    expect(seen.length).toBeGreaterThan(1)
    stop()
  })
})

describe('[R2 test 7] seq has no gap', () => {
  it('[R2 test 7] after each of the three undone proposals the next outcome takes the next number; the journal has no hole', async () => {
    const journal: any[] = []
    const f = undoable({ journal: (o: any) => journal.push(o) })
    await f.actions.raw({ type: 'setHP', payload: 9 })
    for (const [, items] of UNDONE) {
      await rejection(f.actions.raw(...items))
      await f.actions.raw({ type: 'setHP', payload: 9 })
      await f.actions.raw({ type: 'setHP', payload: 8 })
    }
    expect(journal.map(o => o.seq)).toEqual(journal.map((_o, i) => i + 1))
    expect(f.lastProposal.seq).toBe(journal.length)
    expect(journal).toHaveLength(7)
  })
})

describe('[R2 test 8] a predicate that throws: its error is the cause', () => {
  const boom = { message: 'boom', marker: 'the thrown object' }
  const factory = (): any =>
    createContainer(Hero)
      .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
      .addControlState('P', ({ data }: any) => { if (data.hp === 13 || data.mp === 99) throw boom; return true })
      .addActions({ setHP: (hp: number) => [{ type: 'setHP', payload: hp }] })

  it('[R2 test 8] at a step: the same object, and the message is unchanged', async () => {
    const f = factory().create({ hp: 1, mp: 0 })
    const error = await rejection(f.actions.setHP(13))
    expect(error.code).toBe('CONTROL_STATE_FAILED')
    expect(error.cause).toBe(boom)
    expect(error.message).toContain('The predicate of the control state P threw')
  })

  it('[R2 test 8] at create: the same object', () => {
    let error: any
    try { factory().create({ hp: 1, mp: 99 }) } catch (e) { error = e }
    expect(error.code).toBe('CONTROL_STATE_FAILED')
    expect(error.cause).toBe(boom)
  })
})

describe('[R2 test 9] an action called from a tracker is not read by it', () => {
  it('[R2 test 9] the condition, the mutator and a predicate read the model; a later change of it does not invalidate the tracker', async () => {
    let invalidated = 0
    const f: any = createContainer(Hero)
      .addAcceptor('copy', {
        condition: (m: any) => m.hp >= 0,
        mutator: (m: any) => { m.mp = m.hp },
      })
      .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
      .addControlState('PEEK', ({ data }: any) => data.hp > 100)
      .addActions({
        copy: { isAllowed: ({ controlStates }: any) => controlStates.length >= 0, action: () => [{ type: 'copy' }] },
        setHP: (hp: number) => [{ type: 'setHP', payload: hp }],
      })
      .create({ hp: 1, mp: 0 })
    const tracker = f.container.tracker(() => { invalidated++ })
    tracker.track(() => { void f.actions.copy() })
    expect(f.stepId).toBe(1)
    await f.actions.setHP(7) // what the condition, the mutator and the predicate read
    expect(invalidated).toBe(0)
    await f.actions.setHP(300) // the next step number, the control states
    expect(f.stepId).toBe(3)
    expect(f.controlStates).toEqual(['PEEK'])
    expect(invalidated).toBe(0)
    tracker.dispose()
  })
})

describe('[R2 test 11] a tracker that is not a wake phase: what the reaction, the action function and a discard read is not tracked', () => {
  const READS = (f: any): void => { void f.stepId; void f.controlStates; void f.lastProposal }

  const setup = (): { f: any; invalidated(): number; tracker: any } => {
    let f: any
    let invalidated = 0
    f = createContainer(Hero)
      .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
      .addControlState('WOUNDED', ({ data }: any) => data.hp < 5)
      .addActions({
        setHP: (hp: number) => [{ type: 'setHP', payload: hp }],
        peek: () => { READS(f); return [{ type: 'setHP', payload: 9 }] },
        never: { isAllowed: () => false, action: () => [{ type: 'setHP', payload: 1 }] },
      })
      .addStepReaction({ runOnInit: false, do: () => { READS(f) } })
      .create({ hp: 10, mp: 0 })
    const tracker = f.container.tracker(() => { invalidated++ })
    return { f, invalidated: () => invalidated, tracker }
  }

  it('[R2 test 11] a reaction that reads stepId, controlStates and lastProposal: the tracker that called the action is not invalidated', async () => {
    const { f, invalidated, tracker } = setup()
    tracker.track(() => { void f.actions.setHP(7) })
    expect(f.stepId).toBe(1)
    await f.actions.setHP(3)
    await f.actions.setHP(8)
    expect(invalidated()).toBe(0)
    tracker.dispose()
  })

  it('[R2 test 11] an action function that reads them: not tracked either', async () => {
    const { f, invalidated, tracker } = setup()
    tracker.track(() => { void f.actions.peek() })
    expect(f.stepId).toBe(1)
    await f.actions.setHP(3)
    await f.actions.setHP(8)
    expect(invalidated()).toBe(0)
    tracker.dispose()
  })

  it('[R2 test 11] a not-allowed call (a discard) inside track: the discard is made, the tracker is not invalidated', async () => {
    const { f, invalidated, tracker } = setup()
    tracker.track(() => { void f.actions.never() })
    expect(f.lastProposal.status).toBe('discarded')
    await f.actions.setHP(3)
    await f.actions.setHP(8)
    expect(invalidated()).toBe(0)
    tracker.dispose()
  })
})

describe('[R2 test 12] an observer of the control states alone', () => {
  it('[R2 test 12] a step whose recomputed list is equal does not wake it; a step that changes the list does', async () => {
    const f = heroWatched()
    let runs = 0
    f.container.autorun(() => { runs++; void f.controlStates })
    expect(runs).toBe(1)
    await f.actions.setHP(9) // hp 10 to 9: WOUNDED is false before and after
    expect(f.stepId).toBe(1)
    expect(runs).toBe(1)
    await f.actions.setHP(3)
    expect(states(f)).toEqual(['WOUNDED'])
    expect(runs).toBe(2)
  })
})

describe('[R2 test 10] an observer that throws when woken by a step', () => {
  const boom = new Error('the observer broke')

  const throwing = (options: any = {}): { f: any; journal: any[]; disarm(): void } => {
    const journal: any[] = []
    const f = heroWatched({ journal: (o: any) => journal.push(o), ...options })
    let armed = true
    f.container.autorun(() => { if (f.model.hp === 3 && armed) throw boom })
    return { f, journal, disarm: () => { armed = false } }
  }

  it('[R2 test 10] with no onError: the step stands (model, stepId, control states, lastProposal, journal), the promise rejects with the error', async () => {
    const { f, journal, disarm } = throwing()
    const error = await rejection(f.actions.setHP(3))
    expect(error).toBe(boom)
    expect(f.model.hp).toBe(3)
    expect(f.stepId).toBe(1)
    expect(states(f)).toEqual(['WOUNDED'])
    expect(f.lastProposal.status).toBe('stepped')
    expect(f.lastProposal.step).toBe(1)
    expect(journal).toHaveLength(1)
    expect(journal[0]).toBe(f.lastProposal)
    disarm()
    await f.actions.setHP(8) // the next proposal runs normally
    expect(f.stepId).toBe(2)
    expect(states(f)).toEqual([])
    expect(journal.map(o => o.seq)).toEqual([1, 2])
  })

  it('[R2 test 10] with onError: the promise resolves, the error goes to onError once the outcome is published and journaled', async () => {
    const errors: unknown[] = []
    const atTheCall: Array<{ step: number; journaled: number }> = []
    let journalRef: any[] = []
    const onError = (e: unknown): void => {
      errors.push(e)
      atTheCall.push({ step: ctx.f.stepId, journaled: journalRef.length })
    }
    const ctx = throwing({ onError })
    journalRef = ctx.journal
    await ctx.f.actions.setHP(3)
    expect(errors).toEqual([boom])
    expect(atTheCall).toEqual([{ step: 1, journaled: 1 }])
    expect(ctx.f.model.hp).toBe(3)
    expect(states(ctx.f)).toEqual(['WOUNDED'])
    expect(ctx.f.lastProposal.step).toBe(1)
    ctx.disarm()
    await ctx.f.actions.setHP(8)
    expect(ctx.f.stepId).toBe(2)
    expect(errors).toHaveLength(1)
  })
})
