/**
 * R3, the intent queue (parity rows 46, 48, 50, 51; D2). Oracle: 1.9 `intentQueue.spec.ts` (61-230, 1109-1180, 1357-1420,
 * 2123), `proposalBuffer.spec.ts`.
 *
 * D2 (Daniel, 2026-12-19): Ravioli keeps its own queue for every proposal, processes them one at a time and in order, and is
 * the only writer. In R3 what makes a proposal wait is the wake of the observers of a step (an autorun that acts on what it
 * sees); the 1.9 awaited write is R4. Today such a call raises ACTION_WHILE_WAKING (placeholder): these tests say what replaces
 * it. The call does not throw, the proposal runs once the wake is over, as a step of its own.
 *
 * Decisions that differ from 1.9:
 *  - [N20] a queued action returns the promise of a bound action: it resolves with undefined once its own turn is processed,
 *    whatever became of it (1.9 `attempt` is removed);
 *  - [a refused proposal makes no step] a refused queued proposal moves neither the step number nor the clock; it only has a
 *    `seq` and an outcome;
 *  - [errors are never swallowed] ... see nap.test.ts for the reactions.
 * Not covered (other lots): the awaited write that holds the queue (R4), the jump/undo/reset while actions wait (R4/R5), the
 * model listener (`subscribe`) that acts (its place, observer or lock, is not in the contract).
 */
import { build, createContainer, fraktarBase, mentions, model, num, ReasonCode, seeing, settle } from './queue-rig'

/** An autorun that runs `act` once, the first time `when` holds (an observer that acts on what it sees). */
function onceWhen(f: any, when: () => boolean, act: () => void): { stop(): void; fired(): boolean } {
  let fired = false
  const stop = f.container.autorun(() => {
    if (when() && !fired) { fired = true; act() }
  })
  return { stop, fired: () => fired }
}

describe('[row 46] an action called while the observers wake waits, and is presented after', () => {
  it('[row 46][D2] the call does not throw (ACTION_WHILE_WAKING is gone) and the proposal is not presented inside the wake', async () => {
    const { f } = build()
    let during: string | undefined
    let thrown: unknown
    onceWhen(f, () => f.model.hp < 10, () => {
      try { void f.actions.rename('wounded') } catch (e) { thrown = e }
      during = f.model.name
    })
    await f.actions.hit(1)
    expect(thrown).toBeUndefined()
    expect(during).toBe('Fraktar')
    expect(f.model.name).toBe('wounded')
  })

  it('[row 46][row 51] it is done when the call that woke the observer returns: the chain is synchronous', () => {
    const { f } = build()
    onceWhen(f, () => f.model.hp < 10, () => { void f.actions.rename('wounded') })
    f.actions.hit(1)
    expect(f.model.name).toBe('wounded')
    expect(f.stepId).toBe(2)
  })

  it('[row 46] each waiting action is given its own step, in the order they arrived, with its own number', async () => {
    const run = build()
    const { f } = run
    onceWhen(f, () => f.model.hp < 10, () => {
      void f.actions.heal(2)
      void f.actions.rename('Elwing')
      void f.actions.heal(3)
    })
    await f.actions.hit(1)
    expect(run.steps()).toEqual([['addHP -1'], ['addHP 2'], ['setName Elwing'], ['addHP 3']])
    expect(f.stepId).toBe(4)
    expect(run.journal.map(o => o.seq)).toEqual([1, 2, 3, 4])
    expect(run.journal.map(o => o.step)).toEqual([1, 2, 3, 4])
    expect(f.model.hp).toBe(14)
  })

  it('[row 46][N20] the promise of a waiting action resolves with undefined after its own turn, not before', async () => {
    const { f } = build()
    const at: number[] = []
    const promises: Array<Promise<void>> = []
    onceWhen(f, () => f.model.hp < 10, () => {
      promises.push(f.actions.heal(2))
      promises.push(f.actions.heal(3))
    })
    promises.push(f.actions.hit(1))
    for (const p of promises) void p.then(() => { at.push(f.stepId) }, () => undefined)
    await Promise.all(promises)
    await settle()
    // [R3 arbitration T1] the chain is synchronous (S6, S8): the three steps are taken before any `then` runs, so each of the
    // three promises, resolved undefined, is seen by its `then` after the whole chain, at step 3. "Not before its own turn" is
    // a property of the awaited write, R4.
    expect(at).toEqual([3, 3, 3])
    expect(f.stepId).toBe(3)
  })

  it('[row 46] a waiting proposal is examined again at its turn, on the model the steps ahead left: a refusal makes no step and holds nobody', async () => {
    const run = build()
    const { f } = run
    onceWhen(f, () => f.model.hp < 10, () => {
      void f.actions.hit(100) // refused DEAD at its turn
      void f.actions.rename('after')
    })
    await f.actions.hit(1)
    expect(f.model.name).toBe('after')
    expect(f.stepId).toBe(2)
    expect(run.journal.map(o => o.status)).toEqual(['stepped', 'rejected', 'stepped'])
    expect(run.journal[1].rejected[0].reason.code).toBe('DEAD')
    expect(run.journal[1].step).toBe(1)
    expect(run.journal.map(o => o.seq)).toEqual([1, 2, 3])
  })

  it('[row 46][row 33] isAllowed is checked again at its turn: two potions asked for one, the second is discarded', async () => {
    const { f } = build() // one potion
    onceWhen(f, () => f.model.hp < 10, () => {
      void f.actions.drink() // allowed when called: the potion is still there
      void f.actions.drink()
    })
    await f.actions.hit(3)
    expect(f.model.potions).toBe(0)
    expect(f.model.hp).toBe(12) // 10 - 3 + 5, once
    expect(f.stepId).toBe(2)
  })

  it('[row 46][row 34] a waiting action which is not allowed anymore, discarded at its turn, leaves its promise resolved empty', async () => {
    const { f } = build()
    const promises: Array<Promise<void>> = []
    onceWhen(f, () => f.model.hp < 10, () => { promises.push(f.actions.drink(), f.actions.drink()) })
    await f.actions.hit(3)
    await expect(Promise.all(promises)).resolves.toEqual([undefined, undefined])
  })

  it('[row 46] the waiting actions are not merged and a waiting action does not see the wake of the step it waited behind twice', async () => {
    const run = build()
    const { f } = run
    let wakes = 0
    f.container.autorun(() => { void f.model.hp; wakes++ })
    const base = wakes
    onceWhen(f, () => f.model.hp < 10, () => { void f.actions.heal(1); void f.actions.heal(1) })
    await f.actions.hit(1)
    expect(wakes - base).toBe(3) // one wake per step: the blow and the two heals
  })
})

