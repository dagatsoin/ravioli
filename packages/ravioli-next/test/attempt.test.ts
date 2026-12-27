/**
 * R3, the promise of an action, asynchronous and cancelable actions, `attempt` (parity rows 34, 35, 38, 40, 41; the two todos of
 * rows 33 and 36 that belong to R3). Oracle: 1.9 `attempt.spec.ts` (56 tests), `action.spec.ts:60`, `intentQueue.spec.ts:265-406`,
 * `attempt.spec.ts:1178-1352`.
 *
 * Decisions that differ from 1.9, and the tests that follow them:
 *  - [N20, Daniel 2026-12-20] `attempt` is REMOVED. The bound action returns a promise that resolves with undefined, once the
 *    proposal is processed (its step, or its refusal, and the reactions), whatever became of it. Rows 40 and 41 are tested as
 *    that promise: the 1.9 outcome (`accepted`, `rejected`, `settled`, `reason`...) is never there; the outcome is read in
 *    `lastProposal` and the journal.
 *  - [N20b] an asynchronous action that throws rejects the promise with that error: it is never swallowed.
 *  - [a refused / unchanged / stale proposal makes no step] a dropped cancelable action moves neither number.
 *  - [compose, G15, Daniel 2026-12-25] `instance.compose` takes one function, handed the actions (rulings C24 to C31 of the
 *    guards contract, tested in guards-contract.test.ts). The pure `compose` / `all` of row 38 are tested in proposal-tree.test.ts
 *    and actions.test.ts.
 * Not covered: the cancel by undo, restore and reset (R4/R5), the awaited write while an action resolves (R4).
 * R3 arbitration: a dropped action (stale, not allowed, locked) is a `discarded` record (S17), journaled and `lastProposal`
 * [Q 1]; an action function runs at the call (S1.4), the gate is asked at the call and at the turn (S2).
 */
import { build, createContainer, deferred, fraktarBase, list, model, num, ReasonCode, refuse, settle, str } from './queue-rig'

describe('[rows 40, 41][N20] there is no attempt: the bound action returns a promise that resolves with undefined', () => {
  it('[row 40][N20] no `attempt` on the instance, no `settled`, no `lastAttempt`', () => {
    const { f } = build()
    expect(f.attempt).toBeUndefined()
    expect(f.lastAttempt).toBeUndefined()
    expect(f.settled).toBeUndefined()
  })

  it('[row 40][N20] accepted, refused, unknown: the promise resolves with undefined, and the outcome is in lastProposal', async () => {
    const { f } = build()
    await expect(f.actions.hit(1)).resolves.toBeUndefined()
    expect(f.lastProposal.status).toBe('stepped')
    await expect(f.actions.hit(100)).resolves.toBeUndefined()
    expect(f.lastProposal.status).toBe('rejected')
    expect(f.lastProposal.rejected[0].reason.code).toBe('DEAD')
    await expect(f.actions.heal(0)).resolves.toBeUndefined()
    expect(f.lastProposal.status).toBe('unchanged')
  })

  it('[row 40] the promise is resolved at the end of its chain: the steps the reactions started are done', async () => {
    const run = build(fraktarBase().addStepReaction({
      runOnInit: false,
      when: ({ outcome }: any) => outcome.accepted.some((a: any) => a.mutation.payload < 0),
      do: ({ actions }: any) => { void actions.heal(1) },
    }))
    const p = run.f.actions.hit(3)
    let stepAtResolve = -1
    void p.then(() => { stepAtResolve = run.f.stepId }, () => undefined)
    await p
    expect(stepAtResolve).toBe(2)
  })

  it('[row 40][N21] an acceptor that throws does not reject the promise (1.9 rejected it): it resolves, and the failure is in `failed`', async () => {
    const run = build(fraktarBase().addAcceptor('boom', { mutator: () => { throw new Error('boom') } }).addActions({ boom: () => [{ type: 'boom' }] }), undefined, { onError: () => undefined })
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      await expect(run.f.actions.boom()).resolves.toBeUndefined()
      expect(run.f.lastProposal.failed.length).toBe(1)
    } finally { jest.restoreAllMocks() }
  })

  it('[row 41] actions called name, length, call, apply, bind, prototype, arguments, caller: each is an action, each answers a promise', async () => {
    const Log = model('NameLog', { log: list(str) })
    const names = ['name', 'length', 'call', 'apply', 'bind', 'prototype', 'arguments', 'caller']
    const decl: Record<string, any> = {}
    for (const n of names) decl[n] = (who: string) => [{ type: 'write', payload: `${n} ${who}` }]
    const run = build(
      createContainer(Log).addAcceptor('write', { mutator: (m: any, line: string) => { m.log.push(line) } }).addActions(decl),
      { log: [] },
    )
    for (const n of names) {
      expect(typeof run.f.actions[n]).toBe('function')
      const p = run.f.actions[n]('Elwing')
      expect(p).toBeInstanceOf(Promise)
      await expect(p).resolves.toBeUndefined()
    }
    expect(run.f.model.log.toArray()).toEqual(names.map(n => `${n} Elwing`))
    expect(run.f.stepId).toBe(names.length)
  })

  it('[row 41] the actions of an instance are the declared names and nothing else', () => {
    const { f } = build()
    expect(Object.keys(f.actions).sort()).toEqual(['drink', 'heal', 'hit', 'rename'])
  })

  it('[row 41] an action called then: it is an action, and the instance is not taken for a promise', async () => {
    const Log = model('ThenLog', { log: list(str) })
    const run = build(
      createContainer(Log)
        .addAcceptor('write', { mutator: (m: any, line: string) => { m.log.push(line) } })
        .addActions({ then: (who: string) => [{ type: 'write', payload: `then ${who}` }] }),
      { log: [] },
    )
    expect(run.f.then).toBeUndefined()
    expect(await Promise.resolve(run.f)).toBe(run.f) // would hang or call the action if the instance had a `then`
    await run.f.actions.then('Elwing')
    expect(run.f.model.log.toArray()).toEqual(['then Elwing'])
  })
})

