/**
 * The values of the output, lot L3a (spec/VIEWS.md, part "Output": SK5, SK6, SK9 to SK11, SK17). Four pure functions and
 * the error class: no output, no sink. A value is checked by writing it: a replica made from a hydration takes one `add`
 * of `valueWire(value, id)`, then the patches of `valuePatches`, by `applyBatch`. A twin written by `reconcile` is the
 * reference of what the replica reads.
 * Ruled by the arbiter on 2026-12-26 (VIEWS.md, "The rulings on the tests of L3a", P1 to P6): the id of a position is
 * `<id>/~#<n>`; an object of prototype null is an item too; `place` and `key` are null here; a CrafterDate is not-plain
 * and a date form whose state is no time is `wire`.
 * Ruled on the review of L3a, the same day (VIEWS.md, P7 to P10 and P12): the value written before is read, not judged
 * (`protocol`); the top is never removed; a value is 100 levels deep at most; a member is read once; a date form that
 * carries a `$id` is `wire`.
 */
import { createFreeContainer, CrafterDate, CrafterError, idOf } from '@warfog/crafter'
import { ProjectionOutputError, rowId, rowKey, valuePatches, valueWire } from '../src/adapters/representation'
import { Rng } from './replay-tools'

/** The id of the row under test: the place `/open`, the key `t1`. */
const ID = '/open/t1'
/** The path of the row in the replica: it is written at the key `v` of the root. */
const P = '/v'
const T0 = 1700000000000
const dateForm = (state: number): any => ({ $custom: 'Date', state })
/** The id of the item at position `n` of an array born with `id` (SK11, ruling P1): a position is never the segment of a key. */
const pos = (id: string, n: number): string => `${id}/~#${n}`

