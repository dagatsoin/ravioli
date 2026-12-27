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
 *  - O1 (ruled: U8, status `undone`) the record of the undone step is `lastProposal` and the only line of the journal for its
 *    `seq`, `status: 'undone'` (the journal never names it as a step), `error` and `message`, and the mutations it accepted
 *    still told in `accepted`;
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
import { CrafterError, idOf, isAlive } from '@warfog/crafter'
import {
  accepted, Adventurer, build, createContainer, crafterContainer, persist, rejected, ReasonCode, settle, start, stateOf, subscriber, Write,
  deferred,
} from './awaited-rig'
import { rawContainer } from './rig'
import { boardBase, boardInput, getSnapshot, nowOf } from './r5-rig'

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
    expect(f.lastProposal.status).toBe('undone') // [T2, U8]
    expect(f.lastProposal.step).toBe(0) // the step number of before
    expect(f.lastProposal.error).toBe(down) // the very object
    expect(f.lastProposal.message).toBe(down.message)
    expect(f.lastProposal.accepted.map((a: any) => a.mutation)).toEqual([{ type: 'setHP', payload: 5 }])
    expect(journal.filter((o: any) => o.status === 'stepped')).toHaveLength(0) // no journal line names it as a step
    expect(journal.filter((o: any) => o.seq === 1)).toHaveLength(1) // its outcome is in the journal, once, with its number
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
    await settle()
    expect(f.model.hp).toBe(15) // presented, not stale: the step is held, its write runs
    expect(f.stepId).toBe(1)
    writes[1].done()
    await pending
  })
})

