/**
 * How a proposal is accepted (spec/RAVIOLI-NEXT.md, N6 to N22): the items of the plain list are examined in order, each in
 * three stages; partial acceptance; refusals by the condition and by the mutator; faults. Red until
 * `packages/ravioli-next` exists (rig.ts imports '../src').
 */
import { all, duo, pay, player, tax } from './rig'

const full = () => player({ gold: 100, capacity: 1, inventory: ['shield'] })
const rich = () => player({ gold: 100, capacity: 5, inventory: [] })
const codeOf = (fn: () => unknown): string | undefined => {
  try { fn() } catch (e: any) { return e.code ?? e.message }
  return undefined
}

describe('examination of the items', () => {
  it('8. the items are examined in order, and a condition reads the writes of the items accepted before it (N7, N8)', () => {
    const r = rich()
    const first = pay(60)
    const second = pay(60)
    r.present(first, second)
    expect(r.gold()).toBe(40)
    expect(r.outcome().accepted).toEqual([{ path: [0], mutation: first }])
    expect(r.outcome().rejected).toEqual([{ path: [1], mutation: second, reason: { code: 'GOLD_SHORT' } }])
  })

  it('9. partial acceptance: a refused item changes nothing for the others (N9)', () => {
    const r = full()
    r.actions.buyTaxedLoose('sword', 50)
    expect(r.gold()).toBe(40)
    expect(r.inventory()).toEqual(['shield'])
    const o = r.outcome()
    expect(o.status).toBe('stepped')
    expect(o.accepted.map((x: any) => [x.mutation.type, x.path])).toEqual([['payTax', [0]], ['pay', [1]]])
    expect(o.rejected.map((x: any) => [x.mutation.type, x.path, x.reason.code])).toEqual([['store', [2], 'INVENTORY_FULL']])
  })

  it('10. a refused condition: the mutator is not called (N8)', () => {
    const r = rich()
    r.present({ type: 'cond', payload: { refuse: true, reason: 'NO' } })
    expect(r.calls.mutatorOfProbe).toBe(0)
    expect(r.gold()).toBe(100)
    expect(r.outcome().rejected[0].reason).toEqual({ code: 'NO' })
  })

  it('11. an acceptor without condition accepts; a condition that returns false or nothing refuses with CONDITION_FAILED (N15)', () => {
    const noCondition = rich()
    noCondition.present({ type: 'payTax', payload: { rate: 0.1 } })
    expect(noCondition.gold()).toBe(90)
    for (const result of [false, undefined, 0, 1, 'yes', null]) {
      const r = rich()
      r.present({ type: 'cond', payload: { result } })
      expect([result, r.outcome().rejected.map((x: any) => x.reason.code), r.calls.mutatorOfProbe]).toEqual([result, ['CONDITION_FAILED'], 0])
    }
    const accepted = rich()
    accepted.present({ type: 'cond', payload: { result: true } })
    expect(accepted.calls.mutatorOfProbe).toBe(1)
    expect(accepted.gold()).toBe(101)
  })

  it('12. a mutation without acceptor is rejected UNKNOWN_ACCEPTOR, and the others go on (N8)', () => {
    const r = rich()
    const ghost = { type: 'ghost' }
    r.present(pay(10), ghost, pay(10))
    expect(r.gold()).toBe(80)
    expect(r.outcome().rejected).toEqual([{ path: [1], mutation: ghost, reason: { code: 'UNKNOWN_ACCEPTOR' } }])
    expect(r.outcome().accepted.map((x: any) => x.path)).toEqual([[0], [2]])
  })
})

