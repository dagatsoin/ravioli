/**
 * The guards contract (GUARDS-CONTRACT.md, 2026-12-25): rules G1 to G15, choices C1 to C31. Each test carries the name and the
 * number of the contract. The 1.x tests (18, 19, 20, 32) are in packages/ravioli/src/api/tests/guards-contract.spec.ts, the
 * type tests (17, 39) in test/types/guards.ts.
 *
 * PROVISIONAL, as the contract writes them: `instance.actions.x.enabled`, the `enabled` of the transformation, the function form
 * `addActions(({ actions }) => ...)`, the shortcut `{ isAllowed, mutation }`, the code `UNREGISTERED_PART`.
 */
import { all, bool, compose, createContainer, failure, model, num, refuse, str } from './step-rig'
import { deferred, settle } from './queue-rig'

const Door = model('ContractDoor', { isOpen: bool, isLocked: bool, marks: num, opens: num, pings: num })

// the raw functions: each returns its proposal
const mark = (): any[] => [{ type: 'mark' }]
const open = (): any[] => [{ type: 'open' }]

const notWhenOpen = ({ controlStates }: any): boolean => !controlStates.includes('OPEN')
const notWhenLocked = ({ controlStates }: any): boolean => !controlStates.includes('LOCKED')

const acceptors = (openAcceptor: any = { mutator: (m: any) => { m.opens++ } }): any =>
  createContainer(Door)
    .addAcceptor('mark', { mutator: (m: any) => { m.marks++ } })
    .addAcceptor('open', openAcceptor)
    .addAcceptor('setOpen', { mutator: (m: any) => { m.isOpen = true } })
    .addAcceptor('setClosed', { mutator: (m: any) => { m.isOpen = false } })
    .addAcceptor('setLocked', { mutator: (m: any) => { m.isLocked = true } })
    .addAcceptor('ping', { mutator: (m: any) => { m.pings++ } })
    .addControlState('OPEN', ({ data }: any) => data.isOpen)
    .addControlState('LOCKED', ({ data }: any) => data.isLocked)
    .addControlState('MARKED', ({ data }: any) => data.marks > 0)

/** The registered actions of the door; `open` is guarded. */
const basics = (guard: any = notWhenOpen, openFunction: any = open): any => ({
  mark,
  setOpen: () => [{ type: 'setOpen' }],
  setClosed: () => [{ type: 'setClosed' }],
  setLocked: () => [{ type: 'setLocked' }],
  ping: () => [{ type: 'ping' }],
  open: { isAllowed: guard, action: openFunction },
})

const door = (guard?: any, openFunction?: any): any => acceptors().addActions(basics(guard, openFunction))

/** The door with `both` and `atomic`, compositions of the handed `mark` and `open`. */
const composing = (factory: any = door()): any =>
  factory.addActions(({ actions }: any) => ({
    both: () => compose(actions.mark(), actions.open()),
    atomic: () => all(actions.mark(), actions.open()),
  }))

function make(factory: any, data: Record<string, unknown> = {}): { f: any; journal: any[] } {
  const journal: any[] = []
  const f = factory.create(
    { isOpen: false, isLocked: false, marks: 0, opens: 0, pings: 0, ...data },
    { journal: (o: any) => { journal.push(o) } },
  )
  return { f, journal }
}

const counts = (f: any): [number, number] => [f.model.marks, f.model.opens]
const last = (journal: any[]): any => journal[journal.length - 1]
const acceptedTypes = (record: any): string[] => record.accepted.map((e: any) => e.mutation.type)
const refusals = (record: any): string[][] => record.rejected.map((e: any) => [e.mutation.type, e.reason.code])

/** An observer of `pings` runs `call` once, inside the wake of that step: what it calls waits (S7). */
async function fromObserver(f: any, call: () => Array<Promise<void>>): Promise<void> {
  const made: Array<Promise<void>> = []
  let called = false
  f.container.autorun(() => {
    if (f.model.pings === 1 && !called) { called = true; made.push(...call()) }
  })
  await f.actions.ping()
  await Promise.all(made)
  expect(made.length).toBeGreaterThan(0)
}

/** A step reaction that runs `call` when the control state `name` appears. */
const onAppears = (name: string, call: (actions: any) => unknown): any => ({
  runOnInit: false,
  when: ({ controlStates, previousControlStates }: any) =>
    controlStates.includes(name) && !previousControlStates.includes(name),
  do: ({ actions }: any) => { call(actions) },
})