describe('[row 50] an observer that acts on a step goes behind that step\'s reactions (NAP first)', () => {
  it('[row 50] the reactions of the step see the hero as the step left it: the observer\'s action is not interleaved with them', () => {
    const seen: string[] = []
    const { f } = build(fraktarBase().addStepReaction(seeing(seen)))
    onceWhen(f, () => f.model.hp < 10, () => { void f.actions.rename('Fraktar the wounded') })
    f.actions.hit(1)
    expect(seen).toEqual(['addHP: Fraktar', 'setName: Fraktar the wounded'])
    expect(f.stepId).toBe(2)
  })

  it('[row 50][row 47] what a reaction proposes (NAP) is presented before what the observer sent', () => {
    const run = build(fraktarBase().addStepReaction({
      runOnInit: false,
      when: ({ outcome }: any) => outcome.accepted.some((a: any) => a.mutation.payload < 0),
      do: ({ actions }: any) => { void actions.heal(1) },
    }))
    const { f } = run
    onceWhen(f, () => f.model.hp < 10, () => { void f.actions.rename('queued') })
    f.actions.hit(3)
    expect(run.steps()).toEqual([['addHP -3'], ['addHP 1'], ['setName queued']])
  })

  it('[row 50] an observer which acts goes behind the actions which already wait', async () => {
    const run = build()
    const { f } = run
    onceWhen(f, () => f.model.hp < 10, () => { void f.actions.rename('first') })
    // a second observer, woken after the first, sends its own
    let second = false
    f.container.autorun(() => { if (f.model.hp < 10 && !second) { second = true; void f.actions.rename('second') } })
    await f.actions.hit(1)
    expect(run.steps()).toEqual([['addHP -1'], ['setName first'], ['setName second']])
    expect(f.model.name).toBe('second')
  })
})

describe('[row 48] a reaction which proposes after its step is over (a timer)', () => {
  const Clock = model('Clock', { ticks: num, rings: num })
  const clock = (limit: number): { f: any; journal: any[] } => {
    let f: any
    const journal: any[] = []
    f = createContainer(Clock)
      .addAcceptor('tick', { mutator: (m: any) => { m.ticks++ } })
      .addAcceptor('ring', { mutator: (m: any) => { m.rings++ } })
      .addActions({ tick: () => [{ type: 'tick' }], ring: () => [{ type: 'ring' }] })
      .addStepReaction({
        runOnInit: false,
        when: ({ data, outcome }: any) => outcome.accepted[0].mutation.type === 'tick' && data.ticks < limit,
        do: ({ actions }: any) => {
          // in a timer: whatever goes wrong with `actions` must not become an uncaught exception that ends the run
          setTimeout(() => { try { void actions.tick() } catch { /* the test fails on its own assertion */ } }, 0)
        },
      })
      .addStepReaction({
        runOnInit: false,
        when: ({ outcome }: any) => outcome.accepted[0].mutation.type === 'tick',
        do: ({ actions }: any) => { void actions.ring() },
      })
      .create({ ticks: 0, rings: 0 }, { journal: (o: any) => { journal.push(o) } })
    return { f, journal }
  }

  it('[row 48] it starts a step of its own, a new chain: a hundred and twenty chains of two steps are not one chain cut as a runaway', async () => {
    const { f, journal } = clock(120)
    await f.actions.tick()
    for (let wait = 0; wait < 600 && f.stepId < 240; wait++) await settle()
    expect(f.model.ticks).toBe(120)
    expect(f.model.rings).toBe(120)
    expect(f.stepId).toBe(240)
    expect(mentions(journal, ReasonCode.reactionsDidNotSettle)).toBe(false)
  })

  it('[row 48][row 47] the late proposal is not composed with what the reactions of another step propose: each tick and its ring are two steps', async () => {
    const { f, journal } = clock(3)
    await f.actions.tick()
    for (let wait = 0; wait < 50 && f.stepId < 6; wait++) await settle()
    expect(journal.filter(o => o.status === 'stepped').map(o => o.accepted.map((a: any) => a.mutation.type))).toEqual([
      ['tick'], ['ring'], ['tick'], ['ring'], ['tick'], ['ring'],
    ])
  })

  it('[row 48] each late proposal has its own outcome and number', async () => {
    const { f, journal } = clock(2)
    await f.actions.tick()
    for (let wait = 0; wait < 50 && f.stepId < 4; wait++) await settle()
    expect(journal.map(o => o.seq)).toEqual([1, 2, 3, 4])
    expect(journal.map(o => o.step)).toEqual([1, 2, 3, 4])
  })
})
