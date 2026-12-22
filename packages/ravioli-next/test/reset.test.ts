/**
 * R5, `reset` (RS16 with RS2 to RS15; T56 to T60). Red by construction. Tags as in representation.test.ts. 1.9 oracle:
 * `rollback.spec.ts` 126 and 145. `data` of `reset` is an Input of the model (RS1).
 */
import { boardBase, boardInput, build, getSnapshot, is, quiet, thrown } from './r5-rig'
import { rawContainer } from './rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const sorted = (names: ReadonlyArray<string>): string[] => [...names].sort()
const boom = new Error('a predicate that throws')

describe('reset', () => {
  it('T56 [RS4][RS5][RS16][Q7a] reset puts the model on the given data, computes the control states as at creation, with no past, and the step number is 0, in a new epoch; the next step is step 1', async () => {
    const spy: Array<{ previous: string[]; accepted: number }> = []
    const { f } = build(
      boardBase()
        .addControlState('JUST_POSITIVE', ({ data, previousControlStates }: any) => data.count > 0 && !previousControlStates.includes('POSITIVE'))
        .addControlState('SPY', ({ previousControlStates, acceptedMutations }: any) => {
          spy.push({ previous: [...previousControlStates], accepted: (acceptedMutations ?? []).length })
          return false
        }),
      boardInput(),
    )
    await f.actions.setCount(1)
    await f.actions.setCount(2)
    expect(f.stepId).toBe(2)
    expect(sorted(f.controlStates)).toEqual(['POSITIVE']) // JUST_POSITIVE needs the past, and the past says POSITIVE
    f.reset({ ...boardInput(['x']), count: 3 })
    expect(f.model.count).toBe(3)
    expect(f.model.todos.length).toBe(1)
    expect(f.model.todos.at(0).label).toBe('x')
    expect(sorted(f.controlStates)).toEqual(['JUST_POSITIVE', 'POSITIVE']) // computed as at creation: no previous control state
    expect(spy[spy.length - 1]).toEqual({ previous: [], accepted: 0 })
    expect(f.stepId).toBe(0) // the number of the creation (RS5)
    expect(f.epoch).toBe(1)
    expect(f.lastProposal).toBeUndefined()
    await f.actions.setCount(4)
    expect(f.stepId).toBe(1)
  })

  it('T57 [RS10] the creation is replayed: the reactions that run at creation run, with no outcome; one with runOnInit false does not', () => {
    const atInit: any[] = []
    const never: any[] = []
    const { f } = build(
      boardBase()
        .addStepReaction({ when: ({ outcome }: any) => outcome === undefined, do: (a: any) => { atInit.push({ outcome: a.outcome, previous: [...a.previousControlStates], count: a.data.count }) } })
        .addStepReaction({ runOnInit: false, when: ({ outcome }: any) => outcome === undefined, do: () => { never.push(1) } }),
      boardInput(),
    )
    expect(atInit).toHaveLength(1)
    f.reset({ ...boardInput(), count: 4 })
    expect(atInit).toHaveLength(2)
    expect(atInit[1]).toEqual({ outcome: undefined, previous: [], count: 4 })
    expect(never).toHaveLength(0)
  })

  it('T58 [RS7] a predicate that throws, and data that breaks an exclusion: reset throws, the model included is as before, nothing is replayed', async () => {
    const reacted = { n: 0 }
    const { f } = build(
      boardBase()
        .addControlState('BOOM', ({ data }: any) => { if (data.count === 666) throw boom; return false })
        .addExclusion(['POSITIVE', 'BIG']) // BIG says POSITIVE: a count above 5 breaks it
        .addStepReaction({ runOnInit: false, do: () => { reacted.n++ } }),
      boardInput(),
    )
    const batches: any[] = []
    f.container.subscribe((b: any) => { batches.push(b) })
    await f.actions.setCount(1)
    const before = { snapshot: getSnapshot(f.model), step: f.stepId, states: [...f.controlStates], last: f.lastProposal, runs: reacted.n, batches: batches.length }
    const unchanged = (): void => {
      expect(getSnapshot(f.model)).toEqual(before.snapshot)
      expect(f.stepId).toBe(before.step)
      expect([...f.controlStates]).toEqual(before.states)
      expect(f.lastProposal).toBe(before.last)
      expect(reacted.n).toBe(before.runs)
      expect(batches).toHaveLength(before.batches)
    }
    expect(thrown(() => f.reset({ ...boardInput(['x', 'y']), count: 666 }))?.code).toBe('CONTROL_STATE_FAILED')
    unchanged()
    expect(thrown(() => f.reset({ ...boardInput(['x', 'y']), count: 7 }))?.code).toBe('EXCLUSION_VIOLATED')
    unchanged()
    await f.actions.setNote('next') // the instance is not busy
    expect(f.model.note).toBe('next')
  })

  it('T59 [RS9][RS3] an action called by a control state predicate during a reset is discarded STEP_LOCKED, journaled, and is not lastProposal; a reset called by an observer that a restore woke throws INSTANCE_BUSY', () => {
    let f: any
    const run = build(
      boardBase().addControlState('CALLER', ({ data }: any) => {
        if (data.count === 77 && f !== undefined) void f.actions.setNote('from the predicate')
        return false
      }),
      boardInput(),
    )
    f = run.f
    f.reset({ ...boardInput(), count: 77 })
    const discarded = run.journal.filter(o => o.status === 'discarded')
    expect(discarded.length).toBeGreaterThanOrEqual(1)
    for (const record of discarded) {
      expect(record.action).toBe('setNote')
      expect(record.reason.code).toBe('STEP_LOCKED')
    }
    expect(f.lastProposal).toBeUndefined() // a jump is told by no record
    expect(f.model.note).toBe('')
    expect(f.model.count).toBe(77)
    // a reset called by an observer that a restore woke
    let told: any
    let fired = false
    f.container.autorun(() => {
      if (f.model.count === 55 && !fired) { fired = true; told = thrown(() => f.reset(boardInput())) }
    })
    f.restore({ data: { ...getSnapshot(f.model), count: 55 }, controlStates: [] })
    expect(told?.code).toBe('INSTANCE_BUSY')
    expect(f.model.count).toBe(55)
  })

  const wakes: Array<[string, (f: any, batches: any[]) => void]> = [
    ['applyBatch', (f, batches) => { rawContainer(f).applyBatch(batches[0]) }],
    ['a user transaction', f => { rawContainer(f).transaction(() => { f.model.count = 55 }) }],
  ]
  const jumps: Array<[string, (f: any) => unknown]> = [
    ['reset', f => f.reset(boardInput())],
    ['restore', f => f.restore({ data: getSnapshot(f.model), controlStates: [] })],
  ]
  for (const [wake, wakeUp] of wakes) {
    for (const [jump, doJump] of jumps) {
      it(`T59b [RS3] a ${jump} called from an observer that ${wake} woke (a write Ravioli did not make) throws INSTANCE_BUSY and changes nothing; the next action is presented`, async () => {
        const reacted = { n: 0 }
        const run = build(boardBase().addStepReaction({ runOnInit: false, do: () => { reacted.n++ } }), boardInput())
        const { f } = run
        const source = build(boardBase(), boardInput()).f
        const batches: any[] = []
        source.container.subscribe((b: any) => { batches.push(b) })
        await source.actions.setCount(55)
        let told: any
        let calls = 0
        f.container.autorun(() => {
          if (f.model.count === 55) { calls++; told = thrown(() => doJump(f)) }
        })
        const before = { step: f.stepId, epoch: f.epoch, runs: reacted.n, steps: run.steps().length }
        wakeUp(f, batches)
        expect(calls).toBe(1)
        expect(told?.code).toBe('INSTANCE_BUSY')
        expect(f.model.count).toBe(55) // nothing was changed by the jump
        expect(f.stepId).toBe(before.step)
        expect(f.epoch).toBe(before.epoch)
        expect(reacted.n).toBe(before.runs) // no replay of the arrival
        expect(run.steps()).toHaveLength(before.steps)
        await f.actions.setNote('next') // the instance is not stuck
        expect(f.model.note).toBe('next')
        expect(f.stepId).toBe(before.step + 1)
      }, 3000)
    }
  }

  for (const [jump, doJump] of jumps) {
    it(`T59c [RS3][S5c] a ${jump} called inside the function of a transaction that Ravioli did not open (rig: the raw container) throws INSTANCE_BUSY and changes nothing; that transaction commits its own write; the next action is presented`, async () => {
      const reacted = { n: 0 }
      const run = build(boardBase().addStepReaction({ runOnInit: false, do: () => { reacted.n++ } }), boardInput())
      const { f } = run
      const before = { step: f.stepId, epoch: f.epoch, steps: run.steps().length }
      let told: any
      rawContainer(f).transaction(() => {
        f.model.count = 55
        told = thrown(() => doJump(f))
      })
      expect(told?.code).toBe('INSTANCE_BUSY')
      expect(f.model.count).toBe(55) // the jump changed nothing, the transaction kept its own write
      expect(f.stepId).toBe(before.step)
      expect(f.epoch).toBe(before.epoch)
      expect(reacted.n).toBe(0)
      expect(run.steps()).toHaveLength(before.steps)
      await f.actions.setNote('next') // the instance is not stuck
      expect(f.model.note).toBe('next')
      expect(f.stepId).toBe(before.step + 1)
    }, 3000)
  }

  it('T60 [RS11][V4] a static representation is not called again by a reset; with no declaration the representation is the model after it', () => {
    const calls: any[] = []
    const returned = { fixed: true }
    const withStatic: any = boardBase().setStaticRepresentation((args: any) => { calls.push(args); return returned }).create(boardInput())
    withStatic.reset({ ...boardInput(), count: 2 })
    withStatic.restore({ data: getSnapshot(withStatic.model), controlStates: [] })
    expect(calls).toHaveLength(1)
    is(withStatic.representation, returned)
    const { f } = build(boardBase(), boardInput())
    f.reset({ ...boardInput(), count: 4 })
    is(f.representation, f.model)
    expect(f.representation.count).toBe(4)
  })
})
