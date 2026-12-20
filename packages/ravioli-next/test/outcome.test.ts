/**
 * The outcome record of a proposal (spec/RAVIOLI-NEXT.md, N23 to N27): every mutation once, in `accepted` or in `rejected`,
 * with its path; `status`, `step`, `seq`; a refused group reported mutation by mutation; frozen, published and journaled.
 * Red until `packages/ravioli-next` exists (rig.ts imports '../src').
 */
import { pay, player, store, tax } from './rig'

const full = () => player({ gold: 100, capacity: 1, inventory: ['shield'] })
const view = (list: any[]): any[] => list.map(x => [x.mutation.type, x.path, x.reason ? x.reason.code : undefined])

describe('the record', () => {
  it('33. every mutation is in accepted or in rejected, once, in the order of the proposal, with its path and the mutation object given (N23, N4)', () => {
    const one = full()
    one.actions.buyTaxedLoose('sword', 50)
    expect(view(one.outcome().accepted)).toEqual([['payTax', [0], undefined], ['pay', [1], undefined]])
    expect(view(one.outcome().rejected)).toEqual([['store', [2], 'INVENTORY_FULL']])

    const two = full()
    two.actions.buyTaxedAtomic('sword', 50)
    expect(two.outcome().accepted).toEqual([])
    expect(view(two.outcome().rejected)).toEqual([
      ['payTax', [0, 0], 'TRANSACTION_REFUSED'], ['pay', [0, 1], 'TRANSACTION_REFUSED'], ['store', [0, 2], 'INVENTORY_FULL'],
    ])

    const three = full()
    three.actions.buyAfterTax('sword', 50)
    expect(view(three.outcome().accepted)).toEqual([['payTax', [0], undefined]])
    expect(view(three.outcome().rejected)).toEqual([['pay', [1, 0], 'TRANSACTION_REFUSED'], ['store', [1, 1], 'INVENTORY_FULL']])

    // the mutation objects are those of the proposal, not copies
    const r = full()
    const items = [tax(0.1), pay(50), store('sword')]
    r.present(...items)
    const o = r.outcome()
    expect(o.accepted[0].mutation).toBe(items[0])
    expect(o.accepted[1].mutation).toBe(items[1])
    expect(o.rejected[0].mutation).toBe(items[2])
    expect(o.accepted.length + o.rejected.length).toBe(items.length)

    // an error is in `failed`, never in `rejected` (N21, N23): a mutation is in exactly one of the three arrays
    const mixed = player({ gold: 100, capacity: 5, inventory: [] })
    const boom = { type: 'boom' }
    const ghost = { type: 'ghost' }
    const proposal = [tax(0.1), boom, pay(500), ghost, pay(10)]
    mixed.present(...proposal)
    const m = mixed.outcome()
    expect(m.accepted.map((x: any) => x.path)).toEqual([[0], [4]])
    expect(m.failed.map((x: any) => [x.path, x.mutation, x.message])).toEqual([[[1], boom, 'boom']])
    expect(m.rejected.map((x: any) => [x.path, x.mutation, x.reason.code])).toEqual([[[2], proposal[2], 'GOLD_SHORT'], [[3], ghost, 'UNKNOWN_ACCEPTOR']])
    expect(m.accepted.length + m.rejected.length + m.failed.length).toBe(proposal.length)
  })

  it('34. a refused group: the mutation that refused carries its reason, the others TRANSACTION_REFUSED with the path of the cause, before it and after it (N25)', () => {
    const r = player({ gold: 30, capacity: 5, inventory: [] })
    r.actions.buyTaxedAtomic('sword', 50)
    const rejected = r.outcome().rejected
    expect(r.outcome().accepted).toEqual([])
    expect(rejected.map((x: any) => x.path)).toEqual([[0, 0], [0, 1], [0, 2]])
    expect(rejected[0].reason).toEqual({ code: 'TRANSACTION_REFUSED', meta: { cause: [0, 1] } }) // examined before the cause
    expect(rejected[1].reason).toEqual({ code: 'GOLD_SHORT' })
    expect(rejected[2].reason).toEqual({ code: 'TRANSACTION_REFUSED', meta: { cause: [0, 1] } }) // never examined
  })

  it('35. status and numbers: rejected, unchanged, stepped; step moves for stepped only; seq counts every proposal (N24)', () => {
    const r = player({ gold: 100, capacity: 5, inventory: [] })
    const seen: any[] = []
    const run = (...items: any[]): any => { r.present(...items); const o = r.outcome(); seen.push(o); return o }
    const a = run(pay(60))
    expect([a.seq, a.step, a.status]).toEqual([1, 1, 'stepped'])
    const b = run(pay(0))
    expect([b.seq, b.step, b.status]).toEqual([2, 1, 'unchanged'])
    const c = run(pay(500))
    expect([c.seq, c.step, c.status]).toEqual([3, 1, 'rejected'])
    const d = run(pay(10))
    expect([d.seq, d.step, d.status]).toEqual([4, 2, 'stepped'])
    expect(r.step()).toBe(2)
  })

  it('36. the last outcome is published frozen, and every outcome goes to the journal, in order (N27)', () => {
    const r = player({ gold: 100, capacity: 5, inventory: [] })
    r.present(pay(10))
    r.present(pay(500))
    r.present(pay(0))
    const o = r.outcome()
    expect(Object.isFrozen(o)).toBe(true)
    expect(Object.isFrozen(o.accepted)).toBe(true)
    expect(Object.isFrozen(o.rejected)).toBe(true)
    expect(r.journal.map(x => x.seq)).toEqual([1, 2, 3])
    expect(r.journal.map(x => x.status)).toEqual(['stepped', 'rejected', 'unchanged'])
    expect(r.journal[2]).toEqual(o)
    expect(Object.isFrozen(r.journal[0])).toBe(true)
  })
})
