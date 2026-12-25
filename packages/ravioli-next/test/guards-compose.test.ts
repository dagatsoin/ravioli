/**
 * Daniel's rule (2026-12-25): « Aucune action ne doit bypasser les gardes. Passer par actions.x() ou x() ne doit pas être
 * différent ». An action declared `{ isAllowed, action: open }` is guarded by `actions.open()`; it has to be guarded as well
 * when another action composes it.
 *
 * GUARDS-CONTRACT.md, G5: an action composes the registered actions Ravioli hands it, `addActions(({ actions }) => ...)`. The
 * cases that composed the raw `open()` by hand in a record-form action now compose the handed `actions.open()`, with the same
 * expectations: the raw form in the record form is the composing action's own change (C6), pinned by test 8 of
 * guards-contract.test.ts.
 *
 * Only the effect on the model is asserted (no reason code, no outcome status, no journal). Each composing case has a twin
 * through the bound `f.actions`, which shows that the scenario itself is right.
 *
 * In a twin, `f.actions.open()` is a call of its own (S5b): what it returns, a promise, is left in the list as an item that is
 * refused on its own (the list keeps partial acceptance), so `mark` beside it is applied.
 */
import { all, bool, compose, createContainer, model, num } from './step-rig'
import { deferred, settle } from './queue-rig'

const Door = model('GuardedDoor', { isOpen: bool, marks: num, opens: num, pings: num })

// the raw functions: each returns its proposal
const mark = (): any[] => [{ type: 'mark' }]
const open = (): any[] => [{ type: 'open' }]

const notWhenOpen = ({ controlStates }: any): boolean => !controlStates.includes('OPEN')

/** An instance; `isOpen: true` puts the control state OPEN, where `open` is not allowed. */
function door(isOpen: boolean, reaction?: any): any {
  let f: any
  /** an asynchronous action that waits for `gate`, then proposes what `make` returns */
  const later = (make: () => any) => ({ isAsync: true, action: async (gate: Promise<void>) => { await gate; return make() } })
  let factory: any = createContainer(Door)
    .addAcceptor('mark', { mutator: (m: any) => { m.marks++ } })
    .addAcceptor('open', { mutator: (m: any) => { m.opens++ } })
    .addAcceptor('setOpen', { mutator: (m: any) => { m.isOpen = true } })
    .addAcceptor('ping', { mutator: (m: any) => { m.pings++ } })
    .addControlState('OPEN', ({ data }: any) => data.isOpen)
    .addActions({
      mark,
      setOpen: () => [{ type: 'setOpen' }],
      ping: () => [{ type: 'ping' }],
      open: { isAllowed: notWhenOpen, action: open },
      parActions: () => compose(mark(), f.actions.open()),
      nestedComposeActions: () => compose(mark(), compose(f.actions.open())),
      nestedListActions: () => compose(mark(), [f.actions.open()]),
      laterActions: later(() => compose(mark(), f.actions.open())),
      laterOpen: { isAsync: true, isAllowed: notWhenOpen, action: async (gate: Promise<void>) => { await gate; return open() } },
    })
    .addActions(({ actions }: any) => ({
      parFonctions: () => compose(actions.mark(), actions.open()),
      nestedCompose: () => compose(actions.mark(), compose(actions.open())),
      nestedList: () => compose(actions.mark(), [actions.open()]),
      atomic: () => all(actions.mark(), actions.open()),
      laterFonctions: later(() => compose(actions.mark(), actions.open())),
    }))
  if (reaction !== undefined) factory = factory.addStepReaction(reaction)
  f = factory.create({ isOpen, marks: 0, opens: 0, pings: 0 })
  return f
}

const applied = (f: any): { marks: number; opens: number } => ({ marks: f.model.marks, opens: f.model.opens })
const ONLY_MARK = { marks: 1, opens: 0 }
const NOTHING = { marks: 0, opens: 0 }
const BOTH = { marks: 1, opens: 1 }

describe('guards: baseline, through actions', () => {
  it('Daniel 2026-12-25 guard rule: actions.open() with OPEN is not applied', async () => {
    const f = door(true)
    await f.actions.open()
    expect(applied(f)).toEqual(NOTHING)
  })

  it('Daniel 2026-12-25 guard rule: compose(mark(), actions.open()) with OPEN applies mark, not open', async () => {
    const f = door(true)
    await f.actions.parActions()
    expect(applied(f)).toEqual(ONLY_MARK)
  })
})

describe('guards: a composed handed action', () => {
  it('Daniel 2026-12-25 guard rule: compose(mark(), open()) with OPEN applies mark, not open', async () => {
    const f = door(true)
    await f.actions.parFonctions()
    expect(applied(f)).toEqual(ONLY_MARK)
  })

  it('Daniel 2026-12-25 guard rule: compose(mark(), compose(open())) with OPEN applies mark, not open', async () => {
    const f = door(true)
    await f.actions.nestedCompose()
    expect(applied(f)).toEqual(ONLY_MARK)
  })

  it('Daniel 2026-12-25 guard rule: twin, compose(mark(), compose(actions.open()))', async () => {
    const f = door(true)
    await f.actions.nestedComposeActions()
    expect(applied(f)).toEqual(ONLY_MARK)
  })

  it('Daniel 2026-12-25 guard rule: compose(mark(), [open()]) with OPEN applies mark, not open', async () => {
    const f = door(true)
    await f.actions.nestedList()
    expect(applied(f)).toEqual(ONLY_MARK)
  })

  it('Daniel 2026-12-25 guard rule: twin, compose(mark(), [actions.open()])', async () => {
    const f = door(true)
    await f.actions.nestedListActions()
    expect(applied(f)).toEqual(ONLY_MARK)
  })

  // A disabled part inside an atomic group undoes the whole group (C3).
  // No twin through f.actions: `f.actions.open()` returns a promise, not a part of the group.
  it('Daniel 2026-12-25 guard rule: all(mark(), open()) with OPEN applies neither', async () => {
    const f = door(true)
    await f.actions.atomic()
    expect(applied(f)).toEqual(NOTHING)
  })
})

