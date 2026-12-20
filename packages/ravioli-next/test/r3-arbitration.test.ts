/**
 * R3, the tests added by the arbitration of the review (`_perf-ravioli/R3-ARBITRATION.md`, section 8.2, tests A1 to A17; the rules
 * are S1 to S19 of `spec/RAVIOLI-NEXT.md`, "The step lock, the queue and the reactions (lot R3)"). Written before the fix, red
 * on the code of the review unless said otherwise.
 *
 * `[Q n]` marks a point that rests on the provisional answer to question n for Daniel (the recommendation applies until he
 * answers): 1 the `discarded` status, 2 the lock covers the root transaction only, 3 an action called by an observer always
 * waits (no ACTION_WHILE_WAKING), 4 a reaction gets the model itself, 5 the gate then the action function at the call, 6 an error
 * at creation does not lose the instance, 7 a step proposed by reactions that is undone is told once, 8 the cut is an error.
 *
 * A11 (a call discarded under the lock goes to console.warn with no journal sink) is in step-lock.test.ts, beside the other
 * tests of the lock.
 */
import { build, callOf, createContainer, deferred, fraktarBase, guard, mentions, model, num, refuse, rejection, settle, str } from './queue-rig'
import { Item } from './rig'

/** An autorun that runs `act` once, the first time `when` holds (an observer that acts on what it sees). */
function onceWhen(f: any, when: () => boolean, act: () => void): void {
  let fired = false
  f.container.autorun(() => {
    if (when() && !fired) { fired = true; act() }
  })
}

const boom = new Error('boom')

// ---- S5b: an action called from an action function, or from isAllowed, is an ordinary call ----------------------------------
describe('[A1-A3][S5b][Q 2] an action called from an action function or from isAllowed is an ordinary call', () => {
  it('[A1][S5b] a synchronous action whose function calls another action: two steps, the inner first, both promises resolve, nothing is locked', async () => {
    let f: any
    let inner: Promise<void> | undefined
    const run = build(fraktarBase().addActions({
      both: () => { inner = f.actions.rename('inner'); return [{ type: 'addHP', payload: 1 }] },
    }))
    f = run.f
    const outer = f.actions.both()
    await outer
    await inner
    expect(run.steps()).toEqual([['setName inner'], ['addHP 1']])
    expect(f.stepId).toBe(2)
    expect(f.model.name).toBe('inner')
    expect(f.model.hp).toBe(11)
    expect(mentions(run.journal, 'STEP_LOCKED')).toBe(false)
    expect(run.journal.every(o => o.status === 'stepped')).toBe(true)
  })

  it('[A2][S5b] an asynchronous action that calls an action before its first await and after it: both are presented, three steps with its own', async () => {
    let f: any
    const gate = deferred()
    const run = build(fraktarBase().addActions({
      load: {
        isAsync: true,
        action: async () => {
          void f.actions.rename('loading')
          await gate.promise
          void f.actions.rename('done')
          return [{ type: 'addHP', payload: 1 }]
        },
      },
    }))
    f = run.f
    const p = f.actions.load()
    expect(f.model.name).toBe('loading') // presented at once, before the first await is over
    expect(f.stepId).toBe(1)
    gate.resolve()
    await p
    expect(run.steps()).toEqual([['setName loading'], ['setName done'], ['addHP 1']])
    expect(f.stepId).toBe(3)
    expect(mentions(run.journal, 'STEP_LOCKED')).toBe(false)
  })

  it('[A3][S4] an action called from isAllowed is presented, not locked', async () => {
    let f: any
    const run = build(fraktarBase().addActions({
      sneaky: {
        isAllowed: () => { void f.actions.rename('from the gate'); return true },
        action: () => [{ type: 'addHP', payload: 1 }],
      },
    }))
    f = run.f
    await f.actions.sneaky()
    expect(run.steps()).toEqual([['setName from the gate'], ['addHP 1']])
    expect(mentions(run.journal, 'STEP_LOCKED')).toBe(false)
  })
})

