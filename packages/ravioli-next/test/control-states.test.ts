/**
 * R2, control states (parity rows 62 to 66, and the control state part of row 2). Oracle: 1.9 `controlStateTree.spec.ts`,
 * `controlState.spec.ts`, `reactivity.spec.ts`, `atomicStep.spec.ts:220`, `unchangedStep.spec.ts:167`.
 *
 * Decisions that differ from 1.9, each named at its test:
 *  - [Q13, errors] every error of a declaration is a `CrafterError` (Ravioli's own codes, not named by the contract: the
 *    tests read the 1.9 message, which says the control state and the cause);
 *  - [N20b / N21b, arbiter's reading: the contract is silent on predicates] control states are computed inside the step
 *    (rows 65). A predicate that throws is a commit check that fails at the end of the root transaction: the WHOLE proposal
 *    is undone and the promise of the bound action rejects with the error. (1.9: the step threw synchronously, as before.)
 *  - [3.11 of 1.9 is not ported] "a tree added once the container exists" cannot happen: a factory is immutable and an
 *    instance does not follow it (F2, F4, F5; builder.test.ts 38, 40, 41).
 * Provisional names: see step-rig.ts. Red until the package exports them.
 */
import {
  ALIVE, bool, compose, CrafterError, createContainer, hero, heroBase, MANA, model, num, refuse, rejection, states, str, watch, WOUNDED,
} from './step-rig'

const guarded = {
  condition: (_m: any, hp: number) => hp >= 0 || refuse('NEG'),
  mutator: (m: any, hp: number) => { m.hp = hp },
}

describe('[row 62] a function predicate', () => {
  it('[row 62] activates on true, stays quiet on false, and reads the data', () => {
    expect(states(hero({ YES: () => true, NO: () => false }))).toEqual(['YES'])
    expect(states(hero({ ALIVE }, { hp: 0, mp: 5 }))).toEqual([])
    expect(states(hero({ ALIVE }))).toEqual(['ALIVE'])
  })

  it('[row 62] reads the control states of the step before', () => {
    const f = hero({
      ALIVE,
      WAS_ALIVE: ({ previousControlStates }: any) => previousControlStates.includes('ALIVE'),
    })
    expect(states(f)).toEqual(['ALIVE'])
    f.actions.setHP(4)
    expect(states(f)).toEqual(['ALIVE', 'WAS_ALIVE'])
  })

  it('[row 62] reads the mutations accepted by the step (and only those)', () => {
    const f = hero({
      HEALED: ({ acceptedMutations }: any) => acceptedMutations.some((m: any) => m.type === 'setHP'),
    })
    expect(states(f)).toEqual([])
    f.actions.setHP(4)
    expect(states(f)).toEqual(['HEALED'])
    f.actions.setMP(9)
    expect(states(f)).toEqual([])
  })

  it('[row 62] a predicate is given the set from the step before: [] at creation, then the set of the step', () => {
    const seen: string[][] = []
    const f = hero({
      ALIVE,
      WOUNDED,
      SPY: ({ previousControlStates }: any) => { seen.push([...previousControlStates].sort()); return false },
    }, { hp: 3, mp: 5 })
    f.actions.setHP(9)
    expect(seen).toEqual([[], ['ALIVE', 'WOUNDED']])
  })

  it('[row 62] a predicate that does not return a boolean is refused at creation, and names the control state [Q13]', () => {
    expect(() => hero({ ALIVE: () => undefined })).toThrow(/control state ALIVE returned undefined/)
    expect(() => hero({ ALIVE: () => undefined })).toThrow(CrafterError)
  })

  it('[row 62] a predicate that throws at creation names the control state, whatever it threw [Q13]', () => {
    expect(() => hero({ ALIVE: () => { throw new Error('no hp field') } })).toThrow(/control state ALIVE threw: no hp field/)
    expect(() => hero({ CURSED: () => { throw 'cursed' } })).toThrow(/control state CURSED threw: cursed/)
    expect(() => hero({ ALIVE: () => { throw new Error('x') } })).toThrow(CrafterError)
  })
})

