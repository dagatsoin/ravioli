/**
 * Follow-ups of the review of R2b: what the step must not lose and must not track. Written against the committed R2 code, red
 * for the reason each test names. Tests tagged `[C66b]` stay red until the step state lives in atoms of the model container.
 *
 *  1. an error raised while the root transaction is undone (a `hydrate` that throws) is not lost behind the commit check error;
 *  2. the gate `isAllowed`, the action function and the step reactions run untracked: the calling autorun depends on nothing;
 *  3. [C66b] a computed and a tracker of `instance.container` see the control states;
 *  4. a step reaction that throws and a journal that throws: the step stands, the error is delivered.
 *
 * The contract read: N20b ("an error that undoes the whole proposal (N21b) rejects the promise with that error; it is never
 * swallowed") and N21 ("never swallowed"); for an error of an observer, R2 arbitration section 5 point 4: with `onError` it goes
 * there, otherwise the promise rejects. For an error that comes second to the commit check error the contract does not choose the
 * channel, so test 1 asserts "not lost": the user's `onError`, the rejection (`errors` / `AggregateError`) or `console.error`.
 */
import { inspect } from 'util'
import { custom, model, num } from '@warfog/crafter'
import { CrafterError, createContainer, Hero, heroBase, rejection, states } from './step-rig'
import { Item } from './rig'

// ---- 1. an error on the undo path is not lost --------------------------------------------------------------------------
interface GadgetState { n: number }
class Gadget {
  static armed = false
  static thrown = 0
  static fault = new Error('the hydrate of the gadget broke')
  n = 0
  hydrate(s: GadgetState): void {
    if (Gadget.armed) { Gadget.thrown++; throw Gadget.fault }
    this.n = s.n
  }
  subscribe(_listener: (s: GadgetState) => void): () => void { return () => undefined }
}

const Rigged = model('Rigged', { hp: num, a: Item, b: Item, gadget: custom('Gadget', Gadget) })

const rigged = (options: any = {}): any =>
  createContainer(Rigged)
    .addAcceptor('swapGadget', { mutator: (m: any) => { const g = new Gadget(); g.n = 2; m.gadget = g } })
    .addAcceptor('vacate', { mutator: (m: any) => { m.a = m.b } }) // REQUIRED_SLOT_VACATED at the commit check
    .addActions({ raw: (...items: any[]) => items })
    .create({ hp: 1, a: { label: 'a' }, b: { label: 'b' }, gadget: { $custom: 'Gadget', state: { n: 1 } } }, options)

/** Is `fault` in the rejection (itself, `errors`, `cause`) ? */
const carries = (error: any, fault: unknown): boolean =>
  error === fault || (Array.isArray(error?.errors) && error.errors.includes(fault)) || error?.cause === fault

describe('[review 1] an error raised while the root transaction is undone is not lost', () => {
  const undo = [{ type: 'swapGadget' }, { type: 'vacate' }]

  beforeEach(() => { Gadget.thrown = 0 })
  afterEach(() => { Gadget.armed = false })

  it('[review 1] with onError: the promise rejects with the commit check error, the hydrate error goes to onError', async () => {
    const errors: unknown[] = []
    const f = rigged({ onError: (e: unknown) => errors.push(e) })
    Gadget.armed = true
    const error = await rejection(f.actions.raw(...undo))
    Gadget.armed = false
    expect(error).toBeInstanceOf(CrafterError)
    expect(error.code).toBe('REQUIRED_SLOT_VACATED')
    expect(Gadget.thrown).toBe(1) // the premise: the rollback did hydrate the old object, and it threw
    expect(errors).toContain(Gadget.fault) // N21: never swallowed; it goes where the user said errors go
    expect(f.stepId).toBe(0) // the proposal is undone whole all the same
  })

  it('[review 1] with no onError: the hydrate error is attached to the rejection or logged by console.error, not lost', async () => {
    const f = rigged()
    const logged: unknown[][] = []
    const spy = jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => { logged.push(args) })
    try {
      Gadget.armed = true
      const error = await rejection(f.actions.raw(...undo))
      Gadget.armed = false
      expect(error).toBeDefined()
      expect(Gadget.thrown).toBe(1) // the premise
      const inRejection = carries(error, Gadget.fault)
      const inLog = logged.some(args => args.includes(Gadget.fault))
      expect(inRejection || inLog).toBe(true)
      // the commit check error is still what the caller learns (N21b), alone or at the head of an aggregate
      const codes = [error, ...(Array.isArray(error?.errors) ? error.errors : [])].map((e: any) => e?.code)
      expect(codes).toContain('REQUIRED_SLOT_VACATED')
    } finally {
      spy.mockRestore()
    }
  })
})

