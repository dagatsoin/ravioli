/**
 * R4, the undo of a step whose awaited reaction failed (parity row 57), with the parts of rows 54, 35 and 44 that R3 left to it:
 * `once` given back (54), a cancelable action stale after an undo (35), the codes PRECEDING_STEP_UNDONE and STEP_NOT_UNDONE (44).
 * Oracle: 1.9 `stepUndo.spec.ts` (53 tests; the ones whose subject exists in 2.0 are ported, the others are listed at the end),
 * `stepReactionFailure.spec.ts`.
 *
 * DECISIONS OF DANIEL (override 1.9), spec/RAVIOLI-NEXT.md "Next-action predicate (NAP)" and plan D1 (2026-12-19, validated
 * 2026-12-20, functional question 10):
 *  - [D1] the batch of a step is held until its awaited reactions end; if one fails, the step is undone entirely. At step 90, when
 *    the awaited save of the next step fails, the model is as at step 90 and the instance stays at step 90; the next accepted step
 *    is 91. No number is skipped, and none is published for the undone step: its batch never left, and no subscriber, replica or
 *    journal line names it as a step. (1.9: the step id also went back; the batch of 1.9 had no subscriber.)
 *  - [D1, plan] the number is GIVEN BACK (not a compensating step and batch: a replica never sees a gap).
 * What stays as 1.9: the model, the control states (not recomputed), `once` back, what waited behind is refused
 * PRECEDING_STEP_UNDONE, all or nothing (STEP_NOT_UNDONE), what the reactions of the step did stays done.
 * What differs from 1.9: REACTION_THREW is not a code of 2.0 (S17); `lastAttempt.undone` is a record of the journal (below).
 *
 * [OPEN] points (the contract says "the form of that outcome belongs to the contract of awaited reactions, to write"); each is
 * tagged [OPEN] in the title of its test, with the most literal reading:
 *  - O1 the record of the undone step is `lastProposal` and a line of the journal, with its `seq`, a `status` that is not
 *    `stepped` (the journal never names it as a step), and the mutations it accepted still told in `accepted`;
 *  - O2 the record of a proposal that waited behind it: `status: 'discarded'`, `action`, `reason.code === 'PRECEDING_STEP_UNDONE'`
 *    and `reason.meta.stepId` the number the undone step had taken (1.9: `stepId`, the number of the undone step);
 *  - O3 the error of the awaited reaction is told as a reaction that throws (S15): to `onError` when given, else it rejects the
 *    promise of the call that started the chain; the promises of the calls the reactions made resolve (question 7);
 *  - O4 the model observers saw the held step (D1 b: observers having already seen the step), and are woken once more for the whole
 *    return;
 *  - O5 STEP_NOT_UNDONE is told as an error (onError) whose `code` is that of the table; the step stands whole.
 *
 * CRAFTER ENTRIES NEEDED (listed in the rig head): journal of a committed root transaction kept on demand and a function that
 * undoes a kept step; the batch of a held step withheld from subscribers and its number given back.
 */
import { idOf, isAlive } from '@warfog/crafter'
import {
  accepted, Adventurer, build, createContainer, crafterContainer, persist, rejected, ReasonCode, settle, start, stateOf, subscriber, Write,
  deferred,
} from './awaited-rig'