describe('guards: proposed by a step reaction, after the step that sets OPEN', () => {
  const onOpen = (call: (actions: any) => unknown): any => ({
    runOnInit: false,
    when: ({ controlStates, previousControlStates }: any) =>
      controlStates.includes('OPEN') && !previousControlStates.includes('OPEN'),
    do: ({ actions }: any) => { call(actions) },
  })

  async function run(call: (actions: any) => unknown): Promise<any> {
    const f = door(false, onOpen(call))
    await f.actions.setOpen()
    expect(f.model.isOpen).toBe(true)
    return f
  }

  it('Daniel 2026-12-25 guard rule: a reaction calling an action that composes open() applies mark, not open', async () => {
    const f = await run(actions => actions.parFonctions())
    expect(applied(f)).toEqual(ONLY_MARK)
  })

  it('Daniel 2026-12-25 guard rule: twin, the reaction calls an action that composes actions.open()', async () => {
    const f = await run(actions => actions.parActions())
    expect(applied(f)).toEqual(ONLY_MARK)
  })

  it('Daniel 2026-12-25 guard rule: baseline, the reaction calls actions.open()', async () => {
    const f = await run(actions => actions.open())
    expect(applied(f)).toEqual(NOTHING)
  })
})

describe('guards: an isAsync action, OPEN set before its promise resolves', () => {
  async function run(name: string): Promise<any> {
    const f = door(false)
    const gate = deferred()
    const done = f.actions[name](gate.promise)
    await f.actions.setOpen()
    gate.resolve()
    await done
    await settle()
    return f
  }

  it('Daniel 2026-12-25 guard rule: it composes open(): at its turn mark is applied, open is not', async () => {
    expect(applied(await run('laterFonctions'))).toEqual(ONLY_MARK)
  })

  it('Daniel 2026-12-25 guard rule: twin, it composes actions.open() after its await', async () => {
    expect(applied(await run('laterActions'))).toEqual(ONLY_MARK)
  })

  it('Daniel 2026-12-25 guard rule: baseline, the guarded isAsync action itself is asked again at its turn (S2)', async () => {
    expect(applied(await run('laterOpen'))).toEqual(NOTHING)
  })
})

describe('guards: a call queued behind a step in progress', () => {
  /**
   * An observer of `pings` calls `setOpen`, then `name`: both wait (S7). `name` is called while OPEN is absent and has its
   * turn after the step that sets it.
   */
  async function calledBefore(name: string): Promise<any> {
    const f = door(false)
    const calls: Promise<void>[] = []
    let openAtCall: boolean | undefined
    f.container.autorun(() => {
      // once: a call that throws must not run the observer's calls again
      if (f.model.pings === 1 && openAtCall === undefined) {
        openAtCall = f.controlStates.includes('OPEN')
        calls.push(f.actions.setOpen())
        calls.push(f.actions[name]())
      }
    })
    await f.actions.ping()
    await Promise.all(calls)
    expect(openAtCall).toBe(false)
    expect(calls).toHaveLength(2)
    expect(f.model.isOpen).toBe(true)
    return f
  }

  /** An observer woken by the step that sets OPEN calls `name`, which waits for the end of that chain (S7). */
  async function calledDuring(name: string): Promise<any> {
    const f = door(false)
    const calls: Promise<void>[] = []
    let called = false
    f.container.autorun(() => {
      if (f.model.isOpen && !called) { called = true; calls.push(f.actions[name]()) }
    })
    await f.actions.setOpen()
    await Promise.all(calls)
    expect(calls).toHaveLength(1)
    return f
  }

  it('Daniel 2026-12-25 guard rule: called before OPEN, composing open(): at its turn mark is applied, open is not', async () => {
    expect(applied(await calledBefore('parFonctions'))).toEqual(ONLY_MARK)
  })

  it('Daniel 2026-12-25 guard rule: baseline, actions.open() called before OPEN is not applied at its turn', async () => {
    expect(applied(await calledBefore('open'))).toEqual(NOTHING)
  })

  it('Daniel 2026-12-25 guard rule: called while the step that sets OPEN wakes, composing open(): mark, not open', async () => {
    expect(applied(await calledDuring('parFonctions'))).toEqual(ONLY_MARK)
  })

  it('Daniel 2026-12-25 guard rule: baseline, actions.open() called while the step that sets OPEN wakes', async () => {
    expect(applied(await calledDuring('open'))).toEqual(NOTHING)
  })
})

describe('guards: control, with OPEN absent nothing is held back', () => {
  it.each(['parFonctions', 'nestedCompose', 'nestedList', 'atomic'])(
    'Daniel 2026-12-25 guard rule: %s applies mark and open', async name => {
      const f = door(false)
      await f.actions[name]()
      expect(applied(f)).toEqual(BOTH)
    })
})
