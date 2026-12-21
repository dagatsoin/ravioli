/**
 * R2, synchronous actions (parity rows 31, 32, 33). Oracle: 1.9 `action.spec.ts` (synchronous action, by-name shortcut,
 * compose), `rejection.spec.ts:175` (unauthorized), `intentQueue.spec.ts:185` (reduced to what a synchronous call decides).
 *
 * Decisions that differ from 1.9:
 *  - [N20] the bound function returns `Promise<void>`, never the outcome (1.9: `attempt` returned it; removed).
 *  - [Composition, Daniel 2026-12-20] `compose(...)` and `all(...)` are pure functions that replace the spread; the 1.9 method
 *    `instance.compose(actions => [...])` is gone (the contract names none): an action composes inside its own body.
 *  - [row 32, "may be taken back in 2.0"] the by-name shortcut is tested as 1.9 has it. If the arbiter drops it, this test goes.
 *  - [row 33, asynchronous half] "after resolve" and "at its turn" belong to R3 (queue, async): not here.
 * Provisional: `isAllowed({ controlStates })` and the `{ isAllowed, action }` form are the 1.9 ones. Red until the package exists.
 */
import { all, compose, createContainer, Hero, model, str, states } from './step-rig'

const hit = (hp: number) => [{ type: 'addHP', payload: -hp }]

describe('[row 31] a synchronous action', () => {
  const thrall = (): any =>
    createContainer(Hero)
      .addAcceptor('setHP', { mutator: (m: any, { hp }: { hp: number }) => { m.hp = m.hp + hp } })
      .addActions({
        hit: () => [{ type: 'setHP', payload: { hp: -3 } }],
        heal: () => [{ type: 'setHP', payload: { hp: 6 } }],
      })
      .create({ hp: 10000, mp: 0 })

  it('[row 31] the proposal of the action is accepted at the call: the model is written when the call returns', () => {
    const t = thrall()
    t.actions.hit()
    expect(t.model.hp).toBe(9997)
    t.actions.heal()
    expect(t.model.hp).toBe(10003)
  })

  it('[row 31][N20] the bound function returns a promise that resolves with undefined, and the step is already done', async () => {
    const t = thrall()
    const p = t.actions.hit()
    expect(p).toBeInstanceOf(Promise)
    expect(t.stepId).toBe(1)
    await expect(p).resolves.toBeUndefined()
  })

  it('[row 31] an action takes arguments, and builds its proposal from them alone (it reads no model)', () => {
    const f: any = createContainer(Hero)
      .addAcceptor('addHP', { mutator: (m: any, hp: number) => { m.hp += hp } })
      .addActions({ heal: (hp: number, times: number) => Array.from({ length: times }, () => ({ type: 'addHP', payload: hp })) })
      .create({ hp: 1, mp: 0 })
    f.actions.heal(2, 3)
    expect(f.model.hp).toBe(7)
    expect(f.stepId).toBe(1) // one proposal, one step
  })

  it('[row 31] an action that composes other proposals is one proposal, one step (1.9 "compose actions")', () => {
    const f: any = createContainer(Hero)
      .addAcceptor('addHP', { mutator: (m: any, hp: number) => { m.hp += hp } })
      .addActions({ hitTwice: () => compose(hit(5), hit(5)), hitAtomic: () => all(hit(5), hit(5)) })
      .create({ hp: 10, mp: 0 })
    f.actions.hitTwice()
    expect(f.model.hp).toBe(0)
    expect(f.stepId).toBe(1)
    f.actions.hitAtomic()
    expect(f.model.hp).toBe(-10)
    expect(f.stepId).toBe(2)
  })

  it('[row 31] an action that proposes nothing is a proposal without mutation: rejected, no step', () => {
    const f: any = createContainer(Hero).addActions({ nothing: () => [] }).create({ hp: 1, mp: 0 })
    f.actions.nothing()
    expect(f.stepId).toBe(0)
    expect(f.lastProposal.status).toBe('rejected')
    expect(f.lastProposal.accepted).toEqual([])
    expect(f.lastProposal.rejected).toEqual([])
  })

  it('[row 31] two instances of one factory have actions of their own', () => {
    const User = model('User', { name: str })
    const factory: any = createContainer(User)
      .addAcceptor('setName', { mutator: (m: any, name: string) => { m.name = name } })
      .addActions({ rename: (name: string) => [{ type: 'setName', payload: name }] })
    const a = factory.create({ name: 'a' })
    const b = factory.create({ name: 'b' })
    expect(a.actions.rename).not.toBe(b.actions.rename)
    a.actions.rename('z')
    expect([a.model.name, b.model.name]).toEqual(['z', 'b'])
  })
})