describe('[row 35][RS14][S2] a `restore` or a `reset` makes a cancelable action stale and a gate asked again (history off)', () => {
  const last = (journal: any[]): any => journal[journal.length - 1]

  it.each([
    ['restore', (f: any) => f.restore(nowOf(f))],
    ['reset', (f: any) => f.reset(boardInput())],
  ])('[row 35][RS14] a cancelable action called before a `%s` and resolved after it is dropped STALE_PROPOSAL', async (_name, jump) => {
    const gate = deferred()
    const { f, journal } = build(
      boardBase().addActions({ slow: { isAsync: true, isCancelable: true, action: async () => { await gate.promise; return [{ type: 'setNote', payload: 'slow' }] } } }),
      boardInput(),
    )
    const pending = f.actions.slow()
    jump(f) // the number stays 0: only the counter moved
    gate.resolve()
    await pending
    expect(last(journal)).toMatchObject({ status: 'discarded', action: 'slow', reason: { code: 'STALE_PROPOSAL' } })
    expect(last(journal).reason.meta).toEqual({ proposalStepId: 0 })
    expect(f.model.note).toBe('')
  })

  /** A board whose cancelable `jumps` runs `inside` in its own function, then proposes a note. */
  function jumper(inside: (f: any) => void, input: any = boardInput()) {
    const run: any = build(
      boardBase().addActions({
        jumps: { isCancelable: true, action: () => { inside(run.f); return [{ type: 'setNote', payload: 'jumps' }] } },
      }),
      input,
    )
    return run
  }

  it('[X1][row 35][RS14][S2] a cancelable action whose function calls `restore`, the step number staying: dropped STALE_PROPOSAL, the given state stands', async () => {
    const { f, journal } = jumper(f => {
      f.restore(nowOf(f, { data: { ...getSnapshot(f.model), count: 7 }, outcome: f.lastProposal }))
    })
    await f.actions.setCount(1)
    await f.actions.jumps()
    expect(f.stepId).toBe(1) // the number of the call: only the counter tells that the jump happened
    expect(last(journal)).toMatchObject({ status: 'discarded', action: 'jumps', reason: { code: 'STALE_PROPOSAL' } })
    expect(last(journal).reason.meta).toEqual({ proposalStepId: 1 })
    expect(f.lastProposal).toBe(last(journal))
    expect(f.model.note).toBe('')
    expect(f.model.count).toBe(7)
  })

  it('[X1][row 35][RS14] the same when the `restore` changes nothing: stale all the same', async () => {
    const { f, journal } = jumper(f => { f.restore(nowOf(f, { outcome: f.lastProposal })) })
    await f.actions.setCount(1)
    await f.actions.jumps()
    expect(f.stepId).toBe(1)
    expect(last(journal)).toMatchObject({ status: 'discarded', action: 'jumps', reason: { code: 'STALE_PROPOSAL' } })
    expect(f.model.note).toBe('')
  })

  it('[X2][row 35][RS14][RS16] a cancelable action whose function calls `reset` at step 0: dropped STALE_PROPOSAL, the reset state stands', async () => {
    const { f, journal } = jumper(f => { f.reset({ ...boardInput(), count: 7 }) })
    await f.actions.jumps()
    expect(f.stepId).toBe(0)
    expect(last(journal)).toMatchObject({ status: 'discarded', action: 'jumps', reason: { code: 'STALE_PROPOSAL' } })
    expect(last(journal).reason.meta).toEqual({ proposalStepId: 0 })
    expect(f.lastProposal).toBe(last(journal))
    expect(f.model.note).toBe('')
    expect(f.model.count).toBe(7)
  })

  it('[row 35][S2] non-regression: a cancelable action whose function does not jump, nothing else moving, is presented', async () => {
    const { f, journal } = jumper(() => undefined)
    await f.actions.setCount(1)
    await f.actions.jumps()
    expect(last(journal).status).toBe('stepped')
    expect(f.model.note).toBe('jumps')
    expect(f.stepId).toBe(2)
  })

  /** A board whose `open`, allowed while POSITIVE, runs `inside` in its own function; `asked` keeps each answer of its gate. */
  function gated(inside: (f: any) => void, input: any = boardInput()) {
    const asked: boolean[] = []
    const run: any = build(
      boardBase().addActions({
        open: {
          isAllowed: ({ controlStates }: any) => {
            const yes = controlStates.includes('POSITIVE')
            asked.push(yes)
            return yes
          },
          action: () => { inside(run.f); return [{ type: 'setNote', payload: 'open' }] },
        },
      }),
      input,
    )
    return { f: run.f, journal: run.journal as any[], asked }
  }

  it('[X3][S2][RS14] a gated action whose function restores to control states where `isAllowed` says no: asked again, discarded UNAUTHORIZED', async () => {
    const { f, journal, asked } = gated(f => {
      f.restore({ data: { ...getSnapshot(f.model), count: 0 }, controlStates: [], outcome: f.lastProposal })
    })
    await f.actions.setCount(1)
    await f.actions.open()
    expect(f.stepId).toBe(1)
    expect(asked).toEqual([true, false])
    expect(last(journal)).toMatchObject({ status: 'discarded', action: 'open', reason: { code: 'UNAUTHORIZED' } })
    expect(f.model.note).toBe('')
    expect(f.model.count).toBe(0)
  })

  it('[X3][S2][RS16] the same with a `reset` to a state where `isAllowed` says no: discarded UNAUTHORIZED', async () => {
    const { f, journal, asked } = gated(f => { f.reset(boardInput()) }, { ...boardInput(), count: 1 })
    await f.actions.open()
    expect(f.stepId).toBe(0)
    expect(asked).toEqual([true, false])
    expect(last(journal)).toMatchObject({ status: 'discarded', action: 'open', reason: { code: 'UNAUTHORIZED' } })
    expect(f.model.note).toBe('')
  })

  it('[X3][S2] the control twin: the function restores to a state where `isAllowed` still says yes: presented (not cancelable, so not stale)', async () => {
    const { f, journal } = gated(f => {
      f.restore(nowOf(f, { data: { ...getSnapshot(f.model), count: 5 }, outcome: f.lastProposal }))
    })
    await f.actions.setCount(1)
    await f.actions.open()
    expect(last(journal)).toMatchObject({ status: 'stepped' })
    expect(f.model.note).toBe('open')
    expect(f.model.count).toBe(5)
    expect(f.stepId).toBe(2)
  })

  /**
   * An adventurer whose `outer` calls `setHP` in its own function; the awaited reaction of that step throws at once, so the step is
   * taken and undone before the function returns: the number is the one of the call again. `outer` then proposes an item.
   */
  function undoneInside(outer: (act: () => unknown[]) => any) {
    const errors: unknown[] = []
    const run: any = build(
      createContainer(Adventurer)
        .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
        .addAcceptor('addItem', { mutator: (m: any, item: string) => { m.inventory.push(item) } })
        .addActions({
          setHP: (hp: number) => [{ type: 'setHP', payload: hp }],
          outer: outer(() => { void run.f.actions.setHP(5); return [{ type: 'addItem', payload: 'sword' }] }),
        })
        .addStepReaction({ awaited: true, runOnInit: false, when: accepted('setHP'), do: () => { throw down } }),
      { hp: 10, inventory: [] },
      { onError: (e: unknown) => { errors.push(e) } },
    )
    return { f: run.f, journal: run.journal as any[], errors }
  }

  it('[X4][S2][U13][RS14] a cancelable action whose function calls an action whose step is taken and undone: dropped STALE_PROPOSAL', async () => {
    const { f, journal, errors } = undoneInside(action => ({ isCancelable: true, action }))
    await f.actions.outer()
    expect(errors).toEqual([down])
    expect(f.stepId).toBe(0) // the number of the call: only the counter tells that a step happened
    expect(journal.map((o: any) => o.status)).toEqual(['undone', 'discarded'])
    expect(last(journal)).toMatchObject({ action: 'outer', reason: { code: 'STALE_PROPOSAL' } })
    expect(last(journal).reason.meta).toEqual({ proposalStepId: 0 })
    expect(stateOf(f)).toEqual({ hp: 10, inventory: [] })
  })

  it('[X4][S2][U13] the same for a gated action: the gate is asked again after the undo, and its no discards it UNAUTHORIZED', async () => {
    const asked: boolean[] = []
    // the undo puts the control states back: the gate reads what stays, that the inner action has been called.
    // This relies on the gate being computed again at each turn (nothing observes it here, factory.ts enabledOf);
    // if the gate is ever kept cached while the control states are equal, this test fails without the fix being broken.
    let called = false
    const { f, journal } = undoneInside(action => ({
      isAllowed: () => { asked.push(!called); return !called },
      action: () => { const proposal = action(); called = true; return proposal },
    }))
    await f.actions.outer()
    expect(f.stepId).toBe(0)
    expect(asked).toEqual([true, false])
    expect(journal.map((o: any) => o.status)).toEqual(['undone', 'discarded'])
    expect(last(journal)).toMatchObject({ action: 'outer', reason: { code: 'UNAUTHORIZED' } })
    expect(stateOf(f)).toEqual({ hp: 10, inventory: [] })
  })
})