describe('[row 63] predicate trees', () => {
  it('[row 63] and / or / not / a bare name (an alias)', () => {
    expect(states(hero({ ALIVE, WOUNDED, HURT: { and: ['ALIVE', 'WOUNDED'] } }, { hp: 3, mp: 5 }))).toEqual(['ALIVE', 'HURT', 'WOUNDED'])
    expect(states(hero({ ALIVE, WOUNDED, HURT: { and: ['ALIVE', 'WOUNDED'] } }))).toEqual(['ALIVE'])
    expect(states(hero({ ALIVE, WOUNDED, ANY: { or: ['ALIVE', 'WOUNDED'] } }))).toEqual(['ALIVE', 'ANY'])
    expect(states(hero({ ALIVE, MANA, ANY: { or: ['ALIVE', 'MANA'] } }, { hp: 0, mp: 0 }))).toEqual([])
    expect(states(hero({ ALIVE, DEAD: { not: 'ALIVE' } }))).toEqual(['ALIVE'])
    expect(states(hero({ ALIVE, DEAD: { not: 'ALIVE' } }, { hp: 0, mp: 5 }))).toEqual(['DEAD'])
    expect(states(hero({ ALIVE, KICKING: 'ALIVE' }))).toEqual(['ALIVE', 'KICKING'])
  })

  it('[row 63] a not negates a name, a previous leaf, an and, an or; a doubled not gives the value back', () => {
    const f = hero({
      WOUNDED,
      CALM: { not: { previous: 'WOUNDED' } },
      NOT_BOTH: { not: { and: ['WOUNDED', 'MANA'] } },
      NEITHER: { not: { or: ['WOUNDED', 'MANA'] } },
      TWICE: { not: { not: 'WOUNDED' } },
      MANA,
    }, { hp: 3, mp: 5 })
    expect(states(f)).toEqual(['CALM', 'MANA', 'TWICE', 'WOUNDED'])
  })

  it('[row 63] and and or take one member, three members or more, mixed leaves, and nest; a deep tree resolves', () => {
    expect(states(hero({ ALIVE, READY: { and: ['ALIVE'] }, ONE: { or: ['ALIVE'] } }))).toEqual(['ALIVE', 'ONE', 'READY'])
    expect(states(hero({ ALIVE, MANA, WOUNDED, READY: { and: ['ALIVE', 'MANA', { not: 'WOUNDED' }] } }))).toEqual(['ALIVE', 'MANA', 'READY'])
    expect(states(hero({ ALIVE, MANA, WOUNDED, READY: { and: [{ or: ['WOUNDED', 'MANA'] }, 'ALIVE'] } }))).toEqual(['ALIVE', 'MANA', 'READY'])
    let tree: any = 'ALIVE'
    for (let depth = 0; depth < 10; depth++) tree = { and: [{ or: [tree, { not: 'MANA' }] }, 'ALIVE'] }
    expect(states(hero({ ALIVE, MANA, DEEP: tree }))).toEqual(['ALIVE', 'DEEP', 'MANA'])
  })

  it('[row 63] references chain, a name may be declared after its user (forward reference), the order does not matter', () => {
    expect(states(hero({ ALIVE, DEAD: { not: 'ALIVE' }, GHOST: 'DEAD' }, { hp: 0, mp: 5 }))).toEqual(['DEAD', 'GHOST'])
    expect(states(hero({ KICKING: 'ALIVE', ALIVE }))).toEqual(['ALIVE', 'KICKING'])
    const first = hero({ ALIVE, HURT: { and: ['ALIVE', 'WOUNDED'] }, WOUNDED }, { hp: 3, mp: 5 })
    const second = hero({ WOUNDED, ALIVE, HURT: { and: ['ALIVE', 'WOUNDED'] } }, { hp: 3, mp: 5 })
    expect(states(first)).toEqual(states(second))
    expect(states(hero({ ALIVE, WOUNDED, A: { and: ['ALIVE', 'ALIVE'] }, B: { or: ['A', 'ALIVE'] } }))).toEqual(['A', 'ALIVE', 'B'])
  })

  it('[row 63] an unknown name is refused at create, by the control state and the name [Q13]', () => {
    expect(() => hero({ ALIVE, KICKING: 'NOPE' })).toThrow(/KICKING refers to NOPE/)
    expect(() => hero({ ALIVE, WAS: { previous: 'NOPE' } })).toThrow(/WAS refers to NOPE/)
    expect(() => hero({ ALIVE, KICKING: 'NOPE' })).toThrow(CrafterError)
  })

  it('[row 63] a cycle is refused at create, and the path is told; a previous leaf is no cycle [Q13]', () => {
    expect(() => hero({ LOOP: 'LOOP' })).toThrow(/cycle: LOOP -> LOOP/)
    expect(() => hero({ X: 'Y', Y: 'X' })).toThrow(/cycle/)
    expect(() => hero({ X: 'Y', Y: 'Z', Z: 'X' })).toThrow(/cycle: X -> Y -> Z -> X/)
    expect(() => hero({ X: 'Y', Y: 'Z', Z: 'X' })).toThrow(CrafterError)
    expect(states(hero({ STILL: { previous: 'STILL' } }))).toEqual([])
  })

  it('[row 63] a malformed predicate is refused at create [Q13]', () => {
    expect(() => hero({ ALIVE, ANY: { ors: ['ALIVE'] } })).toThrow(/unknown predicate key: ors/)
    expect(() => hero({ ANY: {} })).toThrow(/got nothing/)
    expect(() => hero({ ALIVE, ANY: { and: ['ALIVE'], or: ['ALIVE'] } })).toThrow(/got and, or/)
    expect(() => hero({ ALIVE, READY: { and: [] } })).toThrow(/READY has an empty and/)
    expect(() => hero({ ALIVE, READY: { or: [] } })).toThrow(/READY has an empty or/)
    expect(() => hero({ ALIVE, READY: { and: 'ALIVE' } })).toThrow(/READY expects an array in and, got string/)
    expect(() => hero({ ANY: { not: undefined } })).toThrow(/ANY has an empty not/)
    expect(() => hero({ ANY: null })).toThrow(/malformed predicate: null/)
    expect(() => hero({ ANY: 3 })).toThrow(/malformed predicate: number/)
    expect(() => hero({ ANY: true })).toThrow(/malformed predicate: boolean/)
    expect(() => hero({ ALIVE, WAS_ALIVE: { previous: 3 } })).toThrow(/WAS_ALIVE expects a control state name in previous, got number/)
    expect(() => hero({ ALIVE, WAS_ALIVE: { previous: ['ALIVE'] } })).toThrow(/WAS_ALIVE expects a control state name in previous, got an array/)
    expect(() => hero({ ANY: {} })).toThrow(CrafterError)
  })

  it('[row 63] previous: true when the state held at the previous step, false at creation, only the step before', () => {
    const machine = { WOUNDED, WAS_WOUNDED: { previous: 'WOUNDED' } }
    expect(states(hero(machine, { hp: 3, mp: 5 }))).toEqual(['WOUNDED'])
    const f = hero(machine)
    f.actions.setHP(3)
    expect(states(f)).toEqual(['WOUNDED'])
    f.actions.setHP(9)
    expect(states(f)).toEqual(['WAS_WOUNDED'])
    f.actions.setHP(8)
    expect(states(f)).toEqual([])
    const g = hero({ ALIVE, WOUNDED, RECOVERING: { and: ['ALIVE', { previous: 'WOUNDED' }] } }, { hp: 3, mp: 5 })
    g.actions.setHP(9)
    expect(states(g)).toEqual(['ALIVE', 'RECOVERING'])
  })

  it('[row 63] A and not A are never true together, over a range', () => {
    for (let hp = -3; hp <= 10; hp++) {
      const s = states(hero({ ALIVE, DEAD: { not: 'ALIVE' } }, { hp, mp: 5 }))
      expect(s.includes('ALIVE') && s.includes('DEAD')).toBe(false)
      expect(s.includes('ALIVE') || s.includes('DEAD')).toBe(true)
    }
  })
})

