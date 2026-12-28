/**
 * R5, `restore` (RS1 to RS15, V6 to V8 after a jump; T41 to T55). Red by construction, except T54 (green: neither name is a
 * member of an instance today). Tags as in representation.test.ts. 1.9 oracle: `rollback.spec.ts`, `intentQueue.spec.ts`.
 * `[Q 6]` the form `{ data, controlStates, previousControlStates?, outcome? }`; `[Q 7]` the step number after a jump (RS5, RS5b as amended
 * in 593b2cd: a restore to the state of step k puts the instance at step k, in a new epoch; its next step is k + 1; the batch number of
 * the container goes on); `[Q7a]`, `[Q7b]`, `[Q7c]` the three points of question 7 that stay open (recommendation applied);
 * `[Q 8]` INSTANCE_BUSY; `[Q 9]` no record for a jump; `[Q 10]` a jump is not undone.
 */
import {
  accepted, Board, boardBase, boardInput, build, collecting, counting, crafterContainer, deferred, getSnapshot, is, isAlive, nowOf,
  onModel, persist, quiet, settle, thrown, wireOf,
} from './r5-rig'
import type { Write } from './r5-rig'
import { mentions } from './queue-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const down = new Error('the database is down')
const sorted = (names: ReadonlyArray<string>): string[] => [...names].sort()