describe('a refusal in the mutator', () => {
  it('13. a mutator that returns refuse(reason): its writes are undone, the mutation is rejected with the reason, the others go on (N17)', () => {
    const r = player({ gold: 100, capacity: 1, inventory: ['shield'] }, { storeInMutator: true })
    r.actions.buyTaxedLoose('sword', 50)
    expect(r.gold()).toBe(40)
    expect(r.inventory()).toEqual(['shield']) // the push is undone
    expect(r.outcome().rejected.map((x: any) => [x.mutation.type, x.path, x.reason.code])).toEqual([['store', [2], 'INVENTORY_FULL']])
    expect(r.outcome().accepted.map((x: any) => x.path)).toEqual([[0], [1]])
  })

  it('14. refuse called and not returned in a mutator refuses nothing (N18)', () => {
    const r = rich()
    r.present({ type: 'refuseNotReturned' })
    expect(r.gold()).toBe(101)
    expect(r.outcome().rejected).toEqual([])
    expect(r.outcome().accepted).toHaveLength(1)
  })

  it('15. the reason: a string becomes { code }, an object with a code is published as it is, anything else takes the default code of its place and goes to meta (N19)', () => {
    const reasons = (type: 'cond' | 'mut', payload: any): any => {
      const r = rich()
      r.present({ type, payload })
      expect(r.gold()).toBe(100) // refused: nothing kept
      return r.outcome().rejected[0].reason
    }
    const object = { code: 'X', message: 'm', meta: { k: 1 } }
    expect(reasons('cond', { refuse: true, reason: 'S' })).toEqual({ code: 'S' })
    expect(reasons('cond', { refuse: true, reason: object })).toEqual(object)
    expect(reasons('cond', { refuse: true, reason: 5 })).toEqual({ code: 'CONDITION_FAILED', meta: 5 })
    expect(reasons('cond', { refuse: true, reason: { nope: 1 } })).toEqual({ code: 'CONDITION_FAILED', meta: { nope: 1 } })
    expect(reasons('cond', { refuse: true })).toEqual({ code: 'CONDITION_FAILED' })
    expect(reasons('mut', { refuse: true, reason: 'S' })).toEqual({ code: 'S' })
    expect(reasons('mut', { refuse: true, reason: object })).toEqual(object)
    expect(reasons('mut', { refuse: true, reason: 5 })).toEqual({ code: 'MUTATOR_REFUSED', meta: 5 })
    expect(reasons('mut', { refuse: true })).toEqual({ code: 'MUTATOR_REFUSED' })
  })

  it('16. the bound action returns a promise that resolves with undefined once the proposal is processed, whatever became of it (N20)', async () => {
    // accepted: the promise resolves with undefined, after the step and its reactions
    const accepted = player({ gold: 100, capacity: 2, inventory: ['shield'] })
    const order: string[] = []
    accepted.instance.container.autorun(() => { void accepted.instance.model.gold; order.push('reaction') })
    order.length = 0 // the first run of the autorun is not the reaction of the step
    const promise = accepted.actions.buyTaxedLoose('sword', 50)
    expect(promise).toBeInstanceOf(Promise)
    const value = await promise.then((v: unknown) => { order.push('resolved'); return v })
    expect(value).toBeUndefined()
    expect(order).toEqual(['reaction', 'resolved']) // the reactions of the step ran before the promise resolved
    expect(accepted.inventory()).toEqual(['shield', 'sword'])
    expect(accepted.outcome().status).toBe('stepped')
    // refused: it resolves too, with undefined; the refusal is read in the representation only
    const refused = full()
    await expect(refused.actions.buyTaxedLoose('sword', 50)).resolves.toBeUndefined()
    expect(refused.outcome().rejected.map((x: any) => x.reason.code)).toEqual(['INVENTORY_FULL'])
    // refused group
    const refusedGroup = full()
    await expect(refusedGroup.actions.buyTaxedAtomic('sword', 50)).resolves.toBeUndefined()
    expect(refusedGroup.outcome().status).toBe('rejected')
    // acceptor error: it resolves too; the error is in `failed`, never thrown nor rejected
    const failing = rich()
    await expect(failing.actions.raw(tax(0.1), { type: 'boom' })).resolves.toBeUndefined()
    expect(failing.outcome().failed).toHaveLength(1)
    // no `attempt`, no `settled` on the instance (the 1.9 `attempt` is removed)
    expect(accepted.instance.attempt).toBeUndefined()
    expect(accepted.instance.settled).toBeUndefined()
    expect(accepted.actions.attempt).toBeUndefined()
    expect(accepted.actions.settled).toBeUndefined()
  })

  it('16c. a failed commit check rejects the promise with the error; TRANSACTION_IN_COMPUTED is thrown at the call (N20b)', async () => {
    const instance = duo()
    // the commit check fails at the end of the root transaction: the whole proposal is undone, the promise rejects
    const promise = instance.actions.raw({ type: 'vacate' })
    expect(promise).toBeInstanceOf(Promise)
    await expect(promise).rejects.toMatchObject({ code: 'REQUIRED_SLOT_VACATED' })
    expect(instance.model.a.label).toBe('a')
    expect(instance.model.b.label).toBe('b')
    expect(instance.container.batchId).toBe(0)
    // called from a computed: thrown synchronously at the call, no promise is made
    const r = rich()
    const computed = r.instance.container.computed(() => {
      let made: unknown
      let thrown: any
      try { made = r.actions.buyTaxedLoose('sword', 10) } catch (e) { thrown = e }
      expect(made).toBeUndefined() // no promise was made
      throw thrown
    })
    expect(codeOf(() => computed.get())).toBe('TRANSACTION_IN_COMPUTED')
    expect(r.step()).toBe(0)
  })
})