describe('[row 38] composition and the queue', () => {
  // G15 (GUARDS-CONTRACT.md), Daniel's decision of 2026-12-25 ("Effectivement. Je valide."):
  // `Player.compose(({ hit, heal }) => [hit(), heal()])`. It replaces the earlier rule that `instance.compose` of 1.9 was gone.
  it('[row 38][G15] `instance.compose` takes one function: an action composes inside its body, a reaction through its calls', async () => {
    const { f } = build()
    expect(typeof f.compose).toBe('function')
    await f.compose(({ hit, heal }: any) => [hit(3), heal(1)])
    expect([f.model.hp, f.stepId]).toEqual([8, 1])
    const make = ({ hit }: any): any[] => [hit(1)]
    for (const given of [[], [[]], [make, make]] as any[][]) {
      expect(() => f.compose(...given)).toThrow('`compose` takes a function')
    }
    expect([f.model.hp, f.stepId]).toEqual([8, 1])
  })
})

describe('[row 34] an asynchronous action awaits its proposal, then presents it', () => {
  const asyncHero = (gate = deferred(), isAllowed?: (a: any) => boolean): any => {
    const run = build(fraktarBase().addActions({
      sip: { isAsync: true, action: async (hp: number) => { await gate.promise; return [{ type: 'addHP', payload: hp }] } },
      ...(isAllowed === undefined ? {} : {
        careful: { isAsync: true, isAllowed, action: async () => { await gate.promise; return [{ type: 'addHP', payload: 1 }] } },
      }),
      broken: {
        isAsync: true,
        action: () => {
          // marked handled here: a red run (an engine that does not await it) must not end on an unhandled rejection
          const proposal = (async () => { await gate.promise; throw new Error('the potion broke') })()
          proposal.catch(() => undefined)
          return proposal
        },
      },
      refused: { isAsync: true, action: async () => { await gate.promise; return [{ type: 'addHP', payload: -100 }] } },
    }))
    return { ...run, gate }
  }

  it('[row 34] the call returns a promise at once and writes nothing; the proposal is presented once it resolved', async () => {
    const { f, gate } = asyncHero()
    const p = f.actions.sip(5)
    expect(p).toBeInstanceOf(Promise)
    expect(f.model.hp).toBe(10)
    expect(f.stepId).toBe(0)
    gate.resolve()
    await expect(p).resolves.toBeUndefined()
    expect(f.model.hp).toBe(15)
    expect(f.stepId).toBe(1)
  })

  it('[row 34] the proposal the promise gave is accepted or refused as any other: refused, the promise resolves, no step', async () => {
    const { f, gate } = asyncHero()
    const p = f.actions.refused()
    gate.resolve()
    await expect(p).resolves.toBeUndefined()
    expect(f.model.hp).toBe(10)
    expect(f.stepId).toBe(0)
    expect(f.lastProposal.rejected[0].reason.code).toBe('DEAD')
  })

  it('[row 34][N20b] an asynchronous action that throws: the promise rejects with that error, nothing is presented, the queue goes on', async () => {
    const { f, gate } = asyncHero()
    const p = f.actions.broken()
    gate.resolve()
    await expect(p).rejects.toThrow('the potion broke')
    expect(f.stepId).toBe(0)
    await f.actions.heal(1)
    expect(f.stepId).toBe(1)
  })

  it('[row 34] called while the observers wake, it takes its turn once it resolved: after the waiting actions, as a step of its own', async () => {
    const { f, gate, steps } = asyncHero()
    let fired = false
    f.container.autorun(() => { if (f.model.hp < 10 && !fired) { fired = true; void f.actions.sip(5); void f.actions.rename('first') } })
    await f.actions.hit(1)
    expect(f.model.name).toBe('first')
    gate.resolve()
    await settle()
    expect(steps()).toEqual([['addHP -1'], ['setName first'], ['addHP 5']])
  })

  it('[row 33][row 34] isAllowed is asked again once the action resolved: not allowed any more, it is not presented, and its promise resolves empty', async () => {
    const { f, gate } = asyncHero(deferred(), ({ controlStates }: any) => controlStates.includes('HAS_POTION'))
    const p = f.actions.careful() // allowed: one potion
    f.actions.drink() // the potion is gone before the action resolves
    expect(f.model.potions).toBe(0)
    gate.resolve()
    await expect(p).resolves.toBeUndefined()
    expect(f.model.hp).toBe(15) // 10 + 5 of the potion, and not +1
    expect(f.stepId).toBe(1)
  })

  it('[row 33][row 34] still allowed once it resolved, the same action is presented (the counterpart of the test above)', async () => {
    const { f, gate } = asyncHero(deferred(), ({ controlStates }: any) => controlStates.includes('HAS_POTION'))
    const p = f.actions.careful()
    gate.resolve()
    await expect(p).resolves.toBeUndefined()
    expect(f.model.hp).toBe(11)
    expect(f.stepId).toBe(1)
  })
})