describe('what a restore does to the model', () => {
  it('T41 [RS4][Q 6][C68] restore puts the model on the given state: the root is the same object; with ids, an instance the state still names is the same object and a reader of a leaf that did not change is not woken; an instance it no longer names is dead', async () => {
    const { f } = build(boardBase(), boardInput())
    const start = wireOf(f) // the wire form carries the ids
    const startSnapshot = getSnapshot(f.model)
    const root = f.model
    const t0 = f.model.todos.at(0)
    const t1 = f.model.todos.at(1)
    await f.actions.setCount(5)
    await f.actions.addTodo('d')
    await f.actions.toggle(0)
    const added = f.model.todos.at(3)
    const label1 = onModel(f, () => { void t1.label; void t1.done })
    const done0 = onModel(f, () => { void t0.done })
    f.restore(start)
    is(f.model, root)
    expect(f.model.todos.length).toBe(3)
    is(f.model.todos.at(0), t0)
    is(f.model.todos.at(1), t1)
    expect(isAlive(added)).toBe(false)
    expect(label1.runs()).toBe(1)
    expect(done0.runs()).toBe(2)
    expect(getSnapshot(f.model)).toEqual(startSnapshot)
  })

  it('T42 [RS4] the control states are those given, a control state that depends on the past included', async () => {
    const { f } = build(
      boardBase().addControlState('JUST_POSITIVE', ({ data, previousControlStates }: any) => data.count > 0 && !previousControlStates.includes('POSITIVE')),
      boardInput(),
    )
    await f.actions.setCount(1)
    const given = nowOf(f)
    expect(sorted(given.controlStates)).toEqual(['JUST_POSITIVE', 'POSITIVE'])
    await f.actions.setCount(2)
    expect(sorted(f.controlStates)).toEqual(['POSITIVE'])
    f.restore(given)
    expect(sorted(f.controlStates)).toEqual(['JUST_POSITIVE', 'POSITIVE']) // not computed: the past is not there to compute it
    expect(Object.isFrozen(f.controlStates)).toBe(true)
    // checked against no predicate: the model says count 0, the given states say BIG
    f.restore({ data: { ...getSnapshot(f.model), count: 0 }, controlStates: ['BIG'] })
    expect(f.model.count).toBe(0)
    expect(sorted(f.controlStates)).toEqual(['BIG'])
  })

  it('T43 [RS5][TL20][Q 7] after a restore the step number is the one the given step carries (outcome.step), not one more than before, and the batch number is that number in a new epoch; the next step takes it plus one; a restore to the state and the number the instance has leaves the number and gives one batch more, in one epoch more', async () => {
    const { f } = build(boardBase(), boardInput())
    const batches: any[] = []
    f.container.subscribe((b: any) => { batches.push(b) })
    await f.actions.setCount(1)
    const given = nowOf(f, { outcome: f.lastProposal }) // recorded at step 1: outcome.step is 1
    await f.actions.setCount(2)
    await f.actions.setCount(3)
    expect(f.stepId).toBe(3)
    expect(f.container.batchId).toBe(3)
    f.restore(given)
    expect(f.model.count).toBe(1)
    expect(f.stepId).toBe(1) // the number of the given state: not 4
    expect(f.container.batchId).toBe(1) // the fork lands the container on the step (TL20)
    expect(f.container.epoch).toBe(1)
    const sent = batches.length
    f.restore(nowOf(f, { outcome: given.outcome })) // the state and the number the instance has: the number stays
    expect(f.stepId).toBe(1)
    expect(batches).toHaveLength(sent + 1) // one batch per landing, also when nothing differs
    expect(f.container.batchId).toBe(1)
    expect(f.container.epoch).toBe(2)
    await f.actions.setCount(8)
    expect(f.stepId).toBe(2) // k + 1
    expect(f.container.batchId).toBe(2)
  })

  it('T44 [RS4] an observer of the model, stepId, the control states and lastProposal runs once for the whole restore', async () => {
    const { f } = build(boardBase(), boardInput())
    await f.actions.setCount(1)
    const given = nowOf(f)
    await f.actions.setCount(7)
    await f.actions.setTitle('t')
    const observer = onModel(f, () => { void f.model.count; void f.model.title; void f.model.todos.length; void f.stepId; void f.controlStates; void f.lastProposal })
    expect(observer.runs()).toBe(1)
    f.restore(given)
    expect(f.model.count).toBe(1)
    expect(f.lastProposal).toBeUndefined()
    expect(observer.runs()).toBe(2)
  })

  it('T45 [RS6][TL20][C68] a subscriber receives one fork batch, numbered as the step landed on, that holds the differences only; a replica that applies it has the given state and the pair; one batch with no patch when nothing differs', async () => {
    const { f } = build(boardBase(), boardInput())
    const replica = crafterContainer(Board, { hydration: f.container.getHydration() })
    const batches: any[] = []
    f.container.subscribe((b: any) => { batches.push(b); replica.applyBatch(b) })
    await f.actions.setCount(5)
    const given = wireOf(f)
    await f.actions.setCount(1)
    const before = batches.length
    f.restore(given) // no outcome: it lands on step 0
    expect(batches).toHaveLength(before + 1)
    const batch = batches[batches.length - 1]
    expect([batch.id, batch.epoch, batch.forkFrom]).toEqual([0, 1, 0])
    expect(batch.base).toEqual({ epoch: 0, id: 2 })
    expect(f.container.batchId).toBe(0)
    expect(batch.patches).toHaveLength(1) // the count only
    expect(batch.patches[0].op).toBe('replace')
    expect(batch.patches[0].value).toBe(5)
    expect(replica.getSnapshot()).toEqual(getSnapshot(f.model))
    expect([replica.epoch, replica.batchId]).toEqual([1, 0])
    const hydration: any = f.container.getHydration()
    expect([hydration.batch, hydration.epoch, hydration.forkFrom]).toEqual([0, 1, 0])
    f.restore(wireOf(f)) // nothing differs
    expect(batches).toHaveLength(before + 2)
    const empty = batches[batches.length - 1]
    expect(empty.patches).toEqual([])
    expect([empty.id, empty.epoch]).toEqual([0, 2])
  })

  it('T46 [RS8][Q 9] after a restore lastProposal is undefined and the journal has no line for it; the next record takes the next seq', async () => {
    const run = build(boardBase(), boardInput())
    const { f, journal } = run
    await f.actions.setCount(1)
    const given = nowOf(f)
    await f.actions.setCount(2)
    const last = f.lastProposal.seq
    const lines = journal.length
    f.restore(given)
    expect(f.lastProposal).toBeUndefined()
    expect(journal).toHaveLength(lines)
    await f.actions.setCount(9)
    expect(f.lastProposal.seq).toBe(last + 1) // seq is not reset
    expect(journal).toHaveLength(lines + 1)
  })
})

