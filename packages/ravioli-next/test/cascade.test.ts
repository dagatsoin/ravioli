/**
 * R3, the cascade limit (parity row 49; row 46 for the queue not being a cascade). Oracle: 1.9 `stepReactionFailure.spec.ts:83-
 * 160` (runaway cascade, "a cascade which settles"), `intentQueue.spec.ts:787-870` (many waiting actions).
 *
 * Rule: reactions that keep proposing steps are cut after 50 steps in a row: REACTIONS_DID_NOT_SETTLE. The steps taken stand.
 * The actions that wait in the queue are not a cascade: they are not counted, and not cut.
 *
 * Decisions that differ from 1.9:
 *  - [errors are never swallowed, N20b] the cut is an error: the promise of the call that started the chain rejects with it
 *    (OPEN, marked: the contract does not say how the cut is told; 1.9 said `settled: false` on `lastAttempt`, gone);
 *  - [a refused / unchanged proposal makes no step] a chain ends at a proposal that changes nothing, so the count is of steps.
 * "50 steps in a row" is read as: the call's own step, then at most 50 started by the reactions; the firm assertions are the
 * ones 1.9 made (`stepId < 60`, the model locked, the container usable).
 */
import { build, createContainer, mentions, model, num, ReasonCode, refuse, rejection, settle, str } from './queue-rig'

/** A call whose promise nobody awaits: a rejection (the cut, OPEN) must not become an unhandled one that ends the run. */
const drop = (p: any): void => { void p?.catch?.(() => undefined) }

const Gate = model('Gate', { status: str, failures: num, locks: num })
const gate = (): { f: any; journal: any[] } => {
  const run = build(
    createContainer(Gate)
      .addAcceptor('fail', { mutator: (m: any) => { m.failures++ } })
      // no condition: the reaction can propose it forever; it counts the locks (a proposal that changes nothing is no step)
      .addAcceptor('lock', { mutator: (m: any) => { m.status = 'LOCKED'; m.locks++ } })
      .addActions({ fail: () => [{ type: 'fail' }], lock: () => [{ type: 'lock' }] })
      .addStepReaction({
        runOnInit: false,
        when: ({ data }: any) => data.failures >= 3,
        do: ({ actions }: any) => { drop(actions.lock()) },
      }),
    { status: 'OPEN', failures: 0, locks: 0 },
  )
  return { f: run.f, journal: run.journal }
}

describe('[row 49] a runaway cascade is cut after 50 steps', () => {
  it('[row 49] it is cut instead of eating the stack: between 50 and 59 steps, and the model holds what the steps did', async () => {
    const { f } = gate()
    await f.actions.fail()
    await f.actions.fail()
    await rejection(f.actions.fail())
    expect(f.stepId).toBeGreaterThanOrEqual(50)
    expect(f.stepId).toBeLessThan(60)
    expect(f.model.status).toBe('LOCKED')
    expect(f.model.locks).toBe(f.stepId - 3)
  })

  it('[row 49][N20b][Q 8] the cut is told: the promise of the call rejects with REACTIONS_DID_NOT_SETTLE, "did not settle after 50 steps"', async () => {
    const { f } = gate()
    await f.actions.fail()
    await f.actions.fail()
    const e = await rejection(f.actions.fail())
    expect(ReasonCode.reactionsDidNotSettle).toBe('REACTIONS_DID_NOT_SETTLE')
    expect(e).toBeDefined()
    expect(e.code).toBe('REACTIONS_DID_NOT_SETTLE')
    expect(String(e.message)).toMatch(/did not settle after 50 steps/)
  })

  it('[row 49][R3 T6][S13][S17] the cut is in the journal too: the last record is the discarded call of the 51st step, and lastProposal', async () => {
    const { f, journal } = gate()
    await f.actions.fail()
    await f.actions.fail()
    await rejection(f.actions.fail())
    const last = journal[journal.length - 1]
    expect(last.status).toBe('discarded')
    expect(last.action).toBe('lock')
    expect(last.reason.code).toBe('REACTIONS_DID_NOT_SETTLE')
    expect(f.lastProposal).toBe(last)
    expect(mentions(journal, ReasonCode.reactionsDidNotSettle)).toBe(true)
  })

  it('[row 49] the container stays usable: the next action takes its step', async () => {
    const { f } = gate()
    await f.actions.fail()
    await f.actions.fail()
    await rejection(f.actions.fail())
    const before = f.stepId
    await rejection(f.actions.fail())
    expect(f.stepId).toBeGreaterThan(before)
    expect(f.model.failures).toBe(4)
  })

  it('[row 49] a cascade that settles is not cut, and does not accumulate across actions: twenty rounds of five steps', async () => {
    let heals = 0
    const Hp = model('Hp', { hp: num })
    const run = build(
      createContainer(Hp)
        .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
        .addAcceptor('incHP', { condition: (m: any) => m.hp < 5 || refuse('FULL'), mutator: (m: any) => { m.hp++ } })
        .addActions({ setHP: (hp: number) => [{ type: 'setHP', payload: hp }], incHP: () => [{ type: 'incHP' }] })
        .addStepReaction({
          runOnInit: false,
          when: ({ data }: any) => data.hp < 5,
          do: ({ actions }: any) => { heals++; drop(actions.incHP()) },
        }),
      { hp: 5 },
    )
    for (let round = 0; round < 20; round++) {
      await run.f.actions.setHP(0)
      expect(run.f.model.hp).toBe(5)
    }
    expect(heals).toBe(20 * 5)
    expect(run.journal.some(o => JSON.stringify(o).includes('REACTIONS_DID_NOT_SETTLE'))).toBe(false)
  })
})

