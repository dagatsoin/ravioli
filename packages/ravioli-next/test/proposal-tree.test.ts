/**
 * The proposal is a tree (spec/RAVIOLI-NEXT.md, N1 to N5b): `all(...parts)` builds an atomic group, `compose(...parts)` a
 * plain list; a proposal is plain data read by its shape. Red until `packages/ravioli-next` exists (rig.ts imports '../src').
 */
import { all, compose, pay, payTax, player, store, tax } from './rig'

const a = { type: 'a', payload: 1 }
const b = { type: 'b' }
const c = { type: 'c' }
const d = { type: 'd' }
const e = { type: 'e' }

const rich = () => player({ gold: 100, capacity: 5, inventory: [] })

describe('all(...) and compose(...)', () => {
  it('1. all(...) returns a frozen group that holds its mutations in order (N1)', () => {
    const g: any = all(a, b, c)
    expect(g).toEqual({ all: [a, b, c] })
    expect(Object.isFrozen(g)).toBe(true)
    expect(Object.isFrozen(g.all)).toBe(true)
    expect(Object.keys(g)).toEqual(['all'])
  })

  it('2. lists and groups inside are replaced by their mutations, depth first; the mutation objects are those given (N1)', () => {
    const g: any = all([a, b], all(c), d)
    expect(g).toEqual(all(a, b, c, d))
    expect(g.all[0]).toBe(a)
    expect(g.all[1]).toBe(b)
    expect(g.all[2]).toBe(c)
    expect(g.all[3]).toBe(d)
    expect(all([a, [b, all([c])]], d)).toEqual(all(a, b, c, d))
  })

  it('3. all and compose are pure: no instance, no acceptor called (N1, N5b)', () => {
    const r = rich()
    const before = r.batches.length
    all(tax(0.1), pay(10), store('x'))
    compose(payTax(0.1), all(pay(10)), store('x'))
    expect(r.calls).toEqual({ storeCondition: 0, storeMutator: 0, mutatorOfProbe: 0 })
    expect(r.gold()).toBe(100)
    expect(r.batches).toHaveLength(before)
    expect(r.step()).toBe(0)
  })

  it('4. a group that went through JSON, and a group written by hand with a group inside, are accepted as the group all() builds (N2)', () => {
    const build = (): any => all(tax(0.1), pay(10))
    const forms: any[] = [
      build(),
      JSON.parse(JSON.stringify(build())),
      { all: [[tax(0.1)], { all: [pay(10)] }] },
    ]
    const results = forms.map(form => {
      const r = rich()
      r.instance.actions.rawGroup(form)
      return { gold: r.gold(), outcome: JSON.parse(JSON.stringify(r.outcome())) }
    })
    expect(results[0].gold).toBe(80)
    expect(results[1]).toEqual(results[0])
    expect(results[2]).toEqual(results[0])
  })

  it('4b. compose(...) returns a frozen plain list: lists are flattened, groups and mutations stay one item each, and it is accepted as that plain list (N5b)', () => {
    const g: any = all(c, d)
    const composed: any = compose([a, b], g, e)
    expect(Array.isArray(composed)).toBe(true)
    expect(Object.isFrozen(composed)).toBe(true)
    expect(composed).toEqual([a, b, all(c, d), e])
    expect(composed[2]).toBe(g) // a group stays one item
    expect(composed[0]).toBe(a)
    expect(compose([a, [b]], e)).toEqual([a, b, e])
    // accepted exactly as the plain list: the first line of the worked example, both ways
    const viaCompose = player({ gold: 100, capacity: 1, inventory: ['shield'] })
    viaCompose.present(...compose(payTax(0.1), [pay(50), store('sword')]))
    const viaList = player({ gold: 100, capacity: 1, inventory: ['shield'] })
    viaList.present(tax(0.1), pay(50), store('sword'))
    expect(viaCompose.gold()).toBe(40)
    expect(JSON.parse(JSON.stringify(viaCompose.outcome()))).toEqual(JSON.parse(JSON.stringify(viaList.outcome())))
  })
})

describe('what an action returns, and what is not an item', () => {
  it('5. an action that returns a group alone is read as the list of that group (N3)', () => {
    const alone = rich()
    alone.instance.actions.rawGroup(all(tax(0.1), pay(10)))
    const listed = rich()
    listed.present(all(tax(0.1), pay(10)))
    expect(alone.gold()).toBe(80)
    expect(listed.gold()).toBe(80)
    expect(JSON.parse(JSON.stringify(alone.outcome()))).toEqual(JSON.parse(JSON.stringify(listed.outcome())))
    expect(alone.outcome().accepted.map((x: any) => x.path)).toEqual([[0, 0], [0, 1]])
  })

  it('6. an item that is neither a mutation nor a group is refused MALFORMED_ITEM: alone in a plain list, with its group in a group; a list placed in a plain list is such an item (N5)', () => {
    const alone = rich()
    const junk = { nope: true }
    alone.present(pay(10), junk, pay(10))
    expect(alone.gold()).toBe(80) // the others go on
    expect(alone.outcome().rejected).toEqual([{ path: [1], mutation: junk, reason: { code: 'MALFORMED_ITEM' } }])

    const inGroup = rich()
    inGroup.instance.actions.rawGroup({ all: [pay(10), junk, pay(10)] })
    expect(inGroup.gold()).toBe(100)
    const rejected = inGroup.outcome().rejected
    expect(rejected.find((x: any) => x.path.join() === '0,1').reason.code).toBe('MALFORMED_ITEM')
    expect(rejected.find((x: any) => x.path.join() === '0,0').reason).toEqual({ code: 'TRANSACTION_REFUSED', meta: { cause: [0, 1] } })
    expect(inGroup.outcome().accepted).toEqual([])

    const listed = rich()
    const nested = [pay(10)]
    listed.present(pay(10), nested)
    expect(listed.gold()).toBe(90)
    expect(listed.outcome().rejected.map((x: any) => [x.path, x.reason.code])).toEqual([[[1], 'MALFORMED_ITEM']])
    expect(listed.outcome().accepted.map((x: any) => x.path)).toEqual([[0]])
  })

  it('7. a proposal without any mutation is rejected, with nothing accepted and nothing rejected (N24)', () => {
    const empty = rich()
    empty.present()
    expect(empty.outcome().status).toBe('rejected')
    expect(empty.outcome().accepted).toEqual([])
    expect(empty.outcome().rejected).toEqual([])
    const emptyGroup = rich()
    emptyGroup.instance.actions.rawGroup(all())
    expect(emptyGroup.outcome().status).toBe('rejected')
    expect(emptyGroup.outcome().accepted).toEqual([])
    expect(emptyGroup.outcome().rejected).toEqual([])
    expect(emptyGroup.step()).toBe(0)
  })
})