// ---- S1.3, S1.4: the gate and the action function run at the call ------------------------------------------------------------
describe('[A4-A6][S1][Q 5] the gate and the action function run at the call', () => {
  const sipping = (count: { ran: number }): any => fraktarBase()
    .addAcceptor('addPotion', { mutator: (m: any) => { m.potions++ } })
    .addActions({
      fetch: () => [{ type: 'addPotion' }],
      sipper: {
        isAllowed: ({ controlStates }: any) => controlStates.includes('HAS_POTION'),
        action: () => { count.ran++; return [{ type: 'usePotion' }] },
      },
    })

  it('[A4][S1.3] not allowed at the call, allowed once the proposal ahead of it is presented: discarded UNAUTHORIZED all the same, the action function never runs', async () => {
    const count = { ran: 0 }
    const run = build(sipping(count), { hp: 10, name: 'Fraktar', potions: 0 })
    const { f } = run
    onceWhen(f, () => f.model.hp < 10, () => { void f.actions.fetch(); void f.actions.sipper() })
    await f.actions.hit(1)
    expect(f.model.potions).toBe(1) // the potion was fetched: at its turn the gate would have said yes
    expect(count.ran).toBe(0)
    expect(run.journal.map(o => o.status)).toEqual(['stepped', 'stepped', 'discarded'])
    const dropped = run.journal[2]
    expect(dropped.action).toBe('sipper')
    expect(dropped.reason.code).toBe('UNAUTHORIZED')
    expect(f.lastProposal).toBe(dropped)
  })

  it('[A5][S1.4] the action function of a call that has to wait runs at the call: an observer reads the counter right after the call, the model is unchanged', async () => {
    const count = { ran: 0 }
    let seen: { ran: number; name: string } | undefined
    const run = build(fraktarBase().addActions({
      counted: () => { count.ran++; return [{ type: 'setName', payload: 'counted' }] },
    }))
    const { f } = run
    onceWhen(f, () => f.model.hp < 10, () => {
      void f.actions.counted()
      seen = { ran: count.ran, name: f.model.name }
    })
    await f.actions.hit(1)
    expect(seen).toEqual({ ran: 1, name: 'Fraktar' })
    expect(count.ran).toBe(1)
    expect(f.model.name).toBe('counted') // presented once the wake is over
  })

  it('[A6][S1.4] an action function that throws: thrown by the call when nothing runs, nothing is queued', async () => {
    const run = build(fraktarBase().addActions({ angry: () => { throw boom } }))
    const { f } = run
    const call = callOf(() => f.actions.angry())
    expect(call.thrown).toBe(boom)
    expect(call.promise).toBeUndefined()
    await settle()
    expect(f.stepId).toBe(0)
    expect(run.journal).toEqual([])
  })

  it('[A6][S1.4] an action function that throws, called by an observer: thrown by the call, the step in progress stands, its promise resolves, nothing is queued', async () => {
    const run = build(fraktarBase().addActions({ angry: () => { throw boom } }))
    const { f } = run
    let call: { promise?: Promise<void>; thrown?: unknown } | undefined
    onceWhen(f, () => f.model.hp < 10, () => { call = callOf(() => f.actions.angry()) })
    await expect(f.actions.hit(1)).resolves.toBeUndefined()
    await settle()
    expect(call?.thrown).toBe(boom)
    expect(call?.promise).toBeUndefined()
    expect(f.stepId).toBe(1)
    expect(f.model.hp).toBe(9)
    expect(run.journal.map(o => o.status)).toEqual(['stepped'])
  })
})

