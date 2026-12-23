/**
 * 2.0.0-alpha.2, A2-P5 and A2-P6: a proposal is plain data that goes through JSON unchanged; a mutation that is not is refused
 * `NOT_SERIALISABLE` when it is examined (spec/RAVIOLI-NEXT.md, "2.0.0-alpha.2", "Identified proposals"; tests 23 to 28 of its
 * list, in its order). Written before the code: red until the walk exists.
 *
 * Reading of the contract where it is silent (reported with the tests):
 *  - `meta.found` is asserted to the letter where the contract names it ('Date', 'function', 'undefined', 'hole', 'cycle', the name
 *    of a class: so 'Map', 'Set' and the class of an instance); for a symbol, a bigint, NaN, Infinity and a node of the model it is
 *    only asserted to be a non-empty string (the contract gives no word for them).
 *  - `meta.at` of a cycle is the path of the reference that closes it (the value found again), and of an `undefined` in an array or
 *    of a hole the path of that element.
 */
import { build, createContainer, settle } from './queue-rig'
import { quiet } from './r5-rig'
import { all, Bag, Player } from './rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

interface Probe { condition: number; mutator: number; seen: any[] }

/** A model with one acceptor, `sink`, that takes anything and counts what it was asked. */
function sink(): { f: any; probe: Probe } {
  const probe: Probe = { condition: 0, mutator: 0, seen: [] }
  const run = build(
    createContainer(Player)
      .addAcceptor('sink', {
        condition: () => { probe.condition++; return true },
        mutator: (m: any, p: unknown) => { probe.mutator++; probe.seen.push(p); m.gold += 1 },
      })
      .addActions({ raw: (...items: any[]) => items }),
    { gold: 0, capacity: 1, inventory: [] },
    { checkProposals: true },
  )
  return { f: run.f, probe }
}

/** The same on a model that has a node, so that a case can put a node of the model in a payload. */
function sinkOnBag(): { f: any; probe: Probe } {
  const probe: Probe = { condition: 0, mutator: 0, seen: [] }
  const run = build(
    createContainer(Bag)
      .addAcceptor('sink', {
        condition: () => { probe.condition++; return true },
        mutator: (m: any, p: unknown) => { probe.mutator++; probe.seen.push(p); m.gold += 1 },
      })
      .addActions({ raw: (...items: any[]) => items }),
    { gold: 0, items: [{ label: 'x' }] },
    { checkProposals: true },
  )
  return { f: run.f, probe }
}

class Point { constructor(public x = 1) {} }

interface Bad {
  name: string
  /** the value as it sits at the place */
  make(f: any): unknown
  /** the keys from the place down to the culprit (an element of an array, the reference of a cycle) */
  below?: Array<string | number>
  /** exact `found`, or undefined when the contract gives no word */
  found?: string
  onBag?: boolean
}

const BAD: Bad[] = [
  { name: 'a function', make: () => () => 1, found: 'function' },
  { name: 'a symbol', make: () => Symbol('s') },
  { name: 'a bigint', make: () => BigInt(5) },
  { name: 'NaN', make: () => NaN },
  { name: 'Infinity', make: () => Infinity },
  { name: '-Infinity', make: () => -Infinity },
  { name: 'a Date', make: () => new Date(0), found: 'Date' },
  { name: 'a Map', make: () => new Map([['a', 1]]), found: 'Map' },
  { name: 'a Set', make: () => new Set([1]), found: 'Set' },
  { name: 'an instance of a class', make: () => new Point(), found: 'Point' },
  { name: 'a node of the model', make: (f: any) => f.model.items.at(0), onBag: true },
  { name: 'undefined in an array', make: () => [1, undefined, 3], below: [1], found: 'undefined' },
  { name: 'a hole', make: () => [1, , 3], below: [1], found: 'hole' }, // eslint-disable-line no-sparse-arrays
  { name: 'a cycle', make: () => { const o: any = { a: 1 }; o.self = o; return o }, below: ['self'], found: 'cycle' },
]