describe('the arrival is replayed (RS10)', () => {
  it('T47 [RS10] a reaction with runOnInit false runs, with the control states, the previous control states and the outcome of the given step; a once reaction that is spent does not', async () => {
    const seen: any[] = []
    const onceRuns = { n: 0 }
    const { f } = build(
      boardBase()
        .addStepReaction({ debugName: 'seer', runOnInit: false, do: (args: any) => { seen.push({ cs: [...args.controlStates], prev: [...args.previousControlStates], outcome: args.outcome }) } })
        .addStepReaction({ debugName: 'once', runOnInit: false, once: true, do: () => { onceRuns.n++ } }),
      boardInput(),
    )
    await f.actions.setCount(1)
    expect(onceRuns.n).toBe(1) // spent
    expect(seen).toHaveLength(1)
    const outcome = { seq: 7, step: 3, status: 'stepped', accepted: [], rejected: [], failed: [] }
    f.restore({ data: getSnapshot(f.model), controlStates: ['POSITIVE', 'BIG'], previousControlStates: ['POSITIVE'], outcome })
    expect(seen).toHaveLength(2)
    expect(seen[1].cs).toEqual(['POSITIVE', 'BIG'])
    expect(seen[1].prev).toEqual(['POSITIVE'])
    expect(seen[1].outcome).toEqual(outcome)
    f.restore({ data: getSnapshot(f.model), controlStates: [] }) // no previous states, no outcome: an empty list and undefined
    expect(seen).toHaveLength(3)
    expect(seen[2].prev).toEqual([])
    expect(seen[2].outcome).toBeUndefined()
    expect(onceRuns.n).toBe(1) // a jump does not give a spent once reaction back
  })

  it('T48 [RS10] what a reaction proposes on the arrival is the next step, before what an observer sent when it saw the landing', () => {
    const run = build(
      boardBase().addStepReaction({
        runOnInit: false,
        once: true,
        when: ({ controlStates }: any) => controlStates.includes('BIG'),
        do: ({ actions }: any) => { void actions.setNote('by the reaction') },
      }),
      boardInput(),
    )
    const { f } = run
    let fired = false
    f.container.autorun(() => {
      if (f.model.count === 42 && !fired) { fired = true; void f.actions.setNote('by the observer') }
    })
    f.restore({ data: { ...getSnapshot(f.model), count: 42 }, controlStates: ['POSITIVE', 'BIG'] })
    expect(run.steps()).toEqual([['setNote by the reaction'], ['setNote by the observer']])
    expect(f.model.note).toBe('by the observer')
  })

  it('T49 [RS10][RS12][RS13] an awaited reaction replays the arrival: restore returns at the first wait and a call waits; it fails: the given state stands, the reaction declared after it runs, the call that waited is presented, the error goes to onError, else to console.error', async () => {
    const make = (options: any) => {
      const writes: Write[] = []
      const after = { n: 0 }
      const run = build(
        boardBase().addStepReaction(persist(writes)).addStepReaction({ runOnInit: false, do: () => { after.n++ } }),
        boardInput(),
        options,
      )
      return { run, writes, after }
    }
    // with onError
    const { errors, options } = collecting()
    const a = make(options)
    const given = nowOf(a.run.f)
    const first = a.run.f.actions.setCount(1)
    await settle()
    a.writes[0].done()
    await first
    expect(a.after.n).toBe(1)
    a.run.f.restore(given) // returns at the first wait
    expect(a.run.f.model.count).toBe(0)
    await settle()
    expect(a.writes).toHaveLength(2)
    expect(a.after.n).toBe(1) // the reaction declared after the awaited one has not run
    const waiting = a.run.f.actions.setNote('waited')
    await settle()
    expect(a.run.f.model.note).toBe('') // the instance is busy: the call waits
    a.writes[1].fail(down)
    await settle()
    expect(a.writes).toHaveLength(3) // the step of the call that waited is held: persist (no `when`) runs on it
    a.writes[2].done()
    await waiting
    await settle()
    expect(a.run.f.model.count).toBe(0) // the given state stands: a jump has no step to undo
    expect(a.after.n).toBe(3) // the reaction declared after it ran on the arrival (2), and on the step of the call that waited (3)
    expect(a.run.f.model.note).toBe('waited') // the call that waited is presented
    expect(errors).toEqual([down])
    expect(mentions(a.run.journal, 'PRECEDING_STEP_UNDONE')).toBe(false)
    // with no onError
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    const b = make({})
    const givenB = nowOf(b.run.f)
    const firstB = b.run.f.actions.setCount(1)
    await settle()
    b.writes[0].done()
    await firstB
    b.run.f.restore(givenB)
    await settle()
    b.writes[1].fail(down)
    await settle()
    expect(b.run.f.model.count).toBe(0)
    expect(b.after.n).toBe(2)
    expect(error.mock.calls.some(call => call.includes(down))).toBe(true)
  })
})