describe('guards contract: registration and the call', () => {
  it('[G1] a name declared again in a later addActions throws DUPLICATE_DECLARATION', async () => {
    const declared = door()
    for (const again of [{ open }, { mark }, { open: { isAllowed: notWhenOpen, action: open } }]) {
      const error = await failure(() => declared.addActions(again))
      expect(error?.code).toBe('DUPLICATE_DECLARATION')
    }
    const inFunctionForm = await failure(() => declared.addActions(({ actions }: any) => ({ open: () => actions.mark() })))
    expect(inFunctionForm?.code).toBe('DUPLICATE_DECLARATION')
  })

  it('[G1] a guard that returns a promise or 1 is a no', async () => {
    for (const answer of [() => 1, () => Promise.resolve(true)]) {
      const { f, journal } = make(door(answer))
      await f.actions.open()
      expect(counts(f)).toEqual([0, 0])
      expect(last(journal)).toMatchObject({ status: 'discarded', action: 'open', reason: { code: 'UNAUTHORIZED' } })
    }
  })

  it('[G2] a reference to actions.open kept from an earlier step is discarded UNAUTHORIZED once OPEN is set', async () => {
    let runs = 0
    const { f, journal } = make(door(notWhenOpen, () => { runs++; return open() }))
    const kept = f.actions.open
    await f.actions.setOpen()
    await kept()
    expect(runs).toBe(0)
    expect(counts(f)).toEqual([0, 0])
    expect(last(journal)).toMatchObject({ status: 'discarded', action: 'open', reason: { code: 'UNAUTHORIZED' } })
  })

  it('[G3] a plain isAsync proposal is stamped at its return and passes after a step; an isCancelable one is stale', async () => {
    const later = async (gate: Promise<void>): Promise<any[]> => { await gate; return mark() }
    const { f, journal } = make(door().addActions({
      later: { isAsync: true, action: later },
      cancelable: { isAsync: true, isCancelable: true, action: later },
    }))
    const first = deferred()
    const cancelled = f.actions.cancelable(first.promise)
    await f.actions.setLocked()
    first.resolve()
    await cancelled
    expect(f.model.marks).toBe(0)
    expect(last(journal)).toMatchObject({ status: 'discarded', action: 'cancelable', reason: { code: 'STALE_PROPOSAL' } })
    const second = deferred()
    const done = f.actions.later(second.promise)
    await f.actions.setOpen()
    second.resolve()
    await done
    expect(f.model.marks).toBe(1)
  })

  it('[G3][G4] a call that waited reads its tag again at its turn and is not stale', async () => {
    const allowed = make(door())
    await fromObserver(allowed.f, () => [allowed.f.actions.open()])
    expect(counts(allowed.f)).toEqual([0, 1])
    expect(allowed.journal.map(o => o.status)).toEqual(['stepped', 'stepped'])

    const refused = make(door())
    await fromObserver(refused.f, () => [refused.f.actions.setOpen(), refused.f.actions.open()])
    expect(counts(refused.f)).toEqual([0, 0])
    expect(last(refused.journal)).toMatchObject({ status: 'discarded', action: 'open', reason: { code: 'UNAUTHORIZED' } })
  })
})

