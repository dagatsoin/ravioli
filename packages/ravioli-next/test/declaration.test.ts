/**
 * R2, declaration (parity rows 1, 2, 7, 8). Oracle: 1.9 `container.spec.ts` (instance isolation, control states, the two
 * declaration errors, `Mutations`), `acceptor.spec.ts`.
 *
 * Decisions that differ from 1.9:
 *  - [General form] `createContainer(schema)` takes a Crafter model type (1.9: `createContainer<Model>()` and a plain object).
 *  - [Q13] declaration errors are `CrafterError`s; the 1.9 messages are kept as the oracle of what they say.
 *  - [F1, F2] a builder call returns a NEW factory (1.9 returned `this`): a second acceptor on a name throws at the call, on the
 *    factory it is called on, and leaves that factory unchanged.
 * The builder's own immutability tests are in builder.test.ts (not duplicated here). Red until the package exists.
 */
import { CrafterError, createContainer, Hero, heroBase, model, refuse, str } from './step-rig'

const User = model('User', { name: str })
const userFactory = (): any =>
  createContainer(User)
    .addAcceptor('setName', { mutator: (m: any, { name }: { name: string }) => { m.name = name } })
    .addActions({ rename: (p: { name: string }) => [{ type: 'setName', payload: p }] })

describe('[row 1, 2] the typed chain and create', () => {
  it('[row 1] createContainer(schema) returns a factory with the seven builder calls and create', () => {
    const f: any = createContainer(Hero)
    for (const call of [
      'addAcceptor', 'addControlState', 'addExclusion', 'addActions', 'setRepresentation', 'setStaticRepresentation', 'addStepReaction', 'create',
    ]) expect([call, typeof f[call]]).toEqual([call, 'function'])
  })

  it('[row 1] the schema is checked: a value that is not a model type is a CrafterError, at the call or at create [Q13]', () => {
    expect(() => (createContainer as any)(42).create({})).toThrow(CrafterError)
    expect(() => (createContainer as any)(undefined).create({})).toThrow(CrafterError)
  })

  it('[row 2] create builds the model from the input, which the model shows; the input is not the model', () => {
    const input = { hp: 3, mp: 4 }
    const f = createContainer(Hero).create(input) as any
    expect([f.model.hp, f.model.mp]).toEqual([3, 4])
    expect(input).toEqual({ hp: 3, mp: 4 })
  })

  it('[row 2] control states are computed at creation', () => {
    const f = heroBase()
      .addControlState('IS_ALIVE', ({ data }: any) => data.hp > 0)
      .addControlState('IS_DEAD', ({ data }: any) => data.hp <= 0)
      .create({ hp: 3, mp: 0 })
    expect(f.controlStates).toContain('IS_ALIVE')
    expect(f.controlStates).not.toContain('IS_DEAD')
  })

  it('[row 2] the step number starts at 0, and there is no outcome before the first proposal', () => {
    const f = userFactory().create({ name: 'Fraktos' })
    expect(f.stepId).toBe(0)
    expect(f.lastProposal).toBeUndefined()
  })

  it('[row 2] instances are isolated: an action on one changes nothing in another', () => {
    const User0 = userFactory()
    const player0 = User0.create({ name: 'Fraktos' })
    const player1 = User0.create({ name: 'Glados' })
    player0.actions.rename({ name: 'Fraktar' })
    expect(player0.model.name).toBe('Fraktar')
    expect(player1.model.name).toBe('Glados')
    expect(player0.stepId).toBe(1)
    expect(player1.stepId).toBe(0)
  })

  it('[row 2] create validates the control state trees and the exclusions of the whole declaration', () => {
    const f = heroBase().addControlState('A', 'MISSING')
    expect(() => f.create({ hp: 1, mp: 1 })).toThrow(/A refers to MISSING/)
    const g = heroBase().addControlState('A', () => true).addExclusion(['A', 'A'])
    expect(() => g.create({ hp: 1, mp: 1 })).toThrow(/names A twice/)
  })
})

describe('[row 8] declaration errors', () => {
  it('[row 8] a second acceptor bound to the same mutation is refused at the call, by name [Q13]', () => {
    const hero = createContainer(Hero).addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
    expect(() => hero.addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp * 2 } })).toThrow(/already an acceptor bound to setHP/)
    expect(() => hero.addAcceptor('setHP', { mutator: () => undefined })).toThrow(CrafterError)
  })

  it('[row 8][F2] the refused call leaves the factory as it was: its instances still run the first acceptor', () => {
    const hero: any = createContainer(Hero).addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
      .addActions({ raw: (...items: any[]) => items })
    try { hero.addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp * 2 } }) } catch { /* refused */ }
    const f = hero.create({ hp: 1, mp: 1 })
    f.actions.raw({ type: 'setHP', payload: 5 })
    expect(f.model.hp).toBe(5)
  })

  it('[row 8] a second control state with the same name is refused at the call, by name [Q13]', () => {
    const hero = createContainer(Hero).addControlState('IS_ALIVE', ({ data }: any) => data.hp > 0)
    expect(() => hero.addControlState('IS_ALIVE', ({ data }: any) => data.hp > 10)).toThrow(/already a control state called IS_ALIVE/)
    expect(() => hero.addControlState('IS_ALIVE', () => true)).toThrow(CrafterError)
  })
})

describe('[row 7] Mutations, a phantom property', () => {
  it('[row 7] reading `Mutations` throws: the property only carries a type', () => {
    const hero: any = createContainer(Hero)
    expect(() => hero.Mutations).toThrow(/typing purpose only/)
    expect(() => hero.Mutations).toThrow(CrafterError)
  })

  it('[row 7] it still throws after builder calls', () => {
    const hero: any = createContainer(Hero).addAcceptor('setHP', { mutator: () => undefined }).addControlState('A', () => true)
    expect(() => hero.Mutations).toThrow(/typing purpose only/)
  })
})

describe('[row 23] an acceptor binds a mutation type (the typed condition and mutator)', () => {
  const comp: any = createContainer(User)
    .addAcceptor('setName', {
      condition: (_m: any, { name }: { name: string }) => name.length > 5 || refuse('SHORT'),
      mutator: (m: any, { name }: { name: string }) => { m.name = name },
    })
    .addActions({ setName: (p: { name: string }) => [{ type: 'setName', payload: p }] })

  it('[row 23] the condition decides, the mutator writes what was accepted (acceptor.spec.ts)', () => {
    const f = comp.create({ name: 'Fraktar' })
    f.actions.setName({ name: 'Fraktos' })
    expect(f.model.name).toBe('Fraktos')
    f.actions.setName({ name: 'Frak' })
    expect(f.model.name).toBe('Fraktos')
    expect(f.lastProposal.rejected[0].reason).toEqual({ code: 'SHORT' })
  })

  it('[row 23] the payload goes to the condition and to the mutator as it was proposed, the model as the Crafter instance', () => {
    const seen: any[] = []
    const f = createContainer(Hero)
      .addAcceptor('probe', {
        condition: (m: any, p: any) => { seen.push(['condition', m.hp, p]); return true },
        mutator: (m: any, p: any) => { seen.push(['mutator', m.hp, p]) },
      })
      .addActions({ raw: (...items: any[]) => items })
      .create({ hp: 7, mp: 1 }) as any
    const payload = { deep: { x: 1 } }
    f.actions.raw({ type: 'probe', payload })
    expect(seen).toEqual([['condition', 7, payload], ['mutator', 7, payload]])
    expect(seen[0][2]).toBe(payload)
  })
})
