/**
 * The atomic group `all(...)` (spec/RAVIOLI-NEXT.md, N10 to N14): a group is one nested transaction; a refusal at any depth
 * inside it undoes the whole group; the next item is examined on the model as it was before the group. Red until
 * `packages/ravioli-next` exists (rig.ts imports '../src').
 */
import { all, bag, compose, pay, payTax, player, store } from './rig'

const full = () => player({ gold: 100, capacity: 1, inventory: ['shield'] })
const add = (label: string): any => ({ type: 'add', payload: { label } })

describe('a group is one nested transaction', () => {
  it('22. a group whose mutations are all accepted gives what the plain list gives (N10)', () => {
    const grouped = player({ gold: 100, capacity: 2, inventory: ['shield'] })
    grouped.actions.buyTaxedAtomic('sword', 50)
    const loose = player({ gold: 100, capacity: 2, inventory: ['shield'] })
    loose.actions.buyTaxedLoose('sword', 50)
    for (const r of [grouped, loose]) {
      expect(r.gold()).toBe(40)
      expect(r.inventory()).toEqual(['shield', 'sword'])
      expect(r.outcome().status).toBe('stepped')
      expect(r.outcome().accepted).toHaveLength(3)
      expect(r.outcome().rejected).toEqual([])
    }
    expect(grouped.outcome().accepted.map((x: any) => x.path)).toEqual([[0, 0], [0, 1], [0, 2]])
    expect(grouped.batches[0].patches).toEqual(loose.batches[0].patches)
  })

  it('23. a refusal in the condition of its last mutation undoes the whole group (N11)', () => {
    const r = full()
    r.actions.buyTaxedAtomic('sword', 50)
    expect(r.gold()).toBe(100)
    expect(r.inventory()).toEqual(['shield'])
    expect(r.outcome().status).toBe('rejected')
    expect(r.step()).toBe(0)
  })

  it('24. a refusal in a mutator undoes the whole group (N11, N17)', () => {
    const r = player({ gold: 100, capacity: 1, inventory: ['shield'] }, { storeInMutator: true })
    r.actions.buyTaxedAtomic('sword', 50)
    expect(r.gold()).toBe(100)
    expect(r.inventory()).toEqual(['shield'])
    expect(r.outcome().status).toBe('rejected')
    expect(r.outcome().rejected.find((x: any) => x.path.join() === '0,2').reason.code).toBe('INVENTORY_FULL')
  })

  it('25. a refused group stops at its first refusal: the conditions and the mutators after it are not called (N12)', () => {
    const r = player({ gold: 30, capacity: 5, inventory: [] })
    r.actions.buyTaxedAtomic('sword', 50)
    expect(r.gold()).toBe(30)
    expect(r.calls.storeCondition).toBe(0)
    expect(r.calls.storeMutator).toBe(0)
    expect(r.outcome().rejected.find((x: any) => x.path.join() === '0,1').reason.code).toBe('GOLD_SHORT')
  })

  it('26. a condition inside a group reads the writes of the mutations of the group before it (N10)', () => {
    const r = player({ gold: 100, capacity: 5, inventory: [] })
    r.instance.actions.rawGroup(all(pay(60), pay(60)))
    expect(r.gold()).toBe(100)
    expect(r.outcome().rejected.find((x: any) => x.path.join() === '0,1').reason.code).toBe('GOLD_SHORT')
    // control: one payment of 60 is fine alone, so it is the first write that the second condition read
    const alone = player({ gold: 100, capacity: 5, inventory: [] })
    alone.instance.actions.rawGroup(all(pay(60)))
    expect(alone.gold()).toBe(40)
  })

  it('27. after a refused group the next item is examined on the model of before the group (N11)', () => {
    const r = full()
    r.present(...compose(all(pay(60), store('x')), pay(60)))
    expect(r.gold()).toBe(40)
    expect(r.inventory()).toEqual(['shield'])
    expect(r.outcome().accepted.map((x: any) => x.path)).toEqual([[1]])
  })

  it('28. a group among the items of a plain list: the tax is kept, the purchase is undone (N9, N11)', () => {
    const r = full()
    r.actions.buyAfterTax('sword', 50)
    expect(r.gold()).toBe(90)
    expect(r.inventory()).toEqual(['shield'])
    expect(r.outcome().status).toBe('stepped')
    expect(r.outcome().accepted.map((x: any) => [x.mutation.type, x.path])).toEqual([['payTax', [0]]])
  })

  it('29. depth: a refusal three levels down undoes the outermost group (N13)', () => {
    const r = full()
    r.instance.actions.rawGroup(all(payTax(0.1), all(pay(50), [store('sword')])))
    expect(r.gold()).toBe(100)
    expect(r.inventory()).toEqual(['shield'])
    expect(r.outcome().accepted).toEqual([])
    expect(r.outcome().rejected).toHaveLength(3)
  })

  it('30. a mutation without acceptor inside a group refuses the group (N11)', () => {
    const r = player({ gold: 100, capacity: 5, inventory: [] })
    const ghost = { type: 'ghost' }
    r.instance.actions.rawGroup(all(pay(10), ghost))
    expect(r.gold()).toBe(100)
    expect(r.outcome().rejected.find((x: any) => x.path.join() === '0,1')).toEqual({ path: [0, 1], mutation: ghost, reason: { code: 'UNKNOWN_ACCEPTOR' } })
    expect(r.outcome().accepted).toEqual([])
  })
})

describe('what the step emits, and who wakes', () => {
  it('31. the batch and the ids are those of the proposal reduced to its accepted mutations (N14)', () => {
    const withGroup = bag('p')
    withGroup.instance.actions.raw(...compose(all(add('x'), { type: 'never' }), add('y')))
    const reduced = bag('p')
    reduced.instance.actions.raw(add('y'))
    expect(withGroup.labels()).toEqual(['y'])
    expect(withGroup.batches).toHaveLength(1)
    expect(withGroup.batches[0].patches).toEqual(reduced.batches[0].patches)
    expect(withGroup.batches[0].inverse).toEqual(reduced.batches[0].inverse)
    expect(withGroup.ids()).toEqual(reduced.ids()) // the refused group used no id
  })

  it('32. an observer of the model wakes once, on the net change; a proposal whose only group is refused wakes nobody (N6)', () => {
    const r = full()
    r.actions.buyTaxedLoose('sword', 50)
    expect(r.goldRuns()).toBe(2)
    expect(r.batches).toHaveLength(1)
    const refused = full()
    refused.actions.buyTaxedAtomic('sword', 50)
    expect(refused.goldRuns()).toBe(1)
    expect(refused.batches).toHaveLength(0)
    const net = full()
    net.actions.buyAfterTax('sword', 50) // gold 100 to 90 only: one patch, one wake-up
    expect(net.goldRuns()).toBe(2)
    expect(net.batches[0].patches).toEqual([{ op: 'replace', path: '/gold', value: 90 }])
  })
})