describe('with a transformation (RS11)', () => {
  it('T50 [RS11][C68] the representation shows the given state when the chain of the arrival is over, is the same object, keeps an item of the same $id, and the transformation also runs when only the control states differ', async () => {
    const c = counting()
    const { f } = build(boardBase().setRepresentation(c.fn), boardInput())
    const start = wireOf(f)
    await f.actions.setCount(5)
    await f.actions.setTitle('t')
    const rep = f.representation
    const itemB = rep.todos.at(1)
    const shownByTheObserver: number[] = []
    onModel(f, () => { void f.model.count; shownByTheObserver.push(f.representation.count) })
    f.restore(start)
    expect(f.model.count).toBe(0)
    expect(shownByTheObserver).toEqual([5, 5]) // until the chain is over the representation shows the state before the jump
    is(f.representation, rep)
    expect(rep.count).toBe(0)
    expect(rep.title).toBe('Board')
    is(rep.todos.at(1), itemB)
    // only the control states differ
    const runs = c.calls.n
    f.restore({ data: getSnapshot(f.model), controlStates: ['BIG'] })
    expect(c.calls.n).toBe(runs + 1)
    expect([...c.calls.args[c.calls.args.length - 1].controlStates]).toEqual(['BIG'])
  })
})

describe('when a restore is refused', () => {
  it('T51 [RS3][Q 8] a restore called by a reaction, by a mutator, by an observer that a step woke, during a save and from a call that waited throws INSTANCE_BUSY and changes nothing; from a computed it throws TRANSACTION_IN_COMPUTED', async () => {
    const writes: Write[] = []
    const told: Array<[string, any]> = []
    let f: any
    let given: any
    const attempt = (label: string): void => { told.push([label, thrown(() => f.restore(given))]) }
    const run = build(
      boardBase()
        .addAcceptor('jump', { mutator: (m: any, label: string) => { m.note = label; attempt(label) } })
        .addActions({ jump: (label: string) => [{ type: 'jump', payload: label }] })
        .addStepReaction({ runOnInit: false, when: accepted('setNote'), do: () => { attempt('reaction') } })
        .addStepReaction(persist(writes, { when: accepted('setTitle') })),
      boardInput(),
    )
    f = run.f
    given = nowOf(f) // the state at creation, which the model leaves
    await f.actions.jump('mutator')
    await f.actions.setNote('n') // the reaction
    f.container.autorun(() => { if (f.model.count === 9) attempt('observer') })
    await f.actions.setCount(9)
    const saving = f.actions.setTitle('saving')
    await settle()
    attempt('during a save')
    writes[0].done()
    await saving
    const held = f.actions.setTitle('held')
    const waited = f.actions.jump('waited') // waits behind the save, and is presented later
    await settle()
    writes[1].done()
    await held
    await waited
    await settle()
    expect(told.map(([label]) => label)).toEqual(['mutator', 'reaction', 'observer', 'during a save', 'waited'])
    for (const [label, error] of told) expect([label, error?.code]).toEqual([label, 'INSTANCE_BUSY'])
    expect(f.model.count).toBe(9) // nothing was changed by any of them
    expect(f.stepId).toBe(6)
    const computed = f.container.computed(() => { f.restore(given); return 1 })
    expect(thrown(() => computed.get())?.code).toBe('TRANSACTION_IN_COMPUTED')
    expect(f.model.count).toBe(9)
  })

  it('T51b [S5c][RS3] a restore and a reset called from a computed read while the instance is busy (during a held step, during the wake of the observers of a step) throw TRANSACTION_IN_COMPUTED, not INSTANCE_BUSY, and change nothing', async () => {
    const writes: Write[] = []
    const told: Array<[string, any, any]> = []
    const run = build(boardBase().addStepReaction(persist(writes, { when: accepted('setTitle') })), boardInput())
    const f: any = run.f
    const given = nowOf(f)
    const tryBoth = (label: string): number => {
      told.push([label, thrown(() => f.restore(given)), thrown(() => f.reset(boardInput()))])
      return f.model.count
    }
    // during a held step: the save of the step is pending, the instance is busy
    await f.actions.setCount(9)
    const held = f.actions.setTitle('held')
    await settle()
    const whileHeld = f.container.computed(() => tryBoth('held'))
    whileHeld.get()
    // during the wake of the observers of a step
    const whileWaking = f.container.computed(() => (f.model.note === 'wake' ? tryBoth('wake') : -1))
    f.container.autorun(() => { void whileWaking.get() })
    writes[0].done()
    await held
    const waking = f.actions.setNote('wake')
    await settle()
    for (const w of writes.slice(1)) w.done()
    await waking
    await settle()
    expect(told.map(([label]) => label)).toContain('held')
    expect(told.map(([label]) => label)).toContain('wake')
    for (const [label, restored, reseted] of told) expect([label, restored?.code, reseted?.code]).toEqual([label, 'TRANSACTION_IN_COMPUTED', 'TRANSACTION_IN_COMPUTED'])
    expect(f.model.count).toBe(9)
    expect(f.model.title).toBe('held')
    expect(f.model.note).toBe('wake')
  })

  it('T52 [RS7] a state the schema refuses: restore throws, the model, the step number, the control states and lastProposal are as before, nothing is replayed, and the next action is presented', async () => {
    const reactions = { n: 0 }
    const { f } = build(boardBase().addStepReaction({ runOnInit: false, do: () => { reactions.n++ } }), boardInput())
    const batches: any[] = []
    f.container.subscribe((b: any) => { batches.push(b) })
    await f.actions.setCount(1)
    const before = { snapshot: getSnapshot(f.model), step: f.stepId, states: [...f.controlStates], last: f.lastProposal, runs: reactions.n, batches: batches.length }
    const refused = thrown(() => f.restore({ data: { ...getSnapshot(f.model), count: 'x' }, controlStates: [] }))
    expect(refused?.code).toBe('INVALID_VALUE')
    const missing = thrown(() => f.restore({ data: { title: 'only the title' }, controlStates: [] }))
    expect(['INVALID_VALUE', 'SCHEMA_ERROR']).toContain(missing?.code)
    expect(getSnapshot(f.model)).toEqual(before.snapshot)
    expect(f.stepId).toBe(before.step)
    expect([...f.controlStates]).toEqual(before.states)
    expect(f.lastProposal).toBe(before.last)
    expect(reactions.n).toBe(before.runs) // nothing is replayed
    expect(batches).toHaveLength(before.batches)
    await f.actions.setNote('next') // the instance is not busy
    expect(f.model.note).toBe('next')
    expect(f.stepId).toBe(before.step + 1)
  })

  it('T53 [RS14][Q 7] a cancelable action called before a restore and resolved after it is discarded STALE_PROPOSAL, also when the restore changed nothing; one that is not cancelable is presented on the given state', async () => {
    const gates = { cancelable: deferred(), plain: deferred(), gated: deferred() }
    const make = () => build(
      boardBase().addActions({
        cancelable: { isAsync: true, isCancelable: true, action: async () => { await gates.cancelable.promise; return [{ type: 'setNote', payload: 'cancelable' }] } },
        plain: { isAsync: true, action: async () => { await gates.plain.promise; return [{ type: 'setNote', payload: 'plain' }] } },
        gated: {
          isAsync: true,
          isAllowed: ({ controlStates }: any) => controlStates.includes('POSITIVE'),
          action: async () => { await gates.gated.promise; return [{ type: 'setNote', payload: 'gated' }] },
        },
      }),
      boardInput(),
    )
    const lastOf = (journal: any[]): any => journal[journal.length - 1]
    // a restore that changes the model
    const a = make()
    const given = nowOf(a.f)
    await a.f.actions.setCount(1)
    const callStep = a.f.stepId
    const stale = a.f.actions.cancelable()
    a.f.restore(given)
    gates.cancelable.resolve()
    await stale
    expect(lastOf(a.journal)).toMatchObject({ status: 'discarded', action: 'cancelable' })
    expect(lastOf(a.journal).reason.code).toBe('STALE_PROPOSAL')
    expect(lastOf(a.journal).reason.meta).toEqual({ proposalStepId: callStep })
    expect(a.f.model.note).toBe('')
    // a restore that changes nothing: stale all the same
    const b = make()
    const stale2 = b.f.actions.cancelable()
    b.f.restore(nowOf(b.f))
    await stale2
    expect(lastOf(b.journal).reason.code).toBe('STALE_PROPOSAL')
    expect(b.f.model.note).toBe('')
    // not cancelable: presented on the state the jump gave
    const c = make()
    const given3 = nowOf(c.f)
    await c.f.actions.setCount(1)
    const plain = c.f.actions.plain()
    c.f.restore(given3)
    gates.plain.resolve()
    await plain
    expect(c.f.model.count).toBe(0)
    expect(c.f.model.note).toBe('plain')
    // ... and isAllowed is asked again, with the control states the jump gave
    const d = make()
    const given4 = nowOf(d.f)
    await d.f.actions.setCount(1)
    const gated = d.f.actions.gated() // allowed at the call: POSITIVE holds
    d.f.restore(given4)
    gates.gated.resolve()
    await gated
    expect(lastOf(d.journal)).toMatchObject({ status: 'discarded', action: 'gated' })
    expect(lastOf(d.journal).reason.code).toBe('UNAUTHORIZED')
    expect(d.f.model.note).toBe('')
  })

  it('T54 [RS1][V1][D12] rollback and representationRef are not members of an instance', () => {
    const { f } = build(boardBase(), boardInput())
    expect('rollback' in f).toBe(false)
    expect('representationRef' in f).toBe(false)
    expect(f.rollback).toBeUndefined()
    expect(f.representationRef).toBeUndefined()
  })

  it('T55 [RS1][Q 6] the step and the data given are not kept: changing them afterwards changes nothing', async () => {
    const { f } = build(boardBase(), boardInput())
    await f.actions.setCount(1)
    const step = {
      data: { ...getSnapshot(f.model), todos: getSnapshot(f.model).todos.map((t: any) => ({ ...t })) },
      controlStates: ['POSITIVE'],
      previousControlStates: [] as string[],
      outcome: { seq: 1, step: 1, status: 'stepped', accepted: [], rejected: [], failed: [] } as any,
    }
    await f.actions.setCount(5)
    f.restore(step)
    expect(f.model.count).toBe(1)
    step.data.count = 99
    step.data.title = 'changed'
    step.data.todos.push({ label: 'z', done: true, $id: 'z' } as any)
    step.data.todos[0].label = 'changed'
    step.controlStates.push('BIG')
    expect(f.model.count).toBe(1)
    expect(f.model.title).toBe('Board')
    expect(f.model.todos.length).toBe(3)
    expect(f.model.todos.at(0).label).toBe('a')
    expect([...f.controlStates]).toEqual(['POSITIVE'])
    expect(f.controlStates).not.toBe(step.controlStates)
  })
})

