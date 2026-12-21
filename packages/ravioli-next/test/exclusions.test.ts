/**
 * R2, exclusions (parity row 67) and the atomicity of a step that breaks one (row 80). Oracle: 1.9 `excludes.spec.ts`
 * and `atomicStep.spec.ts` (the part "an exclusion which broke", lines 161 to 254).
 *
 * Decisions that differ from 1.9:
 *  - [Q13] every error is a `CrafterError`; the tests read the 1.9 messages (pair, step, names), the codes are Ravioli's own and
 *    not named by the contract yet.
 *  - [N20b / N21b, arbiter's reading: the contract is silent on exclusions] an exclusion checked at the end of the step is a commit
 *    check: when it breaks, the WHOLE proposal is undone (the items accepted before included), the step number does not move,
 *    no observer wakes, and the promise of the bound action REJECTS with the error. In 1.9 the step threw synchronously.
 *  - [N24] the 1.9 `attempt` is removed: "the attempt of whoever asked" is the promise of the bound action.
 * Red until the package exports the builder calls (`addControlState`, `addExclusion`).
 */
import { CrafterError, createContainer, doorBase, doorInput, doorWithActions, list, model, num, rejection, states, watch } from './step-rig'

const mk = (factory: any, input: any = doorInput): any => factory.create(input)

describe('[row 67] exclusions, declared (checked at create)', () => {
  it('[row 67] three states that are never true together are accepted', () => {
    const f = mk(doorBase().addExclusion(['OPEN', 'CLOSED', 'LOCKED']))
    expect(states(f)).toEqual(['CLOSED'])
  })

  it('[row 67] fewer than two names is refused [Q13]', () => {
    expect(() => mk(doorBase().addExclusion(['OPEN']), { door: 'open', lights: false, broken: false })).toThrow(/two control states at least, got 1/)
    expect(() => mk(doorBase().addExclusion(['OPEN']))).toThrow(CrafterError)
  })

  it('[row 67] an unknown control state is refused, and named', () => {
    expect(() => mk(doorBase().addExclusion(['OPEN', 'AJAR']))).toThrow(/refers to AJAR, which is not a control state/)
  })

  it('[row 67] a control state excluded with itself is refused', () => {
    expect(() => mk(doorBase().addExclusion(['OPEN', 'OPEN']))).toThrow(/names OPEN twice/)
  })

  it('[row 67] a state that implies the other through an and tree is refused', () => {
    const f = doorBase()
      .addControlState('OPEN_AND_LIT', { and: ['OPEN', ({ data }: any) => data.lights] })
      .addExclusion(['OPEN', 'OPEN_AND_LIT'])
    expect(() => mk(f)).toThrow(/OPEN_AND_LIT implies OPEN: OPEN_AND_LIT could never be true/)
  })

  it('[row 67] an implication is seen through an alias and a nested and', () => {
    const f = doorBase()
      .addControlState('DOOR_IS_OPEN', 'OPEN')
      .addControlState('SHOWN', { and: [{ and: ['DOOR_IS_OPEN', () => true] }, () => true] })
      .addExclusion(['OPEN', 'SHOWN'])
    expect(() => mk(f)).toThrow(/SHOWN implies OPEN/)
  })

  it('[row 67] an or is an implication only when every branch implies', () => {
    const fine = doorBase()
      .addControlState('AJAR_OR_OPEN', { or: ['OPEN', () => false] })
      .addExclusion(['CLOSED', 'AJAR_OR_OPEN'])
    expect(() => mk(fine)).not.toThrow()
    const bad = doorBase()
      .addControlState('OPEN_OR_ALIAS', { or: ['OPEN', { and: ['OPEN', () => true] }] })
      .addExclusion(['OPEN', 'OPEN_OR_ALIAS'])
    expect(() => mk(bad)).toThrow(/OPEN_OR_ALIAS implies OPEN/)
  })

  it('[row 67] an exclusion already broken at creation is refused, naming the pair', () => {
    const f = doorBase().addControlState('ANY', () => true).addExclusion(['CLOSED', 'ANY'])
    expect(() => mk(f)).toThrow(/CLOSED and ANY are both true in the initial state, at creation/)
    expect(() => mk(f)).toThrow(CrafterError)
  })

  it('[row 67][F1, F2] an exclusion added to a piece is a new factory: an instance of the piece does not have it', () => {
    const base = doorBase().addControlState('ANY', () => true)
    const excluded = base.addExclusion(['CLOSED', 'ANY'])
    expect(excluded).not.toBe(base)
    expect(() => mk(base)).not.toThrow() // the piece it was called on is unchanged
    expect(() => mk(excluded)).toThrow(/both true in the initial state/)
  })
})