describe('[review 1b] the secondary errors of a refused step are visible on the rejection', () => {
  afterEach(() => { Gadget.armed = false })

  it('[review 1b] with no onError: `errors` is an enumerable property, and inspecting the rejection shows the hydrate error', async () => {
    const f = rigged()
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      Gadget.armed = true
      const error = await rejection(f.actions.raw({ type: 'swapGadget' }, { type: 'vacate' }))
      Gadget.armed = false
      expect(error?.code).toBe('REQUIRED_SLOT_VACATED')
      expect(Object.keys(error)).toContain('errors') // not defined non-enumerable: a log or a test report shows it
      expect(error.errors).toContain(Gadget.fault)
      expect(inspect(error)).toContain(Gadget.fault.message)
    } finally {
      spy.mockRestore()
    }
  })
})

// ---- 2. the gate, the action function and the reactions run untracked -----------------------------------------------------
describe('[review 2] an action called by an autorun is not read by it', () => {
  /** An autorun of the instance's container that calls the action once (its first run) and reads nothing else. */
  const callOnce = (f: () => any, call: (f: any) => void): { runs(): number } => {
    let runs = 0
    const fi = f()
    fi.container.autorun(() => { runs++; if (runs === 1) call(fi) })
    return { runs: () => runs }
  }

  it('[review 2] the gate isAllowed reads the model and the control states: the autorun does not depend on them', async () => {
    let inst: any
    const make = (): any => {
      inst = createContainer(Hero)
        .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
        .addAcceptor('setMP', { mutator: (m: any, mp: number) => { m.mp = mp } })
        .addControlState('WOUNDED', ({ data }: any) => data.hp < 5)
        .addActions({
          touch: { isAllowed: () => { void inst.model.hp; void inst.controlStates; void inst.stepId; return true }, action: () => [{ type: 'setMP', payload: 5 }] },
          setHP: (hp: number) => [{ type: 'setHP', payload: hp }],
        })
        .create({ hp: 10, mp: 0 })
      return inst
    }
    const w = callOnce(make, f => { void f.actions.touch() })
    await inst.actions.setHP(3) // control states and hp move
    await inst.actions.setHP(8)
    expect(w.runs()).toBe(1)
  })

  it('[review 2] the action function reads the model and the control states: the autorun does not depend on them', async () => {
    let inst: any
    const make = (): any => {
      inst = createContainer(Hero)
        .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
        .addAcceptor('setMP', { mutator: (m: any, mp: number) => { m.mp = mp } })
        .addControlState('WOUNDED', ({ data }: any) => data.hp < 5)
        .addActions({
          touch: () => { void inst.model.hp; void inst.controlStates; void inst.stepId; return [{ type: 'setMP', payload: 5 }] },
          setHP: (hp: number) => [{ type: 'setHP', payload: hp }],
        })
        .create({ hp: 10, mp: 0 })
      return inst
    }
    const w = callOnce(make, f => { void f.actions.touch() })
    await inst.actions.setHP(3)
    await inst.actions.setHP(8)
    expect(w.runs()).toBe(1)
  })

  it('[review 2] a step reaction reads the control states, the step number, the last outcome: the autorun does not depend on them', async () => {
    let inst: any
    const make = (): any => {
      inst = createContainer(Hero)
        .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
        .addAcceptor('setMP', { mutator: (m: any, mp: number) => { m.mp = mp } })
        .addControlState('WOUNDED', ({ data }: any) => data.hp < 5)
        .addStepReaction(({ controlStates }: any) => { void controlStates; void inst.controlStates; void inst.stepId; void inst.lastProposal })
        .addActions({
          touch: () => [{ type: 'setMP', payload: 5 }],
          setHP: (hp: number) => [{ type: 'setHP', payload: hp }],
        })
        .create({ hp: 10, mp: 0 })
      return inst
    }
    const w = callOnce(make, f => { void f.actions.touch() })
    expect(inst.stepId).toBe(1) // the call took place
    await inst.actions.setHP(3) // the control states change
    await inst.actions.setHP(8)
    expect(w.runs()).toBe(1)
  })
})