describe('the pair (epoch, step) after a jump (RS5, RS5b)', () => {
  it('T63 [RS5][RS12][Q7c] the epoch is 0 at creation and one more after each restore and each reset that landed, a restore to the same state and the same number included; a step, a refused proposal, a restore that throws and the undo of a held step leave it, and that undo gives back the number of the landing; a reader of the epoch runs once per jump and at no step', async () => {
    const writes: Write[] = []
    const { f } = build(boardBase().addStepReaction(persist(writes, { when: accepted('setTitle') })), boardInput(), { onError: () => undefined })
    expect(f.epoch).toBe(0)
    expect(typeof f.epoch).toBe('number')
    const reader = onModel(f, () => { void f.epoch })
    expect(reader.runs()).toBe(1)
    await f.actions.setCount(1)
    const given = nowOf(f, { outcome: f.lastProposal }) // step 1
    await f.actions.setCount(2)
    await f.actions.never() // a proposal refused
    expect(f.epoch).toBe(0)
    expect(reader.runs()).toBe(1) // no step, no refusal wakes it
    const refused = thrown(() => f.restore({ data: { ...getSnapshot(f.model), count: 'x' }, controlStates: [] }))
    expect(refused?.code).toBe('INVALID_VALUE')
    expect(f.epoch).toBe(0) // a restore that throws leaves it
    expect(reader.runs()).toBe(1)
    f.restore(given)
    expect(f.epoch).toBe(1)
    expect(f.stepId).toBe(1)
    expect(reader.runs()).toBe(2) // once for the jump
    f.restore(nowOf(f, { outcome: given.outcome })) // the same state and the same number: it lands all the same
    expect(f.epoch).toBe(2)
    expect(f.stepId).toBe(1)
    expect(reader.runs()).toBe(3)
    // the undo of a held step: the number of the landing comes back, in the same epoch
    void f.actions.setTitle('held')
    await settle()
    expect(f.stepId).toBe(2)
    writes[0].fail(down)
    await settle()
    expect(f.stepId).toBe(1)
    expect(f.epoch).toBe(2)
    expect(reader.runs()).toBe(3)
    f.reset(boardInput())
    expect(f.epoch).toBe(3)
    expect(f.stepId).toBe(0)
    expect(reader.runs()).toBe(4)
    await f.actions.setCount(4) // a step
    expect(f.epoch).toBe(3)
    expect(reader.runs()).toBe(4)
  })

  it('T64 [TL20][RS6] a replica fed by the batches follows a restore and the steps after it with no BATCH_GAP: at step 3, back to the state of step 1, the batch of the jump is batch 1 of epoch 1, forked from 1 on (0, 3), and the batch of step 2 is batch 2 of epoch 1', async () => {
    const { f } = build(boardBase(), boardInput())
    const replica = crafterContainer(Board, { hydration: f.container.getHydration() })
    const batches: any[] = []
    f.container.subscribe((b: any) => { batches.push(b); replica.applyBatch(b) }) // applyBatch throws BATCH_GAP on a number that is not the next
    await f.actions.setCount(1)
    const given = nowOf(f, { outcome: f.lastProposal })
    await f.actions.setCount(2)
    await f.actions.setCount(3)
    expect(f.stepId).toBe(3)
    expect(batches.map(b => b.id)).toEqual([1, 2, 3])
    f.restore(given)
    expect(f.stepId).toBe(1)
    expect(batches.map(b => b.id)).toEqual([1, 2, 3, 1]) // the batch of the jump
    expect(replica.getSnapshot()).toEqual(getSnapshot(f.model))
    await f.actions.setNote('after')
    expect(f.stepId).toBe(2)
    expect(batches.map(b => b.id)).toEqual([1, 2, 3, 1, 2]) // the batch of step 2
    expect(batches.slice(3).map(b => b.epoch)).toEqual([1, 1])
    expect(batches[3].forkFrom).toBe(1)
    expect(batches[3].base).toEqual({ epoch: 0, id: 3 })
    expect([f.container.batchId, f.container.epoch]).toEqual([2, 1])
    expect([replica.batchId, replica.epoch]).toEqual([2, 1])
    expect(replica.getSnapshot()).toEqual(getSnapshot(f.model))
  })

  it('T65 [RS5][RS7][RS8][Q7b] a step given without outcome lands on step 0; an outcome whose step is above the number the instance has is taken as it is; one whose step is not a non-negative integer makes restore throw INVALID_VALUE and changes nothing; the next record after a restore carries the number of the landing plus one, and the next seq', async () => {
    const { f } = build(boardBase(), boardInput())
    await f.actions.setCount(1)
    await f.actions.setCount(2)
    expect(f.stepId).toBe(2)
    // without outcome: step 0
    f.restore({ data: getSnapshot(f.model), controlStates: [] })
    expect(f.stepId).toBe(0)
    expect(f.epoch).toBe(1)
    // above the number the instance has: taken as it is
    const record = (step: number): any => ({ seq: 7, step, status: 'stepped', accepted: [], rejected: [], failed: [] })
    f.restore({ data: getSnapshot(f.model), controlStates: [], outcome: record(50) })
    expect(f.stepId).toBe(50)
    expect(f.epoch).toBe(2)
    await f.actions.setCount(3)
    expect(f.stepId).toBe(51)
    // not a non-negative safe integer: refused, nothing changes
    const before = { snapshot: getSnapshot(f.model), step: f.stepId, epoch: f.epoch, states: [...f.controlStates], last: f.lastProposal, batch: f.container.batchId }
    for (const bad of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53, '3']) {
      const error = thrown(() => f.restore({ data: { ...getSnapshot(f.model), count: 9 }, controlStates: ['BIG'], outcome: record(bad as any) }))
      expect([String(bad), error?.code]).toEqual([String(bad), 'INVALID_VALUE'])
      expect(getSnapshot(f.model)).toEqual(before.snapshot)
      expect(f.stepId).toBe(before.step)
      expect(f.epoch).toBe(before.epoch)
      expect([...f.controlStates]).toEqual(before.states)
      expect(f.lastProposal).toBe(before.last)
      expect(f.container.batchId).toBe(before.batch)
    }
    // the next record: the number of the landing plus one for a step, the number of the landing for a refusal; seq goes on
    const seq = f.lastProposal.seq
    f.restore({ data: getSnapshot(f.model), controlStates: [], outcome: record(10) })
    expect(f.lastProposal).toBeUndefined()
    await f.actions.never() // a refused proposal takes no number
    expect(f.lastProposal).toMatchObject({ status: 'rejected', step: 10, seq: seq + 1 })
    await f.actions.setCount(4)
    expect(f.lastProposal).toMatchObject({ status: 'stepped', step: 11, seq: seq + 2 })
  })
})