describe('[row 35] a cancelable action is dropped if anything happened since the call', () => {
  const potion = (): any => {
    const gate = deferred()
    const run = build(fraktarBase().addActions({
      gulp: { isAsync: true, isCancelable: true, action: async (hp: number) => { await gate.promise; return [{ type: 'addHP', payload: hp }] } },
      sip: { isAsync: true, action: async (hp: number) => { await gate.promise; return [{ type: 'addHP', payload: hp }] } },
    }))
    return { ...run, gate }
  }

  it('[row 35] nothing happened since the call: it is presented', async () => {
    const { f, gate } = potion()
    const p = f.actions.gulp(5)
    gate.resolve()
    await p
    expect(f.model.hp).toBe(15)
    expect(f.stepId).toBe(1)
  })

  it('[row 35] it only had to wait for the queue: waiting is not a step, it is presented', async () => {
    const { f, gate } = potion()
    let fired = false
    f.container.autorun(() => { if (f.model.hp < 10 && !fired) { fired = true; void f.actions.rename('x') } })
    await f.actions.hit(1) // step 1, wake, queued rename = step 2
    const p = f.actions.gulp(5) // called at step 2
    gate.resolve()
    await p
    expect(f.model.hp).toBe(14)
    expect(f.stepId).toBe(3)
  })

  it('[row 35][row 36] a step was taken before its turn: it is dropped, nothing is written, the promise resolves empty', async () => {
    const { f, gate } = potion()
    const p = f.actions.gulp(5)
    f.actions.heal(2) // step 1
    gate.resolve()
    await expect(p).resolves.toBeUndefined()
    expect(f.model.hp).toBe(12)
    expect(f.stepId).toBe(1)
  })

  it('[row 35][row 44][R3 T5][S17] the drop is reported: a discarded record, STALE_PROPOSAL, with the step id the proposal was made at', async () => {
    const { f, gate, journal } = potion()
    const p = f.actions.gulp(5)
    f.actions.heal(2)
    gate.resolve()
    await p
    expect(ReasonCode.staleProposal).toBe('STALE_PROPOSAL')
    expect(journal.map((o: any) => [o.status, o.seq])).toEqual([['stepped', 1], ['discarded', 2]])
    const dropped = journal[1]
    expect(dropped).toMatchObject({ status: 'discarded', action: 'gulp', step: 1, seq: 2, accepted: [], rejected: [], failed: [] })
    expect(dropped.reason.code).toBe('STALE_PROPOSAL')
    expect(dropped.reason.meta).toEqual({ proposalStepId: 0 })
    expect(f.lastProposal).toBe(dropped)
  })

  it('[row 35] an action which is not cancelable is presented all the same: the one which presents first does not cancel it', async () => {
    const { f, gate } = potion()
    const p = f.actions.sip(5)
    f.actions.heal(2)
    gate.resolve()
    await p
    expect(f.model.hp).toBe(17)
    expect(f.stepId).toBe(2)
  })

  it('[row 35] a refused proposal while it waits is no step (decision: no step for a refusal): it is not stale', async () => {
    const { f, gate } = potion()
    const p = f.actions.gulp(5)
    f.actions.hit(100) // refused: no step, the clock did not move
    gate.resolve()
    await p
    expect(f.model.hp).toBe(15)
    expect(f.stepId).toBe(1)
  })
})