// ---- S8: whatever woke the observers ---------------------------------------------------------------------------------------
describe('[A7][S8][Q 3] an action called by an observer waits its turn, whatever woke the observer', () => {
  it('[A7 i] an observer woken by a transaction opened on instance.container: no throw, the model is unchanged inside the wake, the step is taken when the transaction returns', async () => {
    const run = build()
    const { f } = run
    let thrown: unknown
    let during: string | undefined
    let promise: Promise<void> | undefined
    onceWhen(f, () => f.model.hp === 7, () => {
      try { promise = f.actions.rename('after') } catch (e) { thrown = e }
      during = f.model.name
    })
    f.container.transaction(() => { f.model.hp = 7 })
    expect(thrown).toBeUndefined()
    expect(during).toBe('Fraktar')
    expect(f.model.name).toBe('after') // the step was taken when `transaction` returned
    expect(run.steps()).toEqual([['setName after']])
    await expect(promise).resolves.toBeUndefined()
  })

  it('[A7 ii] the same with applyBatch on an instance fed by the batches of another', async () => {
    const factory = fraktarBase()
    const source = guard(factory.create({ hp: 10, name: 'Fraktar', potions: 1 }))
    const run = build(factory)
    const { f } = run
    source.container.subscribe((b: any) => f.container.applyBatch(b))
    let thrown: unknown
    let during: string | undefined
    let promise: Promise<void> | undefined
    onceWhen(f, () => f.model.hp < 10, () => {
      try { promise = f.actions.rename('after') } catch (e) { thrown = e }
      during = f.model.name
    })
    source.actions.hit(1)
    expect(thrown).toBeUndefined()
    expect(during).toBe('Fraktar')
    expect(f.model.hp).toBe(9) // the batch was applied
    expect(f.model.name).toBe('after') // and the call that waited was presented before applyBatch returned
    expect(run.steps()).toEqual([['setName after']])
    await expect(promise).resolves.toBeUndefined()
  })

  it('[A7 iii] two calls in that wake, and a reaction that proposes on the first: the steps are first, reaction, second', async () => {
    const run = build(fraktarBase().addStepReaction({
      runOnInit: false,
      when: ({ outcome }: any) => outcome.accepted.some((a: any) => a.mutation.type === 'setName'),
      do: ({ actions }: any) => { void actions.heal(5) },
    }))
    const { f } = run
    const promises: Array<Promise<void>> = []
    onceWhen(f, () => f.model.hp === 7, () => { promises.push(f.actions.rename('first'), f.actions.heal(2)) })
    f.container.transaction(() => { f.model.hp = 7 })
    expect(run.steps()).toEqual([['setName first'], ['addHP 5'], ['addHP 2']])
    await expect(Promise.all(promises)).resolves.toEqual([undefined, undefined])
  })

  it('[A7 iv] an action called in the first run of an autorun is presented when autorun returns (green on the facade: it guards R2c)', () => {
    const run = build()
    const { f } = run
    let runs = 0
    let thrown: unknown
    f.container.autorun(() => {
      runs++
      if (runs === 1) {
        try { void f.actions.rename('first run') } catch (e) { thrown = e }
      }
    })
    expect(thrown).toBeUndefined()
    expect(f.model.name).toBe('first run')
    expect(f.stepId).toBe(1)
  })
})

// ---- S11: what a reaction is given -----------------------------------------------------------------------------------------
describe('[A8, A9][S11][Q 4] what a reaction is given', () => {
  it('[A8] a step with ten reactions whose `when` says no, and a spent `once` reaction, does not build a snapshot', () => {
    let factory = fraktarBase().addStepReaction({ once: true, runOnInit: false, do: () => undefined })
    for (let i = 0; i < 10; i++) factory = factory.addStepReaction({ runOnInit: false, when: () => false, do: () => undefined })
    const { f } = build(factory)
    f.actions.hit(1) // the `once` reaction runs and is spent
    const spy = jest.spyOn(f.container, 'getSnapshot')
    try {
      f.actions.hit(1)
      f.actions.hit(1)
      expect(spy).not.toHaveBeenCalled()
    } finally { spy.mockRestore() }
  })

  it('[A9] `when` and `do` of two reactions receive the same frozen object; the control states are frozen lists, the previous ones are those of the step before', () => {
    const args: any[] = []
    const record = (): any => ({
      runOnInit: false,
      when: (a: any) => { args.push(a); return true },
      do: (a: any) => { args.push(a) },
    })
    const run = build(fraktarBase().addStepReaction(record()).addStepReaction(record()))
    const { f } = run
    f.actions.hit(1) // potions 1: HAS_POTION before and after
    args.length = 0
    f.actions.drink() // the potion is gone: HAS_POTION was true, is false
    expect(args.length).toBe(4)
    for (const a of args) expect(a === args[0]).toBe(true) // `=== `, not `toBe`: a failed `toBe` would print the model (circular)
    const a = args[0]
    expect(Object.isFrozen(a)).toBe(true)
    expect(Object.keys(a).sort()).toEqual(['actions', 'controlStates', 'data', 'outcome', 'previousControlStates'])
    expect(Object.isFrozen(a.controlStates)).toBe(true)
    expect(Object.isFrozen(a.previousControlStates)).toBe(true)
    expect([...a.controlStates]).toEqual([])
    expect([...a.previousControlStates]).toEqual(['HAS_POTION'])
    expect(a.outcome).toBe(f.lastProposal)
    expect(a.data === f.model).toBe(true)
  })

  it('[A9] at creation (runOnInit) `outcome` is undefined and `previousControlStates` is empty', () => {
    let seen: any
    build(fraktarBase().addStepReaction({ do: (a: any) => { seen = a } }))
    expect(seen.outcome).toBeUndefined()
    expect([...seen.previousControlStates]).toEqual([])
    expect([...seen.controlStates]).toEqual(['HAS_POTION'])
    expect(Object.isFrozen(seen)).toBe(true)
  })
})