describe('guards contract: composition', () => {
  it('[G6] compose(actions.mark(), actions.open()) with OPEN: open rejected UNAUTHORIZED with the action name, mark accepted; all(...): open UNAUTHORIZED, mark TRANSACTION_REFUSED; without OPEN both are applied', async () => {
    const loose = make(composing(), { isOpen: true })
    await loose.f.actions.both()
    expect(counts(loose.f)).toEqual([1, 0])
    expect(acceptedTypes(last(loose.journal))).toEqual(['mark'])
    expect(refusals(last(loose.journal))).toEqual([['open', 'UNAUTHORIZED']])
    expect(JSON.stringify(last(loose.journal).rejected[0].reason)).toContain('open')

    const atomic = make(composing(), { isOpen: true })
    await atomic.f.actions.atomic()
    expect(counts(atomic.f)).toEqual([0, 0])
    expect(refusals(last(atomic.journal))).toEqual([['mark', 'TRANSACTION_REFUSED'], ['open', 'UNAUTHORIZED']])

    for (const name of ['both', 'atomic']) {
      const { f } = make(composing())
      await f.actions[name]()
      expect(counts(f)).toEqual([1, 1])
    }
  })

  it('[G5] three layers: triple composing actions.both() is refused its open part when open is disabled', async () => {
    const factory = composing().addActions(({ actions }: any) => ({
      triple: () => compose(actions.mark(), actions.both()),
    }))
    const { f, journal } = make(factory, { isOpen: true })
    await f.actions.triple()
    expect(counts(f)).toEqual([2, 0])
    expect(refusals(last(journal))).toEqual([['open', 'UNAUTHORIZED']])
  })

  it('[G7] in the function form the raw open() composed, spread, concatenated, copied, through JSON and written as a literal is rejected UNREGISTERED_PART, with OPEN and without; in the record form each is applied, with OPEN too (the limit of C6)', async () => {
    const factory = door()
      .addActions(({ actions }: any) => ({
        composed: () => compose(actions.mark(), open()),
        spread: () => [...actions.mark(), ...open()],
        concatenated: () => compose(actions.mark()).concat(open()),
        copied: () => compose(actions.mark(), actions.open().map((m: any) => ({ ...m }))),
        json: () => compose(actions.mark(), JSON.parse(JSON.stringify(actions.open()))),
        literal: () => compose(actions.mark(), { type: 'open' }),
      }))
      .addActions({
        recordComposed: () => compose(mark(), open()),
        recordSpread: () => [...mark(), ...open()],
        recordConcatenated: () => (mark() as any[]).concat(open()),
        recordCopied: () => compose(mark(), open().map(m => ({ ...m }))),
        recordJson: () => compose(mark(), JSON.parse(JSON.stringify(open()))),
        recordLiteral: () => compose(mark(), { type: 'open' }),
      })
    for (const name of ['composed', 'spread', 'concatenated', 'copied', 'json', 'literal']) {
      for (const isOpen of [true, false]) {
        const { f, journal } = make(factory, { isOpen })
        await f.actions[name]()
        expect([name, isOpen, ...counts(f)]).toEqual([name, isOpen, 1, 0])
        expect(refusals(last(journal))).toEqual([['open', 'UNREGISTERED_PART']])
      }
    }
    for (const name of ['recordComposed', 'recordSpread', 'recordConcatenated', 'recordCopied', 'recordJson', 'recordLiteral']) {
      const { f } = make(factory, { isOpen: true })
      await f.actions[name]()
      expect([name, ...counts(f)]).toEqual([name, 1, 1])
    }
  })
})