describe('[row 54][row 57] what the reactions of an undone step did', () => {
  it('[row 57] what they proposed for it is not presented: it was the consequence of a step which did not happen', async () => {
    const writes: Write[] = []
    let potion: Promise<void> | undefined
    const { f, journal } = start(writes, {
      before: [{ debugName: 'loot', runOnInit: false, when: accepted('setHP'), do: ({ actions }: any) => { potion = actions.addItem('potion') } }],
    }, { onError: () => undefined })
    void f.actions.setHP(5)
    await settle()
    writes[0].fail(down)
    await settle()
    expect(stateOf(f)).toEqual({ hp: 10, inventory: [] })
    expect(f.stepId).toBe(0)
    expect(writes).toHaveLength(1) // the potion was never a step, so never written
    // [T10, U10] the undone record, then the record of the call the reaction made
    expect(journal.map((o: any) => o.status)).toEqual(['undone', 'discarded'])
    expect(journal[1]).toMatchObject({ action: 'addItem', reason: { code: 'PRECEDING_STEP_UNDONE' } })
    expect(journal[1].reason.meta.stepId).toBe(1)
    await expect(potion).resolves.toBeUndefined()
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
    expect(f.lastProposal.status).toBe('undone') // [T2]
    expect(f.lastProposal.step).toBe(1)
    expect(f.lastProposal.error).toBe(down)
    expect(f.lastProposal.message).toBe(down.message)
    expect(journal.filter((o: any) => o.seq === f.lastProposal.seq)).toHaveLength(1)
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
    const sub = subscriber(f)
    void f.actions.setHP(5)
    void f.actions.addItem('sword')
    await settle()
    rawContainer(f).transaction((m: any) => { m.hp = 7 }) // not a step of Ravioli: D2's "outside a step" case, on the slot the step wrote
    writes[0].fail(down)
    await settle()
    expect(ReasonCode.stepNotUndone).toBe('STEP_NOT_UNDONE')
    expect(errors.some(e => e?.code === 'STEP_NOT_UNDONE')).toBe(true)
    expect(f.model.hp).toBe(7) // not a state which never existed: nothing of the step was taken back
    expect(f.lastProposal.status).toBe('stepped') // [T3] the step stands as a step (the step number after a write outside a step is not ruled)
    expect([...f.model.inventory]).toEqual(['sword']) // the sword waited behind it and had its turn
    const refused = errors.find(e => e?.code === 'STEP_NOT_UNDONE')
    expect(refused.cause).toBe(down)
    writes[1]?.done()
    await settle()
    expect(sub.ids().length).toBeGreaterThanOrEqual(2)
    sub.ids().forEach((id, i) => { if (i > 0) expect(id).toBe(sub.ids()[i - 1] + 1) }) // consecutive ids
  })

  it('[row 57][T4][U12] the write outside the step is on another field than the one the step wrote: STEP_NOT_UNDONE all the same', async () => {
    const writes: Write[] = []
    const errors: any[] = []
    const { f } = start(writes, {}, { onError: (e: unknown) => { errors.push(e) } })
    void f.actions.setHP(5)
    await settle()
    rawContainer(f).transaction((m: any) => { m.inventory.push('found') }) // the inventory: the step wrote hp
    writes[0].fail(down)
    await settle()
    const refused = errors.find(e => e?.code === 'STEP_NOT_UNDONE')
    expect(refused?.cause).toBe(down)
    expect(f.model.hp).toBe(5) // nothing taken back
    expect([...f.model.inventory]).toEqual(['found'])
    expect(f.lastProposal.status).toBe('stepped')
  })

  it('[row 57][T5][U12] after STEP_NOT_UNDONE the chain goes on: the reaction declared after runs, the step is journaled stepped, its batch leaves', async () => {
    const writes: Write[] = []
    const errors: any[] = []
    const runs: string[] = []
    const { f, journal } = start(writes, { after: [{ runOnInit: false, do: () => { runs.push('after') } }] }, { onError: (e: unknown) => { errors.push(e) } })
    const sub = subscriber(f)
    void f.actions.setHP(5)
    await settle()
    rawContainer(f).transaction((m: any) => { m.hp = 7 })
    writes[0].fail(down)
    await settle()
    expect(errors.map(e => e?.code)).toContain('STEP_NOT_UNDONE')
    expect(runs).toEqual(['after'])
    expect(journal.map((o: any) => o.status)).toEqual(['stepped'])
    expect(sub.batches.length).toBeGreaterThanOrEqual(1) // the batch of the step left
  })
})