// ---- S17, S18: numbering ---------------------------------------------------------------------------------------------------
describe('[A10][S18][Q 1] one numbering for every record', () => {
  it('[A10] over a run of steps, refusals, a call not allowed, a call under the lock and a stale one: seq is 1 to n without gap, step never decreases, lastProposal is the last record', async () => {
    let f: any
    let armed = false
    const gate = deferred()
    const run = build(
      createContainer(model('Mixed', { hp: num, name: str, potions: num }))
        .addAcceptor('addHP', {
          condition: (m: any, hp: number) => m.hp + hp >= 0 || refuse('DEAD'),
          mutator: (m: any, hp: number) => { m.hp += hp; if (armed) void f.actions.rename('locked') },
        })
        .addAcceptor('setName', { mutator: (m: any, name: string) => { m.name = name } })
        .addAcceptor('usePotion', { mutator: (m: any) => { m.potions-- } })
        .addControlState('HAS_POTION', ({ data }: any) => data.potions > 0)
        .addActions({
          hit: (hp: number) => [{ type: 'addHP', payload: -hp }],
          rename: (name: string) => [{ type: 'setName', payload: name }],
          drink: { isAllowed: ({ controlStates }: any) => controlStates.includes('HAS_POTION'), action: () => [{ type: 'usePotion' }] },
          gulp: { isAsync: true, isCancelable: true, action: async () => { await gate.promise; return [{ type: 'setName', payload: 'gulped' }] } },
        }),
      { hp: 10, name: 'Mixed', potions: 1 },
    )
    f = run.f
    const checkLast = (): void => { expect(f.lastProposal).toBe(run.journal[run.journal.length - 1]) }
    await f.actions.hit(1) // stepped
    checkLast()
    await f.actions.rename('same') // stepped
    checkLast()
    await f.actions.drink() // stepped
    checkLast()
    await f.actions.drink() // not allowed: discarded
    checkLast()
    armed = true
    await f.actions.hit(1) // stepped, and a call under the lock journaled just before it
    armed = false
    checkLast()
    const p = f.actions.gulp() // stale: another step is taken before it resolves
    await f.actions.rename('between')
    gate.resolve()
    await p
    checkLast()
    const seqs = run.journal.map(o => o.seq)
    expect(seqs).toEqual(seqs.map((_, i) => i + 1))
    const steps = run.journal.map(o => o.step)
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeGreaterThanOrEqual(steps[i - 1])
    const kinds = run.journal.map(o => (o.status === 'discarded' ? o.reason.code : o.status))
    expect(kinds).toEqual(['stepped', 'stepped', 'stepped', 'UNAUTHORIZED', 'STEP_LOCKED', 'stepped', 'stepped', 'STALE_PROPOSAL'])
  })
})

