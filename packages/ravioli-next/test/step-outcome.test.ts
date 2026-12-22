/**
 * R2, what a step does and what it tells (parity rows 25, 26, 29, 39, 77, 78, 79). Oracle: 1.9 `rejection.spec.ts` (the last
 * attempt, the reasons), `atomicStep.spec.ts` (a throwing acceptor), `twoPhaseStep.spec.ts` (net change, conditions read
 * the step), `unchangedStep.spec.ts` (three outcomes, same content), `lastProposal.spec.ts`.
 *
 * Decisions that differ from 1.9, each named at its test:
 *  - [row 39, N27] `lastAttempt` is replaced by `lastProposal` (the outcome of N23 to N27: `status`, `step`, `seq`, `accepted`,
 *    `rejected`, `failed`). 1.9's `settled`, `undone`, `discarded`, `attemptedAt` belong to R3/R4 (reactions, queue) or are gone.
 *  - [row 25, N19] a reason object WITHOUT a code is no longer "completed with the default code": it is published as
 *    `{ code: 'CONDITION_FAILED', meta: <the value> }`.
 *  - [row 29, N21] a mutator that throws no longer rejects the whole attempt: its writes only are undone, the rest of the step
 *    goes on, and the error is in `failed`.
 *  - [row 79, Δ of the parity inventory, D7] an object recreated with the same content is a new Crafter node (a new id): it IS a
 *    net change (a replace and a batch). 1.9 kept the node and made no step. A scalar rewritten with its value is still no change.
 * Provisional names: see step-rig.ts. Red until the package exists.
 */
import { Bag, Item } from './rig'
import { createContainer, list, model, num, refuse, rejection, states, str, watch } from './step-rig'

const Atom = model('Atom', { a: num, b: num, list: list(num), nested: model('Nested', { n: num }) })
const atom = (boom = true): any =>
  createContainer(Atom)
    .addAcceptor('setA', { mutator: (m: any, n: number) => { m.a = n; m.list.push(n); m.nested.n = n } })
    .addAcceptor('setB', { mutator: (m: any, n: number) => { m.b = n; if (boom && n < 0) throw new Error('setB broke') } })
    .addActions({
      both: (n: number) => [{ type: 'setA', payload: n }, { type: 'setB', payload: n }],
      raw: (...items: any[]) => items,
    })
    .create({ a: 0, b: 0, list: [], nested: { n: 0 } })