describe('[row 49][row 46] the actions which wait are not a cascade', () => {
  const Counter = model('Counter', { hp: num, name: str })
  const patient = (): { f: any; journal: any[] } => {
    const run = build(
      createContainer(Counter)
        .addAcceptor('addHP', { mutator: (m: any, hp: number) => { m.hp += hp } })
        .addAcceptor('setName', { mutator: (m: any, name: string) => { m.name = name } })
        .addActions({
          heal: (hp: number) => [{ type: 'addHP', payload: hp }],
          rename: (name: string) => [{ type: 'setName', payload: name }],
        })
        // no acceptor ever refuses it: past a thousand, this one is a runaway
        .addStepReaction({
          runOnInit: false,
          when: ({ data, outcome }: any) => data.hp >= 1000 && outcome.accepted.some((a: any) => a.mutation.type === 'addHP'),
          do: ({ actions }: any) => { drop(actions.heal(1)) },
        }),
      { hp: 10, name: 'Fraktar' },
    )
    return { f: run.f, journal: run.journal }
  }
  /** an observer that sends `n` actions once, when the first step wakes it */
  const sendOnWake = (f: any, send: () => void): void => {
    let fired = false
    f.container.autorun(() => { if (f.model.hp !== 10 && !fired) { fired = true; send() } })
  }

  it('[row 49][row 46] fifty-one waiting actions are not taken for a runaway: every one has its step', async () => {
    const { f } = patient()
    sendOnWake(f, () => { for (let i = 0; i < 51; i++) drop(f.actions.heal(1)) })
    await f.actions.heal(1)
    expect(f.stepId).toBe(52)
    expect(f.model.hp).toBe(62)
  })

  it('[row 46] many waiting actions do not eat the stack: the queue is a loop, not a recursion', async () => {
    const { f } = patient()
    sendOnWake(f, () => { for (let i = 0; i < 5000; i++) drop(f.actions.rename(`Fraktar ${i}`)) })
    await f.actions.heal(1)
    expect(f.stepId).toBe(5001)
    expect(f.model.name).toBe('Fraktar 4999')
  })

  it('[row 49][row 46] the guard is left to the reactions: the runaway is cut, then the waiting action has its turn', async () => {
    const { f } = patient()
    sendOnWake(f, () => { drop(f.actions.heal(1000)); drop(f.actions.rename('Elwing')) })
    await rejection(f.actions.heal(1))
    await settle()
    expect(f.model.name).toBe('Elwing')
    expect(f.model.hp).toBeGreaterThanOrEqual(1011 + 49)
    expect(f.model.hp).toBeLessThanOrEqual(1011 + 50)
  })
})