describe('[row 57][T6-T9][U4][U5] a held step, while the save runs', () => {
  it('[T6][U5][S19] no journal line while the save runs; one stepped line when it ends; a call discarded under its lock is journaled before it', async () => {
    const writes: Write[] = []
    const { f, journal } = start(writes, {}, { onError: () => undefined })
    void f.actions.setHP(5)
    await settle()
    expect(journal).toHaveLength(0)
    const stale = f.actions.setHP(6) // waits behind the held step
    await settle()
    expect(journal).toHaveLength(0)
    writes[0].done()
    await settle()
    expect(journal.filter((o: any) => o.status === 'stepped')).toHaveLength(1)
    expect(journal.filter((o: any) => o.seq === 1)).toHaveLength(1)
    writes[1].done() // the call that waited is presented, held on its own
    await settle()
    await stale
  })

  it('[T6][U5][S19] a call refused during a save that succeeds: every record is journaled in the order of its `seq`', async () => {
    const writes: Write[] = []
    const { f, journal } = build(
      createContainer(Adventurer)
        .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
        .addActions({
          setHP: (hp: number) => [{ type: 'setHP', payload: hp }],
          locked: { isAllowed: () => false, action: () => [{ type: 'setHP', payload: 1 }] },
        })
        .addStepReaction(persist(writes)),
      { hp: 10, inventory: [] },
      { onError: () => undefined },
    )
    void f.actions.setHP(5)
    await settle()
    void f.actions.locked()
    await settle()
    writes[0].done()
    await settle()
    const stepped = journal.findIndex((o: any) => o.status === 'stepped')
    const discarded = journal.findIndex((o: any) => o.status === 'discarded')
    expect(stepped).toBeGreaterThanOrEqual(0)
    expect(discarded).toBeGreaterThanOrEqual(0)
    expect(journal.map((o: any) => o.seq)).toEqual([...journal.map((o: any) => o.seq)].sort((a, b) => a - b)) // order by seq
  })

  it('[T7][U4][U8] `lastProposal` during the save is the stepped record; an observer of it runs at the commit and once more at the undo, with the same seq', async () => {
    const writes: Write[] = []
    const { f } = start(writes, {}, { onError: () => undefined })
    const seen: Array<[number, string]> = []
    const stop = f.container.autorun(() => { const p = f.lastProposal; if (p) seen.push([p.seq, p.status]) })
    void f.actions.setHP(5)
    await settle()
    expect(f.lastProposal.status).toBe('stepped')
    expect(f.lastProposal.seq).toBe(1)
    writes[0].fail(down)
    await settle()
    expect(seen).toEqual([[1, 'stepped'], [1, 'undone']])
    stop()
  })

  it('[T8][U4] `getHydration()` during the save throws STEP_HELD; it answers once the save has ended', async () => {
    const writes: Write[] = []
    const { f } = start(writes, {}, { onError: () => undefined })
    void f.actions.setHP(5)
    await settle()
    let code: unknown
    try { f.container.getHydration() } catch (e: any) { code = e?.code }
    expect(code).toBe('STEP_HELD')
    writes[0].done()
    await settle()
    expect(() => f.container.getHydration()).not.toThrow()
  })

  it('[T9][U10] a call that is not allowed, made during the save, opens nothing: the save fails, the step is undone, its record comes after, PRECEDING_STEP_UNDONE', async () => {
    const writes: Write[] = []
    const { f, journal } = build(
      createContainer(Adventurer)
        .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
        .addActions({
          setHP: (hp: number) => [{ type: 'setHP', payload: hp }],
          locked: { isAllowed: () => false, action: () => [{ type: 'setHP', payload: 1 }] },
        })
        .addStepReaction(persist(writes)),
      { hp: 10, inventory: [] },
      { onError: () => undefined },
    )
    void f.actions.setHP(5)
    await settle()
    const call = f.actions.locked()
    await settle()
    writes[0].fail(down)
    await settle()
    await call
    expect(f.model.hp).toBe(10) // undone all the same: nothing opened a transaction meanwhile
    expect(journal.map((o: any) => o.status)).toEqual(['undone', 'discarded'])
    expect(journal[1].reason.code).toBe('PRECEDING_STEP_UNDONE')
    expect(journal[1].action).toBe('locked')
  })
})