describe('[row 39] the last proposal, successor of the last attempt', () => {
  const hero = (): any =>
    createContainer(model('H', { hp: num, name: str }))
      .addAcceptor('setHP', {
        condition: (m: any, { hp }: { hp: number }) => (m.hp > 0 && hp >= 0) || refuse('REFUSED'),
        mutator: (m: any, { hp }: { hp: number }) => { m.hp = hp },
      })
      .addAcceptor('setName', { mutator: (m: any, { name }: { name: string }) => { m.name = name } })
      .addActions({
        setHP: (hp: number) => [{ type: 'setHP', payload: { hp } }],
        renameAndSetHP: (hp: number) => [{ type: 'setName', payload: { name: 'F' } }, { type: 'setHP', payload: { hp } }],
      })

  it('[row 39] it is undefined until the first proposal, and overwritten by the next', () => {
    const h = hero().create({ hp: 10, name: 'a' })
    expect(h.lastProposal).toBeUndefined()
    h.actions.setHP(-1)
    expect(h.lastProposal.status).toBe('rejected')
    h.actions.setHP(5)
    expect(h.lastProposal.status).toBe('stepped')
    expect(h.lastProposal.rejected).toEqual([])
  })

  it('[row 39] an accepted proposal tells what it accepted, with the mutation as proposed', () => {
    const h = hero().create({ hp: 10, name: 'a' })
    h.actions.setHP(5)
    expect(h.lastProposal.accepted).toEqual([{ path: [0], mutation: { type: 'setHP', payload: { hp: 5 } } }])
    expect(h.lastProposal.rejected).toEqual([])
    expect(h.lastProposal.step).toBe(1) // N24: the step after (1.9 `attemptedAt` was 0)
  })

  it('[row 39] a refused proposal starts no step and runs nothing, but is not lost: every refused mutation is told with its reason', () => {
    const h = hero().create({ hp: 0, name: 'a' })
    const batches: any[] = []
    h.container.subscribe((b: any) => batches.push(b))
    h.actions.setHP(5)
    expect(h.stepId).toBe(0)
    expect(batches).toEqual([])
    expect(h.lastProposal.status).toBe('rejected')
    expect(h.lastProposal.rejected).toEqual([{ path: [0], mutation: { type: 'setHP', payload: { hp: 5 } }, reason: { code: 'REFUSED' } }])
  })

  it('[row 39] a partly refused proposal tells both sides of the same outcome, and the step happened', () => {
    const h = hero().create({ hp: 10, name: 'Fraktos' })
    h.actions.renameAndSetHP(-1)
    expect(h.lastProposal.status).toBe('stepped')
    expect(h.lastProposal.accepted.map((x: any) => x.mutation.type)).toEqual(['setName'])
    expect(h.lastProposal.rejected.map((x: any) => x.mutation.type)).toEqual(['setHP'])
    expect(h.lastProposal.rejected[0].reason).toEqual({ code: 'REFUSED' })
    expect(h.model.name).toBe('F')
    expect(h.model.hp).toBe(10)
    expect(h.stepId).toBe(1)
  })

  it('[row 39] a mutation with no acceptor is reported UNKNOWN_ACCEPTOR, no step', () => {
    const f: any = createContainer(model('H', { hp: num })).addActions({ ghost: () => [{ type: 'ghost' }] }).create({ hp: 10 })
    expect(() => f.actions.ghost()).not.toThrow()
    expect(f.lastProposal.rejected[0].reason.code).toBe('UNKNOWN_ACCEPTOR')
    expect(f.stepId).toBe(0)
  })

  it('[row 25][N19] the reason of a condition: a custom code, message and meta are published as given', () => {
    const f: any = createContainer(model('H', { hp: num }))
      .addAcceptor('setHP', {
        condition: (_m: any, hp: number) => hp >= 0 || refuse({ code: 'NEGATIVE_HP', message: 'hp cannot be negative', meta: { hp } }),
        mutator: (m: any, hp: number) => { m.hp = hp },
      })
      .addActions({ setHP: (hp: number) => [{ type: 'setHP', payload: hp }] })
      .create({ hp: 10 })
    f.actions.setHP(-2)
    expect(f.lastProposal.rejected[0].reason).toEqual({ code: 'NEGATIVE_HP', message: 'hp cannot be negative', meta: { hp: -2 } })
    expect(f.model.hp).toBe(10)
  })

  it('[row 25][N19, differs from 1.9] a reason with no code is not completed: it is published as CONDITION_FAILED with the value as meta', () => {
    const f: any = createContainer(model('H', { hp: num }))
      .addAcceptor('setHP', {
        condition: (_m: any, hp: number) => hp >= 0 || refuse({ message: 'hp cannot be negative' } as any),
        mutator: (m: any, hp: number) => { m.hp = hp },
      })
      .addActions({ setHP: (hp: number) => [{ type: 'setHP', payload: hp }] })
      .create({ hp: 10 })
    f.actions.setHP(-2)
    expect(f.lastProposal.rejected[0].reason).toEqual({ code: 'CONDITION_FAILED', meta: { message: 'hp cannot be negative' } })
  })

  it('[row 39] the outcome and the last state land in the same wake-up as the step; a refusal wakes the observer of the outcome only', () => {
    const h = hero().create({ hp: 0, name: 'a' })
    const model = watch(h, () => { void h.model.hp })
    const outcome = watch(h, () => { void h.lastProposal })
    h.actions.setHP(5) // refused
    expect([model.runs(), outcome.runs()]).toEqual([1, 2])
    model.stop()
    outcome.stop()
  })
})