// ---- 3. [C66b] a computed and a tracker of the instance's container see the control states --------------------------------
describe('[review 3][C66b] a computed and a tracker of instance.container see the step state', () => {
  const MANA = ({ data }: any) => data.mp > 0
  const make = (): any => heroBase().addControlState('MANA', MANA).create({ hp: 10, mp: 5 })

  it('[review 3][C66b] a computed of [model.hp, controlStates] is not stale after a stepped proposal that changed only mp', async () => {
    const f = make()
    let runs = 0
    const c = f.container.computed(() => { runs++; return [f.model.hp, f.controlStates] })
    expect(c.get()).toEqual([10, ['MANA']])
    await f.actions.setMP(0) // only mp moved; the control state MANA went out
    expect(states(f)).toEqual([])
    expect(f.lastProposal.status).toBe('stepped')
    expect(c.get()).toEqual([10, []])
    expect(runs).toBe(2)
  })

  it('[review 3][C66b] a tracker that read controlStates is invalidated when they change', async () => {
    const f = make()
    let invalidated = 0
    const tracker = f.container.tracker(() => { invalidated++ })
    tracker.track(() => { void f.controlStates })
    await f.actions.setMP(0)
    expect(invalidated).toBe(1)
    tracker.dispose()
  })
})

// ---- 4. a reaction that throws, a journal that throws ------------------------------------------------------------------------
describe('[review 4] a step reaction or a journal that throws: the step stands, the error is delivered', () => {
  const boom = new Error('the reaction broke')
  const jboom = new Error('the journal broke')

  const build = (options: any, reaction: (a: any) => void): { f: any; journal: any[]; seen: any[] } => {
    const journal: any[] = []
    const seen: any[] = []
    let inst: any
    const record = (a: any): void => { seen.push({ step: inst.stepId, last: inst.lastProposal, outcome: a.outcome, inJournal: journal.length }) }
    inst = heroBase()
      .addControlState('WOUNDED', ({ data }: any) => data.hp < 5)
      .addStepReaction((a: any) => { record(a); reaction(a) })
      .addStepReaction((a: any) => { seen.push({ second: true, step: inst.stepId, a: a.outcome.seq }) })
      .create({ hp: 10, mp: 5 }, { journal: (o: any) => { journal.push(o); if (options.journalThrows) throw jboom }, ...options.create })
    return { f: inst, journal, seen }
  }

  const stands = (f: any): void => {
    expect(f.model.hp).toBe(3)
    expect(f.stepId).toBe(1)
    expect(states(f)).toEqual(['WOUNDED'])
    expect(f.lastProposal.status).toBe('stepped')
  }

  it('[review 4] a reaction that throws, no onError: the promise rejects with the error; the step stands, published first', async () => {
    const { f, journal, seen } = build({}, () => { throw boom })
    const error = await rejection(f.actions.setHP(3))
    expect(error).toBe(boom)
    stands(f)
    expect(journal).toEqual([f.lastProposal])
    expect(seen[0].last).toBe(f.lastProposal) // the outcome was in the representation when the reaction ran
    expect(seen[0].step).toBe(1)
    expect(seen[0].inJournal).toBe(1) // and in the journal
    expect(seen.some(s => s.second === true)).toBe(true) // the next reaction ran all the same
  })

  it('[review 4] a reaction that throws, with onError: the promise resolves, the error goes to onError once, the step stands', async () => {
    const errors: unknown[] = []
    const { f } = build({ create: { onError: (e: unknown) => errors.push(e) } }, () => { throw boom })
    await f.actions.setHP(3)
    expect(errors).toEqual([boom])
    stands(f)
  })

  it('[review 4] a journal that throws, no onError: the promise rejects with the error; the step stands, the reactions ran', async () => {
    const { f, journal, seen } = build({ journalThrows: true }, () => undefined)
    const error = await rejection(f.actions.setHP(3))
    expect(error).toBe(jboom)
    stands(f)
    expect(journal).toHaveLength(1)
    expect(seen.length).toBe(2) // the two reactions
    await f.actions.setHP(8).catch(() => undefined) // the instance goes on
    expect(f.stepId).toBe(2)
  })

  it('[review 4] a journal that throws, with onError: the promise resolves, the error goes to onError, the step stands', async () => {
    const errors: unknown[] = []
    const { f } = build({ journalThrows: true, create: { onError: (e: unknown) => errors.push(e) } }, () => undefined)
    await f.actions.setHP(3)
    expect(errors).toEqual([jboom])
    stands(f)
  })

  it('[review 4] a journal and a reaction that both throw: both errors are delivered', async () => {
    const errors: unknown[] = []
    const { f } = build({ journalThrows: true, create: { onError: (e: unknown) => errors.push(e) } }, () => { throw boom })
    await f.actions.setHP(3)
    expect(errors).toEqual([jboom, boom])
    stands(f)

    const g = build({ journalThrows: true }, () => { throw boom })
    const error = await rejection(g.f.actions.setHP(3))
    expect(carries(error, jboom) && carries(error, boom)).toBe(true) // an AggregateError, not one of them swallowed
    stands(g.f)
  })
})