describe('an action from a computed', () => {
  it('16b. an action called from the function of a computed throws TRANSACTION_IN_COMPUTED; nothing is proposed, queued or written', () => {
    const r = rich()
    const computed = r.instance.container.computed(() => { r.actions.buyTaxedLoose('sword', 10); return 1 })
    expect(codeOf(() => computed.get())).toBe('TRANSACTION_IN_COMPUTED')
    expect(r.gold()).toBe(100)
    expect(r.inventory()).toEqual([])
    expect(r.step()).toBe(0)
    expect(r.outcome()).toBeUndefined() // nothing was proposed
    expect(r.journal).toEqual([])
    expect(r.batches).toHaveLength(0)
  })
})

describe('one proposal is one step at most', () => {
  it('17. one proposal is one step at most: one wake-up, one step; a proposal refused whole moves neither; pay 0 is unchanged (N6, N24)', () => {
    const r = full()
    expect(r.goldRuns()).toBe(1)
    r.actions.buyTaxedLoose('sword', 50)
    expect(r.goldRuns()).toBe(2) // two writes of gold, one wake-up
    expect(r.step()).toBe(1)
    expect(r.batches).toHaveLength(1)
    const refusedWhole = full()
    refusedWhole.actions.buyTaxedAtomic('sword', 50)
    expect(refusedWhole.goldRuns()).toBe(1)
    expect(refusedWhole.step()).toBe(0)
    expect(refusedWhole.batches).toHaveLength(0)
    const zero = rich()
    zero.present(pay(0))
    expect(zero.outcome().status).toBe('unchanged')
    expect(zero.outcome().accepted).toHaveLength(1)
    expect(zero.step()).toBe(0)
    expect(zero.goldRuns()).toBe(1)
  })
})