describe('[row 26] a condition and a mutator read the step', () => {
  it('[row 26] a node of the model given in the payload is the same node in the condition and in the mutator', () => {
    const current: { instance: any } = { instance: null }
    const seen: any[] = []
    const shop = createContainer(Bag)
      .addAcceptor('add', { mutator: (m: any, { label }: { label: string }) => { m.items.push(current.instance.container.create(Item, { label })) } })
      .addAcceptor('touch', {
        condition: (m: any, { id }: { id: string }) => { seen.push(['condition', current.instance.idOf(m.items.toArray()[0]) === id]); return true },
        mutator: (m: any, { id }: { id: string }) => { seen.push(['mutator', current.instance.idOf(m.items.toArray()[0]) === id]) },
      })
      .addActions({ raw: (...items: any[]) => items })
    const f = shop.create({ gold: 0, items: [] }) as any
    current.instance = f
    f.actions.raw({ type: 'add', payload: { label: 'x' } })
    const node = f.model.items.toArray()[0]
    f.actions.raw({ type: 'touch', payload: { id: f.idOf(node) } })
    expect(seen).toEqual([['condition', true], ['mutator', true]])
  })

  it('[row 26] a condition reads the writes of the mutators before it, inside one proposal', () => {
    const seen: number[] = []
    const g: any = createContainer(Atom)
      .addAcceptor('setA', { mutator: (m: any, n: number) => { m.a = n } })
      .addAcceptor('seeA', { condition: (m: any) => { seen.push(m.a); return true }, mutator: () => undefined })
      .addActions({ raw: (...items: any[]) => items })
      .create({ a: 0, b: 0, list: [], nested: { n: 0 } })
    g.actions.raw({ type: 'setA', payload: 4 }, { type: 'seeA' })
    expect(seen).toEqual([4])
    expect(g.stepId).toBe(1)
  })
})

describe('[row 29][N21, differs from 1.9] a mutator that throws', () => {
  beforeEach(() => { jest.spyOn(console, 'error').mockImplementation(() => undefined) })
  afterEach(() => { jest.restoreAllMocks() })

  it('[row 29] its writes are undone and the first acceptor\'s stay; the step goes through; the error is in `failed`', () => {
    const f = atom()
    f.actions.both(1)
    const listBefore = f.model.list
    const nestedBefore = f.model.nested
    f.actions.both(-1)
    expect(f.model.b).toBe(1) // setB's write is undone
    expect(f.model.a).toBe(-1) // setA's stays (1.9: the whole step was undone)
    expect(f.model.list.toArray()).toEqual([1, -1])
    expect(f.model.list).toBe(listBefore) // the nodes are the same nodes
    expect(f.model.nested).toBe(nestedBefore)
    expect(f.stepId).toBe(2)
    const o = f.lastProposal
    expect(o.status).toBe('stepped')
    expect(o.failed).toHaveLength(1)
    expect(o.failed[0].error.message).toBe('setB broke')
  })

  it('[row 29] the promise of the action resolves; the error is not rethrown', async () => {
    const f = atom()
    await expect(f.actions.both(-1)).resolves.toBeUndefined()
    expect(await rejection(f.actions.both(-1))).toBeUndefined()
  })

  it('[row 29] the next step is taken from the state after the failure', () => {
    const f = atom()
    f.actions.both(-1)
    f.actions.both(2)
    expect(f.model.b).toBe(2)
    expect(f.model.list.toArray()).toEqual([-1, 2])
    expect(f.stepId).toBe(2)
  })
})

describe('[row 77] a step writes as a whole and reports the net difference', () => {
  const h = (): any =>
    createContainer(model('H', { hp: num, mp: num }))
      .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
      .addAcceptor('setMP', { mutator: (m: any, mp: number) => { m.mp = mp } })
      .addActions({ raw: (...items: any[]) => items })
      .create({ hp: 1, mp: 1 })

  it('[row 77] two writes of one field in one proposal: one patch, with the last value', () => {
    const f = h()
    const batches: any[] = []
    f.container.subscribe((b: any) => batches.push(b))
    f.actions.raw({ type: 'setHP', payload: 5 }, { type: 'setHP', payload: 9 })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/hp', value: 9 }])
  })

  it('[row 77] only the field that differs is reported', () => {
    const f = h()
    const batches: any[] = []
    f.container.subscribe((b: any) => batches.push(b))
    f.actions.raw({ type: 'setHP', payload: 1 }, { type: 'setMP', payload: 4 })
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/mp', value: 4 }])
  })

  it('[row 77] an observer of a field sees the step once, on the net change', () => {
    const f = h()
    const w = watch(f, () => { void f.model.hp })
    f.actions.raw({ type: 'setHP', payload: 5 }, { type: 'setHP', payload: 9 }, { type: 'setMP', payload: 2 })
    expect(w.runs()).toBe(2)
    w.stop()
  })
})