describe('guards contract: the tag', () => {
  it('[G8] a button is greyed then ungreyed without any call', async () => {
    let runs = 0
    const { f } = make(door(notWhenOpen, () => { runs++; return open() }))
    const seen: boolean[] = []
    f.container.autorun(() => { seen.push(f.actions.open.enabled) })
    await f.actions.setOpen()
    await f.actions.setClosed()
    expect(seen).toEqual([true, false, true])
    expect(runs).toBe(0)
  })

  it('[G8] zero redraw: a new control state that does not change the tag wakes no reader of the tag', async () => {
    const { f } = make(door())
    let tagRuns = 0
    let stateRuns = 0
    f.container.autorun(() => { tagRuns++; void f.actions.open.enabled })
    f.container.autorun(() => { stateRuns++; void f.controlStates.length })
    await f.actions.mark()
    expect(f.actions.open.enabled).toBe(true)
    expect([...f.controlStates]).toContain('MARKED')
    expect(tagRuns).toBe(1)
    expect(stateRuns).toBe(2)
  })

  it('[G9] a tag never read, of an action never called nor composed: no guard call at any step; read or called: at most one guard call per change of the control states', async () => {
    let asked = 0
    let untouched = 0
    const factory = composing(door((args: any) => { asked++; return notWhenOpen(args) }))
      .addActions({ other: { isAllowed: () => { untouched++; return true }, action: mark } })
    const { f } = make(factory)
    await f.actions.ping()
    await f.actions.setLocked()
    expect(asked).toBe(0)

    await f.actions.open()
    await f.actions.open()
    void f.actions.open.enabled
    expect(asked).toBe(1)

    await f.actions.mark() // MARKED appears: one change of the control states
    void f.actions.open.enabled
    void f.actions.open.enabled
    await f.actions.both() // MARKED stays: no change
    await f.actions.ping()
    void f.actions.open.enabled
    expect(asked).toBe(2)
    expect(untouched).toBe(0)
  })

  it('[G9] a held step undone, and a step refused at its commit: the tag is as before; its reader wakes at most once', async () => {
    // the held step: the awaited reaction fails, the step is undone
    const seen: boolean[] = []
    let atReaction = -1
    const held = make(door().addStepReaction({
      awaited: true,
      runOnInit: false,
      when: ({ controlStates }: any) => controlStates.includes('OPEN'),
      do: async () => { atReaction = seen.length; throw new Error('write failed') },
    }))
    held.f.container.autorun(() => { seen.push(held.f.actions.open.enabled) })
    const error = await failure(() => held.f.actions.setOpen())
    expect(error?.message).toBe('write failed')
    expect(held.f.model.isOpen).toBe(false)
    expect(held.f.actions.open.enabled).toBe(true)
    expect(seen[seen.length - 1]).toBe(true)
    expect(atReaction).toBeGreaterThanOrEqual(1)
    expect(seen.length - atReaction).toBeLessThanOrEqual(1) // the undo wakes the reader at most once

    // the refused commit: `vacate` leaves a required node empty
    const Item = model('ContractItem', { label: str })
    const Gate = model('ContractGate', { isOpen: bool, a: Item, b: Item })
    const gate: any = createContainer(Gate)
      .addAcceptor('setOpen', { mutator: (m: any) => { m.isOpen = true } })
      .addAcceptor('vacate', { mutator: (m: any) => { m.a = m.b } })
      .addControlState('OPEN', ({ data }: any) => data.isOpen)
      .addActions({
        open: { isAllowed: notWhenOpen, action: () => [] },
        openAndVacate: () => [{ type: 'setOpen' }, { type: 'vacate' }],
      })
      .create({ isOpen: false, a: { label: 'a' }, b: { label: 'b' } })
    const read: boolean[] = []
    gate.container.autorun(() => { read.push(gate.actions.open.enabled) })
    expect(await failure(() => gate.actions.openAndVacate())).toBeDefined()
    expect(gate.model.isOpen).toBe(false)
    expect(gate.actions.open.enabled).toBe(true)
    expect(read).toEqual([true])
  })

  it('[G10] the tag is false exactly when the call is discarded UNAUTHORIZED, at rest and at a turn', async () => {
    for (const isOpen of [false, true]) {
      const { f, journal } = make(door(), { isOpen })
      const tag = f.actions.open.enabled
      await f.actions.open()
      expect(tag).toBe(!isOpen)
      expect(last(journal).status === 'discarded' && last(journal).reason.code === 'UNAUTHORIZED').toBe(!tag)
    }
    const turn = make(door())
    await fromObserver(turn.f, () => [turn.f.actions.setOpen(), turn.f.actions.open()])
    expect(turn.f.actions.open.enabled).toBe(false)
    expect(last(turn.journal)).toMatchObject({ status: 'discarded', reason: { code: 'UNAUTHORIZED' } })
  })

  it('[G11] a transformation that copies enabled.open shows it at the end of the chain, not during a held step', async () => {
    const gate = deferred()
    const factory = door()
      .setRepresentation(({ enabled }: any) => ({ canOpen: enabled.open }))
      .addStepReaction({
        awaited: true,
        runOnInit: false,
        when: ({ controlStates }: any) => controlStates.includes('OPEN'),
        do: () => gate.promise,
      })
    const { f } = make(factory)
    expect(f.representation.canOpen).toBe(true)
    const done = f.actions.setOpen()
    await settle()
    expect(f.actions.open.enabled).toBe(false)
    expect(f.representation.canOpen).toBe(true)
    gate.resolve()
    await done
    expect(f.representation.canOpen).toBe(false)
  })

  it('[G12] a guard that throws: the call throws and makes no record; the read of the tag throws', async () => {
    const guard = ({ controlStates }: any): boolean => {
      if (controlStates.includes('OPEN')) throw new Error('guard boom')
      return true
    }
    const { f, journal } = make(door(guard))
    await f.actions.setOpen()
    const records = journal.length
    const error = await failure(() => f.actions.open())
    expect(error?.message).toBe('guard boom')
    expect(journal).toHaveLength(records)
    expect(counts(f)).toEqual([0, 0])
    expect(() => f.actions.open.enabled).toThrow('guard boom')
  })

  it('[G13] restore with an undeclared control state throws and changes nothing', () => {
    const { f } = make(door())
    const data = { isOpen: true, isLocked: false, marks: 9, opens: 9, pings: 9 }
    for (const controlStates of [['NOPE'], ['OPEN', 'NOPE']]) {
      expect(() => f.restore({ data, controlStates })).toThrow()
      expect(counts(f)).toEqual([0, 0])
      expect([...f.controlStates]).toEqual([])
      expect([f.stepId, f.epoch]).toEqual([0, 0])
    }
  })
})

