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
import { build, callOf, createContainer, deferred, fraktarBase, guard, list, mentions, model, num, refuse, rejection, settle, str } from './queue-rig'
import type { Run } from './queue-rig'
import { Item, rawContainer } from './rig'
import { start } from './awaited-rig'
import type { Write } from './awaited-rig'

/** An autorun that runs `act` once, the first time `when` holds (an observer that acts on what it sees). */
function onceWhen(f: any, when: () => boolean, act: () => void): void {
  let fired = false
  f.container.autorun(() => {
    if (when() && !fired) { fired = true; act() }
  })
}

const boom = new Error('boom')

// ---- S5b: an action called from an action function is an ordinary call; from isAllowed it throws (GUARDS-CONTRACT.md, C21) --
describe('[A1-A3][S5b][C21][Q 2] an action called from an action function is an ordinary call, from isAllowed it throws', () => {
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

  // C21 amends S5b for `isAllowed` only: the guard is the function of a computed (G9)
  it('[A3][C21] an action called from isAllowed throws TRANSACTION_IN_COMPUTED: nothing is presented', async () => {
    let f: any
    const run = build(fraktarBase().addActions({
      sneaky: {
        isAllowed: () => { void f.actions.rename('from the gate'); return true },
        action: () => [{ type: 'addHP', payload: 1 }],
      },
    }))
    f = run.f
    const error = await rejection((async () => { await f.actions.sneaky() })())
    expect(error?.code).toBe('TRANSACTION_IN_COMPUTED')
    expect(run.journal).toEqual([])
    expect(f.stepId).toBe(0)
    expect(f.model.name).toBe('Fraktar')
    expect(f.model.hp).toBe(10)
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
  it('[A7 i] an observer woken by a transaction that Ravioli did not open (rig: the raw container): no throw, the model is unchanged inside the wake, the step is taken when the transaction returns', async () => {
    const run = build()
    const { f } = run
    let thrown: unknown
    let during: string | undefined
    let promise: Promise<void> | undefined
    onceWhen(f, () => f.model.hp === 7, () => {
      try { promise = f.actions.rename('after') } catch (e) { thrown = e }
      during = f.model.name
    })
    rawContainer(f).transaction(() => { f.model.hp = 7 })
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
    source.container.subscribe((b: any) => rawContainer(f).applyBatch(b))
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
    rawContainer(f).transaction(() => { f.model.hp = 7 })
    expect(run.steps()).toEqual([['setName first'], ['addHP 5'], ['addHP 2']])
    await expect(Promise.all(promises)).resolves.toEqual([undefined, undefined])
  })

  it('[A7 iv] an action called in the first run of an autorun is presented when autorun returns (green: it guards R2c)', () => {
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
    const spy = jest.spyOn(rawContainer(f), 'getSnapshot')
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
    expect(Object.keys(a).sort()).toEqual(['actions', 'compose', 'controlStates', 'data', 'outcome', 'previousControlStates', 'representation'])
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

// ---- S1.1 -------------------------------------------------------------------------------------------------------------------
describe('[A16][S1.1][C67] an action called from the function of a computed', () => {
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

// =====================================================================================================================================
// Section 12 of the arbitration, after the review of the fix `fe09b75` (tests A7 v, A7 vi, A7 ii second batch, A18 to A21). The
// contract was amended in c509a81 (S2, S4, S5c, S8, S12b, questions 10 and 11). `[Q 10]`: the stamp of `isCancelable` is the step
// number read when the action is called, before its action function runs (as 1.9). `[Q 11]`: an action called in the wake of
// `applyBatch` on a replica takes a local step (provisional rule, no code).
// =====================================================================================================================================

const Shelf = model('Shelf', { hp: num, name: str, potions: num, log: list(str) })
const shelfInput = { hp: 10, name: 'Shelf', potions: 1, log: [] as string[] }
const shelfBase = (): any =>
  createContainer(Shelf)
    .addAcceptor('addHP', {
      condition: (m: any, hp: number) => m.hp + hp >= 0 || refuse('DEAD'),
      mutator: (m: any, hp: number) => { m.hp += hp },
    })
    .addAcceptor('setName', { mutator: (m: any, name: string) => { m.name = name } })
    .addAcceptor('usePotion', { mutator: (m: any) => { m.potions--; m.hp += 5 } })
    .addControlState('HAS_POTION', ({ data }: any) => data.potions > 0)
    .addActions({
      hit: (hp: number) => [{ type: 'addHP', payload: -hp }],
      heal: (hp: number) => [{ type: 'addHP', payload: hp }],
      rename: (name: string) => [{ type: 'setName', payload: name }],
      drink: {
        isAllowed: ({ controlStates }: any) => controlStates.includes('HAS_POTION'),
        action: () => [{ type: 'usePotion' }],
      },
    })

/** The park token of S8 is Ravioli's own: no function of the developer may ever receive it. */
const receivedPark = (calls: ReadonlyArray<ReadonlyArray<unknown>>): boolean =>
  calls.some(args => args.some(a => typeof a === 'object' && a !== null && 'parked' in (a as object)))

// ---- A7 (v), (vi): the first run of an autorun that throws, the user's onError ---------------------------------------------------
describe('[A7 v, vi][S8, S9, S15] the first run of an autorun that throws, the onError of the developer', () => {
  it('[A7 v][S8][S9] the first run calls an action then throws: autorun throws, the call is presented, a later call is not stalled (green: guards R2c, needs K1 of Crafter after it)', async () => {
    const run = build()
    const { f } = run
    let promise: Promise<void> | undefined
    let thrown: unknown
    try {
      f.container.autorun(() => { promise = f.actions.rename('first run'); throw boom })
    } catch (e) { thrown = e }
    expect(thrown).toBe(boom)
    expect(f.model.name).toBe('first run')
    expect(f.stepId).toBe(1)
    await expect(promise).resolves.toBeUndefined()
    const later = f.actions.heal(1)
    expect(f.model.hp).toBe(11) // presented at once, read right after the call
    expect(f.stepId).toBe(2)
    await later
  })

  it('[A7 vi][S8][S15] with an onError spy, in the setting of A7 i: the spy is never called, and never with the park token', async () => {
    const spy = jest.fn()
    const run = build(undefined, undefined, { onError: spy })
    const { f } = run
    onceWhen(f, () => f.model.hp === 7, () => { void f.actions.rename('after') })
    rawContainer(f).transaction(() => { f.model.hp = 7 })
    await settle()
    expect(f.model.name).toBe('after')
    expect(spy.mock.calls.length).toBe(0)
    expect(receivedPark(spy.mock.calls)).toBe(false)
  })

  it.each([['the thrower first', true], ['the thrower last', false]])(
    '[A7 vi][S8][S15] a second observer of the same wake throws boom (%s): the spy receives boom once and nothing else, the call that waited is presented',
    async (_label, throwerFirst) => {
      const spy = jest.fn()
      const run = build(undefined, undefined, { onError: spy })
      const { f } = run
      const thrower = (): void => { f.container.autorun(() => { if (f.model.hp === 7) throw boom }) }
      if (throwerFirst) thrower()
      onceWhen(f, () => f.model.hp === 7, () => { void f.actions.rename('after') })
      if (!throwerFirst) thrower()
      rawContainer(f).transaction(() => { f.model.hp = 7 })
      await settle()
      expect(spy.mock.calls.length).toBe(1)
      expect(spy.mock.calls[0].length).toBe(1)
      expect(spy.mock.calls[0][0]).toBe(boom)
      expect(receivedPark(spy.mock.calls)).toBe(false)
      expect(f.model.name).toBe('after')
      expect(run.journal.length).toBe(1) // one step, whatever its number (the direct transaction took batch 1)
    },
  )

  it.each([['the thrower first', true], ['the thrower last', false]])(
    '[A7 vi][S8][S15] without onError (%s): console.error receives boom once, and never the park token',
    async (_label, throwerFirst) => {
      const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined)
      try {
        const run = build()
        const { f } = run
        const thrower = (): void => { f.container.autorun(() => { if (f.model.hp === 7) throw boom }) }
        if (throwerFirst) thrower()
        onceWhen(f, () => f.model.hp === 7, () => { void f.actions.rename('after') })
        if (!throwerFirst) thrower()
        rawContainer(f).transaction(() => { f.model.hp = 7 })
        await settle()
        expect(spy.mock.calls.filter(args => args.includes(boom)).length).toBe(1)
        expect(receivedPark(spy.mock.calls)).toBe(false)
        expect(f.model.name).toBe('after')
      } finally { spy.mockRestore() }
    },
  )
})

// ---- A7 (ii), second batch: [Q 11] -----------------------------------------------------------------------------------------------
describe('[A7 ii][S8][Q 11] the batch that follows a local step of a replica', () => {
  it('[A7 ii][Q 11] after the first batch and the local step the batchId is 2; the second batch of the source is refused BATCH_GAP and changes nothing', async () => {
    // This pins the PROVISIONAL rule of question 11 (an action called in the wake of applyBatch takes a local step, which moves the
    // batch number of the replica and breaks its feed). It changes with the answer to question 11. `stepId` is not asserted: not ruled.
    const factory = fraktarBase()
    const source = guard(factory.create({ hp: 10, name: 'Fraktar', potions: 1 }))
    const run = build(factory)
    const { f } = run
    const batches: any[] = []
    source.container.subscribe((b: any) => {
      batches.push(b)
      if (batches.length === 1) rawContainer(f).applyBatch(b) // the second one is applied by hand, below
    })
    onceWhen(f, () => f.model.hp < 10, () => { void f.actions.rename('after') })
    source.actions.hit(1)
    expect(f.model.hp).toBe(9)
    expect(f.model.name).toBe('after')
    expect(f.container.batchId).toBe(2) // batch 1 of the source, then the local step
    source.actions.hit(1)
    expect(batches.length).toBe(2)
    let thrown: any
    try { rawContainer(f).applyBatch(batches[1]) } catch (e) { thrown = e }
    expect(thrown?.code).toBe('BATCH_GAP')
    expect(f.model.hp).toBe(9)
    expect(f.model.name).toBe('after')
    expect(f.container.batchId).toBe(2)
  })
})

// ---- A18 to A19: S2, the stamp and the gate asked again -----------------------------------------------------------------------
describe('[A18][S2][Q 10] the stamp of isCancelable is read before the action function runs', () => {
  /** The last record is the discard of `action`, STALE_PROPOSAL, with the step number it was called at, and it is `lastProposal`. */
  function expectStale(run: Run, action: string, proposalStepId: number, step: number): void {
    const last = run.journal[run.journal.length - 1]
    expect(last.status).toBe('discarded')
    expect(last.action).toBe(action)
    expect(last.reason.code).toBe('STALE_PROPOSAL')
    expect(last.reason.meta).toEqual({ proposalStepId })
    expect(last.step).toBe(step)
    expect(run.f.lastProposal).toBe(last)
  }
  const saving = (getF: () => any, gate: { promise: Promise<void> }, before: boolean): any => fraktarBase().addActions({
    save: {
      isAsync: true,
      isCancelable: true,
      action: async () => {
        if (before) void getF().actions.rename('saving')
        await gate.promise
        if (!before) void getF().actions.rename('saving')
        return [{ type: 'addHP', payload: 1 }]
      },
    },
  })

  it('[A18 a] an isAsync isCancelable action that calls an action that steps before its first await, nothing running: discarded STALE_PROPOSAL, what it proposed is not applied (red on fe09b75)', async () => {
    let f: any
    const gate = deferred()
    const run = build(saving(() => f, gate, true))
    f = run.f
    const p = f.actions.save()
    gate.resolve()
    await p
    expect(run.journal.map(o => o.status)).toEqual(['stepped', 'discarded'])
    expectStale(run, 'save', 0, 1)
    expect(f.model.name).toBe('saving')
    expect(f.model.hp).toBe(10)
  })

  it('[A18 b] the inner call after the await: the same record', async () => {
    let f: any
    const gate = deferred()
    const run = build(saving(() => f, gate, false))
    f = run.f
    const p = f.actions.save()
    gate.resolve()
    await p
    expect(run.journal.map(o => o.status)).toEqual(['stepped', 'discarded'])
    expectStale(run, 'save', 0, 1)
    expect(f.model.hp).toBe(10)
  })

  it('[A18 c] called by an observer woken by a step: discarded, with the step number of the call (1)', async () => {
    let f: any
    const gate = deferred()
    const run = build(saving(() => f, gate, true))
    f = run.f
    let p: Promise<void> | undefined
    onceWhen(f, () => f.model.hp < 10, () => { p = f.actions.save() })
    await f.actions.hit(1)
    gate.resolve()
    await p
    expect(run.journal.map(o => o.status)).toEqual(['stepped', 'stepped', 'discarded'])
    expectStale(run, 'save', 1, 2)
    expect(f.model.name).toBe('saving')
    expect(f.model.hp).toBe(9)
  })

  describe('[A18 d] a synchronous isCancelable action whose function calls an action that steps', () => {
    const careful = (getF: () => any): any => fraktarBase().addActions({
      careful: {
        isCancelable: true,
        action: () => { void getF().actions.rename('inner'); return [{ type: 'addHP', payload: 1 }] },
      },
    })

    it('[A18 d] nothing running: discarded, proposalStepId 0 (red on fe09b75)', async () => {
      let f: any
      const run = build(careful(() => f))
      f = run.f
      await f.actions.careful()
      expect(run.journal.map(o => o.status)).toEqual(['stepped', 'discarded'])
      expectStale(run, 'careful', 0, 1)
      expect(f.model.name).toBe('inner')
      expect(f.model.hp).toBe(10)
    })

    it('[A18 d] called by an observer: discarded, proposalStepId 1', async () => {
      let f: any
      const run = build(careful(() => f))
      f = run.f
      onceWhen(f, () => f.model.hp < 10, () => { void f.actions.careful() })
      await f.actions.hit(1)
      expect(run.journal.map(o => o.status)).toEqual(['stepped', 'stepped', 'discarded'])
      expectStale(run, 'careful', 1, 2)
      expect(f.model.hp).toBe(9)
    })
  })

  describe('[A18 e] an inner call that takes no step discards nothing', () => {
    const inner: Array<[string, (f: any) => void]> = [
      ['refused by a condition', f => { void f.actions.hit(100) }],
      ['not allowed', f => { void f.actions.drink() }],
    ]
    const make = (getF: () => any, gate: { promise: Promise<void> }, call: (f: any) => void): any => fraktarBase().addActions({
      save: {
        isAsync: true,
        isCancelable: true,
        action: async () => { call(getF()); await gate.promise; return [{ type: 'addHP', payload: 1 }] },
      },
    })

    it.each(inner)('[A18 e] %s, nothing running: save is presented', async (_label, call) => {
      let f: any
      const gate = deferred()
      const run = build(make(() => f, gate, call), { hp: 10, name: 'Fraktar', potions: 0 })
      f = run.f
      const p = f.actions.save()
      gate.resolve()
      await p
      expect(run.steps()).toEqual([['addHP 1']])
      expect(f.model.hp).toBe(11)
      expect(run.journal[run.journal.length - 1].status).toBe('stepped')
    })

    it.each(inner)('[A18 e] %s, called by an observer: save is presented', async (_label, call) => {
      let f: any
      const gate = deferred()
      const run = build(make(() => f, gate, call), { hp: 10, name: 'Fraktar', potions: 0 })
      f = run.f
      let p: Promise<void> | undefined
      onceWhen(f, () => f.model.hp < 10, () => { p = f.actions.save() })
      await f.actions.hit(1)
      gate.resolve()
      await p
      expect(run.steps()).toEqual([['addHP -1'], ['addHP 1']])
      expect(f.model.hp).toBe(10)
      expect(run.journal[run.journal.length - 1].status).toBe('stepped')
    })
  })
})

describe('[A19][S2] the gate is asked again when a step overtook the proposal between its call and its turn', () => {
  const greedy = (getF: () => any): any => fraktarBase().addActions({
    greedy: {
      isAllowed: ({ controlStates }: any) => controlStates.includes('HAS_POTION'),
      action: () => { void getF().actions.drink(); return [{ type: 'usePotion' }] },
    },
  })

  it('[A19] nothing running: drink steps (one potion), greedy is discarded UNAUTHORIZED, potions 0 and not -1 (red on fe09b75)', async () => {
    let f: any
    const run = build(greedy(() => f))
    f = run.f
    await f.actions.greedy()
    expect(f.model.potions).toBe(0)
    expect(run.journal.map(o => o.status)).toEqual(['stepped', 'discarded'])
    const last = run.journal[1]
    expect(last.action).toBe('greedy')
    expect(last.reason.code).toBe('UNAUTHORIZED')
    expect(f.lastProposal).toBe(last)
  })

  it('[A19] called by an observer: the same', async () => {
    let f: any
    const run = build(greedy(() => f))
    f = run.f
    onceWhen(f, () => f.model.hp < 10, () => { void f.actions.greedy() })
    await f.actions.hit(1)
    expect(f.model.potions).toBe(0)
    expect(run.journal.map(o => o.status)).toEqual(['stepped', 'stepped', 'discarded'])
    const last = run.journal[2]
    expect(last.action).toBe('greedy')
    expect(last.reason.code).toBe('UNAUTHORIZED')
  })
})

// ---- A20: S12b, the model is read-only for a reaction -------------------------------------------------------------------------
describe('[A20][S12b] the model is read-only for a reaction: a direct write throws WRITE_OUTSIDE_STEP', () => {
  const writers: Array<[string, (data: any) => void]> = [
    ['a field', d => { d.potions = 99 }],
    ['a list push', d => { d.log.push('x') }],
  ]
  const isRename = ({ outcome }: any): boolean => outcome.accepted.some((a: any) => a.mutation.type === 'setName')
  const options = (errors: unknown[], useOnError: boolean): any => (useOnError ? { onError: (e: unknown) => { errors.push(e) } } : {})
  /** The errors a call told: to `onError` when given, else the rejection of its promise. */
  async function told(promise: Promise<void> | undefined, errors: unknown[], useOnError: boolean): Promise<any[]> {
    if (useOnError) { await promise; await settle(); return errors }
    const e = await rejection(promise as Promise<void>)
    return e === undefined ? [] : [e]
  }
  function expectWriteError(seen: any[]): void {
    expect(seen.length).toBe(1)
    expect(seen[0]?.code).toBe('WRITE_OUTSIDE_STEP')
  }
  function expectModelKept(f: any): void {
    expect(f.model.potions).toBe(1)
    expect(f.model.log.length).toBe(0)
  }
  const modes: Array<[string, boolean]> = [['with onError', true], ['without onError', false]]

  describe.each(writers)('[A20 a] a reaction whose `do` writes %s', (_w, write) => {
    it.each(modes)('%s: the error is told once, nothing is written, the step stands as it was', async (_m, useOnError) => {
      const errors: unknown[] = []
      let before: number | undefined
      let f: any
      const run = build(
        shelfBase().addStepReaction({ runOnInit: false, do: ({ data }: any) => { before = f.container.batchId; write(data) } }),
        shelfInput, options(errors, useOnError),
      )
      f = run.f
      const p = f.actions.rename('x')
      const seen = await told(p, errors, useOnError)
      expectWriteError(seen)
      expect(before).toBeDefined()
      expectModelKept(f)
      expect(f.model.name).toBe('x')
      expect(f.stepId).toBe(1)
      expect([...f.controlStates]).toEqual(['HAS_POTION'])
      expect(run.journal.length).toBe(1)
      expect(run.journal[0].status).toBe('stepped')
      expect(f.lastProposal).toBe(run.journal[0])
      expect(f.container.batchId).toBe(before)
      if (useOnError) await expect(p).resolves.toBeUndefined()
    })
  })

  describe.each(writers)('[A20 b] a reaction whose `when` writes %s', (_w, write) => {
    it.each(modes)('%s: the same, and `do` does not run', async (_m, useOnError) => {
      const errors: unknown[] = []
      let before: number | undefined
      let ran = 0
      let f: any
      const run = build(
        shelfBase().addStepReaction({
          runOnInit: false,
          when: ({ data }: any) => { before = f.container.batchId; write(data); return true },
          do: () => { ran++ },
        }),
        shelfInput, options(errors, useOnError),
      )
      f = run.f
      const seen = await told(f.actions.rename('x'), errors, useOnError)
      expectWriteError(seen)
      expect(ran).toBe(0)
      expectModelKept(f)
      expect(f.stepId).toBe(1)
      expect(run.journal.length).toBe(1)
      expect(f.lastProposal).toBe(run.journal[0])
      expect(f.container.batchId).toBe(before)
    })
  })

  describe.each(writers)('[A20 c][S16] at creation (runOnInit), a reaction that writes %s', (_w, write) => {
    it('create returns the instance, the model is the input, stepId 0, the journal is empty, the error goes to onError', () => {
      const errors: any[] = []
      const run = build(shelfBase().addStepReaction({ do: ({ data }: any) => { write(data) } }), shelfInput, options(errors, true))
      expect(run.f).toBeDefined()
      expect(errors.length).toBe(1)
      expect(errors[0]?.code).toBe('WRITE_OUTSIDE_STEP')
      expect(run.f.model.hp).toBe(10)
      expectModelKept(run.f)
      expect(run.f.stepId).toBe(0)
      expect(run.journal).toEqual([])
    })
  })

  // The wake phases of Crafter (S8): the step of the call that waited is presented when the wake is over.
  interface Wake { run: Run; fire(): void; promise(): Promise<void> | undefined }
  const wakes: Array<[string, (reaction: any, opts: any) => Wake]> = [
    ['a transaction that Ravioli did not open (rig: the raw container) (A7 i)', (reaction, opts) => {
      const run = build(shelfBase().addStepReaction(reaction), shelfInput, opts)
      const { f } = run
      let promise: Promise<void> | undefined
      onceWhen(f, () => f.model.hp === 7, () => { promise = f.actions.rename('after') })
      return { run, fire: () => rawContainer(f).transaction(() => { f.model.hp = 7 }), promise: () => promise }
    }],
    ['applyBatch on a replica (A7 ii)', (reaction, opts) => {
      const source = guard(shelfBase().create(shelfInput))
      const run = build(shelfBase().addStepReaction(reaction), shelfInput, opts)
      const { f } = run
      source.container.subscribe((b: any) => rawContainer(f).applyBatch(b))
      let promise: Promise<void> | undefined
      onceWhen(f, () => f.model.hp < 10, () => { promise = f.actions.rename('after') })
      return { run, fire: () => { source.actions.hit(1) }, promise: () => promise }
    }],
    ['the first run of an autorun (A7 iv)', (reaction, opts) => {
      const run = build(shelfBase().addStepReaction(reaction), shelfInput, opts)
      const { f } = run
      let promise: Promise<void> | undefined
      let runs = 0
      return {
        run,
        fire: () => { f.container.autorun(() => { runs++; if (runs === 1) promise = f.actions.rename('after') }) },
        promise: () => promise,
      }
    }],
  ]

  describe.each(wakes)('[A20 d] the reaction of a step that waited a wake phase: %s', (_label, make) => {
    it.each(modes)('%s: the same as a', async (_m, useOnError) => {
      const errors: unknown[] = []
      const wake = make({ runOnInit: false, when: isRename, do: ({ data }: any) => { data.potions = 99 } }, options(errors, useOnError))
      wake.fire()
      const seen = await told(wake.promise(), errors, useOnError)
      expectWriteError(seen)
      expect(wake.run.f.model.name).toBe('after')
      expect(wake.run.f.model.potions).toBe(1)
      // the step number follows the batch number of the container: a direct transaction or a batch took 1, so no literal here
      expect(wake.run.f.stepId).toBe(wake.run.journal[0].step)
      expect(wake.run.journal.length).toBe(1)
      expect(wake.run.journal[0].status).toBe('stepped')
      expect(wake.run.f.lastProposal).toBe(wake.run.journal[0])
    })
  })

  describe('[A20 e] the reaction of a step proposed by a reaction, and of the proposal of an isAsync action after its await', () => {
    it.each(modes)('%s: a step proposed by a reaction', async (_m, useOnError) => {
      const errors: unknown[] = []
      const run = build(
        shelfBase()
          .addStepReaction({ runOnInit: false, when: ({ outcome }: any) => outcome.accepted.some((a: any) => a.mutation.type === 'addHP'), do: ({ actions }: any) => { void actions.rename('r') } })
          .addStepReaction({ runOnInit: false, when: isRename, do: ({ data }: any) => { data.potions = 99 } }),
        shelfInput, options(errors, useOnError),
      )
      const { f } = run
      const seen = await told(f.actions.hit(1), errors, useOnError)
      expectWriteError(seen)
      expect(f.model.name).toBe('r')
      expect(f.model.potions).toBe(1)
      expect(f.stepId).toBe(2)
      expect(run.journal.map(o => o.status)).toEqual(['stepped', 'stepped'])
    })

    it.each(modes)('%s: the proposal of an isAsync action after its await', async (_m, useOnError) => {
      const errors: unknown[] = []
      const gate = deferred()
      const run = build(
        shelfBase()
          .addActions({ load: { isAsync: true, action: async () => { await gate.promise; return [{ type: 'setName', payload: 'loaded' }] } } })
          .addStepReaction({ runOnInit: false, when: isRename, do: ({ data }: any) => { data.potions = 99 } }),
        shelfInput, options(errors, useOnError),
      )
      const { f } = run
      const p = f.actions.load()
      gate.resolve()
      const seen = await told(p, errors, useOnError)
      expectWriteError(seen)
      expect(f.model.name).toBe('loaded')
      expect(f.model.potions).toBe(1)
      expect(f.stepId).toBe(1)
      expect(run.journal.length).toBe(1)
    })
  })

  describe('[A20 f][S1.4] an action function that writes the model', () => {
    const bad = (getF: () => any): any => shelfBase().addActions({
      bad: () => { getF().model.potions = 99; return [{ type: 'setName', payload: 'bad' }] },
    })

    it('called by a reaction: the call throws WRITE_OUTSIDE_STEP in the reaction, nothing is queued, nothing is written', async () => {
      let f: any
      let call: { promise?: Promise<void>; thrown?: any } | undefined
      const run = build(
        bad(() => f).addStepReaction({ runOnInit: false, when: ({ outcome }: any) => outcome.accepted.some((a: any) => a.mutation.type === 'addHP'), do: ({ actions }: any) => { call = callOf(() => actions.bad()) } }),
      )
      f = run.f
      await f.actions.hit(1)
      await settle()
      expect(call?.thrown?.code).toBe('WRITE_OUTSIDE_STEP')
      expect(call?.promise).toBeUndefined()
      expect(f.model.potions).toBe(1)
      expect(f.model.name).toBe('Fraktar')
      expect(f.stepId).toBe(1)
      expect(run.journal.map(o => o.status)).toEqual(['stepped'])
    })

    it('called when nothing runs: thrown by the call, nothing is queued', async () => {
      let f: any
      const run = build(bad(() => f))
      f = run.f
      const call = callOf(() => f.actions.bad())
      expect((call.thrown as any)?.code).toBe('WRITE_OUTSIDE_STEP')
      expect(call.promise).toBeUndefined()
      await settle()
      expect(f.model.potions).toBe(1)
      expect(f.stepId).toBe(0)
      expect(run.journal).toEqual([])
    })
  })

  describe('[A20 g][S10] a reaction that catches the error of its write and then proposes through an action', () => {
    const catching = (when: any, write: (d: any) => void): any => ({
      runOnInit: when === undefined ? true : false,
      when: when ?? (({ outcome }: any) => outcome === undefined),
      do: ({ data, actions }: any) => {
        try { write(data) } catch { /* the write is refused: the reaction goes on with an action */ }
        void actions.heal(1)
      },
    })
    const field = (d: any): void => { d.potions = 99 }

    it('[A20 g, a] the next step is taken, onError receives nothing', async () => {
      const errors: unknown[] = []
      const run = build(shelfBase().addStepReaction(catching(isRename, field)), shelfInput, options(errors, true))
      const { f } = run
      await f.actions.rename('x')
      await settle()
      expect(errors).toEqual([])
      expect(f.model.hp).toBe(11)
      expect(f.model.potions).toBe(1)
      expect(f.stepId).toBe(2)
      expect(run.journal.map(o => o.status)).toEqual(['stepped', 'stepped'])
    })

    it('[A20 g, c] at creation: the step is taken, onError receives nothing', async () => {
      const errors: unknown[] = []
      const run = build(shelfBase().addStepReaction(catching(undefined, field)), shelfInput, options(errors, true))
      const { f } = run
      await settle()
      expect(errors).toEqual([])
      expect(f.model.hp).toBe(11)
      expect(f.model.potions).toBe(1)
      expect(f.stepId).toBe(1)
    })

    it.each(wakes)('[A20 g, d] after a wake phase: %s', async (_label, make) => {
      const errors: unknown[] = []
      const wake = make(catching(isRename, field), options(errors, true))
      wake.fire()
      await wake.promise()
      await settle()
      expect(errors).toEqual([])
      expect(wake.run.f.model.name).toBe('after')
      expect(wake.run.f.model.potions).toBe(1)
      expect(wake.run.journal.map(o => o.status)).toEqual(['stepped', 'stepped'])
      expect(wake.run.f.stepId).toBe(wake.run.journal[0].step + 1) // the next step was taken (numbers: see A20 d)
    })
  })
})

// ---- A21: S5c [C67] --------------------------------------------------------------------------------------------------------------
describe('[A21][S5c][C67] an action called inside a transaction that Ravioli did not open', () => {
  it('[A21][C67] the call is discarded STEP_LOCKED, no reaction runs, and when the transaction returns only its own write is in the model', async () => {
    let ran = 0
    const run = build(fraktarBase().addStepReaction({
      runOnInit: false,
      when: ({ outcome }: any) => outcome.accepted.some((a: any) => a.mutation.type === 'setName'),
      do: ({ data }: any) => { ran++; data.hp = 1 },
    }))
    const { f } = run
    let call: { promise?: Promise<void>; thrown?: unknown } | undefined
    rawContainer(f).transaction(() => {
      f.model.potions = 5
      call = callOf(() => f.actions.rename('x'))
    })
    await settle()
    expect(call?.thrown).toBeUndefined()
    await expect(call?.promise).resolves.toBeUndefined()
    const dropped = run.journal.filter(o => o.status === 'discarded')
    expect(dropped.length).toBe(1)
    expect(dropped[0].reason.code).toBe('STEP_LOCKED')
    expect(run.journal.every(o => o.status === 'discarded')).toBe(true)
    expect(ran).toBe(0)
    expect(f.model.name).toBe('Fraktar')
    expect(f.model.hp).toBe(10)
    expect(f.model.potions).toBe(5)
    expect(f.stepId).toBe(0)
  })

  it('[A21][C67] the outer function throws after the call: the transaction is undone, and stepId, control states and lastProposal are those of before', async () => {
    const run = build()
    const { f } = run
    await f.actions.hit(1)
    const before = { stepId: f.stepId, states: f.controlStates, last: f.lastProposal }
    expect(before.stepId).toBe(1)
    expect(before.last).toBeDefined()
    let thrown: unknown
    try {
      rawContainer(f).transaction(() => {
        f.model.potions = 0
        void callOf(() => f.actions.rename('x'))
        throw boom
      })
    } catch (e) { thrown = e }
    await settle()
    expect(thrown).toBe(boom)
    expect(f.model.potions).toBe(1)
    expect(f.model.name).toBe('Fraktar')
    expect(f.stepId).toBe(before.stepId)
    expect(f.controlStates).toEqual(before.states)
    expect(f.lastProposal).toBe(before.last)
  })
})

// ---- A22: a discard from inside a computed read while nothing runs ----------------------------------------------------------------
describe('[A22] a not-allowed call made from the function of a computed read while idle', () => {
  it('[A22] the call throws TRANSACTION_IN_COMPUTED: no record, nothing journaled, lastProposal unchanged, the next call takes seq 1', async () => {
    const run = build(fraktarBase(), { hp: 10, name: 'Fraktar', potions: 0 }) // `drink` is not allowed with no potion
    const { f } = run
    let call: { promise?: Promise<void>; thrown?: any } | undefined
    const c = f.container.computed(() => { call = callOf(() => f.actions.drink()); return 1 })
    c.get()
    await settle()
    expect(call?.thrown?.code).toBe('TRANSACTION_IN_COMPUTED')
    expect(run.journal).toEqual([])
    expect(f.lastProposal).toBeUndefined()
    expect(f.stepId).toBe(0)
    await f.actions.hit(1)
    expect(run.journal.map(o => o.seq)).toEqual([1])
    expect(f.lastProposal.seq).toBe(1)
  })
})

// ---- A23: a discard made while Crafter wakes observers waits its turn (section 13 of the arbitration; S8, S9, S15, S18, S19) ------
const NO_POTION = { hp: 10, name: 'Fraktar', potions: 0 } // `drink` is not allowed

interface WakeSetting { run: Run; f: any; wake(act: () => void): void }

/** The three wakes that Ravioli did not start: `wake(act)` makes `act` run once, in an observer, in the wake of the write. */
const WAKES: Array<[string, (opts?: any) => WakeSetting]> = [
  ['a transaction that Ravioli did not open (rig: the raw container) (A7 i)', (opts = {}) => {
    const run = build(fraktarBase(), NO_POTION, opts)
    const { f } = run
    return { run, f, wake: act => { onceWhen(f, () => f.model.hp === 7, act); rawContainer(f).transaction(() => { f.model.hp = 7 }) } }
  }],
  ['applyBatch on a replica (A7 ii)', (opts = {}) => {
    const factory = fraktarBase()
    const source = guard(factory.create(NO_POTION))
    const run = build(factory, NO_POTION, opts)
    const { f } = run
    source.container.subscribe((b: any) => rawContainer(f).applyBatch(b))
    return { run, f, wake: act => { onceWhen(f, () => f.model.hp < 10, act); source.actions.hit(1) } }
  }],
  ['the first run of an autorun (A7 iv)', (opts = {}) => {
    const run = build(fraktarBase(), NO_POTION, opts)
    const { f } = run
    return { run, f, wake: act => { let runs = 0; f.container.autorun(() => { runs++; if (runs === 1) act() }) } }
  }],
]

describe('[A23 a, b][S8][S19] a not-allowed call made while Crafter wakes observers is recorded when the wake ends', () => {
  it.each(WAKES)('[A23] %s: no throw; inside the wake nothing is recorded; after it the journal and lastProposal hold the one record', async (_label, make) => {
    const { run, f, wake } = make()
    let thrown: unknown
    let promise: Promise<void> | undefined
    let during: { last: unknown; journaled: number } | undefined
    wake(() => {
      try { promise = f.actions.drink() } catch (e) { thrown = e }
      during = { last: f.lastProposal, journaled: run.journal.length }
    })
    expect(thrown).toBeUndefined()
    expect(during).toEqual({ last: undefined, journaled: 0 })
    expect(run.journal).toHaveLength(1)
    expect(f.lastProposal).toBe(run.journal[0])
    expect(run.journal[0]).toMatchObject({ seq: 1, status: 'discarded', action: 'drink', reason: { code: 'UNAUTHORIZED' } })
    expect(run.journal[0].step).toBe(f.stepId)
    await expect(promise).resolves.toBeUndefined()
  })
})

describe('[A23 c][S15][S19] an observer of lastProposal that throws on the record of a discard made in a wake', () => {
  const thrower = (f: any): void => { f.container.autorun(() => { if (f.lastProposal?.status === 'discarded') throw boom }) }

  it.each(WAKES)('[A23 c] %s, without onError: the promise of the call rejects with boom, console.error never receives it', async (_label, make) => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      const { f, wake } = make()
      thrower(f)
      let promise: Promise<void> | undefined
      wake(() => { promise = f.actions.drink() })
      await expect(promise).rejects.toBe(boom)
      await settle()
      expect(spy.mock.calls.filter(args => args.includes(boom))).toHaveLength(0)
    } finally { spy.mockRestore() }
  })

  it.each(WAKES)('[A23 c] %s, with onError: the spy receives boom once, the promise resolves', async (_label, make) => {
    const onError = jest.fn()
    const { f, wake } = make({ onError })
    thrower(f)
    let promise: Promise<void> | undefined
    wake(() => { promise = f.actions.drink() })
    await expect(promise).resolves.toBeUndefined()
    await settle()
    expect(onError.mock.calls.filter(args => args[0] === boom)).toHaveLength(1)
    expect(receivedPark(onError.mock.calls)).toBe(false)
  })

  it('[A23 c control] the same call made when nothing runs: without onError the promise rejects with boom, console.error does not receive it', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      const { f } = build(fraktarBase(), NO_POTION)
      thrower(f)
      await expect(f.actions.drink()).rejects.toBe(boom)
      expect(spy.mock.calls.filter(args => args.includes(boom))).toHaveLength(0)
    } finally { spy.mockRestore() }
  })

  it('[A23 c control] the same call made when nothing runs: with onError the spy receives boom once, the promise resolves', async () => {
    const onError = jest.fn()
    const { f } = build(fraktarBase(), NO_POTION, { onError })
    thrower(f)
    await expect(f.actions.drink()).resolves.toBeUndefined()
    expect(onError.mock.calls.filter(args => args[0] === boom)).toHaveLength(1)
  })
})

describe('[A23 d][S8][S18] two calls in one wake of a direct transaction, in both orders', () => {
  const twoCalls = async (first: 'drink' | 'rename'): Promise<{ run: Run; f: any; stepAtWake: number; during: any }> => {
    const { run, f, wake } = WAKES[0][1]()
    let stepAtWake = -1
    let during: any
    wake(() => {
      stepAtWake = f.stepId
      if (first === 'drink') { void f.actions.drink(); void f.actions.rename('x') } else { void f.actions.rename('x'); void f.actions.drink() }
      during = { journaled: run.journal.length, last: f.lastProposal, name: f.model.name }
    })
    await settle()
    return { run, f, stepAtWake, during }
  }

  it('[A23 d] drink then rename: [discarded seq 1 with the step of before, stepped seq 2]; nothing recorded inside the wake', async () => {
    const { run, f, stepAtWake, during } = await twoCalls('drink')
    expect(during).toEqual({ journaled: 0, last: undefined, name: 'Fraktar' })
    expect(run.journal.map(o => [o.status, o.seq])).toEqual([['discarded', 1], ['stepped', 2]])
    expect(run.journal[0].step).toBe(stepAtWake)
    expect(f.model.name).toBe('x')
    expect(f.lastProposal).toBe(run.journal[run.journal.length - 1])
  })

  it('[A23 d] rename then drink: [stepped seq 1, discarded seq 2 with the step of the first]; nothing recorded inside the wake', async () => {
    const { run, f, during } = await twoCalls('rename')
    expect(during).toEqual({ journaled: 0, last: undefined, name: 'Fraktar' })
    expect(run.journal.map(o => [o.status, o.seq])).toEqual([['stepped', 1], ['discarded', 2]])
    expect(run.journal[1].step).toBe(run.journal[0].step)
    expect(f.model.name).toBe('x')
    expect(f.lastProposal).toBe(run.journal[run.journal.length - 1])
  })
})

describe('[A23 e][S8][S9] the queue is not stalled by a discard made in a wake', () => {
  it('[A23 e] a call made once transaction returned is presented at once, with seq 2', async () => {
    const { run, f, wake } = WAKES[0][1]()
    wake(() => { void f.actions.drink() })
    expect(run.journal).toHaveLength(1)
    const hp = f.model.hp
    const promise = f.actions.heal(1)
    expect(f.model.hp).toBe(hp + 1)
    await promise
    expect(run.journal.map(o => o.seq)).toEqual([1, 2])
    expect(run.journal[1].status).toBe('stepped')
  })

  it('[A23 e] with an onError spy: never called, never with the park token', async () => {
    const onError = jest.fn()
    const { f, wake } = WAKES[0][1]({ onError })
    wake(() => { void f.actions.drink() })
    await f.actions.heal(1)
    await settle()
    expect(onError.mock.calls).toHaveLength(0)
    expect(receivedPark(onError.mock.calls)).toBe(false)
  })
})

// ---- A24: S5c, the call waits when a chain runs or a step is parked (alpha rule and its known gap) ---------------------------
describe('[A24][S5c] an action called inside a transaction that Ravioli did not open, while a step is held or parked', () => {
  const held = (): { run: Run; f: any; writes: Write[] } => {
    const writes: Write[] = []
    const run = start(writes)
    return { run, f: run.f, writes }
  }

  it('[A24 a][S5c] a held step, a call inside a foreign transaction waits, then makes its own step after the transaction returned', async () => {
    const { run, f, writes } = held()
    const first = f.actions.setHP(5)
    expect(writes).toHaveLength(1)
    const before = { stepId: f.stepId, last: f.lastProposal }
    let call: { promise?: Promise<void>; thrown?: unknown } | undefined
    let inside: any
    rawContainer(f).transaction(() => {
      f.model.inventory.push('tx')
      call = callOf(() => f.actions.addItem('x'))
      inside = { stepId: f.stepId, last: f.lastProposal, journaled: run.journal.length, inventory: [...f.model.inventory], hp: f.model.hp }
    })
    expect(call?.thrown).toBeUndefined()
    expect(inside).toEqual({ stepId: before.stepId, last: before.last, journaled: 0, inventory: ['tx'], hp: 5 })
    expect(mentions(run.journal, 'STEP_LOCKED')).toBe(false)
    writes[0].done()
    await first
    await settle()
    expect(writes).toHaveLength(2)
    writes[1].done()
    await expect(call?.promise).resolves.toBeUndefined()
    expect(run.journal.map(o => o.status)).toEqual(['stepped', 'stepped'])
    expect(run.journal[0].accepted[0].mutation.type).toBe('setHP')
    expect(run.journal[1].accepted[0].mutation.type).toBe('addItem')
    expect(run.journal[1].step).toBe(run.journal[0].step + 1)
    expect([...f.model.inventory]).toEqual(['tx', 'x'])
    expect(mentions(run.journal, 'STEP_LOCKED')).toBe(false)
  })

  it('[A24 b][S5c] the foreign transaction throws after the call: its own write is undone, the call is a step all the same', async () => {
    const { run, f, writes } = held()
    const first = f.actions.setHP(5)
    let call: { promise?: Promise<void>; thrown?: unknown } | undefined
    let thrown: unknown
    try {
      rawContainer(f).transaction(() => {
        f.model.inventory.push('tx')
        call = callOf(() => f.actions.addItem('x'))
        throw boom
      })
    } catch (e) { thrown = e }
    expect(thrown).toBe(boom)
    expect(call?.thrown).toBeUndefined()
    expect([...f.model.inventory]).toEqual([])
    writes[0].done()
    await first
    await settle()
    writes[1].done()
    await expect(call?.promise).resolves.toBeUndefined()
    expect(run.journal.map(o => o.status)).toEqual(['stepped', 'stepped'])
    expect([...f.model.inventory]).toEqual(['x'])
    expect(mentions(run.journal, 'STEP_LOCKED')).toBe(false)
  })

  const parkedChain = async (observers: 'rename-first' | 'hit-first'): Promise<Run> => {
    const run = build(fraktarBase())
    const { f } = run
    const askRename = (): void => onceWhen(f, () => f.model.hp === 7, () => { rawContainer(f).transaction(() => { void f.actions.rename('x') }) })
    const callHit = (): void => onceWhen(f, () => f.model.hp === 7, () => { void f.actions.hit(1) })
    if (observers === 'rename-first') { askRename(); callHit() } else { callHit(); askRename() }
    rawContainer(f).transaction(() => { f.model.hp = 7 })
    await settle()
    return run
  }

  it('[A24 c][S8] a parked chain, the transaction of the observer asked first: the call waits, [hit stepped, rename stepped]', async () => {
    const run = await parkedChain('rename-first')
    expect(run.journal.map(o => [o.accepted[0].mutation.type, o.status])).toEqual([['addHP', 'stepped'], ['setName', 'stepped']])
    expect(mentions(run.journal, 'STEP_LOCKED')).toBe(false)
  })

  it('[A24 c][S8] a parked chain, the other order (the known gap): [hit stepped, rename discarded STEP_LOCKED]', async () => {
    const run = await parkedChain('hit-first')
    expect(run.journal[0].status).toBe('stepped')
    expect(run.journal[0].accepted[0].mutation.type).toBe('addHP')
    expect(run.journal[1]).toMatchObject({ status: 'discarded', action: 'rename' })
    expect(run.journal).toHaveLength(2)
    expect(run.journal[1].reason.code).toBe('STEP_LOCKED')
  })
})

// ---- A25: S5c, S15: the errors of the journal on the STEP_LOCKED record belong to the chain of that call --------------------------
describe('[A25][S5c][S15] the journal throws on the STEP_LOCKED record of a call made inside a foreign transaction, while idle', () => {
  const bang = new Error('bang')
  const throwing = (): any => ({ journal: () => { throw boom } })
  const callInside = (f: any): { promise?: Promise<void>; thrown?: unknown } => {
    let call: { promise?: Promise<void>; thrown?: unknown } | undefined
    rawContainer(f).transaction(() => {
      f.model.potions = 5
      call = callOf(() => f.actions.rename('x'))
    })
    return call as { promise?: Promise<void>; thrown?: unknown }
  }

  it('[A25 a][S15] without onError: the promise rejects with boom, console.error never receives it, the transaction keeps its own write', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      const { f } = build(fraktarBase(), undefined, throwing())
      const call = callInside(f)
      expect(call.thrown).toBeUndefined()
      await expect(call.promise).rejects.toBe(boom)
      await settle()
      expect(spy.mock.calls.filter(args => args.includes(boom))).toHaveLength(0)
      expect(f.model.potions).toBe(5)
      expect(f.model.name).toBe('Fraktar')
    } finally { spy.mockRestore() }
  })

  it('[A25 b][S15] with onError: the spy receives boom once, the promise resolves', async () => {
    const onError = jest.fn()
    const { f } = build(fraktarBase(), undefined, { ...throwing(), onError })
    const call = callInside(f)
    await expect(call.promise).resolves.toBeUndefined()
    await settle()
    expect(onError.mock.calls.filter(args => args[0] === boom)).toHaveLength(1)
    expect(f.model.potions).toBe(5)
  })

  it('[A25 c][S15] with an onError that throws: the promise rejects with what onError threw', async () => {
    const onError = jest.fn((_error: unknown): void => { throw bang })
    const { f } = build(fraktarBase(), undefined, { ...throwing(), onError })
    const call = callInside(f)
    await expect(call.promise).rejects.toBe(bang)
    expect(onError.mock.calls.filter(args => args[0] === boom)).toHaveLength(1)
  })
})
