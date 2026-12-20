/**
 * R4, awaited reactions (parity row 56; and the held batch of D1). Oracle: 1.9 `stepReaction.test.ts` ("should await async NAP
 * before allowing next step", "should await a reaction which hands back what can be awaited"), `renamed.spec.ts`
 * ("awaited, was awaitAsync"), `stepUndo.spec.ts` (`persist`), `intentQueue.spec.ts`.
 *
 * Decisions of the contract these tests rest on (spec/RAVIOLI-NEXT.md):
 *  - [D1, validated by Daniel 2026-12-20, question 10] Ravioli holds the batch of a step until its awaited reactions end;
 *    nothing leaves before the save has finished (a subscriber of the container receives the batch when they have ended, and
 *    never the batch of a step that was undone: undo-step.test.ts);
 *  - [N20] the promise of a call resolves once the proposal is processed: its step, and the reactions of that step, awaited
 *    ones included (D1);
 *  - [S10, S7] reactions run in the order of their declaration; what they call is the next step, ahead of the queue; a call that
 *    waits is presented once the chain in progress is over, so an awaited reaction keeps the next step waiting (row 56).
 * Decisions that differ from 1.9: none read from Daniel; the 1.9 rule "awaited reactions are awaited one after the other, and the
 * next step waits" is kept.
 *
 * [OPEN] points (contract silent, most literal reading, listed in the report):
 *  - the alias `awaitAsync` (1.9 name before 1.8) is kept as the parity row says; row 97 (aliases) may drop it in R5;
 *  - `instance.stepId` while the awaited reaction runs: the step number of the held step (1.9), not the one before.
 */
import { Adventurer, build, createContainer, persist, settle, start, stateOf, subscriber, Write } from './awaited-rig'