describe('[row 78] a proposal that changes nothing is not a step: the three outcomes', () => {
  const c = (): any => {
    const f: any = createContainer(model('C', { n: num }))
      .addAcceptor('set', {
        condition: (_m: any, n: number) => n >= 0 || refuse('NEGATIVE'),
        mutator: (m: any, n: number) => { m.n = n },
      })
      .addActions({ set: (n: number) => [{ type: 'set', payload: n }] })
      .create({ n: 0 })
    return f
  }

  it('[row 78] accepted with a change: a step, status stepped', () => {
    const f = c()
    f.actions.set(1)
    expect([f.stepId, f.lastProposal.status]).toEqual([1, 'stepped'])
  })

  it('[row 78] accepted without effect: no step, no batch, status unchanged, the mutation is accepted', () => {
    const f = c()
    const batches: any[] = []
    f.container.subscribe((b: any) => batches.push(b))
    f.actions.set(0)
    expect([f.stepId, f.lastProposal.status]).toEqual([0, 'unchanged'])
    expect(f.lastProposal.accepted).toHaveLength(1)
    expect(batches).toEqual([])
  })

  it('[row 78] refused: no step, status rejected', () => {
    const f = c()
    f.actions.set(-1)
    expect([f.stepId, f.lastProposal.status]).toEqual([0, 'rejected'])
  })

  it('[row 78] a write followed by its undo in one proposal is no change; a key written to the same value is no change', () => {
    const f = c()
    f.actions.set(0)
    expect(f.lastProposal.status).toBe('unchanged')
    const g: any = createContainer(model('C', { n: num }))
      .addAcceptor('set', { mutator: (m: any, n: number) => { m.n = n } })
      .addActions({ raw: (...items: any[]) => items })
      .create({ n: 3 })
    g.actions.raw({ type: 'set', payload: 8 }, { type: 'set', payload: 3 })
    expect([g.stepId, g.lastProposal.status]).toEqual([0, 'unchanged'])
  })

  it('[row 78] control states, representation and the clock do not move on an unchanged proposal', () => {
    const f: any = createContainer(model('C', { n: num }))
      .addAcceptor('set', { mutator: (m: any, n: number) => { m.n = n } })
      .addControlState('POSITIVE', ({ data }: any) => data.n > 0)
      .addActions({ set: (n: number) => [{ type: 'set', payload: n }] })
      .create({ n: 1 })
    const w = watch(f, () => { void f.stepId; void f.controlStates.length })
    f.actions.set(1)
    expect(f.stepId).toBe(0)
    expect(f.lastProposal.status).toBe('unchanged')
    expect(states(f)).toEqual(['POSITIVE'])
    expect(w.runs()).toBe(1)
    w.stop()
  })
})

describe('[row 79][Δ, D7] an object recreated with the same content', () => {
  const replacing = (): any => {
    const current: { instance: any } = { instance: null }
    const shop = createContainer(Bag)
      .addAcceptor('add', { mutator: (m: any, { label }: { label: string }) => { m.items.push(current.instance.container.create(Item, { label })) } })
      .addAcceptor('recreateFirst', {
        mutator: (m: any) => {
          const old = m.items.toArray()[0]
          m.items.set(0, current.instance.container.create(Item, { label: old.label }))
        },
      })
      .addAcceptor('rewrite', { mutator: (m: any) => { m.gold = m.gold } })
      .addActions({ raw: (...items: any[]) => items })
    const f = shop.create({ gold: 3, items: [] }) as any
    current.instance = f
    f.actions.raw({ type: 'add', payload: { label: 'x' } })
    return f
  }

  it('[row 79][Δ] a node recreated with the same content has a new id: it is a net change, a step and a batch (1.9: no step, same node)', () => {
    const f = replacing()
    const first = f.model.items.toArray()[0]
    const batches: any[] = []
    f.container.subscribe((b: any) => batches.push(b))
    f.actions.raw({ type: 'recreateFirst' })
    expect(f.lastProposal.status).toBe('stepped')
    expect(batches).toHaveLength(1)
    expect(f.model.items.toArray()[0]).not.toBe(first)
    expect(f.model.items.toArray()[0].label).toBe('x')
  })

  it('[row 79] a scalar rewritten with its own value is no change (as 1.9)', () => {
    const f = replacing()
    const step = f.stepId
    f.actions.raw({ type: 'rewrite' })
    expect(f.lastProposal.status).toBe('unchanged')
    expect(f.stepId).toBe(step)
  })
})