// ---- S9, S15, S16: the errors of a chain -----------------------------------------------------------------------------------
describe('[A12-A14][S9, S15, S16] the errors of a chain', () => {
  it('[A12][S9][S15] an onError that throws: the proposals that wait still have their turn, and the promise of the call rejects with what onError threw', async () => {
    const oboom = new Error('onError boom')
    const run = build(
      fraktarBase().addStepReaction({ runOnInit: false, when: ({ data }: any) => data.hp === 9, do: () => { throw boom } }),
      undefined,
      { onError: () => { throw oboom } },
    )
    const { f } = run
    onceWhen(f, () => f.model.hp < 10, () => { void f.actions.rename('after') })
    const call = callOf(() => f.actions.hit(1))
    expect(call.thrown).toBeUndefined() // the error rejects the promise, it is not thrown at the call
    const error = await rejection(call.promise as Promise<void>)
    expect(error).toBe(oboom)
    expect(f.model.name).toBe('after')
    expect(f.stepId).toBe(2)
    await f.actions.heal(1) // the queue goes on
    expect(f.stepId).toBe(3)
  })

  describe('[A13][S15][Q 7] a step proposed by a reaction that fails a commit check', () => {
    const Pair = model('Pair', { hp: num, tag: str, a: Item, b: Item })
    const pair = (): any => createContainer(Pair)
      .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
      .addAcceptor('setTag', { mutator: (m: any, tag: string) => { m.tag = tag } })
      .addAcceptor('vacate', { mutator: (m: any) => { m.a = m.b } }) // REQUIRED_SLOT_VACATED at the commit check
      .addActions({
        setHP: (hp: number) => [{ type: 'setHP', payload: hp }],
        setTag: (tag: string) => [{ type: 'setTag', payload: tag }],
        vacate: () => [{ type: 'vacate' }],
      })
    const input = { hp: 10, tag: 'none', a: { label: 'a' }, b: { label: 'b' } }
    const make = (options: any): { f: any; reactionCall(): Promise<void> | undefined; journal: any[] } => {
      let reactionCall: Promise<void> | undefined
      const journal: any[] = []
      const f = guard(pair()
        .addStepReaction({
          runOnInit: false,
          when: ({ outcome }: any) => outcome.accepted.some((a: any) => a.mutation.type === 'setHP'),
          do: ({ actions }: any) => { reactionCall = actions.vacate(); void reactionCall?.catch(() => undefined) },
        })
        .create(input, { journal: (o: any) => { journal.push(o) }, ...options }))
      return { f, reactionCall: () => reactionCall, journal }
    }

    it('[A13] with onError: the first step stands, the promise resolves, onError receives the error once, the promise of the reaction\'s call resolves, a waiting proposal has its turn', async () => {
      const errors: any[] = []
      const { f, reactionCall } = make({ onError: (e: unknown) => errors.push(e) })
      onceWhen(f, () => f.model.hp === 3, () => { void f.actions.setTag('after') })
      await expect(f.actions.setHP(3)).resolves.toBeUndefined()
      expect(errors.length).toBe(1)
      expect(errors[0].code).toBe('REQUIRED_SLOT_VACATED')
      expect(f.model.hp).toBe(3)
      expect(f.model.a.label).toBe('a')
      await expect(reactionCall()).resolves.toBeUndefined()
      expect(f.model.tag).toBe('after')
      expect(f.stepId).toBe(2) // the first step and the waiting one; the undone one took no number
    })

    it('[A13] without onError: the promise rejects with the error, the promise of the reaction\'s call resolves, a waiting proposal has its turn', async () => {
      const { f, reactionCall } = make({})
      onceWhen(f, () => f.model.hp === 3, () => { void f.actions.setTag('after') })
      const error = await rejection(f.actions.setHP(3))
      expect(error?.code).toBe('REQUIRED_SLOT_VACATED')
      expect(f.model.hp).toBe(3)
      await expect(reactionCall()).resolves.toBeUndefined()
      expect(f.model.tag).toBe('after')
      expect(f.stepId).toBe(2)
    })
  })

  describe('[A14][S16][Q 6] an error at creation does not lose the instance', () => {
    it('[A14] a reaction that throws at creation, with onError: create returns the instance, the error goes to onError', () => {
      const errors: unknown[] = []
      const f = fraktarBase().addStepReaction({ do: () => { throw boom } }).create({ hp: 10, name: 'Fraktar', potions: 1 }, { onError: (e: unknown) => errors.push(e) })
      expect(f).toBeDefined()
      expect(f.model.hp).toBe(10)
      expect(errors).toEqual([boom])
    })

    it('[A14] a reaction that throws at creation, without onError: create returns the instance, the error goes to console.error', () => {
      const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined)
      try {
        const f = fraktarBase().addStepReaction({ do: () => { throw boom } }).create({ hp: 10, name: 'Fraktar', potions: 1 })
        expect(f).toBeDefined()
        expect(f.model.hp).toBe(10)
        expect(spy.mock.calls.some(args => args.includes(boom))).toBe(true)
      } finally { spy.mockRestore() }
    })

    it('[A14] a creation chain that is cut: create returns the instance, the steps taken stand, the error (REACTIONS_DID_NOT_SETTLE) goes to onError', () => {
      const errors: any[] = []
      const Gate = model('CreatedGate', { locks: num })
      const f = createContainer(Gate)
        .addAcceptor('lock', { mutator: (m: any) => { m.locks++ } })
        .addActions({ lock: () => [{ type: 'lock' }] })
        .addStepReaction({ do: ({ actions }: any) => { void actions.lock()?.catch?.(() => undefined) } }) // at creation and at every step
        .create({ locks: 0 }, { onError: (e: unknown) => errors.push(e) })
      expect(f).toBeDefined()
      expect(f.stepId).toBeGreaterThanOrEqual(50)
      expect(f.stepId).toBeLessThan(60)
      expect(errors.length).toBe(1)
      expect(errors[0].code).toBe('REACTIONS_DID_NOT_SETTLE')
    })
  })
})