describe('[row 57][T11-T13][U6][U12] what undoes, what does not, and when it is released', () => {
  const hero = () => createContainer(Adventurer)
    .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
    .addActions({ setHP: (hp: number) => [{ type: 'setHP', payload: hp }] })

  it('[T11][U6] the `when` of an awaited reaction that throws does not undo the step', async () => {
    const errors: unknown[] = []
    const { f } = build(
      hero().addStepReaction({ awaited: true, runOnInit: false, when: () => { throw down }, do: () => Promise.resolve() }),
      { hp: 10, inventory: [] },
      { onError: (e: unknown) => { errors.push(e) } },
    )
    await f.actions.setHP(5)
    await settle()
    expect(f.model.hp).toBe(5)
    expect(f.stepId).toBe(1)
    expect(f.lastProposal.status).toBe('stepped')
    expect(errors).toEqual([down])
  })

  it('[T11][U6][S16] an awaited reaction that fails at creation has no step to undo: onError, the instance is there', async () => {
    const errors: unknown[] = []
    const { f } = build(
      hero().addStepReaction({ awaited: true, do: () => Promise.reject(down) }),
      { hp: 10, inventory: [] },
      { onError: (e: unknown) => { errors.push(e) } },
    )
    await settle()
    expect(f).toBeDefined()
    expect(errors).toEqual([down])
    expect(f.model.hp).toBe(10)
  })

  it('[T12][U5] released at the end of the pass: with a reaction declared after the awaited one, the subscriber has the batch after that reaction ran', async () => {
    const writes: Write[] = []
    const order: string[] = []
    const { f } = start(writes, { after: [{ runOnInit: false, do: () => { order.push('after') } }] })
    f.container.subscribe(() => { order.push('batch') })
    void f.actions.setHP(5)
    await settle()
    writes[0].done()
    await settle()
    expect(order).toEqual(['after', 'batch'])
  })

  it('[T13][U10][U13] an isAsync action that is not cancelable, called before the step and resolved after the undo, is presented', async () => {
    const writes: Write[] = []
    const gate = deferred()
    const { f } = build(
      hero().addActions({ slow: { isAsync: true, action: async (hp: number) => { await gate.promise; return [{ type: 'setHP', payload: hp }] } } })
        .addStepReaction(persist(writes)),
      { hp: 10, inventory: [] },
      { onError: () => undefined },
    )
    const slow = f.actions.slow(15)
    void f.actions.setHP(5)
    await settle()
    writes[0].fail(down)
    await settle()
    gate.resolve()
    await settle()
    expect(f.model.hp).toBe(15)
    writes[1]?.done()
    await slow
  })
})