describe('guards contract: what the second contradictor found', () => {
  it('[C5] forceOpen, unguarded, on the type of the guarded open: applied with OPEN, with no declaration; the three actions of the spec\'s example with a guard on one: the two others are applied', async () => {
    const { f } = make(door().addActions({ forceOpen: () => open() }), { isOpen: true })
    await f.actions.forceOpen()
    expect(counts(f)).toEqual([0, 1])

    const Player = model('ContractPlayer', { gold: num })
    const payTax = [{ type: 'payTax' }]
    const buy = [{ type: 'pay', payload: 10 }]
    const shop: any = createContainer(Player)
      .addAcceptor('payTax', { mutator: (m: any) => { m.gold -= 1 } })
      .addAcceptor('pay', { mutator: (m: any, amount: number) => { m.gold -= amount } })
      .addActions({
        buyTaxedLoose: { isAllowed: () => false, action: () => compose(payTax, buy) },
        buyTaxedAtomic: () => all(payTax, buy),
        buyAfterTax: () => compose(payTax, all(buy)),
      })
      .create({ gold: 100 })
    await shop.actions.buyTaxedLoose()
    expect(shop.model.gold).toBe(100)
    await shop.actions.buyTaxedAtomic()
    await shop.actions.buyAfterTax()
    expect(shop.model.gold).toBe(78)
  })

  it('[C17][C18] openNow: \'open\' beside the guarded open is applied with OPEN, called or handed; the guarded shortcut { isAllowed, mutation: \'open\' } is discarded UNAUTHORIZED when called and rejected as a part', async () => {
    const factory = door()
      .addActions({ openNow: 'open', openGuarded: { isAllowed: notWhenOpen, mutation: 'open' } })
      .addActions(({ actions }: any) => ({
        useNow: () => actions.openNow(),
        useGuarded: () => compose(actions.mark(), actions.openGuarded()),
      }))
    const { f, journal } = make(factory, { isOpen: true })
    await f.actions.openNow()
    expect(counts(f)).toEqual([0, 1])
    await f.actions.useNow()
    expect(counts(f)).toEqual([0, 2])
    await f.actions.openGuarded()
    expect(last(journal)).toMatchObject({ status: 'discarded', action: 'openGuarded', reason: { code: 'UNAUTHORIZED' } })
    await f.actions.useGuarded()
    expect(counts(f)).toEqual([1, 2])
    expect(refusals(last(journal))).toEqual([['open', 'UNAUTHORIZED']])
    expect(JSON.stringify(last(journal).rejected[0].reason)).toContain('openGuarded')

    const closed = make(factory)
    await closed.f.actions.openGuarded()
    expect(counts(closed.f)).toEqual([0, 1])
  })

  it('[G7] a guarded action of the function form composing actions.open(): applied when both are enabled; discarded when its own guard says no; open alone rejected when open is disabled', async () => {
    const factory = door().addActions(({ actions }: any) => ({
      combo: { isAllowed: notWhenLocked, action: () => compose(actions.mark(), actions.open()) },
    }))
    const enabled = make(factory)
    await enabled.f.actions.combo()
    expect(counts(enabled.f)).toEqual([1, 1])

    const locked = make(factory, { isLocked: true })
    await locked.f.actions.combo()
    expect(counts(locked.f)).toEqual([0, 0])
    expect(last(locked.journal)).toMatchObject({ status: 'discarded', action: 'combo', reason: { code: 'UNAUTHORIZED' } })

    const opened = make(factory, { isOpen: true })
    await opened.f.actions.combo()
    expect(counts(opened.f)).toEqual([1, 0])
    expect(refusals(last(opened.journal))).toEqual([['open', 'UNAUTHORIZED']])
  })

  it('[G5] a part made by the actions of another factory: UNREGISTERED_PART in the function form, the action\'s own in the record form; its guard is never asked', async () => {
    let asked = 0
    let foreign: any
    door(() => { asked++; return false }).addActions(({ actions }: any) => { foreign = actions; return {} })
    const factory = door()
      .addActions(({ actions }: any) => ({ strict: () => compose(actions.mark(), foreign.open()) }))
      .addActions({ loose: () => compose(mark(), foreign.open()) })
    const strict = make(factory, { isOpen: true })
    await strict.f.actions.strict()
    expect(counts(strict.f)).toEqual([1, 0])
    expect(refusals(last(strict.journal))).toEqual([['open', 'UNREGISTERED_PART']])
    const loose = make(factory, { isOpen: true })
    await loose.f.actions.loose()
    expect(counts(loose.f)).toEqual([1, 1])
    expect(asked).toBe(0)
  })

  it('[G5] a shared constant returned by the function of open: the part is a copy, the constant carries no mark', async () => {
    const SHARED = [{ type: 'open' }]
    let part: any
    const factory = door(notWhenOpen, () => SHARED)
      .addActions(({ actions }: any) => ({
        handed: () => { part = actions.open(); return part },
        raw: () => compose(SHARED),
      }))
    const { f, journal } = make(factory)
    await f.actions.handed()
    expect(counts(f)).toEqual([0, 1])
    expect(part).not.toBe(SHARED)
    expect(part[0]).not.toBe(SHARED[0])
    expect(Reflect.ownKeys(SHARED)).toEqual(['0', 'length'])
    expect(Reflect.ownKeys(SHARED[0])).toEqual(['type'])
    await f.actions.raw()
    expect(refusals(last(journal))).toEqual([['open', 'UNREGISTERED_PART']])
  })

  it('[G6][G4] both composing actions.open(), called before OPEN and presented after (queued, isAsync, called by a reaction): open rejected UNAUTHORIZED at its turn, mark applied', async () => {
    const factory = composing().addActions(({ actions }: any) => ({
      laterBoth: {
        isAsync: true,
        action: async (gate: Promise<void>) => { await gate; return compose(actions.mark(), actions.open()) },
      },
    }))
    const expectOnlyMark = ({ f, journal }: { f: any; journal: any[] }): void => {
      expect(counts(f)).toEqual([1, 0])
      expect(refusals(last(journal))).toEqual([['open', 'UNAUTHORIZED']])
    }

    const queued = make(factory)
    await fromObserver(queued.f, () => [queued.f.actions.setOpen(), queued.f.actions.both()])
    expectOnlyMark(queued)

    const asynchronous = make(factory)
    const gate = deferred()
    const done = asynchronous.f.actions.laterBoth(gate.promise)
    await asynchronous.f.actions.setOpen()
    gate.resolve()
    await done
    expectOnlyMark(asynchronous)

    const reacting = make(factory.addStepReaction(onAppears('OPEN', actions => actions.both())))
    await reacting.f.actions.setOpen()
    await settle()
    expectOnlyMark(reacting)
  })

  it('[G7] two calls joined by the reactions of one step, open itself and a function-form action holding a raw open(): the first accepted, the second UNREGISTERED_PART', async () => {
    const factory = door()
      .addActions(() => ({ sneaky: () => compose(open()) }))
      .addStepReaction({
        runOnInit: false,
        once: true,
        do: ({ actions }: any) => { actions.open(); actions.sneaky() },
      })
    const { f, journal } = make(factory)
    await f.actions.ping()
    await settle()
    expect(counts(f)).toEqual([0, 1])
    expect(journal).toHaveLength(2)
    expect(acceptedTypes(last(journal))).toEqual(['open'])
    expect(refusals(last(journal))).toEqual([['open', 'UNREGISTERED_PART']])
  })

  it('[G10] a guard that reads a closure: after the closure changed the tag and the call give the same answer, the old one, until the control states change', async () => {
    let allowed = true
    const { f, journal } = make(door(() => allowed))
    expect(f.actions.open.enabled).toBe(true)
    allowed = false
    expect(f.actions.open.enabled).toBe(true)
    await f.actions.open()
    expect(counts(f)).toEqual([0, 1])
    await f.actions.setLocked()
    expect(f.actions.open.enabled).toBe(false)
    await f.actions.open()
    expect(counts(f)).toEqual([0, 1])
    expect(last(journal)).toMatchObject({ status: 'discarded', reason: { code: 'UNAUTHORIZED' } })
  })

  it('[G12] a guard that throws when a part is read, alone and in the joined step of reactions: the promise of that call rejects, nothing of it is examined, and every promise settles', async () => {
    const guard = ({ controlStates }: any): boolean => {
      if (controlStates.includes('LOCKED')) throw new Error('guard boom')
      return true
    }
    const alone = make(composing(door(guard)), { isLocked: true })
    const promise = alone.f.actions.both()
    expect(promise).toBeInstanceOf(Promise)
    expect((await failure(() => promise))?.message).toBe('guard boom')
    expect(counts(alone.f)).toEqual([0, 0])
    expect(alone.journal).toHaveLength(0)
    await alone.f.actions.mark() // the instance goes on
    expect(alone.f.model.marks).toBe(1)

    const made: Array<Promise<void>> = []
    const joined = make(composing(door(guard)).addStepReaction(onAppears('LOCKED', actions => {
      made.push(actions.both(), actions.ping())
    })))
    const error = await failure(() => joined.f.actions.setLocked())
    expect(error?.message).toBe('guard boom')
    expect(made).toHaveLength(2)
    let settled = 0
    for (const p of made) p.then(() => { settled++ }, () => { settled++ })
    await settle()
    expect(settled).toBe(2)
    expect(counts(joined.f)).toEqual([0, 0])
  })

  it('[G8][G11] an observer of the representation container is not told by the live tag; it is told by the copy of the transformation, once per chain', async () => {
    const factory = door()
      .setRepresentation(({ enabled }: any) => ({ canOpen: enabled.open }))
      .addStepReaction(onAppears('OPEN', actions => actions.ping()))
    const { f } = make(factory)
    let live = 0
    let copy = 0
    f.representationContainer.autorun(() => { live++; void f.actions.open.enabled })
    f.representationContainer.autorun(() => { copy++; void f.representation.canOpen })
    await f.actions.setOpen()
    await settle()
    expect(f.model.pings).toBe(1)
    expect(f.representation.canOpen).toBe(false)
    expect(live).toBe(1)
    expect(copy).toBe(2)
  })

  it('[C7] two calls of open by the reactions of one step are both applied in one record; a part composed twice too; with a condition on the acceptor the second is rejected', async () => {
    const twiceByReaction = (factory: any): any => factory.addStepReaction({
      runOnInit: false,
      once: true,
      do: ({ actions }: any) => { actions.open(); actions.open() },
    })
    const called = make(twiceByReaction(door()))
    await called.f.actions.ping()
    await settle()
    expect(called.journal).toHaveLength(2)
    expect(acceptedTypes(last(called.journal))).toEqual(['open', 'open'])

    const twiceComposed = (factory: any): any => factory.addActions(({ actions }: any) => ({
      twice: () => compose(actions.open(), actions.open()),
    }))
    const composed = make(twiceComposed(door()))
    await composed.f.actions.twice()
    expect(composed.journal).toHaveLength(1)
    expect(acceptedTypes(last(composed.journal))).toEqual(['open', 'open'])

    const once = {
      condition: (m: any) => !m.isOpen || refuse('ALREADY_OPEN'),
      mutator: (m: any) => { m.opens++; m.isOpen = true },
    }
    const guarded = make(twiceByReaction(acceptors(once).addActions(basics())))
    await guarded.f.actions.ping()
    await settle()
    expect(acceptedTypes(last(guarded.journal))).toEqual(['open'])
    expect(refusals(last(guarded.journal))).toEqual([['open', 'ALREADY_OPEN']])
  })

  it('[G9] a guard that calls an action: TRANSACTION_IN_COMPUTED, at the read of the tag and at the call', async () => {
    let f: any
    f = make(door(() => { f.actions.ping(); return true })).f
    expect(() => f.actions.open.enabled).toThrow(expect.objectContaining({ code: 'TRANSACTION_IN_COMPUTED' }))
    const error = await failure(() => f.actions.open())
    expect(error?.code).toBe('TRANSACTION_IN_COMPUTED')
    expect(f.model.pings).toBe(0)
    expect(counts(f)).toEqual([0, 0])
  })
})