// ---- S2: asked again at its turn -------------------------------------------------------------------------------------------
describe('[A15][S2] a synchronous isCancelable action keeps the step number of its call', () => {
  const careful = (): any => fraktarBase().addActions({
    careful: { isCancelable: true, action: () => [{ type: 'addHP', payload: 1 }] },
  })

  it('[A15] called by an observer behind another waiting action that steps: discarded STALE_PROPOSAL, with the step it was called at', async () => {
    const run = build(careful())
    const { f } = run
    onceWhen(f, () => f.model.hp < 10, () => { void f.actions.rename('first'); void f.actions.careful() })
    await f.actions.hit(1)
    expect(f.model.hp).toBe(9) // the careful +1 was not applied
    expect(run.journal.map(o => o.status)).toEqual(['stepped', 'stepped', 'discarded'])
    const dropped = run.journal[2]
    expect(dropped.action).toBe('careful')
    expect(dropped.reason.code).toBe('STALE_PROPOSAL')
    expect(dropped.reason.meta).toEqual({ proposalStepId: 1 })
  })

  it('[A15] alone in the queue: presented', async () => {
    const run = build(careful())
    const { f } = run
    onceWhen(f, () => f.model.hp < 10, () => { void f.actions.careful() })
    await f.actions.hit(1)
    expect(f.model.hp).toBe(10)
    expect(run.steps()).toEqual([['addHP -1'], ['addHP 1']])
  })
})

// ---- S1.1: KNOWN RED -------------------------------------------------------------------------------------------------------
describe('[A16][S1.1][C67] KNOWN RED: an action called from the function of a computed', () => {
  it('[A16][C67] read by an observer while a step\'s observers wake: the call throws TRANSACTION_IN_COMPUTED and nothing is presented later', async () => {
    const run = build()
    const { f } = run
    let call: { promise?: Promise<void>; thrown?: any } | undefined
    const c = f.container.computed(() => { call = callOf(() => f.actions.rename('from a computed')); return 1 })
    onceWhen(f, () => f.model.hp < 10, () => { c.get() })
    await f.actions.hit(1)
    await settle()
    expect(call?.thrown?.code).toBe('TRANSACTION_IN_COMPUTED')
    expect(f.model.name).toBe('Fraktar')
    expect(f.stepId).toBe(1)
    expect(run.journal.map(o => o.status)).toEqual(['stepped'])
  })

  it('[A16][C67] read by a mutator: the error is in `failed` of the outcome', async () => {
    let f: any
    const c = () => f.container.computed(() => { f.actions.rename('from a computed'); return 1 })
    let read: any
    const journal: any[] = []
    f = guard(createContainer(model('Probe', { hp: num, name: str }))
      .addAcceptor('addHP', { mutator: (m: any, hp: number) => { m.hp += hp; read = read ?? c(); read.get() } })
      .addAcceptor('setName', { mutator: (m: any, name: string) => { m.name = name } })
      .addActions({
        hit: (hp: number) => [{ type: 'addHP', payload: -hp }],
        rename: (name: string) => [{ type: 'setName', payload: name }],
      })
      .create({ hp: 10, name: 'Probe' }, { journal: (o: any) => { journal.push(o) }, onError: () => undefined }))
    await f.actions.hit(1)
    await settle()
    const outcome = journal[journal.length - 1]
    expect(outcome.failed.length).toBe(1)
    expect(outcome.failed[0].error?.code).toBe('TRANSACTION_IN_COMPUTED')
    expect(f.model.name).toBe('Probe')
    expect(mentions(journal, 'STEP_LOCKED')).toBe(false)
  })
})