describe('[row 57][review] throws between the commit and the release', () => {
  const hero = (writes: Write[], reaction: any) => build(
    createContainer(Adventurer)
      .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
      .addActions({ setHP: (hp: number) => [{ type: 'setHP', payload: hp }], addItem: (i: string) => [{ type: 'addItem', payload: i }] })
      .addAcceptor('addItem', { mutator: (m: any, i: string) => { m.inventory.push(i) } })
      .addStepReaction(reaction)
      .addStepReaction(persist(writes)),
    { hp: 10, inventory: [] },
    { onError: (e: unknown) => { caught.push(e) } },
  )
  let caught: unknown[]
  beforeEach(() => { caught = [] })

  it('an awaited `do` returning an object whose `then` getter throws: the step is undone, onError receives the error', async () => {
    const writes: Write[] = []
    let calls = 0
    const { f } = hero(writes, { awaited: true, runOnInit: false, do: () => (calls++ === 0 ? { get then() { throw down } } : undefined) })
    await f.actions.setHP(5)
    await settle()
    expect(f.model.hp).toBe(10)
    expect(f.stepId).toBe(0)
    expect(f.lastProposal.status).toBe('undone')
    expect(caught).toEqual([down])
    // [review B] nothing stays held: the container is at rest and the next step is an ordinary one
    expect(rawContainer(f).held).toBeUndefined()
    expect(() => f.container.getHydration()).not.toThrow()
    let resolved = false
    const next = f.actions.setHP(7).then(() => { resolved = true })
    await settle()
    expect(f.stepId).toBe(1)
    expect(resolved).toBe(false)
    writes[0].done()
    await next
    expect(resolved).toBe(true)
    expect(f.model.hp).toBe(7)
  })

  describe('[review A] the undo itself throws (HOLD_NOT_AT_REST): the step stands, as for STEP_NOT_UNDONE', () => {
    const broken = () => new CrafterError('HOLD_NOT_AT_REST' as never, 'the undo can not run')
    const setup = (extra: any = {}) => {
      const writes: Write[] = []
      const errors: any[] = []
      const ran: string[] = []
      const run = start(writes, { after: [{ runOnInit: false, do: () => { ran.push('after') } }] }, { onError: (e: unknown) => { errors.push(e) }, ...extra })
      return { writes, errors, ran, ...run }
    }

    it('the model, the step state and lastProposal show the step; the errors are STEP_NOT_UNDONE (cause down) and the thrown error', async () => {
      const { f, writes, errors, ran, journal } = setup()
      const sub = subscriber(f)
      void f.actions.setHP(5)
      const sword = f.actions.addItem('sword')
      await settle()
      const thrown = broken()
      rawContainer(f).held.undo = () => { throw thrown }
      writes[0].fail(down)
      await settle()
      expect(f.model.hp).toBe(5)
      expect(f.stepId).toBeGreaterThanOrEqual(1)
      expect(f.lastProposal.status).toBe('stepped') // the sword step, taken after the first one stood
      expect(errors.some(e => e?.code === 'STEP_NOT_UNDONE' && e.cause === down)).toBe(true)
      expect(errors).toContain(thrown)
      expect(ran).toEqual(['after']) // the reaction declared after the awaited one ran
      expect(sub.ids()[0]).toBe(1) // batch 1 reached the subscriber
      expect(journal.filter((o: any) => o.seq === 1 && o.status === 'stepped')).toHaveLength(1)
      expect(journal.filter((o: any) => o.seq === 1)).toHaveLength(1)
      writes[1].done() // the sword had its turn: held on its own
      await settle()
      await expect(sword).resolves.toBeUndefined()
      expect([...f.model.inventory]).toEqual(['sword'])
      expect(rawContainer(f).held).toBeUndefined()
    })

    it('the state is the step at the failure itself: status stepped, held released, control states as the step left them', async () => {
      const { f, writes } = setup()
      void f.actions.setHP(0)
      await settle()
      rawContainer(f).held.undo = () => { throw broken() }
      writes[0].fail(down)
      await settle()
      expect(f.lastProposal.status).toBe('stepped')
      expect(f.lastProposal.seq).toBe(1)
      expect(f.stepId).toBe(1)
      expect([...f.controlStates].sort()).toEqual(['IS_DEAD', 'JUST_DIED'])
      expect(rawContainer(f).held).toBeUndefined()
    })

    it('a listener that throws at the release reaches the errors of the chain, not report() only', async () => {
      const { f, writes, errors } = setup()
      const listenerError = new Error('the listener broke')
      f.container.subscribe(() => { throw listenerError })
      void f.actions.setHP(5)
      await settle()
      rawContainer(f).held.undo = () => { throw broken() }
      writes[0].fail(down)
      await settle()
      expect(errors).toContain(listenerError)
    })
  })

  it('a rejection with a null-prototype object: the step is undone, `message` is a string, the queued calls are discarded and resolve', async () => {
    const writes: Write[] = []
    const nothing = Object.create(null)
    const { f, journal } = hero(writes, { awaited: true, runOnInit: false, do: () => Promise.reject(nothing) })
    const first = f.actions.setHP(5)
    const a = f.actions.addItem('sword')
    const b = f.actions.addItem('shield')
    await settle()
    expect(f.model.hp).toBe(10)
    expect(f.lastProposal.status === 'discarded' || f.lastProposal.status === 'undone').toBe(true)
    const undone = journal.find((o: any) => o.status === 'undone')
    expect(undone).toBeDefined()
    expect(typeof undone.message).toBe('string')
    expect(undone.error).toBe(nothing)
    const refused = journal.filter((o: any) => o.status === 'discarded')
    expect(refused.map((o: any) => o.reason.code)).toEqual(['PRECEDING_STEP_UNDONE', 'PRECEDING_STEP_UNDONE'])
    await expect(Promise.all([a, b])).resolves.toEqual([undefined, undefined])
    await first
  })

  it('a hand-made thenable that calls onFulfilled synchronously inside `then` releases the step', async () => {
    const writes: Write[] = []
    const { f, journal } = hero(writes, { awaited: true, runOnInit: false, do: () => ({ then: (done: () => void) => { done() } }) })
    const sub = subscriber(f)
    void f.actions.setHP(5)
    await settle()
    expect(writes).toHaveLength(1) // the thenable ended: the reaction declared after it ran
    writes[0].done()
    await settle()
    expect(f.model.hp).toBe(5)
    expect(f.lastProposal.status).toBe('stepped')
    expect(journal.map((o: any) => o.status)).toEqual(['stepped'])
    expect(sub.ids()).toEqual([1])
    expect(caught).toEqual([])
  })

  it('two awaited reactions in a step, the second fails: the first `once` is given back and the step is undone whole', async () => {
    const writes: Write[] = []
    const runs: number[] = []
    const { f } = build(
      createContainer(Adventurer)
        .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
        .addActions({ setHP: (hp: number) => [{ type: 'setHP', payload: hp }] })
        .addStepReaction({ awaited: true, once: true, runOnInit: false, do: ({ data }: any) => { runs.push(data.hp); return Promise.resolve() } })
        .addStepReaction(persist(writes)),
      { hp: 10, inventory: [] },
      { onError: () => undefined },
    )
    void f.actions.setHP(5)
    await settle()
    expect(runs).toEqual([5])
    writes[0].fail(down)
    await settle()
    expect(f.model.hp).toBe(10)
    expect(f.stepId).toBe(0)
    expect(f.lastProposal.status).toBe('undone')
    void f.actions.setHP(7)
    await settle()
    expect(runs).toEqual([5, 7]) // its run was given back
    writes[1]?.done()
    await settle()
  })

  it('[U10][U13] an observer calling a cancelable action during the undo wake: it is presented, not stale', async () => {
    const writes: Write[] = []
    const { f } = build(
      createContainer(Adventurer)
        .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
        .addActions({
          setHP: (hp: number) => [{ type: 'setHP', payload: hp }],
          heal: { isCancelable: true, action: () => [{ type: 'setHP', payload: 99 }] },
        })
        .addStepReaction(persist(writes)),
      { hp: 10, inventory: [] },
      { onError: () => undefined },
    )
    let last = f.stepId
    let asked = false
    const stop = f.container.autorun(() => {
      const s = f.stepId
      if (s < last && !asked) { asked = true; void f.actions.heal() }
      last = s
    })
    void f.actions.setHP(5)
    await settle()
    writes[0].fail(down)
    await settle()
    expect(asked).toBe(true)
    expect(f.model.hp).toBe(99)
    writes[1]?.done()
    await settle()
    stop()
  })
})

// Ported from 1.9 `stepUndo.spec.ts`, not repeated here: "should be taken back too when one of them wrote in the model" (550:
// a reaction writes nothing in 2.0, S12b: a write outside a step throws WRITE_OUTSIDE_STEP; tested in r3-arbitration.test.ts);
// 629 "never shown by a custom representation" and 681 (representation) - R5; 1115-1250, 1319-1409 (MobX nodes, intercept,
// maps in another order, classes MobX was not told of): MobX only, the journal of Crafter has no such cases; 1464-1560 "an
// action sent while the step is taken back" (the lock of the take-back): in 2.0 such a call waits its turn (S8), tested above
// ("what an observer asks for ..."); 1753 "a container nobody holds anymore" (memory): R5.