beforeEach(() => {
  jest.spyOn(console, 'info').mockImplementation(() => undefined)
  jest.spyOn(console, 'error').mockImplementation(() => undefined)
  jest.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(() => { jest.restoreAllMocks() })

const down = new Error('the database is down')

describe('[row 57][D1] a step whose write fails is undone', () => {
  it('[row 57] the model comes back as it was before the step, and what was written before stays', async () => {
    const writes: Write[] = []
    const { f } = start(writes, {}, { onError: () => undefined })
    void f.actions.addItem('sword')
    writes[0].done()
    await settle()
    void f.actions.addItem('shield')
    await settle()
    expect(stateOf(f).inventory).toEqual(['sword', 'shield'])
    writes[1].fail(down)
    await settle()
    expect(stateOf(f)).toEqual({ hp: 10, inventory: ['sword'] })
  })

  it('[row 57][D1] the step number is given back, and the next accepted step takes it (step 90 stays 90, the next is 91)', async () => {
    const writes: Write[] = []
    const { f } = start(writes, {}, { onError: () => undefined })
    void f.actions.setHP(5)
    writes[0].done()
    await settle()
    void f.actions.setHP(3)
    await settle()
    expect(f.stepId).toBe(2)
    writes[1].fail(down)
    await settle()
    expect(f.stepId).toBe(1)
    void f.actions.setHP(7)
    writes[2].done()
    await settle()
    expect(f.stepId).toBe(2) // no number skipped
    expect(f.lastProposal.step).toBe(2)
    expect(f.model.hp).toBe(7)
  })

  it('[row 57] the control states come back as they were, not computed again from the model (JUST_DIED depends on the past)', async () => {
    const writes: Write[] = []
    const { f } = start(writes, {}, { onError: () => undefined })
    void f.actions.setHP(0)
    writes[0].done()
    await settle()
    expect([...f.controlStates].sort()).toEqual(['IS_DEAD', 'JUST_DIED'])
    void f.actions.addItem('shroud')
    await settle()
    expect([...f.controlStates].sort()).toEqual(['IS_DEAD']) // dead, but not freshly dead any more
    writes[1].fail(down)
    await settle()
    expect([...f.controlStates].sort()).toEqual(['IS_DEAD', 'JUST_DIED']) // computed again from the model it would be IS_DEAD only
  })

  it('[row 57][O1][OPEN] the outcome of the undone step is published with its `seq`, not as a step: the record keeps what was accepted', async () => {
    const writes: Write[] = []
    const { f, journal } = start(writes, {}, { onError: () => undefined })
    void f.actions.setHP(5)
    await settle()
    writes[0].fail(down)
    await settle()
    expect(f.lastProposal.seq).toBe(1)
    expect(f.lastProposal.status).not.toBe('stepped')
    expect(f.lastProposal.accepted.map((a: any) => a.mutation)).toEqual([{ type: 'setHP', payload: 5 }])
    expect(journal.filter((o: any) => o.status === 'stepped')).toHaveLength(0) // no journal line names it as a step
    expect(journal.some((o: any) => o.seq === 1)).toBe(true) // its outcome is in the journal, with its number
  })

  it('[row 57][O1][OPEN] a step that succeeded after an undone one has the next `seq`, and `seq` still has no gap', async () => {
    const writes: Write[] = []
    const { f, journal } = start(writes, {}, { onError: () => undefined })
    void f.actions.setHP(5)
    await settle()
    writes[0].fail(down)
    await settle()
    void f.actions.setHP(7)
    await settle()
    writes[1].done()
    await settle()
    expect(journal.map((o: any) => o.seq)).toEqual([1, 2])
    expect(journal[1].status).toBe('stepped')
    expect(journal[1].step).toBe(1)
  })

  it('[row 57][D1] no batch is published for the undone step, and the batch number is given back: a replica sees no gap', async () => {
    const writes: Write[] = []
    const { f } = start(writes, {}, { onError: () => undefined })
    const replica = crafterContainer(Adventurer, { hydration: f.container.getHydration() })
    const errors: unknown[] = []
    const sub = { ids: [] as number[] }
    f.container.subscribe((b: any) => {
      sub.ids.push(b.id)
      try { replica.applyBatch(b) } catch (e) { errors.push(e) }
    })
    void f.actions.setHP(5)
    await settle()
    writes[0].done()
    await settle()
    void f.actions.addItem('sword')
    await settle()
    writes[1].fail(down) // undone: its batch never left
    await settle()
    expect(f.container.batchId).toBe(1)
    void f.actions.addItem('shield')
    await settle()
    writes[2].done()
    await settle()
    expect(sub.ids).toEqual([1, 2]) // 2 is the shield, the number of the undone step reused: no BATCH_GAP
    expect(errors).toEqual([])
    expect(replica.getSnapshot()).toEqual(f.container.getSnapshot())
    expect(replica.getSnapshot()).toEqual({ hp: 5, inventory: ['shield'] })
  })

  it('[row 57][O4][OPEN] the observers of the model saw the held step (D1 b), and are woken once more for the whole return', async () => {
    const writes: Write[] = []
    const { f } = start(writes, {}, { onError: () => undefined })
    const seen: number[] = []
    const stop = f.container.autorun(() => { seen.push(f.model.hp) })
    void f.actions.setHP(0)
    await settle()
    writes[0].fail(down)
    await settle()
    expect(seen).toEqual([10, 0, 10]) // creation, the step, the return in one wake
    stop()
  })

  it('[row 57] the instance is ready for the next action, which is presented against the state it has now', async () => {
    const writes: Write[] = []
    const { f } = start(writes, {}, { onError: () => undefined })
    void f.actions.setHP(5)
    await settle()
    writes[0].fail(down)
    await settle()
    void f.actions.setHP(7)
    await settle()
    writes[1].done()
    await settle()
    expect(f.stepId).toBe(1)
    expect(f.model.hp).toBe(7)
  })

  it('[row 57][O3][OPEN] the error is told once, as a reaction that throws: to onError when given', async () => {
    const writes: Write[] = []
    const errors: unknown[] = []
    const { f } = start(writes, {}, { onError: (e: unknown) => { errors.push(e) } })
    const p = f.actions.setHP(5)
    await settle()
    writes[0].fail(down)
    await expect(p).resolves.toBeUndefined()
    expect(errors).toEqual([down]) // the same object, once
  })

  it('[row 57][O3][OPEN] without onError, it rejects the promise of the call that started the chain', async () => {
    const writes: Write[] = []
    const { f } = start(writes)
    const p = f.actions.setHP(5)
    await settle()
    writes[0].fail(down)
    expect(await rejected(p)).toBe(down)
    expect(f.stepId).toBe(0) // undone all the same
  })

  it('[row 57] an awaited reaction that throws before it waits takes its step back as well', async () => {
    const errors: unknown[] = []
    const boom = new Error('no connection to wait on')
    const { f } = build(
      createContainer(Adventurer)
        .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
        .addActions({ setHP: (hp: number) => [{ type: 'setHP', payload: hp }] })
        .addStepReaction({ awaited: true, runOnInit: false, do: () => { throw boom } }),
      { hp: 10, inventory: [] },
      { onError: (e: unknown) => { errors.push(e) } },
    )
    await f.actions.setHP(5)
    expect(f.model.hp).toBe(10)
    expect(f.stepId).toBe(0)
    expect(errors).toEqual([boom])
  })

  it('[row 57] a reaction that is not awaited and fails does not undo the step: its consequences did not happen, the step stands', async () => {
    const errors: unknown[] = []
    const { f } = build(
      createContainer(Adventurer)
        .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
        .addActions({ setHP: (hp: number) => [{ type: 'setHP', payload: hp }] })
        .addStepReaction({ runOnInit: false, do: () => { throw down } }),
      { hp: 10, inventory: [] },
      { onError: (e: unknown) => { errors.push(e) } },
    )
    await f.actions.setHP(5)
    expect(f.model.hp).toBe(5)
    expect(f.stepId).toBe(1)
    expect(errors).toEqual([down])
  })

  it('[row 57][D1] the snapshot after the return is the snapshot before the step, and the root is the same live node with the same id', async () => {
    const writes: Write[] = []
    const { f } = start(writes, {}, { onError: () => undefined })
    void f.actions.addItem('sword')
    writes[0].done()
    await settle()
    const before = f.container.getSnapshot()
    void f.actions.setHP(1)
    void f.actions.addItem('shield')
    await settle()
    writes[1].fail(down) // the shield waited and is refused; the step of hp is undone
    await settle()
    expect(f.container.getSnapshot()).toEqual(before)
    expect(isAlive(f.model)).toBe(true)
    expect(idOf(f.model)).toBe(idOf(f.container.root))
  })
})

describe('[row 57][O2] the proposals that waited behind the undone step', () => {
  it('[row 57][O2][OPEN] are refused PRECEDING_STEP_UNDONE: they were meant for a state which is gone; no step, no write', async () => {
    const writes: Write[] = []
    const { f, journal } = start(writes, {}, { onError: () => undefined })
    void f.actions.setHP(5)
    void f.actions.addItem('sword')
    void f.actions.addItem('shield')
    await settle()
    writes[0].fail(down)
    await settle()
    expect(ReasonCode.precedingStepUndone).toBe('PRECEDING_STEP_UNDONE')
    expect(f.stepId).toBe(0)
    expect(stateOf(f)).toEqual({ hp: 10, inventory: [] })
    expect(writes).toHaveLength(1)
    const refused = journal.filter((o: any) => o.status === 'discarded')
    expect(refused.map((o: any) => [o.seq, o.action, o.reason.code])).toEqual([
      [2, 'addItem', 'PRECEDING_STEP_UNDONE'],
      [3, 'addItem', 'PRECEDING_STEP_UNDONE'],
    ])
    expect(refused[0].reason.meta.stepId).toBe(1) // the number the undone step had taken
    expect(f.lastProposal).toBe(refused[1])
  })

  it('[row 57] each is reported after the step they waited behind, in the order of the calls', async () => {
    const writes: Write[] = []
    const { f, journal } = start(writes, {}, { onError: () => undefined })
    void f.actions.setHP(5)
    void f.actions.addItem('sword')
    void f.actions.addItem('shield')
    await settle()
    writes[0].fail(down)
    await settle()
    expect(journal.map((o: any) => o.seq)).toEqual([1, 2, 3])
    expect(journal.map((o: any) => o.status === 'discarded')).toEqual([false, true, true])
    expect(f.lastProposal.seq).toBe(3)
  })

  it('[row 57][O3] the promises of the refused calls resolve (nothing is thrown at them)', async () => {
    const writes: Write[] = []
    const { f } = start(writes, {}, { onError: () => undefined })
    void f.actions.setHP(5)
    const a = f.actions.addItem('sword')
    const b = f.actions.addItem('shield')
    await settle()
    writes[0].fail(down)
    await expect(Promise.all([a, b])).resolves.toEqual([undefined, undefined])
  })

  it('[row 57] an action that arrives after the return is presented as any other: it is not taken with them', async () => {
    const writes: Write[] = []
    const { f } = start(writes, {}, { onError: () => undefined })
    void f.actions.setHP(5)
    void f.actions.addItem('sword')
    await settle()
    writes[0].fail(down)
    await settle()
    void f.actions.addItem('shield')
    await settle()
    writes[1].done()
    await settle()
    expect(stateOf(f)).toEqual({ hp: 10, inventory: ['shield'] })
    expect(f.stepId).toBe(1)
  })

  it('[row 57][S8] what an observer asks for when it sees the model come back is not refused: it was asked by who saw the state it is meant for', async () => {
    const writes: Write[] = []
    const { f } = start(writes, {}, { onError: () => undefined })
    let last = f.stepId
    let asked = false
    const stop = f.container.autorun(() => {
      const s = f.stepId
      if (s < last && !asked) { asked = true; void f.actions.addItem('bandage') }
      last = s
    })
    void f.actions.setHP(5)
    void f.actions.addItem('sword')
    await settle()
    writes[0].fail(down)
    await settle()
    writes[1].done() // the bandage
    await settle()
    expect(asked).toBe(true)
    expect(stateOf(f)).toEqual({ hp: 10, inventory: ['bandage'] }) // the sword waited behind the undone step: refused
    expect(f.stepId).toBe(1)
    stop()
  })

  it('[row 57][O2][OPEN] a call a reaction makes later (a timer) waits behind the held step like any call, and has its fate told the same way', async () => {
    const writes: Write[] = []
    const priest = deferred()
    const { f, journal } = start(writes, {
      before: [{
        runOnInit: false,
        when: accepted('setHP'),
        do: ({ actions }: any) => { void priest.promise.then(() => actions.addItem('blessing')) },
      }],
    }, { onError: () => undefined })
    void f.actions.setHP(5)
    await settle()
    writes[0].done()
    await settle()
    void f.actions.addItem('sword') // held, its write runs
    await settle()
    priest.resolve() // the reaction of the first step proposes during the write of the second
    await settle()
    writes[1].fail(down)
    await settle()
    expect(journal[journal.length - 1]).toMatchObject({ status: 'discarded', action: 'addItem' })
    expect(journal[journal.length - 1].reason.code).toBe('PRECEDING_STEP_UNDONE')
    expect(stateOf(f)).toEqual({ hp: 5, inventory: [] })
  })
})

describe('[row 35][row 36][D1] a cancelable action called before a step that is taken back is stale', () => {
  function drinker(writes: Write[]) {
    const gate = deferred()
    const f: any = build(
      createContainer(Adventurer)
        .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
        .addActions({
          setHP: (hp: number) => [{ type: 'setHP', payload: hp }],
          drink: {
            isAsync: true,
            isCancelable: true,
            action: async (hp: number) => { await gate.promise; return [{ type: 'setHP', payload: hp }] },
          },
        })
        .addStepReaction(persist(writes)),
      { hp: 10, inventory: [] },
      { onError: () => undefined },
    )
    return { ...f, gate }
  }

  it('[row 35][row 44][D1] dropped STALE_PROPOSAL: the step number is the same as at its call, but a step happened and was undone', async () => {
    const writes: Write[] = []
    const { f, gate, journal } = drinker(writes)
    const pending = f.actions.drink(15) // tagged with the step 0
    void f.actions.setHP(5)
    await settle()
    writes[0].fail(down)
    await settle()
    expect(f.stepId).toBe(0) // back at the step the potion was drunk at
    gate.resolve()
    await pending
    const dropped = journal[journal.length - 1]
    expect(dropped).toMatchObject({ status: 'discarded', action: 'drink' })
    expect(dropped.reason.code).toBe('STALE_PROPOSAL')
    expect(dropped.reason.meta).toEqual({ proposalStepId: 0 })
    expect(f.model.hp).toBe(10)
  })

  it('[row 35] a cancelable action called after the undo is not stale: nothing happened since its call', async () => {
    const writes: Write[] = []
    const { f, gate } = drinker(writes)
    void f.actions.setHP(5)
    await settle()
    writes[0].fail(down)
    await settle()
    const pending = f.actions.drink(15) // called after the undo: nothing happened since
    gate.resolve()
    await pending
    await settle()
    expect(f.model.hp).toBe(15)
    expect(f.stepId).toBe(1)
    writes[1].done()
    await settle()
  })

  it.todo('[row 35] a cancelable action called before a `restore` or a `reset` is stale - lot R5')
})

describe('[row 54][row 57] what the reactions of an undone step did', () => {
  it('[row 57] what they proposed for it is not presented: it was the consequence of a step which did not happen', async () => {
    const writes: Write[] = []
    const { f } = start(writes, {
      before: [{ debugName: 'loot', runOnInit: false, when: accepted('setHP'), do: ({ actions }: any) => actions.addItem('potion') }],
    }, { onError: () => undefined })
    void f.actions.setHP(5)
    await settle()
    writes[0].fail(down)
    await settle()
    expect(stateOf(f)).toEqual({ hp: 10, inventory: [] })
    expect(f.stepId).toBe(0)
    expect(writes).toHaveLength(1) // the potion was never a step, so never written
  })

  it('[row 57] what they did stays done: only the model comes back', async () => {
    const writes: Write[] = []
    const letters: number[] = []
    const { f } = start(writes, { before: [{ debugName: 'write home', runOnInit: false, do: ({ data }: any) => { letters.push(data.hp) } }] }, { onError: () => undefined })
    void f.actions.setHP(5)
    await settle()
    writes[0].fail(down)
    await settle()
    expect(letters).toEqual([5]) // the letter left with the hp of a step which was then taken back
  })

  it('[row 54] a `once` reaction that ran in the undone step is given its run back, and runs once more', async () => {
    const writes: Write[] = []
    const welcomes: number[] = []
    const farewells: number[] = []
    const { f } = start(writes, {
      before: [
        { runOnInit: false, once: true, do: ({ data }: any) => { welcomes.push(data.hp) } },
        { runOnInit: false, once: true, do: ({ data }: any) => { farewells.push(data.hp) } },
      ],
    }, { onError: () => undefined })
    void f.actions.setHP(5)
    await settle()
    writes[0].fail(down)
    await settle()
    void f.actions.setHP(7)
    await settle()
    writes[1].done()
    await settle()
    void f.actions.setHP(8)
    await settle()
    // the step they ran in did not happen: each is owed the run it promises, and each one once
    expect(welcomes).toEqual([5, 7])
    expect(farewells).toEqual([5, 7])
  })

  it('[row 54] they come back in the order they had', async () => {
    const writes: Write[] = []
    const runs: string[] = []
    const { f } = start(writes, {
      before: [
        { runOnInit: false, once: true, do: () => { runs.push('draw the sword') } },
        { runOnInit: false, once: true, do: () => { runs.push('raise the shield') } },
      ],
    }, { onError: () => undefined })
    void f.actions.setHP(5)
    await settle()
    writes[0].fail(down)
    await settle()
    void f.actions.setHP(6)
    await settle()
    expect(runs).toEqual(['draw the sword', 'raise the shield', 'draw the sword', 'raise the shield'])
  })

  it('[row 54] a `once` reaction declared after the awaited one never ran in the failed step: it runs, once, at the next step', async () => {
    const writes: Write[] = []
    const runs: number[] = []
    const { f } = start(writes, { after: [{ runOnInit: false, once: true, do: ({ data }: any) => { runs.push(data.hp) } }] }, { onError: () => undefined })
    void f.actions.setHP(5)
    await settle()
    writes[0].fail(down)
    await settle()
    expect(runs).toEqual([])
    void f.actions.setHP(7)
    await settle()
    writes[1].done()
    await settle()
    void f.actions.setHP(8)
    await settle()
    writes[2].done()
    await settle()
    expect(runs).toEqual([7])
  })
})

describe('[row 57][S10] a step started by a reaction, and a step started at creation', () => {
  const looter = (writes: Write[], options: any) =>
    start(writes, {
      after: [{ debugName: 'loot', runOnInit: false, when: accepted('setHP'), do: ({ actions }: any) => { potion.call = actions.addItem('potion') } }],
    }, options)
  const potion: { call?: Promise<void> } = {}

  it('[row 57][D1] a step the reactions proposed is undone alone: the step before it was written and stays', async () => {
    const writes: Write[] = []
    const errors: unknown[] = []
    const { f, journal } = looter(writes, { onError: (e: unknown) => { errors.push(e) } })
    const sub = subscriber(f)
    const first = f.actions.setHP(5)
    await settle()
    writes[0].done()
    await settle()
    expect(f.stepId).toBe(2) // the potion is in the bag, its write is running
    writes[1].fail(down)
    await settle()
    expect(f.stepId).toBe(1)
    expect(stateOf(f)).toEqual({ hp: 5, inventory: [] })
    expect(sub.ids()).toEqual([1]) // the potion step never left
    expect(journal.filter((o: any) => o.status === 'stepped').map((o: any) => o.seq)).toEqual([1])
    expect(f.lastProposal.accepted.map((a: any) => a.mutation.type)).toEqual(['addItem'])
    expect(f.lastProposal.status).not.toBe('stepped')
    expect(errors).toEqual([down]) // told once, to the chain [O3]
    await expect(first).resolves.toBeUndefined()
    await expect(potion.call).resolves.toBeUndefined() // the promise of the call of the reaction resolves (question 7)
  })

  it('[row 57][S16] a step started while the instance is created is undone as any other; create returns, the error goes to onError', async () => {
    const writes: Write[] = []
    const errors: unknown[] = []
    const { f } = start(
      writes,
      { before: [{ debugName: 'raise', when: ({ data }: any) => data.hp === 0, do: ({ actions }: any) => actions.setHP(10) }] },
      { onError: (e: unknown) => { errors.push(e) } },
      { hp: 0, inventory: [] },
    )
    expect(f.model.hp).toBe(10) // the creation is over, the write of the step it started is not
    expect(f.stepId).toBe(1)
    writes[0].fail(down)
    await settle()
    expect(f.model.hp).toBe(0)
    expect(f.stepId).toBe(0)
    expect(errors).toEqual([down])
  })
})

describe('[row 57][O5][OPEN] a step that can not be taken back whole stands whole', () => {
  it('[row 57][O5][OPEN] a write made outside the step on what the step wrote stands: the step stays, STEP_NOT_UNDONE is told, what waited has its turn', async () => {
    const writes: Write[] = []
    const errors: any[] = []
    const { f } = start(writes, {}, { onError: (e: unknown) => { errors.push(e) } })
    void f.actions.setHP(5)
    void f.actions.addItem('sword')
    await settle()
    f.container.transaction((m: any) => { m.hp = 7 }) // not a step of Ravioli: D2's "outside a step" case, on the slot the step wrote
    writes[0].fail(down)
    await settle()
    expect(ReasonCode.stepNotUndone).toBe('STEP_NOT_UNDONE')
    expect(errors.some(e => e?.code === 'STEP_NOT_UNDONE')).toBe(true)
    expect(f.model.hp).toBe(7) // not a state which never existed: nothing of the step was taken back
    expect(f.stepId).toBe(2) // the step stands; the sword waited behind it and had its turn
    expect(f.model.inventory[0]).toBe('sword')
    writes[1]?.done()
  })
})

// Ported from 1.9 `stepUndo.spec.ts`, not repeated here: "should be taken back too when one of them wrote in the model" (550:
// a reaction writes nothing in 2.0, S12b: a write outside a step throws WRITE_OUTSIDE_STEP; tested in r3-arbitration.test.ts);
// 629 "never shown by a custom representation" and 681 (representation) - R5; 1115-1250, 1319-1409 (MobX nodes, intercept,
// maps in another order, classes MobX was not told of): MobX only, the journal of Crafter has no such cases; 1464-1560 "an
// action sent while the step is taken back" (the lock of the take-back): in 2.0 such a call waits its turn (S8), tested above
// ("what an observer asks for ..."); 1753 "a container nobody holds anymore" (memory): R5.