/** Where the bad value sits: the payload itself, or two levels down. */
const PLACES: Array<{ name: string; wrap(bad: unknown): unknown; at: Array<string | number> }> = [
  { name: 'at the top of the payload', wrap: bad => bad, at: ['payload'] },
  { name: 'two levels down', wrap: bad => ({ a: { b: bad } }), at: ['payload', 'a', 'b'] },
]

describe('[A2-P5][A2-P6] a proposal is plain data', () => {
  // 23
  it('23. refused NOT_SERIALISABLE, with meta.at and meta.found, the mutator not called: a function, a symbol, a bigint, NaN, Infinity, a Date, a Map, a Set, an instance of a class, a node of the model, undefined in an array, a hole, a cycle; each at the top of the payload and two levels down', () => {
    for (const bad of BAD) {
      for (const place of PLACES) {
        const { f, probe } = bad.onBag === true ? sinkOnBag() : sink()
        const mutation = { type: 'sink', payload: place.wrap(bad.make(f)) }
        f.actions.raw(mutation)
        const label = `${bad.name} ${place.name}`
        const o = f.lastProposal
        expect([label, o.status]).toEqual([label, 'rejected'])
        expect([label, o.accepted.length, o.failed.length]).toEqual([label, 0, 0])
        expect([label, o.rejected.length]).toEqual([label, 1])
        const reason = o.rejected[0].reason
        expect([label, reason.code]).toEqual([label, 'NOT_SERIALISABLE'])
        expect([label, typeof reason.message]).toEqual([label, 'string'])
        expect([label, reason.meta.at]).toEqual([label, [...place.at, ...(bad.below ?? [])]])
        expect([label, typeof reason.meta.found, reason.meta.found.length > 0]).toEqual([label, 'string', true])
        if (bad.found !== undefined) expect([label, reason.meta.found]).toEqual([label, bad.found])
        expect([label, o.rejected[0].path]).toEqual([label, [0]])
        expect(o.rejected[0].mutation === mutation).toBe(true) // the mutation given, as it is (N23)
        expect([label, probe.condition, probe.mutator]).toEqual([label, 0, 0]) // its acceptor is not called
      }
    }
  })

  // 24
  it('24. accepted: null, booleans, finite numbers, strings, nested arrays and objects, an object without prototype, a member whose value is undefined, the same object twice, no payload', () => {
    const shared = { n: 1 }
    const bare = Object.create(null)
    bare.k = [1, 'two', null]
    const payloads: unknown[] = [
      null, true, false, 0, -0, 1.5, -2, 1e300, '', 'text',
      [], [1, [2, [3, [null, true, 'x']]]], {}, { a: { b: { c: [1, { d: 'e' }] } } },
      bare,
      { a: undefined, b: 1 }, // a member whose value is undefined is read as absent
      { first: shared, second: shared }, // the same object met twice is two copies
      [shared, shared],
    ]
    const { f, probe } = sink()
    for (const payload of payloads) {
      const before = probe.mutator
      f.actions.raw({ type: 'sink', payload })
      const o = f.lastProposal
      expect([payload, o.status]).toEqual([payload, 'stepped'])
      expect(probe.mutator).toBe(before + 1)
      expect(o.accepted).toHaveLength(1)
    }
    expect(probe.seen).toHaveLength(payloads.length)
    // no payload, and a payload that is undefined, which is read as absent
    f.actions.raw({ type: 'sink' })
    expect(f.lastProposal.status).toBe('stepped')
    f.actions.raw({ type: 'sink', payload: undefined })
    expect(f.lastProposal.status).toBe('stepped')
    // another member whose value is undefined
    f.actions.raw({ type: 'sink', payload: 1, extra: undefined })
    expect(f.lastProposal.status).toBe('stepped')
    expect(probe.mutator).toBe(payloads.length + 3)
  })

  // 25 (A2-P9 withdrew two of the three tests under this number; 34 and 35 replace them)
  it('25. an array subclass instance in the payload is refused NOT_SERIALISABLE, found = the class name', () => {
    class Bunch extends Array<number> {}
    const { f, probe } = sink()
    const bunch = Bunch.from([1, 2])
    f.actions.raw({ type: 'sink', payload: bunch })
    expect(f.lastProposal.status).toBe('rejected')
    expect(f.lastProposal.rejected[0].reason.code).toBe('NOT_SERIALISABLE')
    expect(f.lastProposal.rejected[0].reason.meta).toEqual({ at: ['payload'], found: 'Bunch' })
    expect(probe.mutator).toBe(0)
  })

  // 26
  it('26. in a plain list the other items are examined; in a group the group is refused whole: the culprit NOT_SERIALISABLE, the others TRANSACTION_REFUSED with its path as cause', () => {
    const plain = sink()
    plain.f.actions.raw(
      { type: 'sink', payload: 1 },
      { type: 'sink', payload: new Date(0) },
      { type: 'sink', payload: 3 },
    )
    const o = plain.f.lastProposal
    expect(o.accepted.map((x: any) => x.path)).toEqual([[0], [2]])
    expect(o.rejected.map((x: any) => [x.path, x.reason.code])).toEqual([[[1], 'NOT_SERIALISABLE']])
    expect(plain.probe.seen).toEqual([1, 3])

    const grouped = sink()
    grouped.f.actions.raw(all(
      { type: 'sink', payload: 1 },
      { type: 'sink', payload: () => 1 },
      { type: 'sink', payload: 3 },
    ), { type: 'sink', payload: 4 })
    const g = grouped.f.lastProposal
    expect(g.accepted.map((x: any) => x.path)).toEqual([[1]]) // the item after the group is still examined
    const byPath = (p: number[]): any => g.rejected.find((x: any) => x.path.join() === p.join())
    expect(byPath([0, 1]).reason.code).toBe('NOT_SERIALISABLE')
    expect(byPath([0, 1]).reason.meta).toEqual({ at: ['payload'], found: 'function' })
    expect(byPath([0, 0]).reason).toEqual({ code: 'TRANSACTION_REFUSED', meta: { cause: [0, 1] } })
    expect(byPath([0, 2]).reason).toEqual({ code: 'TRANSACTION_REFUSED', meta: { cause: [0, 1] } })
    expect(grouped.probe.seen).toEqual([4]) // nothing of the group was run
    expect(grouped.f.model.gold).toBe(1)
  })

  // 27
  it('27. the order for one item: a non-plain payload under an unknown type is NOT_SERIALISABLE; an item that is not a mutation stays MALFORMED_ITEM', () => {
    const { f } = sink()
    f.actions.raw({ type: 'ghost', payload: new Date(0) })
    expect(f.lastProposal.rejected.map((x: any) => x.reason.code)).toEqual(['NOT_SERIALISABLE'])
    f.actions.raw({ type: 'ghost', payload: 1 })
    expect(f.lastProposal.rejected.map((x: any) => x.reason.code)).toEqual(['UNKNOWN_ACCEPTOR'])
    // not a mutation (no string `type`): MALFORMED_ITEM, and it is not walked, whatever it holds
    const items: any[] = [{ payload: new Date(0) }, { type: 5, payload: () => 1 }, 7, null, [new Map()], { all: 'no', payload: new Set() }]
    f.actions.raw(...items)
    expect(f.lastProposal.rejected.map((x: any) => [x.path, x.reason.code])).toEqual(items.map((_, i) => [[i], 'MALFORMED_ITEM']))
  })

  // 28
  it('28. the mutations of the record are the objects given, and nothing of a payload is frozen or changed', async () => {
    const { f, probe } = sink()
    const payload = { list: [1, { deep: 'x' }], nested: { n: 2 }, undef: undefined as unknown }
    const mutation = { type: 'sink', payload, extra: { e: [1] } }
    const snapshot = JSON.stringify(mutation)
    f.actions.raw(mutation)
    await settle()
    const o = f.lastProposal
    expect(o.accepted[0].mutation).toBe(mutation)
    expect(o.accepted[0].mutation.payload).toBe(payload)
    expect(JSON.stringify(mutation)).toBe(snapshot)
    expect(Object.keys(payload)).toEqual(['list', 'nested', 'undef']) // the member that is undefined is still there
    for (const part of [mutation, payload, payload.list, payload.list[1], payload.nested, mutation.extra, mutation.extra.e]) {
      expect(Object.isFrozen(part)).toBe(false)
      expect(Object.isSealed(part)).toBe(false)
    }
    expect(probe.seen[0]).toBe(payload)
    // a refused one is the same object too
    const bad = { type: 'sink', payload: { when: new Date(0), list: [1] } }
    f.actions.raw(bad)
    expect(f.lastProposal.rejected[0].mutation).toBe(bad)
    expect(Object.isFrozen(bad)).toBe(false)
    expect(Object.isFrozen(bad.payload)).toBe(false)
    expect(Object.isFrozen(bad.payload.list)).toBe(false)
  })

  // 30 (A2-P5, amended by A2-P8)
  it('30. what JSON does not write is not looked at: accepted, and the mutator is given the very object: an array with a named own key, an array with a named key that holds a function, the result of String.prototype.match, an object with a symbol key that holds a function, an object with a non-enumerable key that holds a Date', () => {
    const named: any = [1, 2]
    named.extra = 'x'
    const namedFn: any = [1, 2]
    namedFn.callback = () => 1
    const matched = 'abc'.match(/b/) as unknown // an array with `index`, `input` and `groups` as own keys
    expect(Array.isArray(matched)).toBe(true)
    const symbolKey: any = { a: 1 }
    symbolKey[Symbol('s')] = () => 1
    const hidden: any = { a: 1 }
    Object.defineProperty(hidden, 'when', { value: new Date(0), enumerable: false })
    const cases: Array<[string, unknown]> = [
      ['an array with a named own key', named],
      ['an array with a named key that holds a function', namedFn],
      ['the result of String.prototype.match', matched],
      ['an object with a symbol key that holds a function', symbolKey],
      ['an object with a non-enumerable key that holds a Date', hidden],
    ]
    const { f, probe } = sink()
    for (const [label, payload] of cases) {
      for (const wrapped of [false, true]) { // at the top of the payload, and inside a list inside an object
        const before = probe.mutator
        f.actions.raw({ type: 'sink', payload: wrapped ? { deep: [payload] } : payload })
        const o = f.lastProposal
        expect([label, wrapped, o.status, o.rejected.length]).toEqual([label, wrapped, 'stepped', 0])
        expect([label, wrapped, probe.mutator]).toEqual([label, wrapped, before + 1])
        const seen = probe.seen[probe.seen.length - 1]
        expect(wrapped ? seen.deep[0] === payload : seen === payload).toBe(true) // the very object, not a copy
      }
    }
  })

  // 31
  it('31. an array is walked by its indices: a function, an undefined and a hole at the last index of an array of 10 000 are refused with that index in meta.at; an array of length 1e9 that holds two elements is refused "hole" at its first hole', () => {
    const LAST = 9999
    const filled = (): any[] => Array.from({ length: LAST + 1 }, (_, i) => i)
    const withFunction = filled()
    withFunction[LAST] = () => 1
    const withUndefined = filled()
    withUndefined[LAST] = undefined
    const withHole: any[] = new Array(LAST + 1) // eslint-disable-line no-array-constructor
    for (let i = 0; i < LAST; i++) withHole[i] = i
    const lastIndex: Array<[string, any[], string]> = [
      ['a function', withFunction, 'function'],
      ['an undefined', withUndefined, 'undefined'],
      ['a hole', withHole, 'hole'],
    ]
    const { f, probe } = sink()
    for (const [label, list, found] of lastIndex) {
      f.actions.raw({ type: 'sink', payload: { list } })
      const o = f.lastProposal
      expect([label, o.status, o.rejected[0].reason.code]).toEqual([label, 'rejected', 'NOT_SERIALISABLE'])
      expect([label, o.rejected[0].reason.meta]).toEqual([label, { at: ['payload', 'list', LAST], found }])
    }
    f.actions.raw({ type: 'sink', payload: { list: filled() } }) // the same array with no fault is fine
    expect(f.lastProposal.status).toBe('stepped')
    // a sparse array of length 1e9 that holds two elements: refused at its first hole, and fast (no walk of 1e9 indices)
    const sparse: any[] = new Array(1e9) // eslint-disable-line no-array-constructor
    sparse[0] = 1
    sparse[1] = 2
    const start = performance.now()
    f.actions.raw({ type: 'sink', payload: sparse })
    const elapsed = performance.now() - start
    const o = f.lastProposal
    expect(o.status).toBe('rejected')
    expect(o.rejected[0].reason.code).toBe('NOT_SERIALISABLE')
    expect(o.rejected[0].reason.meta).toEqual({ at: ['payload', 2], found: 'hole' })
    expect(elapsed).toBeLessThan(1000)
    expect(probe.mutator).toBe(1) // only the one that was fine
  })

  // 32 (A2-P8)
  it('32. the walk lists the keys of no array: Object.getOwnPropertyNames, Object.keys, Object.values, Object.entries and Reflect.ownKeys, spied, are never given an array of the payload while a proposal with nested arrays is examined, accepted or refused; JSON.stringify is never given the mutation nor a part of it', () => {
    const inner = ['a', 'b']
    const rows = [{ id: 1, tags: ['x'] }, { id: 2, tags: inner }]
    const numbers = [1, 2, 3]
    const okPayload = { rows, numbers, deep: [[1, [2, [3]]]], inner }
    const okMutation = { type: 'sink', payload: okPayload, more: { list: [{ k: ['v'] }] } }
    const badRows = [{ id: 1, tags: ['y'] }, { id: 2, tags: ['z', () => 1] }]
    const badPayload = { head: [1, 2], rows: badRows }
    const badMutation = { type: 'sink', payload: badPayload }
    const holeList = [[1, 2], , [3]] as unknown[] // eslint-disable-line no-sparse-arrays
    const holeMutation = { type: 'sink', payload: { list: holeList } }

    const arrays = new Set<unknown>()
    const parts = new Set<unknown>()
    const collect = (v: unknown): void => {
      if (typeof v !== 'object' || v === null || parts.has(v)) return
      parts.add(v)
      if (Array.isArray(v)) arrays.add(v)
      for (const k of Object.keys(v)) collect((v as any)[k])
    }
    for (const m of [okMutation, badMutation, holeMutation]) collect(m)
    expect(arrays.size).toBeGreaterThan(8)

    const given: Array<[string, unknown]> = []
    const watch = (owner: any, name: string, label: string): void => {
      const real = owner[name]
      jest.spyOn(owner, name).mockImplementation(function (this: unknown, ...args: any[]) {
        given.push([label, args[0]])
        return real.apply(this, args)
      })
    }
    const { f, probe } = sink()
    watch(Object, 'getOwnPropertyNames', 'Object.getOwnPropertyNames')
    watch(Object, 'keys', 'Object.keys')
    watch(Object, 'values', 'Object.values')
    watch(Object, 'entries', 'Object.entries')
    watch(Reflect, 'ownKeys', 'Reflect.ownKeys')
    watch(JSON, 'stringify', 'JSON.stringify')
    f.actions.raw(okMutation)
    const accepted = f.lastProposal.status
    f.actions.raw(badMutation)
    const refusedBad = f.lastProposal.rejected.map((x: any) => x.reason.code)
    f.actions.raw(holeMutation)
    const refusedHole = f.lastProposal.rejected.map((x: any) => x.reason.code)
    f.actions.raw(okMutation, badMutation, holeMutation) // a plain list of the three
    jest.restoreAllMocks()

    expect(accepted).toBe('stepped')
    expect(refusedBad).toEqual(['NOT_SERIALISABLE'])
    expect(refusedHole).toEqual(['NOT_SERIALISABLE'])
    expect(probe.mutator).toBe(2) // the accepted one, twice
    const onArrays = given.filter(([label, arg]) => label !== 'JSON.stringify' && arrays.has(arg)).map(([label]) => label)
    expect(onArrays).toEqual([])
    const stringified = given.filter(([label, arg]) => label === 'JSON.stringify' && parts.has(arg)).map(([label]) => label)
    expect(stringified).toEqual([])
  })

  // 33 (A2-P8): the walk leaves no state behind, whatever happened in it
  it('33. a walk that threw leaves nothing behind: after an own getter that throws once, a proposal that reuses the very sub-object being walked is accepted, not refused as a cycle', () => {
    const { f, probe } = sink()
    let armed = true
    const shared: any = {
      n: 1,
      get boom() { if (armed) { armed = false; throw new Error('getter') } return 2 },
    }
    try { f.actions.raw({ type: 'sink', payload: { shared } }) } catch { /* whatever Ravioli does with a throwing getter */ }
    expect(armed).toBe(false) // the getter was read, and threw
    const before = probe.mutator
    f.actions.raw({ type: 'sink', payload: { again: shared } })
    const o = f.lastProposal
    expect([o.status, o.rejected.map((x: any) => [x.reason.code, x.reason.meta])]).toEqual(['stepped', []])
    expect(probe.mutator).toBe(before + 1)
  })

  it('33. after a scalar fault deep in a payload, a later proposal that reuses a sub-object of the first is accepted', () => {
    const { f, probe } = sink()
    const shared = { list: [1, { k: 'v' }] }
    f.actions.raw({ type: 'sink', payload: { shared, deep: { deeper: [NaN] } } })
    expect(f.lastProposal.rejected.map((x: any) => x.reason.code)).toEqual(['NOT_SERIALISABLE'])
    const before = probe.mutator
    f.actions.raw({ type: 'sink', payload: { shared } })
    expect(f.lastProposal.status).toBe('stepped')
    expect(f.lastProposal.rejected.length).toBe(0)
    expect(probe.mutator).toBe(before + 1)
  })

  // 34 (A2-P9 (a))
  it('34. another member of a mutation is not looked at: beside a plain payload, a member that holds a Date, one that holds a function two levels down, a bigint, a cycle, and an enumerable getter that throws: each mutation is accepted, its mutator is called once with the payload, the getter is never called, and the record holds the object given', () => {
    const cycle: any = { a: 1 }
    cycle.self = cycle
    let getterCalls = 0
    const payload = { fine: true }
    const withGetter: any = { type: 'sink', payload }
    Object.defineProperty(withGetter, 'trap', { enumerable: true, get() { getterCalls++; throw new Error('getter') } })
    const mutations: any[] = [
      { type: 'sink', payload, when: new Date(0) },
      { type: 'sink', payload, deep: { a: { fn: () => 1 } } },
      { type: 'sink', payload, big: BigInt(5) },
      { type: 'sink', payload, cycle },
      withGetter,
    ]
    for (const mutation of mutations) {
      const { f, probe } = sink()
      f.actions.raw(mutation)
      const o = f.lastProposal
      const status = o.status
      const rejected = o.rejected.length
      const accepted = o.accepted.length
      const seenCount = probe.mutator
      const seenPayload = probe.seen[0] === payload
      const held = o.accepted[0]?.mutation === mutation
      expect([status, rejected, accepted, seenCount, seenPayload, held]).toEqual(['stepped', 0, 1, 1, true, true])
    }
    expect(getterCalls).toBe(0)
  })

  // 35 (A2-P9 (b))
  it('35. the object that carries a mutation is not examined: an instance of a class with its own `type` and `payload`, one whose `type` is a getter of its prototype, an object without prototype and a frozen object are accepted with a plain payload, and refused NOT_SERIALISABLE with meta.at [\'payload\', \'when\'], found \'Date\', with a Date in the payload; the same four inside a group', () => {
    class Own { type = 'sink'; constructor(public payload: unknown) {} }
    class Sneaky { constructor(public payload: unknown) {} get type(): string { return 'sink' } }
    const bare = (payload: unknown): any => { const o = Object.create(null); o.type = 'sink'; o.payload = payload; return o }
    const frozen = (payload: unknown): any => Object.freeze({ type: 'sink', payload })
    const makers: Array<[string, (payload: unknown) => any]> = [
      ['class instance', p => new Own(p)],
      ['prototype getter', p => new Sneaky(p)],
      ['no prototype', bare],
      ['frozen', frozen],
    ]
    for (const [name, make] of makers) {
      for (const grouped of [false, true]) {
        const label = `${name}${grouped ? ' in a group' : ''}`
        const wrap = (m: any): any[] => (grouped ? [{ all: [m] }] : [m])
        // accepted with a plain payload
        const good = sink()
        const fine = { fine: true }
        const mutation = make(fine)
        good.f.actions.raw(...wrap(mutation))
        const o = good.f.lastProposal
        const path = grouped ? [0, 0] : [0]
        expect([label, o.status, o.rejected.length, good.probe.mutator]).toEqual([label, 'stepped', 0, 1])
        expect([label, o.accepted[0].path, o.accepted[0].mutation === mutation, good.probe.seen[0] === fine]).toEqual([label, path, true, true])
        // refused with a Date in the payload, at ['payload', 'when']
        const bad = sink()
        bad.f.actions.raw(...wrap(make({ when: new Date(0) })))
        const r = bad.f.lastProposal
        const culprit = r.rejected.find((x: any) => x.reason.code === 'NOT_SERIALISABLE')
        expect([label, r.status, culprit?.path, culprit?.reason.meta, bad.probe.mutator]).toEqual([label, 'rejected', path, { at: ['payload', 'when'], found: 'Date' }, 0])
      }
    }
  })

  // 36 (A2-P9, A2-G4)
  it('36. the keys of a mutation are never listed and its prototype is never read: a Proxy around a mutation, examined alone and inside a group, with a number as payload, with an object as payload and with a payload that is refused, sees no ownKeys, no getPrototypeOf, no has and no getOwnPropertyDescriptor, and its get sees type and payload only; Object.keys, Object.getOwnPropertyNames, Object.entries, Object.values and Reflect.ownKeys, spied, are never given a mutation', () => {
    const traps: string[] = []
    const gets: string[] = []
    const proxies = new Set<unknown>()
    const proxied = (payload: unknown): any => {
      const target = { type: 'sink', payload }
      const handler: ProxyHandler<any> = {
        ownKeys: t => { traps.push('ownKeys'); return Reflect.ownKeys(t) },
        getPrototypeOf: t => { traps.push('getPrototypeOf'); return Reflect.getPrototypeOf(t) },
        has: (t, k) => { traps.push('has'); return Reflect.has(t, k) },
        getOwnPropertyDescriptor: (t, k) => { traps.push('getOwnPropertyDescriptor'); return Reflect.getOwnPropertyDescriptor(t, k) },
        get: (t, k, r) => { gets.push(String(k)); return Reflect.get(t, k, r) },
      }
      const p = new Proxy(target, handler)
      proxies.add(p)
      return p
    }
    const given: Array<[string, unknown]> = []
    const watch = (owner: any, name: string, label: string): void => {
      const real = owner[name]
      jest.spyOn(owner, name).mockImplementation(function (this: unknown, ...args: any[]) {
        given.push([label, args[0]])
        return real.apply(this, args)
      })
    }
    watch(Object, 'getOwnPropertyNames', 'Object.getOwnPropertyNames')
    watch(Object, 'keys', 'Object.keys')
    watch(Object, 'values', 'Object.values')
    watch(Object, 'entries', 'Object.entries')
    watch(Reflect, 'ownKeys', 'Reflect.ownKeys')
    const payloads = [7, { a: [1, { b: 'c' }] }, { when: new Date(0) }]
    const outcomes: Array<[string, string]> = []
    const { f } = sink()
    for (const payload of payloads) {
      f.actions.raw(proxied(payload))
      outcomes.push(['alone', f.lastProposal.status])
      f.actions.raw({ all: [proxied(payload)] })
      outcomes.push(['group', f.lastProposal.status])
    }
    jest.restoreAllMocks()
    // the traps are read before any assertion that prints or compares a record
    const seenTraps = [...new Set(traps)]
    const seenGets = [...new Set(gets)].sort()
    const onMutation = given.filter(([, arg]) => proxies.has(arg)).map(([label]) => label)
    expect(seenTraps).toEqual([])
    expect(seenGets.filter(k => k !== 'type' && k !== 'payload')).toEqual([])
    expect(onMutation).toEqual([])
    expect(outcomes).toEqual([
      ['alone', 'stepped'], ['group', 'stepped'],
      ['alone', 'stepped'], ['group', 'stepped'],
      ['alone', 'rejected'], ['group', 'rejected'],
    ])
  })
})