/** A segment of RFC 6901. */
const seg = (s: string): string => s.replace(/~/g, '~0').replace(/\//g, '~1')

const emptyReplica = (): any => {
  const source = createFreeContainer<any>({ input: {}, origin: 'src' })
  return createFreeContainer<any>({ hydration: source.container.getHydration() })
}

const apply = (owner: any, patches: any[]): void => {
  if (patches.length === 0) return
  owner.applyBatch({ id: owner.container.batchId + 1, origin: 't', patches })
}

interface Replica {
  /** The row node (or leaf) as a reader of the replica reads it now. */
  row(): any
  snapshot(): any
  apply(patches: any[]): void
}

/** A replica whose key `v` was born with `valueWire(value, id)`. */
const write = (value: unknown, id: string = ID): Replica => {
  const owner = emptyReplica()
  apply(owner, [{ op: 'add', path: P, value: valueWire(value, id), after: null }])
  return {
    row: () => owner.container.root.v,
    snapshot: () => (owner.container.getSnapshot() as any).v,
    apply: patches => apply(owner, patches),
  }
}

/** The value as an entry of `reconcile` takes it: a date form given as a `Date`, a `$id` dropped. */
const entryOf = (v: any): any => {
  if (v === null || typeof v !== 'object' || v instanceof Date) return v
  if (Array.isArray(v)) return v.map(entryOf)
  if (v.$custom === 'Date') return new Date(v.state)
  const out: any = {}
  for (const k of Object.keys(v)) if (k !== '$id') out[k] = entryOf(v[k])
  return out
}

/** The snapshot of a twin reconciled with each value in turn. */
const twin = (...values: unknown[]): any => {
  const owner = createFreeContainer<any>({ input: {} })
  for (const v of values) owner.reconcile({ v: entryOf(v) })
  return (owner.container.getSnapshot() as any).v
}

/** `[kind, reason, at]` of what `run` throws, which must be a `ProjectionOutputError`. */
const fault = (run: () => unknown): [string, string | null, string | null] => {
  try {
    run()
  } catch (e) {
    expect(e).toBeInstanceOf(ProjectionOutputError)
    expect(e).toBeInstanceOf(Error)
    const x = e as ProjectionOutputError
    return [x.kind, x.reason, x.at]
  }
  return ['nothing was thrown', null, null]
}

const refused = (value: unknown): [string, string | null, string | null] => fault(() => valueWire(value, ID))
const unwritable = (reason: string, at: string): [string, string, string] => ['unwritable', reason, at]

/** The patches from `a` to `b`, the row written at `P` with the id `ID`. */
const diff = (a: unknown, b: unknown): any[] => valuePatches(a, b, P, ID) as any[]

/** Writes `a`, applies the difference to `b`, and checks that the replica reads as the twin; answers the patches. */
const rewrite = (a: unknown, b: unknown): { patches: any[]; replica: Replica } => {
  const replica = write(a)
  const patches = diff(a, b)
  replica.apply(patches)
  expect(replica.snapshot()).toEqual(twin(a, b))
  return { patches, replica }
}

class Klass { x = 1 }
/** An own enumerable key `__proto__`, as JSON gives it. */
const protoKey = (): any => JSON.parse('{"__proto__": 1}')
const cycle = (): any => { const o: any = { n: 1 }; o.self = o; return o }

/** What `run` throws, itself; `undefined` when it throws nothing. */
const thrownBy = (run: () => unknown): any => {
  try {
    run()
  } catch (e) {
    return e
  }
  return undefined
}
/** `leaf` at depth `levels` (SK5): objects under the key `k`. */
const inObjects = (levels: number, leaf: unknown = 'x'): any => {
  let v: any = leaf
  for (let d = levels - 1; d >= 0; d--) v = { k: v }
  return v
}
/** `leaf` at depth `levels`: an object at each even depth, an array of that one object (or of the leaf) at each odd one. */
const inArrays = (levels: number, leaf: unknown = 'x'): any => {
  let v: any = leaf
  for (let d = levels - 1; d >= 0; d--) v = d % 2 === 0 ? { k: v } : [v]
  return v
}
/** An object whose members are getters that count their reads. */
const counted = (members: Record<string, unknown>): { value: any; reads: Record<string, number> } => {
  const value: any = {}
  const reads: Record<string, number> = {}
  for (const k of Object.keys(members)) {
    reads[k] = 0
    Object.defineProperty(value, k, { enumerable: true, get: () => { reads[k]++; return members[k] } })
  }
  return { value, reads }
}
/** An object whose member `k` is a getter that throws `error`. */
const throwing = (k: string, error: unknown, others: Record<string, unknown> = {}): any =>
  Object.defineProperty({ ...others }, k, { enumerable: true, get: () => { throw error } })

// ---- SK5 ----------------------------------------------------------------------------------------------------------

describe('SK5: what a value may be', () => {
  it('SK5 a string, a boolean and a finite number are that leaf', () => {
    for (const v of ['', 'text', true, false, 0, -7, 1.5, Number.MAX_SAFE_INTEGER]) {
      const r = write(v)
      expect([v, r.row()]).toEqual([v, v])
      expect([v, r.snapshot()]).toEqual([v, twin(v)])
    }
  })

  it('SK5 -0 is written as 0, at the top, under a key and in an array', () => {
    expect(valueWire(-0, ID)).toBe(0)
    const r = write({ n: -0, l: [-0] })
    expect(Object.is(r.row().n, 0)).toBe(true)
    expect(Object.is(r.row().l.at(0), 0)).toBe(true)
  })

  it('SK5 null is null', () => {
    expect(valueWire(null, ID)).toBeNull()
    const r = write({ n: null })
    expect(r.row().n).toBeNull()
    expect(r.snapshot()).toEqual({ n: null })
  })

  it('SK5 a valid Date and the date form of an item value read as one date', () => {
    const fromDate = write({ d: new Date(T0) })
    const fromForm = write({ d: dateForm(T0) })
    for (const r of [fromDate, fromForm]) {
      expect(r.row().d).toBeInstanceOf(CrafterDate)
      expect(r.row().d.getTime()).toBe(T0)
      expect(r.snapshot()).toEqual(twin({ d: new Date(T0) }))
    }
    expect(write(new Date(T0)).row()).toBeInstanceOf(CrafterDate)
  })

  it('SK5 a plain object, of prototype Object.prototype or null, is a free object of its own keys', () => {
    const bare: any = Object.create(null)
    bare.a = 'x'
    const value = { n: 1, s: 'y', b: false, z: null, o: { p: {} }, bare }
    const r = write(value)
    expect(r.snapshot()).toEqual(twin(value))
    expect(r.snapshot()).toEqual({ n: 1, s: 'y', b: false, z: null, o: { p: {} }, bare: { a: 'x' } })
  })

  it('SK5 an object of prototype null is a plain object as an item of an array too', () => {
    // ruling P2: Crafter's reconcile refuses it as the first item (free.ts:232); the sink writes a wire, and takes it
    const bare = (a: string): any => Object.assign(Object.create(null), { a })
    const r = write({ l: [bare('x'), { a: 'y' }, bare('z')] })
    expect(r.snapshot()).toEqual({ l: [{ a: 'x' }, { a: 'y' }, { a: 'z' }] })
    expect(idOf(r.row().l.at(0))).toBe(pos(ID + '/l', 0))
  })

  it('SK5 a key that holds undefined is absent', () => {
    const r = write({ a: undefined, b: 1, o: { c: undefined } })
    expect(Object.keys(r.snapshot()).sort()).toEqual(['b', 'o'])
    expect(r.snapshot()).toEqual({ b: 1, o: {} })
  })

  it('SK5 an array of strings, of finite numbers, of booleans or of plain objects is a list, and it may be empty', () => {
    const value = { s: ['a', 'b', 'a'], n: [1, 2.5], b: [true, false], o: [{ x: 1 }, { y: [1] }], e: [] as any[] }
    const r = write(value)
    expect(r.snapshot()).toEqual(twin(value))
    expect(r.row().s.length).toBe(3)
    expect(r.row().s.at(1)).toBe('b')
    expect(r.row().o.at(0).x).toBe(1)
    expect(r.row().e.length).toBe(0)
  })

  it('SK5 an object held at two places is two objects, not a cycle', () => {
    const shared = { k: 1 }
    const r = write({ a: shared, b: shared, l: [shared] })
    expect(r.snapshot()).toEqual({ a: { k: 1 }, b: { k: 1 }, l: [{ k: 1 }] })
  })
})

// ---- SK6 ----------------------------------------------------------------------------------------------------------

describe('SK6: anything else is unwritable', () => {
  it('SK6 the pure functions do not know the row: place and key are null', () => {
    // ruling P3: the sink gives them (SK25, out-sink)
    for (const run of [() => valueWire({ a: NaN }, ID), () => diff({ a: 1 }, { a: NaN })]) {
      let thrown: any
      try {
        run()
      } catch (e) {
        thrown = e
      }
      expect(thrown).toBeInstanceOf(ProjectionOutputError)
      expect([thrown.kind, thrown.reason, thrown.at, thrown.place, thrown.key]).toEqual(['unwritable', 'not-finite', '/a', null, null])
    }
  })

  it('SK6 not-plain: a function, a symbol, a bigint, a class instance, a Map, a Set, a node, a CrafterDate, an invalid Date', () => {
    const node: any = createFreeContainer<any>({ input: { o: {}, l: [1] } }).container.root
    const bads: Array<[string, unknown]> = [
      ['a function', () => 1],
      ['a symbol', Symbol('s')],
      ['a bigint', (globalThis as any).BigInt(1)],
      ['a class instance', new Klass()],
      ['a Map', new Map([['a', 1]])],
      ['a Set', new Set([1])],
      ['an object node', node.o],
      ['a list node', node.l],
      ['a CrafterDate', new CrafterDate(T0)], // ruling P6: a row is plain data, a date is a Date or the date form
      ['a Date that is not valid', new Date(NaN)],
    ]
    for (const [name, bad] of bads) {
      expect([name, refused(bad)]).toEqual([name, unwritable('not-plain', '')])
      expect([name, refused({ a: { k: bad } })]).toEqual([name, unwritable('not-plain', '/a/k')])
    }
  })

  it('SK6 not-plain: undefined as an item of an array, at its position', () => {
    expect(refused({ l: [undefined] })).toEqual(unwritable('not-plain', '/l/0'))
    expect(refused({ l: [1, undefined] })).toEqual(unwritable('not-plain', '/l/1'))
  })

  it('SK6 not-finite: NaN and the infinities, at the top, under a key and at a position', () => {
    for (const bad of [NaN, Infinity, -Infinity]) {
      expect([bad, refused(bad)]).toEqual([bad, unwritable('not-finite', '')])
      expect([bad, refused({ a: { b: bad } })]).toEqual([bad, unwritable('not-finite', '/a/b')])
      expect([bad, refused({ l: [1, bad] })]).toEqual([bad, unwritable('not-finite', '/l/1')])
    }
  })

  it('SK6 item: an item that is null, a date, the date form or an array', () => {
    for (const bad of [null, new Date(T0), dateForm(T0), [1]]) {
      expect(refused({ l: [bad] })).toEqual(unwritable('item', '/l/0'))
    }
    expect(refused([null])).toEqual(unwritable('item', '/0'))
    expect(refused({ l: ['a', null] })).toEqual(unwritable('item', '/l/1'))
  })

  it('SK6 item: items of two kinds, at the first item of another kind', () => {
    expect(refused({ l: [1, 'a'] })).toEqual(unwritable('item', '/l/1'))
    expect(refused({ l: ['a', 'b', true] })).toEqual(unwritable('item', '/l/2'))
    expect(refused({ l: [{}, 1] })).toEqual(unwritable('item', '/l/1'))
    expect(refused({ l: [false, {}] })).toEqual(unwritable('item', '/l/1'))
  })

  it('SK6 key: a key that a free object cannot take, at that key', () => {
    const bads: Array<[string, any]> = [
      ['$x', { $x: 1 }],
      ['$list', { $list: [] }],
      ['__proto__', protoKey()],
      ['toString', { toString: 1 }],
      ['constructor', { constructor: 1 }],
      ['hasOwnProperty', { hasOwnProperty: 1 }],
    ]
    for (const [key, bad] of bads) {
      expect([key, refused(bad)]).toEqual([key, unwritable('key', '/' + key)])
      expect([key, refused({ l: [{ o: bad }] })]).toEqual([key, unwritable('key', '/l/0/o/' + key)])
    }
  })

  it('SK6 key: a key is judged before the value it holds, and not at all when it holds undefined', () => {
    // ruling P4; Crafter reads an entry the same way (free.ts:400-406)
    expect(refused({ $x: NaN })).toEqual(unwritable('key', '/$x'))
    expect(refused({ a: { toString: () => 1 } })).toEqual(unwritable('key', '/a/toString'))
    expect(valueWire({ $x: undefined, toString: undefined, a: 1 }, ID)).toStrictEqual({ $id: ID, $added: [{ $key: 'a', value: 1 }] })
  })

  it('SK6 wire: $ref, $opaque and a $custom that is no date', () => {
    const bads: Array<[string, unknown]> = [
      ['$ref', { $ref: 'x' }],
      ['$opaque', { $opaque: 'x' }],
      ['another $custom', { $custom: 'Money', state: 1 }],
      ['a date form whose state is a string', { $custom: 'Date', state: 'x' }],
      ['a date form with another member', { $custom: 'Date', state: 1, more: 1 }],
      // ruling P6: a state that is no time, as Crafter's dateFromForm judges it
      ['a date form whose state is NaN', dateForm(NaN)],
      ['a date form whose state is an infinity', dateForm(Infinity)],
      ['a date form whose state is a fraction', dateForm(T0 + 0.5)],
      ['a date form whose state is beyond the range', dateForm(8.64e15 + 1)],
    ]
    for (const [name, bad] of bads) {
      expect([name, refused(bad)]).toEqual([name, unwritable('wire', '')])
      expect([name, refused({ a: bad })]).toEqual([name, unwritable('wire', '/a')])
    }
  })

  it('SK5 SK6 a date form whose state is a time is taken, to the ends of the range; -0 is 0', () => {
    for (const t of [0, -1, 8.64e15, -8.64e15]) {
      expect(valueWire(dateForm(t), ID)).toStrictEqual(dateForm(t))
      expect(write({ d: dateForm(t) }).row().d.getTime()).toBe(t)
    }
    expect(Object.is((valueWire(dateForm(-0), ID) as any).state, 0)).toBe(true)
  })

  it('SK6 cycle: a value that holds itself, through a key or through an array', () => {
    expect(refused(cycle())).toEqual(unwritable('cycle', '/self'))
    expect(refused({ a: cycle() })).toEqual(unwritable('cycle', '/a/self'))
    const o: any = { l: [] }
    o.l.push(o)
    expect(refused(o)).toEqual(unwritable('cycle', '/l/0'))
  })

  it('SK6 at is a JSON Pointer: a key that holds / or ~ is escaped', () => {
    expect(refused({ 'a/b': NaN })).toEqual(unwritable('not-finite', '/a~1b'))
    expect(refused({ '~': { '/': NaN } })).toEqual(unwritable('not-finite', '/~0/~1'))
  })

  it('SK6 the fault is the first one in the order of the walk', () => {
    expect(refused({ a: { b: NaN }, c: Symbol('s') })).toEqual(unwritable('not-finite', '/a/b'))
    expect(refused({ p: () => 1, q: NaN })).toEqual(unwritable('not-plain', '/p'))
    expect(refused({ l: [{ x: 1 }, { x: NaN }, { $y: 1 }] })).toEqual(unwritable('not-finite', '/l/1/x'))
  })

  /** Does `valueWire` refuse the value, as unwritable? */
  const refusedHere = (value: unknown): boolean => {
    const [kind] = refused(value)
    if (kind === 'nothing was thrown') return false
    expect(kind).toBe('unwritable')
    return true
  }
  /** Does a free container refuse the value at a key? */
  const refusedByCrafter = (value: unknown): boolean => {
    try {
      createFreeContainer<any>({ input: {} }).reconcile({ v: value })
    } catch (e) {
      expect(e).toBeInstanceOf(CrafterError)
      expect((e as CrafterError).code).toBe('INVALID_VALUE')
      return true
    }
    return false
  }

  it('SK6 judged as Crafter judges: on a table, unwritable exactly where reconcile is INVALID_VALUE', () => {
    const table: Array<[string, unknown, boolean]> = [
      ['a function', { k: () => 1 }, true],
      ['a symbol', { k: Symbol('s') }, true],
      ['a bigint', { k: (globalThis as any).BigInt(1) }, true],
      ['a class instance', { k: new Klass() }, true],
      ['NaN', { k: NaN }, true],
      ['Infinity', { k: Infinity }, true],
      ['-Infinity', { k: -Infinity }, true],
      ['NaN as an item', { k: [1, NaN] }, true],
      ['an array in an array', { k: [[1]] }, true],
      ['two kinds of items', { k: [1, 'a'] }, true],
      ['an object then a number', { k: [{}, 1] }, true],
      ['a null item', { k: [null] }, true],
      ['an undefined item', { k: [undefined] }, true],
      ['a date as an item', { k: [new Date(T0)] }, true],
      ['an invalid Date', { k: new Date(NaN) }, true],
      ['a key $x', { $x: 1 }, true],
      ['a key __proto__', protoKey(), true],
      ['a key toString', { toString: 1 }, true],
      ['a key constructor', { constructor: 1 }, true],
      ['a key $list', { $list: [] }, true],
      ['a bad key inside an object', { o: { $x: 1 } }, true],
      ['a bad value in an item', { l: [{ k: () => 1 }] }, true],
      ['an empty key', { '': 1 }, false],
      ['a key with / and ~', { 'a/~b': 1 }, false],
      ['a key that holds undefined', { a: undefined }, false],
      ['a bad key that holds undefined', { $x: undefined, toString: undefined }, false],
      ['a date', { d: new Date(T0) }, false],
      ['every kind', { s: '', n: -0, b: true, z: null, o: {}, l: [], m: [{ a: [1] }] }, false],
      ['a leaf', 'x', false],
      ['null', null, false],
    ]
    for (const [name, value, expected] of table) {
      expect([name, refusedByCrafter(value)]).toEqual([name, expected])
      expect([name, refusedHere(value)]).toEqual([name, expected])
    }
  })

  it('SK6 the differences with Crafter: a Map, a Set and a CrafterDate are refused here, the date form and a $id are taken', () => {
    for (const v of [{ m: new Map([['a', 1]]) }, { s: new Set([1]) }, { d: new CrafterDate(T0) }]) {
      expect(refusedByCrafter(v)).toBe(false)
      expect(refusedHere(v)).toBe(true)
    }
    for (const v of [{ d: dateForm(T0) }, { $id: 5 }, { $id: '' }, { a: { $id: 'x' }, b: { $id: 'x' } }]) {
      expect(refusedByCrafter(v)).toBe(true)
      expect(refusedHere(v)).toBe(false)
    }
  })

  it('SK6 judged as Crafter judges: on random plain values', () => {
    const rng = new Rng(3601)
    const bad = (): unknown => rng.pick<() => unknown>([
      () => NaN, () => Infinity, () => () => 1, () => Symbol('s'), () => new Klass(), () => new Date(NaN),
    ])()
    const leaf = (): unknown => rng.pick<() => unknown>([
      () => 'x', () => rng.int(5), () => -0, () => true, () => null, () => new Date(T0 + rng.int(3)),
    ])()
    const value = (depth: number): unknown => {
      if (rng.bool(0.04)) return bad()
      if (depth > 2 || rng.bool(0.4)) return leaf()
      if (rng.bool(0.4)) {
        const item = rng.pick<() => unknown>([() => 'x', () => rng.int(3), () => true, () => object(depth + 1)])
        return Array.from({ length: rng.int(4) }, () => (rng.bool(0.08) ? value(depth + 1) : item()))
      }
      return object(depth)
    }
    const object = (depth: number): any => {
      const o: any = {}
      for (let i = rng.int(4); i > 0; i--) {
        const k = rng.bool(0.04) ? rng.pick(['$x', 'toString', 'valueOf']) : rng.pick(['a', 'b', 'c', '', 'd/e'])
        o[k] = rng.bool(0.05) ? undefined : value(depth + 1)
      }
      return o
    }
    let yes = 0
    let no = 0
    for (let i = 0; i < 600; i++) {
      const v = object(0)
      const expected = refusedByCrafter(v)
      expect([i, v, refusedHere(v)]).toEqual([i, v, expected])
      if (expected) yes++
      else no++
    }
    // both answers were met
    expect(yes).toBeGreaterThan(50)
    expect(no).toBeGreaterThan(50)
  })

  it('SK5 SK6 a value is 100 levels deep at most', () => {
    // ruling P9: the value written for the row is at depth 0
    for (const [name, deep] of [['objects', inObjects], ['arrays of one object', inArrays]] as const) {
      const value = deep(100)
      const r = write(value)
      expect([name, r.snapshot()]).toEqual([name, twin(value)])
      expect([name, r.snapshot()]).toEqual([name, value])
      expect([name, diff(value, deep(100))]).toEqual([name, []])
    }
    // a cycle shorter than the bound is a cycle, and it wins when it is met first
    expect(refused(inObjects(50, cycle()))).toEqual(unwritable('cycle', '/k'.repeat(50) + '/self'))
    expect(refused({ a: cycle(), b: inObjects(101) })).toEqual(unwritable('cycle', '/a/self'))

    const inObjectsAt = '/k'.repeat(101)
    const inArraysAt = Array.from({ length: 101 }, (_, d) => (d % 2 === 0 ? '/k' : '/0')).join('')
    expect(refused(inObjects(101))).toEqual(unwritable('depth', inObjectsAt))
    expect(refused(inArrays(101))).toEqual(unwritable('depth', inArraysAt))
    expect(fault(() => diff({}, inObjects(101)))).toEqual(unwritable('depth', inObjectsAt))
    expect(fault(() => diff({}, inArrays(101)))).toEqual(unwritable('depth', inArraysAt))
    // whatever it is
    for (const leaf of [1, true, null, new Date(T0), {}, [], NaN, () => 1]) {
      expect([leaf, refused(inObjects(101, leaf))]).toEqual([leaf, unwritable('depth', inObjectsAt)])
    }
    // the one met first in the walk is named
    expect(refused({ a: inObjects(100), b: cycle() })).toEqual(unwritable('depth', '/a' + '/k'.repeat(100)))
    // the value written before, too deep, does not read (ruling P7)
    expect(fault(() => diff(inObjects(101), {}))).toEqual(['protocol', null, null])
  })

  it('SK5 a member is read once', () => {
    // ruling P10: once per valueWire, and once per valuePatches for the value to write and for the value written before
    const cases: Array<[string, Record<string, unknown>, string]> = [
      ['plain keys', { a: 1, u: undefined, o: {} }, 'nothing was thrown'],
      ['a date form', { $custom: 'Date', state: T0 }, 'nothing was thrown'],
      ['another $custom', { $custom: 'Money' }, 'unwritable'],
      ['$ref', { $ref: 'x' }, 'unwritable'],
      ['$opaque', { $opaque: 'x' }, 'unwritable'],
    ]
    const got: Record<string, unknown> = {}
    const expected: Record<string, unknown> = {}
    const run = (name: string, members: Record<string, unknown>, kind: string, call: (value: any) => unknown): void => {
      const c = counted(members)
      got[name] = [fault(() => call(c.value))[0], c.reads]
      expected[name] = [kind, Object.fromEntries(Object.keys(members).map(k => [k, 1]))]
    }
    for (const [name, members, kind] of cases) {
      run(name + ', valueWire', members, kind, v => valueWire({ k: v }, ID))
      run(name + ', valuePatches, after', members, kind, v => diff({}, { k: v }))
      if (kind === 'nothing was thrown') run(name + ', valuePatches, before', members, kind, v => diff({ k: v }, {}))
    }
    expect(got).toEqual(expected)
  })

  it('what a getter throws is thrown as it is', () => {
    // ruling P10
    const boom = new Error('boom')
    const values: Array<[string, unknown]> = [
      ['a plain key', throwing('a', boom)],
      ['below an array', { l: [{ o: throwing('a', boom) }] }],
      ['$ref', throwing('$ref', boom)],
      ['$opaque', throwing('$opaque', boom)],
      ['$custom', throwing('$custom', boom, { state: T0 })],
      ['state', throwing('state', boom, { $custom: 'Date' })],
    ]
    for (const [name, value] of values) {
      expect([name, thrownBy(() => valueWire(value, ID)) === boom]).toEqual([name, true])
      expect([name, thrownBy(() => diff({}, { k: value })) === boom]).toEqual([name, true])
    }
  })

  it('SK6 SK10 a date form that carries a `$id` is `wire`', () => {
    // ruling P12: the form has `$custom`, `state` and nothing else
    for (const bad of [{ $custom: 'Date', state: T0, $id: 'x' }, { $id: '', $custom: 'Date', state: T0 }]) {
      expect(refused(bad)).toEqual(unwritable('wire', ''))
      expect(refused({ a: bad })).toEqual(unwritable('wire', '/a'))
      expect(fault(() => diff({ a: dateForm(T0) }, { a: bad }))).toEqual(unwritable('wire', '/a'))
    }
  })
})

// ---- SK9 ----------------------------------------------------------------------------------------------------------

describe('SK9: the id of a row is its place and its key', () => {
  it('SK9 rowId is the place, a slash and the key', () => {
    expect(rowId('/open', 't1')).toBe('/open/t1')
    expect(rowId('/all', 't1')).toBe('/all/t1')
    expect(rowId('/board/open', 't1')).toBe('/board/open/t1')
  })

  it('SK9 the key is escaped as a segment of RFC 6901, and rowKey gives it back: empty, with /, with ~', () => {
    const rows: Array<[string, string]> = [['', '/open/'], ['a/b', '/open/a~1b'], ['~', '/open/~0'], ['~1', '/open/~01'], ['/~/', '/open/~1~0~1']]
    for (const [key, id] of rows) {
      expect([key, rowId('/open', key)]).toEqual([key, id])
      expect([key, rowKey('/open', id)]).toEqual([key, key])
    }
  })

  it('SK9 rowKey of an id of another place, and of an id below a row, is undefined', () => {
    expect(rowKey('/open', rowId('/open', 't1'))).toBe('t1')
    for (const id of ['/all/t1', '/openx/t1', '/open', '/open/t1/address', '/open/t1/lines/0', pos('/open/t1/lines', 0), pos('/open', 0), '/open/~2', 'o:1:2', '']) {
      expect([id, rowKey('/open', id)]).toEqual([id, undefined])
    }
    expect(rowKey('/board/open', '/board/t1')).toBeUndefined()
    expect(rowKey('/board/open', '/board/open/t1')).toBe('t1')
  })

  it('SK9 the node of a row has the row id, and a row that is a leaf is written as that leaf', () => {
    expect(idOf(write({ a: 1 }, rowId('/open', 'a/b')).row())).toBe('/open/a~1b')
    expect(valueWire('leaf', ID)).toBe('leaf')
  })
})

// ---- SK10 ---------------------------------------------------------------------------------------------------------

describe('SK10: a $id in a row names nothing', () => {
  const value = (): any => ({ $id: 'item', n: 1, o: { $id: 'model', k: 1 }, l: [{ $id: 'line', q: 1 }] })

  it('SK10 a $id is not written, at the top and inside: the node has the id it was given', () => {
    const r = write(value())
    expect(r.snapshot()).toEqual({ n: 1, o: { k: 1 }, l: [{ q: 1 }] })
    expect(idOf(r.row())).toBe(ID)
    expect(idOf(r.row().o)).toBe(ID + '/o')
    expect(idOf(r.row().l.at(0))).toBe(ID + '/l/~#0')
    expect(JSON.stringify(valueWire(value(), ID))).not.toMatch(/item|model|line/)
  })

  it('SK10 SK17 a $id is no key: another $id, a $id that comes or goes, gives no patch', () => {
    const a = value()
    const other = { ...value(), $id: 'item2', o: { $id: 'model2', k: 1 }, l: [{ q: 1 }] }
    expect(diff(a, other)).toEqual([])
    expect(diff(other, a)).toEqual([])
    // the walk is not silent for all that
    expect(diff(a, { ...other, n: 2 })).toEqual([{ op: 'replace', path: P + '/n', value: 2 }])
  })
})

// ---- SK11 ---------------------------------------------------------------------------------------------------------

describe('SK11: the wire of a value born with an id', () => {
  it('SK11 a leaf and null are themselves, a date is its form', () => {
    for (const v of ['x', 3, true, null]) expect(valueWire(v, ID)).toBe(v)
    expect(valueWire(new Date(T0), ID)).toStrictEqual(dateForm(T0))
    expect(valueWire(dateForm(T0), ID)).toStrictEqual(dateForm(T0))
  })

  it('SK11 an object is { $id, $added }, its keys in their order; $added is absent when it has no key', () => {
    expect(valueWire({ b: 1, a: 'x', u: undefined }, ID)).toStrictEqual({
      $id: ID,
      $added: [{ $key: 'b', value: 1 }, { $key: 'a', value: 'x' }],
    })
    expect(valueWire({}, ID)).toStrictEqual({ $id: ID })
    expect(valueWire({ $id: 'x', u: undefined }, ID)).toStrictEqual({ $id: ID })
  })

  it('SK11 an object at a key is born with the id of its parent followed by the key', () => {
    expect(valueWire({ address: { city: 'x' } }, ID)).toStrictEqual({
      $id: ID,
      $added: [{ $key: 'address', value: { $id: '/open/t1/address', $added: [{ $key: 'city', value: 'x' }] } }],
    })
  })

  it('SK11 an array is { $list }, the item at position n born with the id followed by /~# and n', () => {
    expect(valueWire(['a', 'b'], ID)).toStrictEqual({
      $list: [{ $id: '/open/t1/~#0', value: 'a' }, { $id: '/open/t1/~#1', value: 'b' }],
    })
    expect(valueWire({ lines: [{}, { q: 1 }], none: [] }, ID)).toStrictEqual({
      $id: ID,
      $added: [
        {
          $key: 'lines',
          value: {
            $list: [
              { $id: '/open/t1/lines/~#0', value: { $id: '/open/t1/lines/~#0' } },
              { $id: '/open/t1/lines/~#1', value: { $id: '/open/t1/lines/~#1', $added: [{ $key: 'q', value: 1 }] } },
            ],
          },
        },
        { $key: 'none', value: { $list: [] } },
      ],
    })
  })

  it('SK11 a key that holds / or ~ is escaped in the ids below it', () => {
    const r = write({ 'a/b': { '~': {} }, '': [{}] })
    expect(idOf(r.row()['a/b'])).toBe(ID + '/a~1b')
    expect(idOf(r.row()['a/b']['~'])).toBe(ID + '/a~1b/~0')
    expect(idOf(r.row()[''].at(0))).toBe(ID + '//~#0')
    expect(r.row()[''].getById(ID + '//~#0')).toBe(r.row()[''].at(0))
  })

  it('SK11 SK17 a position is no key: an object under the keys 0 and 1 becomes a list of objects, and back', () => {
    // ruling P1: with one id for both, the batch removed an id and added it again, which Crafter refuses (BAD_PATCH)
    const pairs: Array<[any, any]> = [
      [{ k: { '0': { x: 1 }, '1': { y: { z: 1 } } } }, { k: [{ x: 1 }, { y: { z: 1 } }] }],
      [{ k: { '0': [{ q: 1 }] } }, { k: [{ '0': { q: 1 } }] }],
    ]
    for (const [asObject, asList] of pairs) {
      for (const [a, b] of [[asObject, asList], [asList, asObject]]) {
        const { patches, replica } = rewrite(a, b)
        expect(patches).toEqual([
          { op: 'remove', path: P + '/k' },
          { op: 'add', path: P + '/k', value: valueWire(b.k, ID + '/k'), after: null },
        ])
        expect(replica.snapshot()).toEqual(b)
      }
    }
    const o = write(pairs[0][0]).row()
    const l = write(pairs[0][1]).row()
    expect([idOf(o.k['0']), idOf(o.k['1'].y)]).toEqual([ID + '/k/0', ID + '/k/1/y'])
    expect([idOf(l.k.at(0)), idOf(l.k.at(1).y)]).toEqual([ID + '/k/~#0', ID + '/k/~#1/y'])
  })
})

// ---- SK17 ---------------------------------------------------------------------------------------------------------

describe('SK17: below a row, key by key', () => {
  it('SK17 one leaf differs: one replace, of that key', () => {
    const { patches } = rewrite({ a: 1, s: 'x', b: true }, { a: 1, s: 'y', b: true })
    expect(patches).toEqual([{ op: 'replace', path: P + '/s', value: 'y' }])
  })

  it('SK17 every leaf kind that differs is one replace, a number judged by Object.is', () => {
    const { patches } = rewrite({ a: 1, s: 'x', b: true }, { a: 2, s: 'x', b: false })
    expect(patches).toEqual([{ op: 'replace', path: P + '/a', value: 2 }, { op: 'replace', path: P + '/b', value: false }])
  })

  it('SK17 a key arrives: added after the key before it in the row, null when it is the first', () => {
    expect(rewrite({ a: 1, c: 3 }, { a: 1, b: 2, c: 3 }).patches).toEqual([{ op: 'add', path: P + '/b', value: 2, after: 'a' }])
    expect(rewrite({ a: 1 }, { z: 0, a: 1 }).patches).toEqual([{ op: 'add', path: P + '/z', value: 0, after: null }])
    expect(rewrite({}, { x: 1, y: 2 }).patches).toEqual([
      { op: 'add', path: P + '/x', value: 1, after: null },
      { op: 'add', path: P + '/y', value: 2, after: 'x' },
    ])
  })

  it('SK17 an object, a date and a list that arrive are written whole, born with the id of the way down', () => {
    const b = { o: { k: {} }, d: new Date(T0), l: ['x'] }
    const { patches, replica } = rewrite({}, b)
    expect(patches).toEqual([
      { op: 'add', path: P + '/o', value: valueWire(b.o, ID + '/o'), after: null },
      { op: 'add', path: P + '/d', value: dateForm(T0), after: 'o' },
      { op: 'add', path: P + '/l', value: { $list: [{ $id: ID + '/l/~#0', value: 'x' }] }, after: 'd' },
    ])
    expect(idOf(replica.row().o.k)).toBe(ID + '/o/k')
  })

  it('SK17 a key leaves, or holds undefined: one remove; the removes come first', () => {
    expect(rewrite({ a: 1, b: { c: 1 } }, { a: 1 }).patches).toEqual([{ op: 'remove', path: P + '/b' }])
    expect(rewrite({ a: 1, b: 2 }, { a: 1, b: undefined }).patches).toEqual([{ op: 'remove', path: P + '/b' }])
    expect(rewrite({ a: 1, b: 2 }, { a: 3 }).patches).toEqual([
      { op: 'remove', path: P + '/b' },
      { op: 'replace', path: P + '/a', value: 3 },
    ])
  })

  it('SK17 a key that changes kind: remove, then add after the key before it', () => {
    const { patches } = rewrite({ a: 1, k: 's', z: true }, { a: 1, k: 5, z: true })
    expect(patches).toEqual([{ op: 'remove', path: P + '/k' }, { op: 'add', path: P + '/k', value: 5, after: 'a' }])
    expect(rewrite({ k: 's' }, { k: 1 }).patches).toEqual([
      { op: 'remove', path: P + '/k' },
      { op: 'add', path: P + '/k', value: 1, after: null },
    ])
  })

  it('SK17 every change between two kinds is a remove then an add, and Crafter takes it', () => {
    const kinds: Array<[string, unknown]> = [
      ['string', 's'], ['number', 1], ['boolean', true], ['date', new Date(T0)], ['null', null], ['object', { x: 1 }], ['list', [1]],
    ]
    for (const [from, a] of kinds) {
      for (const [to, b] of kinds) {
        if (from === to) continue
        const { patches, replica } = rewrite({ k: a }, { k: b })
        expect([from, to, patches.map(p => [p.op, p.path])]).toEqual([from, to, [['remove', P + '/k'], ['add', P + '/k']]])
        expect([from, to, patches[1].value]).toEqual([from, to, valueWire(b, ID + '/k')])
        expect([from, to, replica.snapshot()]).toEqual([from, to, twin({ k: b })])
      }
    }
  })

  it('SK17 null to a value and back', () => {
    const replica = write({ k: null })
    const steps: unknown[] = [null, 5, null, { x: 1 }, null]
    for (let i = 1; i < steps.length; i++) {
      const patches = diff({ k: steps[i - 1] }, { k: steps[i] })
      expect([i, patches.map(p => p.op)]).toEqual([i, ['remove', 'add']])
      replica.apply(patches)
      expect([i, replica.snapshot()]).toEqual([i, { k: steps[i] }])
    }
    expect(diff({ k: null }, { k: null })).toEqual([])
  })

  it('SK17 a date of the same time is nothing; of another time, one replace with the date form', () => {
    expect(diff({ d: new Date(T0) }, { d: new Date(T0) })).toEqual([])
    expect(diff({ d: new Date(T0) }, { d: dateForm(T0) })).toEqual([])
    expect(diff({ d: dateForm(T0) }, { d: new Date(T0) })).toEqual([])
    expect(rewrite({ d: new Date(T0) }, { d: new Date(T0 + 1) }).patches).toEqual([
      { op: 'replace', path: P + '/d', value: dateForm(T0 + 1) },
    ])
    expect(rewrite({ d: dateForm(T0) }, { d: dateForm(T0 + 1) }).patches).toEqual([
      { op: 'replace', path: P + '/d', value: dateForm(T0 + 1) },
    ])
  })

  it('SK17 0 for -0 is nothing', () => {
    expect(diff({ n: 0, l: [0] }, { n: -0, l: [-0] })).toEqual([])
    expect(diff({ n: -0 }, { n: 0 })).toEqual([])
    const patches = diff({ n: 1, m: 0 }, { n: -0, m: -0 })
    expect(patches).toEqual([{ op: 'replace', path: P + '/n', value: 0 }])
    expect(Object.is(patches[0].value, 0)).toBe(true)
  })

  it('SK17 SK18 an object inside is walked: it keeps its identity and its id', () => {
    const a = { o: { p: { x: 1, y: 2 } }, other: 1 }
    const b = { o: { p: { x: 1, y: 3 } }, other: 1 }
    const replica = write(a)
    const node = replica.row()
    const inner = node.o.p
    const patches = diff(a, b)
    expect(patches).toEqual([{ op: 'replace', path: P + '/o/p/y', value: 3 }])
    replica.apply(patches)
    expect(replica.row()).toBe(node)
    expect(replica.row().o.p).toBe(inner)
    expect(idOf(replica.row().o.p)).toBe(ID + '/o/p')
  })

  it('SK17 a key that holds / or ~ is escaped in the paths', () => {
    const { patches } = rewrite({ 'a/b': { '~': 1 }, 'c~': 1 }, { 'a/b': { '~': 2 } })
    expect(patches).toEqual([{ op: 'remove', path: P + '/c~0' }, { op: 'replace', path: P + '/a~1b/~0', value: 2 }])
  })

  /** The id of the item at position `n` of the list at the key `l`, and its path: the id, escaped, under the list. */
  const item = (n: number): string => pos(ID + '/l', n)
  const at = (n: number): string => `${P}/l/${seg(item(n))}`

  it('SK17 arrays by position, the same length: the items that differ are replaced; the list stays', () => {
    const a = { l: ['a', 'b', 'c'] }
    const replica = write(a)
    const l = replica.row().l
    const patches = diff(a, { l: ['a', 'x', 'c'] })
    expect(patches).toEqual([{ op: 'replace', path: at(1), value: 'x' }])
    // the path of an item is its id, escaped, under the list (SK11: the id of a position is `<id>/~#<n>`)
    expect(patches[0].path).toBe('/v/l/~1open~1t1~1l~1~0#1')
    replica.apply(patches)
    expect(replica.row().l).toBe(l)
    expect(replica.snapshot()).toEqual({ l: ['a', 'x', 'c'] })
  })

  it('SK17 an item inserted at the head rewrites the items after it, by position', () => {
    expect(rewrite({ l: ['a', 'b'] }, { l: ['z', 'a', 'b'] }).patches).toEqual([
      { op: 'replace', path: at(0), value: 'z' },
      { op: 'replace', path: at(1), value: 'a' },
      { op: 'add', path: at(2), value: 'b', after: item(1) },
    ])
  })

  it('SK17 an array grows: each new item is added after the item before it', () => {
    expect(rewrite({ l: [1] }, { l: [1, 2, 3] }).patches).toEqual([
      { op: 'add', path: at(1), value: 2, after: item(0) },
      { op: 'add', path: at(2), value: 3, after: item(1) },
    ])
  })

  it('SK17 an array shrinks: the items beyond are removed from the last', () => {
    expect(rewrite({ l: [1, 2, 3] }, { l: [1] }).patches).toEqual([{ op: 'remove', path: at(2) }, { op: 'remove', path: at(1) }])
  })

  it('SK17 an array is emptied: every item is removed and the list stays', () => {
    const a = { l: [true, false] }
    const replica = write(a)
    const l = replica.row().l
    const patches = diff(a, { l: [] })
    expect(patches).toEqual([{ op: 'remove', path: at(1) }, { op: 'remove', path: at(0) }])
    replica.apply(patches)
    expect(replica.row().l).toBe(l)
    expect(replica.row().l.length).toBe(0)
  })

  it('SK17 an array that was empty and fills is replaced; empty and still empty is nothing', () => {
    expect(diff({ l: [] }, { l: [] })).toEqual([])
    for (const full of [['x'], [1, 2], [true], [{ q: 1 }]]) {
      const { patches } = rewrite({ k: 0, l: [] }, { k: 0, l: full })
      expect(patches).toEqual([{ op: 'remove', path: P + '/l' }, { op: 'add', path: P + '/l', value: valueWire(full, ID + '/l'), after: 'k' }])
    }
  })

  it('SK17 an array whose items change kind is replaced', () => {
    const rows: Array<[unknown[], unknown[]]> = [
      [[1, 2], ['a']], [['a'], [true, false]], [[1], [{ q: 1 }]], [[{ q: 1 }], [1]], [[{ q: 1 }, { q: 2 }], ['a', 'b', 'c']],
    ]
    for (const [a, b] of rows) {
      const { patches } = rewrite({ l: a }, { l: b })
      expect([a, b, patches]).toEqual([
        a, b, [{ op: 'remove', path: P + '/l' }, { op: 'add', path: P + '/l', value: valueWire(b, ID + '/l'), after: null }],
      ])
    }
  })

  it('SK17 objects inside an array are walked at their position, and keep their identity', () => {
    const a = { l: [{ n: 1, o: { k: 'a' } }, { n: 2, o: { k: 'b' } }] }
    const b = { l: [{ n: 1, o: { k: 'a' } }, { n: 3, o: { k: 'c' } }] }
    const replica = write(a)
    const second = replica.row().l.at(1)
    const patches = diff(a, b)
    expect(patches).toEqual([
      { op: 'replace', path: at(1) + '/n', value: 3 },
      { op: 'replace', path: at(1) + '/o/k', value: 'c' },
    ])
    replica.apply(patches)
    expect(replica.row().l.at(1)).toBe(second)
    expect(idOf(second)).toBe(item(1))
    expect(replica.snapshot()).toEqual(b)
  })

  it('SK17 an object that arrives in an array is written whole, born with its position', () => {
    const { patches, replica } = rewrite({ l: [{ n: 1 }] }, { l: [{ n: 1 }, { n: 2 }] })
    expect(patches).toEqual([{ op: 'add', path: at(1), value: valueWire({ n: 2 }, item(1)), after: item(0) }])
    expect(idOf(replica.row().l.at(1))).toBe(item(1))
  })

  it('SK17 SK18 nothing for the same value: a copy gives no patch, and one difference gives one', () => {
    const value = (): any => ({
      s: 'x', n: 1, b: false, z: null, d: new Date(T0), f: dateForm(T0), o: { p: { q: [] } }, l: [1, 2], m: [{ a: ['x'] }], e: [],
    })
    const a = value()
    expect(diff(a, value())).toEqual([])
    expect(diff(a, a)).toEqual([])
    expect(diff(a, { ...value(), n: 2 })).toEqual([{ op: 'replace', path: P + '/n', value: 2 }])
  })

  it('SK17 SK5 SK6 the new value is judged whole: an unwritable value anywhere in it throws, at its place in the row', () => {
    const run = (b: unknown): [string, string | null, string | null] => fault(() => diff({ a: 1, k: { z: 1 } }, b))
    expect(run({ a: 2, k: { z: NaN } })).toEqual(unwritable('not-finite', '/k/z'))
    expect(run({ a: 2, k: { z: 1 }, n: [1, 'a'] })).toEqual(unwritable('item', '/n/1'))
    expect(run({ a: 1, k: { z: 1 }, $x: 1 })).toEqual(unwritable('key', '/$x'))
    expect(run({ a: 1, k: cycle() })).toEqual(unwritable('cycle', '/k/self'))
    expect(run({ a: 1, k: new Map() })).toEqual(unwritable('not-plain', '/k'))
  })

  it('SK17 the value written before is read, not judged', () => {
    // ruling P7: the row was changed in place after it was written
    const boom = new Error('boom')
    // the last member says what the read threw: the getter's very error, or the refusal of SK6
    const befores: Array<[string, unknown, Error | null]> = [
      ['a Map under a key', { n: 1, k: new Map() }, null],
      ['a NaN', { n: NaN }, null],
      ['a bad key', { n: 1, $x: 1 }, null],
      ['a getter that throws', throwing('k', boom, { n: 1 }), boom],
    ]
    // a fault of the value to write comes first and wins
    for (const [name, a] of befores) {
      expect([name, fault(() => diff(a, { z: { q: Infinity } }))]).toEqual([name, unwritable('not-finite', '/z/q')])
    }
    for (const [name, a, cause] of befores) {
      expect([name, fault(() => diff(a, { n: 2 }))]).toEqual([name, ['protocol', null, null]])
      const thrown = thrownBy(() => diff(a, { n: 2 }))
      if (cause !== null) expect([name, thrown.cause === cause]).toEqual([name, true])
      else {
        expect(thrown.cause).toBeInstanceOf(ProjectionOutputError)
        expect([name, thrown.cause.kind]).toEqual([name, 'unwritable'])
      }
    }
  })

  it('SK17 the top is never removed', () => {
    // ruling P8: where rule 4 applies at the path given
    const pairs: Array<[string, unknown, unknown]> = [
      ['an object for a leaf', 'x', { a: 1 }],
      ['a leaf for an object', { a: 1 }, 'x'],
      ['two leaves of two kinds', 1, 'x'],
      ['a date for a number', T0, new Date(T0)],
      ['null for an object', { a: 1 }, null],
      ['an object for null', null, { a: 1 }],
      ['an empty array, then items', [], ['x']],
      ['items of another kind', [1], ['x']],
    ]
    // under a key, the same pairs are the remove then add of rule 4
    for (const [name, a, b] of pairs) {
      const { patches } = rewrite({ k: a }, { k: b })
      expect([name, patches.map(p => [p.op, p.path])]).toEqual([name, [['remove', P + '/k'], ['add', P + '/k']]])
    }
    for (const [name, a, b] of pairs) {
      let patches: unknown
      expect([name, fault(() => { patches = diff(a, b) })]).toEqual([name, ['protocol', null, null]])
      expect([name, patches]).toEqual([name, undefined])
    }
  })

  it('SK17 on random pairs: never a BAD_PATCH, and the content of a reconcile with a then with b', () => {
    const rng = new Rng(3617)
    // the keys 0 and 1 are drawn too (ruling P1): an object and a list at one key share no id below it
    const KEYS = ['a', 'b', 'c', 'd/e', '~f', '0', '1']
    const leaf = (): unknown => rng.pick<() => unknown>([
      () => rng.pick(['x', 'y']), () => rng.pick([0, -0, 1, 2.5]), () => rng.bool(), () => null,
      () => new Date(T0 + rng.int(2)), () => dateForm(T0 + rng.int(2)),
    ])()
    const list = (depth: number): unknown[] => {
      const item = rng.pick<() => unknown>([() => rng.pick(['x', 'y']), () => rng.int(3), () => rng.bool(), () => object(depth + 1)])
      return Array.from({ length: rng.int(4) }, item)
    }
    const value = (depth: number): unknown => {
      if (depth > 2 || rng.bool(0.5)) return leaf()
      return rng.bool() ? list(depth) : object(depth)
    }
    const object = (depth: number): any => {
      const o: any = {}
      for (let i = rng.int(5); i > 0; i--) o[rng.pick(KEYS)] = value(depth + 1)
      return o
    }
    /** `v` with some of its parts changed, so that the two values share their shape. */
    const changed = (v: any, depth: number): any => {
      if (rng.bool(0.1)) return value(depth)
      if (Array.isArray(v)) {
        const out = v.map(x => (x !== null && typeof x === 'object' ? changed(x, depth + 1) : x))
        // an item taken or repeated keeps the array of one kind
        if (out.length > 0 && rng.bool(0.3)) out.pop()
        if (out.length > 0 && rng.bool(0.3)) out.push(out[rng.int(out.length)])
        const items = ['string', 'number', 'boolean', 'object']
        return out.every(x => kindOf(x) === kindOf(out[0]) && items.includes(kindOf(x))) ? out : list(depth)
      }
      if (v === null || typeof v !== 'object' || v instanceof Date || v.$custom !== undefined) return rng.bool(0.3) ? leaf() : v
      const out: any = {}
      for (const k of Object.keys(v)) if (!rng.bool(0.1)) out[k] = changed(v[k], depth + 1)
      if (rng.bool(0.2)) out[rng.pick(KEYS)] = value(depth + 1)
      return out
    }
    const kindOf = (v: any): string =>
      v === null ? 'null' : v instanceof Date || v.$custom !== undefined ? 'date' : Array.isArray(v) ? 'list' : typeof v
    /** A row that changed stays an object: its top is never removed (SK7). */
    const row = (v: any): any => (kindOf(v) === 'object' ? v : object(0))

    let patched = 0
    for (let i = 0; i < 500; i++) {
      const a = object(0)
      const b = rng.bool(0.7) ? row(changed(a, 0)) : object(0)
      const replica = write(a)
      const patches = diff(a, b)
      expect(() => replica.apply(patches)).not.toThrow()
      expect([i, a, b, replica.snapshot()]).toEqual([i, a, b, twin(a, b)])
      expect([i, idOf(replica.row())]).toEqual([i, ID])
      patched += patches.length
    }
    expect(patched).toBeGreaterThan(500)
  })
})