describe('[row 62, 64] control states, followed through a run', () => {
  it('[row 62] computed at creation (no previous, no mutations), recomputed after an accepted step', () => {
    const machine = { ALIVE, WOUNDED, WAS_WOUNDED: { previous: 'WOUNDED' } }
    const f = hero(machine, { hp: 3, mp: 5 })
    expect(states(f)).toEqual(['ALIVE', 'WOUNDED'])
    f.actions.setHP(9)
    expect(states(f)).toEqual(['ALIVE', 'WAS_WOUNDED'])
  })

  it('[row 64] `controlStates` is observable: an observer runs when it changes', () => {
    const f = hero({ ALIVE, DEAD: { not: 'ALIVE' } })
    const seen: string[][] = []
    const w = watch(f, () => seen.push([...f.controlStates]))
    f.actions.setHP(0)
    expect(seen).toEqual([['ALIVE'], ['DEAD']])
    w.stop()
  })

  it('[row 64] the step number and the control states are read together: one wake-up for one step', () => {
    const f = hero({ ALIVE })
    const w = watch(f, () => { void f.stepId; void f.controlStates.length })
    f.actions.setHP(0)
    expect(w.runs()).toBe(2)
    w.stop()
  })

  it('[row 62, 63] the application model of controlState.spec.ts: previous, and, or, not over a login / sync scenario', () => {
    // 1.9 "Use case with declarative control state", on a flat model (the services list is a count).
    const App = model('App', { servicesUp: num, loginStatus: str, isSynchronised: bool, userId: str })
    const set = (key: string) => ({ mutator: (m: any, v: any) => { m[key] = v } })
    const app = createContainer(App)
      .addControlState('ON', ({ data }: any) => data.servicesUp >= 8)
      .addControlState('OFF', ({ data }: any) => data.servicesUp < 8)
      .addControlState('RESTORED', ({ data }: any) => !!data.userId)
      .addControlState('SYNCHRONISED', ({ data }: any) => data.isSynchronised)
      .addControlState('LOGGED_ONLINE', ({ data }: any) => data.loginStatus === 'loggedOnline')
      .addControlState('LOGGED_OFFLINE', ({ data }: any) => data.loginStatus === 'loggedOffline')
      .addControlState('LOGGED_OUT', ({ data }: any) => data.loginStatus === 'loggedOut')
      .addControlState('RUNNING_ONLINE', {
        or: [
          { and: [{ previous: 'LOGGED_OUT' }, 'SYNCHRONISED', 'LOGGED_ONLINE'] },
          { and: [{ previous: 'LOGGED_ONLINE' }, 'SYNCHRONISED', 'LOGGED_ONLINE'] },
          { and: [{ previous: 'RUNNING_OFFLINE' }, 'SYNCHRONISED', 'LOGGED_ONLINE'] },
        ],
      })
      .addControlState('RUNNING_OFFLINE', {
        or: [
          { and: [{ previous: 'LOGGED_OFFLINE' }, 'RESTORED'] },
          { and: [{ previous: 'RUNNING_ONLINE' }, { not: 'LOGGED_OUT' }, { not: 'SYNCHRONISED' }] },
          { and: [{ previous: 'RUNNING_OFFLINE' }, 'LOGGED_OFFLINE', 'RESTORED'] },
        ],
      })
      .addAcceptor('setServices', set('servicesUp'))
      .addAcceptor('setLogin', set('loginStatus'))
      .addAcceptor('setSync', set('isSynchronised'))
      .addAcceptor('setUser', set('userId'))
      .addActions({
        setServices: (v: number) => [{ type: 'setServices', payload: v }],
        setLogin: (v: string) => [{ type: 'setLogin', payload: v }],
        setSync: (v: boolean) => [{ type: 'setSync', payload: v }],
        setUser: (v: string) => [{ type: 'setUser', payload: v }],
        logoutAndDesync: () => compose([{ type: 'setLogin', payload: 'loggedOut' }], [{ type: 'setSync', payload: false }]),
        loginAndSync: () => compose([{ type: 'setLogin', payload: 'loggedOnline' }], [{ type: 'setSync', payload: true }]),
        logoutClear: () => compose(
          [{ type: 'setLogin', payload: 'loggedOut' }], [{ type: 'setUser', payload: '' }], [{ type: 'setSync', payload: false }],
        ),
      })
      .create({ servicesUp: 0, loginStatus: 'loggedOut', isSynchronised: false, userId: '' })
    const a = app.actions
    expect(states(app)).toEqual(['LOGGED_OUT', 'OFF'])
    a.setServices(7)
    expect(states(app)).toEqual(['LOGGED_OUT', 'OFF'])
    a.setServices(8)
    expect(states(app)).toEqual(['LOGGED_OUT', 'ON'])
    a.setLogin('loggedOnline')
    expect(states(app)).toEqual(['LOGGED_ONLINE', 'ON'])
    a.setSync(true)
    expect(states(app)).toEqual(['LOGGED_ONLINE', 'ON', 'RUNNING_ONLINE', 'SYNCHRONISED'])
    a.setSync(false)
    expect(states(app)).toEqual(['LOGGED_ONLINE', 'ON', 'RUNNING_OFFLINE'])
    a.setSync(true)
    expect(states(app)).toEqual(['LOGGED_ONLINE', 'ON', 'RUNNING_ONLINE', 'SYNCHRONISED'])
    a.logoutAndDesync() // several mutations, one step: the predicates see the net result
    expect(states(app)).toEqual(['LOGGED_OUT', 'ON'])
    a.loginAndSync()
    expect(states(app)).toEqual(['LOGGED_ONLINE', 'ON', 'RUNNING_ONLINE', 'SYNCHRONISED'])
    a.logoutClear()
    expect(states(app)).toEqual(['LOGGED_OUT', 'ON'])
    a.setLogin('loggedOffline')
    expect(states(app)).toEqual(['LOGGED_OFFLINE', 'ON'])
    a.setUser('foo')
    expect(states(app)).toEqual(['LOGGED_OFFLINE', 'ON', 'RESTORED', 'RUNNING_OFFLINE'])
    a.setLogin('loggedOnline')
    expect(states(app)).toEqual(['LOGGED_ONLINE', 'ON', 'RESTORED', 'RUNNING_OFFLINE'])
    a.setSync(true)
    expect(states(app)).toEqual(['LOGGED_ONLINE', 'ON', 'RESTORED', 'RUNNING_ONLINE', 'SYNCHRONISED'])
  })
})