beforeEach(() => {
  jest.spyOn(console, 'info').mockImplementation(() => undefined)
  jest.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => { jest.restoreAllMocks() })

describe('[row 56] an awaited reaction is awaited before the next step', () => {
  it('[row 56][N20][D1] the promise of the call resolves once the awaited reaction ends, not before', async () => {
    const writes: Write[] = []
    const { f } = start(writes)
    let resolved = false
    const p = f.actions.setHP(5).then(() => { resolved = true })
    await settle()
    expect(f.model.hp).toBe(5) // the step is taken
    expect(resolved).toBe(false) // the write is running
    writes[0].done()
    await p
    expect(resolved).toBe(true)
  })

  it('[row 56][S7][D1] the next call waits for the write: no step, no change, until the write ends; then it is presented', async () => {
    const writes: Write[] = []
    const { f } = start(writes)
    void f.actions.setHP(5)
    void f.actions.addItem('sword')
    await settle()
    expect(f.stepId).toBe(1) // [OPEN] the number of the held step
    expect(stateOf(f)).toEqual({ hp: 5, inventory: [] })
    expect(writes).toHaveLength(1)
    writes[0].done()
    await settle()
    expect(f.stepId).toBe(2)
    expect(stateOf(f)).toEqual({ hp: 5, inventory: ['sword'] })
    expect(writes).toHaveLength(2) // the second step has its own write
  })

  it('[row 56] the writes end in the order of the steps, whatever their latency (1.9 stepReaction.test.ts)', async () => {
    const saved: Array<{ hp: number; step: number }> = []
    const reaction = {
      awaited: true,
      runOnInit: false,
      do: async ({ data }: any) => {
        await new Promise(r => setTimeout(r, saved.length === 0 ? 50 : 10)) // the first save is slow, the second fast
        saved.push({ hp: data.hp, step: counted.f.stepId })
      },
    }
    const counted = build(
      createContainer(Adventurer)
        .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
        .addActions({ setHP: (hp: number) => [{ type: 'setHP', payload: hp }] })
        .addStepReaction(reaction),
      { hp: 0, inventory: [] },
    )
    void counted.f.actions.setHP(1)
    void counted.f.actions.setHP(2) // buffered while the first save runs, then its own step
    for (let wait = 0; wait < 200 && saved.length < 2; wait++) await new Promise(r => setTimeout(r, 20))
    expect(counted.f.stepId).toBe(2)
    expect(saved).toEqual([{ hp: 1, step: 1 }, { hp: 2, step: 2 }])
  })

  it('[row 56][S10] the reactions run in the order of their declaration: one declared after the awaited one waits for it', async () => {
    const writes: Write[] = []
    const runs: string[] = []
    const { f } = start(writes, {
      before: [{ runOnInit: false, do: () => { runs.push('before') } }],
      after: [{ runOnInit: false, do: () => { runs.push('after') } }],
    })
    void f.actions.setHP(5)
    await settle()
    expect(runs).toEqual(['before']) // the one after does not run while the write runs
    writes[0].done()
    await settle()
    expect(runs).toEqual(['before', 'after'])
  })

  it('[row 56][S10] what a reaction declared after the awaited one proposes is the next step, presented ahead of what waits', async () => {
    const writes: Write[] = []
    const { f } = start(writes, {
      after: [{ runOnInit: false, when: ({ outcome }: any) => outcome.accepted[0].mutation.type === 'setHP', do: ({ actions }: any) => actions.addItem('potion') }],
    })
    void f.actions.setHP(5)
    void f.actions.addItem('sword')
    await settle()
    writes[0].done() // the step is saved: its reactions go on, and the potion is the next step
    await settle()
    writes[1].done() // the potion is saved
    await settle()
    writes[2].done() // the sword is saved
    await settle()
    expect(stateOf(f)).toEqual({ hp: 5, inventory: ['potion', 'sword'] })
    expect(f.stepId).toBe(3)
  })

  it('[row 56] a thenable that is not a Promise is awaited too', async () => {
    const answers: Array<() => void> = []
    const { f } = build(
      createContainer(Adventurer)
        .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
        .addActions({ setHP: (hp: number) => [{ type: 'setHP', payload: hp }] })
        .addStepReaction({ awaited: true, runOnInit: false, do: () => ({ then: (done: () => void) => { answers.push(done) } }) }),
      { hp: 0, inventory: [] },
    )
    void f.actions.setHP(1)
    void f.actions.setHP(2)
    await settle()
    expect(f.stepId).toBe(1)
    answers[0]()
    await settle()
    expect(f.stepId).toBe(2)
  })

  it('[row 56] an awaited reaction whose `when` says no is not awaited, and one that hands back no promise does not hold the step', () => {
    const { f } = build(
      createContainer(Adventurer)
        .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
        .addActions({ setHP: (hp: number) => [{ type: 'setHP', payload: hp }] })
        .addStepReaction({ awaited: true, runOnInit: false, when: () => false, do: () => new Promise(() => undefined) })
        .addStepReaction({ awaited: true, runOnInit: false, do: () => 1 }),
      { hp: 0, inventory: [] },
    )
    void f.actions.setHP(1)
    void f.actions.setHP(2)
    expect(f.stepId).toBe(2) // both presented at once: nothing was waited for
  })

  it('[row 56] a reaction that is not awaited does not hold the next step, whatever it hands back', async () => {
    const never = new Promise<void>(() => undefined)
    const { f } = build(
      createContainer(Adventurer)
        .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
        .addActions({ setHP: (hp: number) => [{ type: 'setHP', payload: hp }] })
        .addStepReaction({ runOnInit: false, do: () => never }),
      { hp: 0, inventory: [] },
    )
    const a = f.actions.setHP(1)
    const b = f.actions.setHP(2)
    expect(f.stepId).toBe(2)
    await expect(Promise.all([a, b])).resolves.toBeDefined()
  })

  describe('[OPEN][row 56] the option names: `awaited`, and its 1.9 alias `awaitAsync` (renamed.spec.ts)', () => {
    const counter = (options: Record<string, unknown>) => {
      const writes: Array<() => void> = []
      const { f } = build(
        createContainer(Adventurer)
          .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
          .addActions({ setHP: (hp: number) => [{ type: 'setHP', payload: hp }] })
          .addStepReaction({ runOnInit: false, do: () => new Promise<void>(done => { writes.push(done) }), ...options }),
        { hp: 0, inventory: [] },
      )
      return { f, writes }
    }
    it.each([
      ['awaited', { awaited: true }, true],
      ['awaitAsync', { awaitAsync: true }, true],
      ['awaited false over awaitAsync true', { awaited: false, awaitAsync: true }, false],
      ['awaited true over awaitAsync false', { awaited: true, awaitAsync: false }, true],
    ])('%s', async (_name, options, waits) => {
      const { f, writes } = counter(options as Record<string, unknown>)
      void f.actions.setHP(1)
      void f.actions.setHP(2)
      expect(f.stepId).toBe(waits ? 1 : 2) // an awaited reaction keeps the next step waiting
      for (let i = 0; i < 2; i++) { writes.forEach(done => done()); await settle() }
      expect(f.stepId).toBe(2)
    })
  })
})

describe('[row 56][D1] a reaction that runs at creation, awaited', () => {
  it('[row 56][S6] the creation returns at once, and a call made while the awaited reaction of the creation runs waits for it', async () => {
    const loads: Array<() => void> = []
    const writes: Write[] = []
    const { f } = build(
      createContainer(Adventurer)
        .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
        .addActions({ setHP: (hp: number) => [{ type: 'setHP', payload: hp }] })
        .addStepReaction({ awaited: true, do: () => new Promise<void>(done => { loads.push(done) }) }) // runOnInit by default
        .addStepReaction(persist(writes)),
      { hp: 0, inventory: [] },
    )
    expect(loads).toHaveLength(1)
    void f.actions.setHP(5)
    await settle()
    expect(f.stepId).toBe(0) // waits for the load
    expect(f.model.hp).toBe(0)
    loads[0]()
    await settle()
    expect(f.stepId).toBe(1)
    expect(f.model.hp).toBe(5)
  })
})

describe('[row 56][D1] the batch of a step is held until its awaited reactions end', () => {
  it('[D1] a subscriber of the container receives the batch when the write has ended, not before', async () => {
    const writes: Write[] = []
    const { f } = start(writes)
    const sub = subscriber(f)
    void f.actions.setHP(5)
    await settle()
    expect(sub.batches).toHaveLength(0) // nothing left before the save has finished
    writes[0].done()
    await settle()
    expect(sub.ids()).toEqual([1])
    expect(sub.batches[0].patches).toHaveLength(1)
  })

  it('[D1] without an awaited reaction the batch leaves at once (the step is its own end)', () => {
    const { f } = build(
      createContainer(Adventurer)
        .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
        .addActions({ setHP: (hp: number) => [{ type: 'setHP', payload: hp }] }),
      { hp: 0, inventory: [] },
    )
    const sub = subscriber(f)
    void f.actions.setHP(5)
    expect(sub.ids()).toEqual([1])
  })

  it('[D1] a step that a reaction proposes is held on its own: its batch leaves when its own write ends, after the batch of the step before', async () => {
    const writes: Write[] = []
    const { f } = start(writes, {
      after: [{ runOnInit: false, when: ({ outcome }: any) => outcome.accepted[0].mutation.type === 'setHP', do: ({ actions }: any) => actions.addItem('potion') }],
    })
    const sub = subscriber(f)
    void f.actions.setHP(5)
    await settle()
    expect(sub.ids()).toEqual([])
    writes[0].done() // the first step is saved: its batch leaves, the potion step is held
    await settle()
    expect(sub.ids()).toEqual([1])
    writes[1].done()
    await settle()
    expect(sub.ids()).toEqual([1, 2]) // consecutive
  })

  it('[D1][N20] a step with several awaited reactions leaves when the last has ended', async () => {
    const writes: Write[] = []
    const { f } = start(writes, { after: [persist(writes, { debugName: 'second' })] })
    const sub = subscriber(f)
    void f.actions.setHP(5)
    await settle()
    writes[0].done()
    await settle()
    expect(sub.ids()).toEqual([])
    expect(writes).toHaveLength(2) // the second awaited reaction ran after the first ended
    writes[1].done()
    await settle()
    expect(sub.ids()).toEqual([1])
  })

  it('[D1] a proposal without net change takes no number, makes no write to wait for and no batch, even behind a held step', async () => {
    const writes: Write[] = []
    const { f } = start(writes)
    const sub = subscriber(f)
    void f.actions.setHP(5)
    void f.actions.setHP(5) // waits behind the held step; once presented, it changes nothing
    await settle()
    writes[0].done()
    await settle()
    expect(writes).toHaveLength(1) // no second write
    expect(f.stepId).toBe(1)
    expect(sub.ids()).toEqual([1])
  })
})