describe('[row 32] an action declared by the name of an acceptor', () => {
  it('[row 32] `rename: "setName"` proposes that mutation with the argument as its payload', () => {
    const User = model('User', { name: str })
    const user: any = createContainer(User)
      .addAcceptor('setName', { mutator: (m: any, { name }: { name: string }) => { m.name = name } })
      .addActions({ rename: 'setName' })
      .create({ name: 'Fraktos' })
    user.actions.rename({ name: 'Fraktar' })
    expect(user.model.name).toBe('Fraktar')
    expect(user.lastProposal.accepted.map((x: any) => x.mutation)).toEqual([{ type: 'setName', payload: { name: 'Fraktar' } }])
  })
})

describe('[row 33] isAllowed, checked when the action is called', () => {
  const potion = (): any =>
    createContainer(Hero)
      .addAcceptor('addHP', { mutator: (m: any, hp: number) => { m.hp += hp } })
      .addControlState('IS_ALIVE', ({ data }: any) => data.hp > 0)
      .addActions({
        hit: (hp: number) => [{ type: 'addHP', payload: -hp }],
        heal: {
          isAllowed: ({ controlStates }: any) => controlStates.includes('IS_ALIVE'),
          action: (hp: number) => [{ type: 'addHP', payload: hp }],
        },
      })

  it('[row 33] an allowed action is presented', () => {
    const f = potion().create({ hp: 1, mp: 0 })
    f.actions.heal(5)
    expect(f.model.hp).toBe(6)
    expect(f.stepId).toBe(1)
  })

  it('[row 33] an action that is not allowed presents nothing: no write, no step, no batch; the promise resolves undefined [N20]', async () => {
    const f = potion().create({ hp: 0, mp: 0 })
    const batches: any[] = []
    f.container.subscribe((b: any) => batches.push(b))
    await expect(f.actions.heal(5)).resolves.toBeUndefined()
    expect(f.model.hp).toBe(0)
    expect(f.stepId).toBe(0)
    expect(batches).toEqual([])
  })

  it('[row 33] the gate reads the control states of the last step: it opens and closes with the model', () => {
    const f = potion().create({ hp: 1, mp: 0 })
    f.actions.hit(1) // dead
    expect(states(f)).toEqual([])
    f.actions.heal(5) // not allowed
    expect(f.model.hp).toBe(0)
    f.actions.hit(-3) // alive again (the proposal is not gated)
    expect(states(f)).toEqual(['IS_ALIVE'])
    f.actions.heal(1)
    expect(f.model.hp).toBe(4)
  })

  it('[row 33] a call that is not allowed does not run the action function (it is not asked for a proposal)', () => {
    let asked = 0
    const f: any = createContainer(Hero)
      .addAcceptor('addHP', { mutator: (m: any, hp: number) => { m.hp += hp } })
      .addActions({ never: { isAllowed: () => false, action: () => { asked++; return [{ type: 'addHP', payload: 1 }] } } })
      .create({ hp: 1, mp: 0 })
    f.actions.never()
    expect(asked).toBe(0)
    expect(f.model.hp).toBe(1)
  })

  it('[row 33][R3 T7][S17][Q 1] a call that is not allowed makes a discarded record: UNAUTHORIZED, seq taken, step unchanged, published, journaled, no batch', async () => {
    const journal: any[] = []
    const f = potion().create({ hp: 0, mp: 0 }, { journal: (o: any) => { journal.push(o) } })
    const batches: any[] = []
    f.container.subscribe((b: any) => batches.push(b))
    await f.actions.heal(5)
    expect(f.lastProposal).toMatchObject({
      seq: 1, step: 0, status: 'discarded', action: 'heal',
      reason: { code: 'UNAUTHORIZED', meta: { controlStates: [] } },
      accepted: [], rejected: [], failed: [],
    })
    expect(Object.isFrozen(f.lastProposal)).toBe(true)
    expect(journal).toEqual([f.lastProposal])
    expect(f.stepId).toBe(0)
    expect(batches).toEqual([])
  })
})