describe('[row 65] control states are computed inside the step', () => {
  it('[row 65] a rejected or an unchanged proposal leaves the control states as they were', () => {
    const f = heroBase()
      .addControlState('ALIVE', ALIVE)
      .addControlState('WAS_ALIVE', { previous: 'ALIVE' })
      .addAcceptor('guarded', guarded)
      .create({ hp: 3, mp: 5 })
    f.actions.raw({ type: 'guarded', payload: -1 })
    expect(states(f)).toEqual(['ALIVE'])
    f.actions.raw({ type: 'guarded', payload: 3 }) // no net change
    expect(states(f)).toEqual(['ALIVE'])
  })

  it('[row 65][N21b reading] a predicate that throws at a step undoes the whole proposal: nothing written, step and control states as before, the promise rejects', async () => {
    const f = hero({
      P: ({ data }: any) => { if (data.hp > 5) throw new Error('P broke'); return data.hp >= 1 },
    }, { hp: 1, mp: 5 })
    const before = f.stepId
    const e = await rejection(f.actions.raw({ type: 'setMP', payload: 7 }, { type: 'setHP', payload: 9 }))
    expect(e).toBeInstanceOf(CrafterError)
    expect(String(e.message)).toMatch(/P broke/)
    expect(f.model.hp).toBe(1)
    expect(f.model.mp).toBe(5) // the first item, accepted before the failure, is undone too: a commit check undoes the whole proposal
    expect(f.stepId).toBe(before)
    expect(states(f)).toEqual(['P'])
    // the instance is open again, from the state before the failure
    f.actions.setHP(2)
    expect(f.model.hp).toBe(2)
    expect(f.stepId).toBe(before + 1)
  })

  it('[row 65] an observer of the model sees nothing of a step whose predicate threw', async () => {
    const f = hero({ P: ({ data }: any) => { if (data.hp > 5) throw new Error('P broke'); return true } }, { hp: 1, mp: 5 })
    const seen: number[] = []
    const w = watch(f, () => seen.push(f.model.hp))
    expect(await rejection(f.actions.setHP(9))).toBeInstanceOf(CrafterError)
    w.stop()
    expect(seen).toEqual([1]) // the initial run only
  })
})