describe('[row 67] exclusions, at each step', () => {
  const broken = (): any =>
    doorWithActions(
      doorBase()
        .addControlState('BROKEN', ({ data }: any) => data.broken)
        .addExclusion(['CLOSED', 'BROKEN']),
    ).create(doorInput)

  it('[row 67] a run that never breaks one goes through', () => {
    const f = doorWithActions(doorBase().addExclusion(['OPEN', 'CLOSED', 'LOCKED'])).create(doorInput)
    f.actions.open()
    f.actions.lock()
    expect(states(f)).toEqual(['LOCKED'])
  })

  it('[row 67][N21b reading] the step that breaks one rejects the promise, with the pair, the step and the proposal named', async () => {
    const f = broken()
    const e = await rejection(f.actions.breakIt())
    expect(e).toBeInstanceOf(CrafterError)
    expect(String(e.message)).toMatch(/Excluded control states CLOSED and BROKEN are both true at step 1/)
    expect(String(e.message)).toMatch(/breakIt/)
  })

  it('[row 67] several declarations are all checked', async () => {
    const f = doorWithActions(
      doorBase()
        .addControlState('BROKEN', ({ data }: any) => data.broken)
        .addExclusion(['OPEN', 'LOCKED'])
        .addExclusion(['LOCKED', 'BROKEN']),
    ).create({ door: 'locked', lights: false, broken: false })
    const e = await rejection(f.actions.breakIt())
    expect(String(e.message)).toMatch(/LOCKED and BROKEN/)
  })

  it('[row 67] the previous control states are kept, as when a predicate throws', async () => {
    const f = broken()
    await rejection(f.actions.breakIt())
    expect(states(f)).toEqual(['CLOSED'])
  })

  it('[row 67] a proposal that was not made by an action is named by its mutations', async () => {
    const f = broken()
    const e = await rejection(f.actions.raw({ type: 'breakIt' }))
    expect(String(e.message)).toMatch(/breakIt/)
  })
})

describe('[row 80] a step is atomic: a broken exclusion writes nothing', () => {
  const Atom = model('Atom', { a: num, list: list(num), nested: model('Nested', { n: num }) })
  const initial = () => ({ a: 0, list: [] as number[], nested: { n: 0 } })
  const excluded = (): any =>
    createContainer(Atom)
      .addAcceptor('setA', {
        mutator: (m: any, n: number) => { m.a = n; m.list.push(n); m.nested.n = n },
      })
      .addActions({ setA: (n: number) => [{ type: 'setA', payload: n }] })
      .addControlState('P', ({ data }: any) => data.a >= 1)
      .addControlState('Q', ({ data }: any) => data.a >= 1)
      .addControlState('LOW', ({ data }: any) => data.a < 1)
      .addExclusion(['P', 'Q'])
      .create(initial())

  it('[row 80] the model, the step number and the control states are as they were; the nodes are the same nodes', async () => {
    const f = excluded()
    const listBefore = f.model.list
    const nestedBefore = f.model.nested
    const e = await rejection(f.actions.setA(1))
    expect(String(e.message)).toMatch(/Excluded control states/)
    expect(f.model.a).toBe(0)
    expect(f.model.list.toArray()).toEqual([])
    expect(f.model.nested.n).toBe(0)
    expect(f.model.list).toBe(listBefore)
    expect(f.model.nested).toBe(nestedBefore)
    expect(f.stepId).toBe(0)
    expect(states(f)).toEqual(['LOW'])
  })

  it('[row 80] an observer of the model sees nothing of the step', async () => {
    const f = excluded()
    const seen: number[] = []
    const w = watch(f, () => seen.push(f.model.a + f.model.list.length))
    await rejection(f.actions.setA(1))
    w.stop()
    expect(seen).toEqual([0])
  })

  it('[row 80] no batch leaves, and the next step is taken from the state before the failure, with the next number', async () => {
    const f = excluded()
    const batches: any[] = []
    f.container.subscribe((b: any) => batches.push(b))
    await rejection(f.actions.setA(1))
    expect(batches).toEqual([])
    f.actions.setA(-1)
    expect(f.model.a).toBe(-1)
    expect(f.model.list.toArray()).toEqual([-1])
    expect(f.model.nested.n).toBe(-1)
    expect(f.stepId).toBe(1)
    expect(batches.length).toBe(1)
    expect(states(f)).toEqual(['LOW'])
  })

  it('[row 80] the error is a CrafterError [Q13]', async () => {
    expect(await rejection(excluded().actions.setA(1))).toBeInstanceOf(CrafterError)
  })
})