describe('faults: an exception undoes its acceptor only; a failed commit check undoes the proposal', () => {
  it('18. an error thrown by a mutator undoes that acceptor\'s writes only; the other items go on; the mutation is in failed with its path, the thrown object itself and its message, never in rejected; nothing is rethrown; the outcome is in the representation and the journal (N21)', () => {
    const r = rich()
    const boom = { type: 'boom' }
    expect(() => r.present(tax(0.1), boom)).not.toThrow()
    expect(r.gold()).toBe(90) // the tax is kept, the write of the faulty mutator is undone
    expect(r.step()).toBe(1)
    const o = r.outcome()
    expect(o.status).toBe('stepped')
    expect(o.accepted.map((x: any) => x.path)).toEqual([[0]])
    expect(o.rejected).toEqual([])
    expect(o.failed).toHaveLength(1)
    expect(o.failed[0].path).toEqual([1])
    expect(o.failed[0].mutation).toBe(boom)
    expect(o.failed[0].error).toBeInstanceOf(Error)
    expect(o.failed[0].message).toBe('boom')
    expect(r.journal).toHaveLength(1)
    expect(r.journal[0].failed[0].error).toBe(o.failed[0].error) // the thrown object itself
    // the items after it are examined
    const after = rich()
    after.present(boom, pay(10))
    expect(after.gold()).toBe(90)
  })

  it('19. an error thrown by a condition does the same (N21); inside all(...) the whole group is undone while an item after the group is still examined: boom in failed, payTax in rejected TRANSACTION_REFUSED with the path of boom as cause (N21, N11, N25)', () => {
    const r = rich()
    expect(() => r.present(tax(0.1), { type: 'boomCondition' })).not.toThrow()
    expect(r.gold()).toBe(90)
    expect(r.outcome().rejected).toEqual([])
    expect(r.outcome().failed.map((x: any) => [x.path, x.message])).toEqual([[[1], 'boom in condition']])
    const grouped = rich()
    const boom = { type: 'boom' }
    grouped.present(all(tax(0.1), boom), pay(10))
    expect(grouped.gold()).toBe(90) // the group undone (tax included), the payment examined on the model of before it
    const o = grouped.outcome()
    expect(o.accepted.map((x: any) => x.path)).toEqual([[1]])
    expect(o.failed.map((x: any) => [x.path, x.mutation])).toEqual([[[0, 1], boom]])
    expect(o.rejected).toEqual([{ path: [0, 0], mutation: tax(0.1), reason: { code: 'TRANSACTION_REFUSED', meta: { cause: [0, 1] } } }])
  })

  it('19b. an error is never swallowed: with no journal sink, a failure is written to console.error with its path and the error (N21)', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      const r = player({ gold: 100, capacity: 5, inventory: [] }, { noJournal: true })
      r.present(tax(0.1), { type: 'boom' })
      expect(spy).toHaveBeenCalled()
      const args = spy.mock.calls.flat()
      expect(args.some(a => a === r.outcome().failed[0].error || String(a).includes('boom'))).toBe(true)
      expect(args.map(a => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')).toMatch(/\b1\b/) // the path [1]
      spy.mockClear()
      const withSink = rich() // a journal sink is given: the development default does not write
      withSink.present(tax(0.1), { type: 'boom' })
      expect(spy).not.toHaveBeenCalled()
    } finally {
      spy.mockRestore()
    }
  })

  it('20. a refused write caught by a mutator that returns normally (TRANSACTION_DOOMED) is an acceptor error: that acceptor only is undone; caught and returned as refuse(reason), it is a refusal of that mutation (N21, N22)', () => {
    const doomed = rich()
    expect(() => doomed.present(tax(0.1), { type: 'caught' })).not.toThrow()
    expect(doomed.gold()).toBe(90)
    expect(doomed.step()).toBe(1)
    expect(doomed.outcome().rejected).toEqual([])
    expect(doomed.outcome().failed.map((x: any) => x.path)).toEqual([[1]])
    expect(doomed.outcome().failed[0].error.code).toBe('TRANSACTION_DOOMED')
    const refused = rich()
    refused.present(tax(0.1), { type: 'caughtRefused' }, pay(10))
    expect(refused.gold()).toBe(80)
    expect(refused.outcome().rejected.map((x: any) => [x.path, x.reason.code])).toEqual([[[1], 'BAD_WRITE']])
    expect(refused.outcome().accepted.map((x: any) => x.path)).toEqual([[0], [2]])
  })

  it('21. a commit check that fails at the end undoes the whole proposal and rejects the promise of the action (N21b, N20b)', async () => {
    const instance = duo()
    await expect(instance.actions.raw({ type: 'vacate' })).rejects.toMatchObject({ code: 'REQUIRED_SLOT_VACATED' })
    expect(instance.model.a.label).toBe('a')
    expect(instance.model.b.label).toBe('b')
    expect(instance.container.batchId).toBe(0)
  })
})