describe('[row 66] control states are not computed again when nothing changed', () => {
  it('[row 66] not for a rejected proposal, not for an unchanged one, once for a step', () => {
    let calls = 0
    const f = heroBase()
      .addControlState('SPY', ({ data }: any) => { calls++; return data.hp > 0 })
      .addAcceptor('guarded', guarded)
      .create({ hp: 3, mp: 5 })
    const atCreation = calls
    f.actions.raw({ type: 'guarded', payload: 3 }) // accepted, no net change: unchanged
    expect(f.lastProposal.status).toBe('unchanged')
    f.actions.raw({ type: 'guarded', payload: -1 }) // refused
    expect(f.lastProposal.status).toBe('rejected')
    f.actions.raw({ type: 'ghost' }) // no acceptor
    expect(calls).toBe(atCreation)
    f.actions.raw({ type: 'guarded', payload: 4 }) // a step
    expect(calls).toBe(atCreation + 1)
  })

  it('[row 66] a predicate that reads the accepted mutations is not told of an unchanged proposal', () => {
    const f = hero({ HEALED: ({ acceptedMutations }: any) => acceptedMutations.some((m: any) => m.type === 'setHP') })
    f.actions.setHP(10) // same value: accepted, nothing differs
    expect(f.lastProposal.status).toBe('unchanged')
    expect(f.stepId).toBe(0)
    expect(states(f)).toEqual([])
  })
})
