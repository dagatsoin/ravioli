/**
 * `shape(name, fields)`: the only entry of the engine (lot E1 of SPLIT-LOTS.md; study CRAFTER-RAVIOLI-SPLIT.md 4.1).
 * Public API only. Written before the code: every test is red until `src/index.ts` exports `shape` and the twelve slot
 * constants (`STR`, `NUM`, `BOOL`, `JSON`, `LOCAL`, `EXTERN`, `REF`, `NODE`, `LIST`, `MAP`, `SET`, and `DATE` of choice 56).
 * `DATE` is read through the namespace import below, so that the tests that do not need it stay green until it exists.
 *
 * Contract: spec/API.md, section 2 "Shape API", settled by choice 54:
 * - `shape()` checks that `fields` is a plain object and the field names at once (`$` prefix, `__proto__`), copies
 *   `fields`, reads each FieldSpec once, and calls no thunk;
 * - everything else (slot numbers, item kinds, what a kind needs, the root of a container) is checked at the seal: the
 *   first container or `create` that meets the shape. The error is a CrafterError SCHEMA_ERROR;
 * - `create(type, input)` checks the step first (WRITE_OUTSIDE_STEP whatever the type, nothing sealed), then that the
 *   type is a shape, then seals; a SCHEMA_ERROR raised there dooms the root step;
 * - one shape is one node class, for every container.
 */
import {
  BOOL, createContainer, EXTERN, idOf, JSON as JSON_SLOT, LIST, LOCAL, MAP, NODE, NUM, REF, SET, shape, STR,
} from '../../src'
import * as Crafter from '../../src'
import { copyOf, expectCode, feed, rigOf } from './fixtures'

/** Choice 56: red until `src` exports `DATE` (a namespace read, so that the rest of the file compiles and stays green). */
const DATE: number = (Crafter as any).DATE

const str = (extra: object = {}): any => ({ slot: STR, ...extra })
const num = (extra: object = {}): any => ({ slot: NUM, ...extra })
const bool = (extra: object = {}): any => ({ slot: BOOL, ...extra })

class Socket {
  constructor(public id = 0) {}
}

class NeedsArg {
  n = 0
  listeners = new Set<(s: { n: number }) => void>()
  constructor(public x: number) {}
  hydrate(s: { n: number }): void { this.n = s.n }
  subscribe(l: (s: { n: number }) => void): () => void {
    this.listeners.add(l)
    return () => { this.listeners.delete(l) }
  }
}

class Counter {
  n = 0
  listeners = new Set<(s: { n: number }) => void>()
  hydrate(s: { n: number }): void { this.n = s.n }
  subscribe(l: (s: { n: number }) => void): () => void {
    this.listeners.add(l)
    return () => { this.listeners.delete(l) }
  }
  set(n: number): void {
    this.n = n
    for (const l of [...this.listeners]) l({ n })
  }
}

/** A twin built from the hydration of `c` and fed with the batches: it must end on the same snapshot and the same wire. */
function expectTwinFollows(S: any, c: any, batches: any[], from: any): void {
  const twin: any = createContainer(S, { hydration: copyOf(from), origin: 'twin' })
  for (const b of batches) feed(twin, b)
  expect(twin.getSnapshot()).toEqual(c.getSnapshot())
  expect(copyOf(twin.getHydration().state)).toEqual(copyOf(c.getHydration().state))
}

// ---- 1. declaration ----------------------------------------------------------------------------------------------

describe('shape(): the declaration', () => {
  it('returns a shape that carries its name', () => {
    const S = shape('Named', { a: str() })
    expect(S.name).toBe('Named')
  })

  it('a field named with a $ prefix is refused at once, with SCHEMA_ERROR, before any container', () => {
    expectCode(() => shape('Bad1', { $x: str() }), 'SCHEMA_ERROR')
    expectCode(() => shape('Bad2', { a: str(), $: num() }), 'SCHEMA_ERROR')
  })

  it('a field named __proto__ is refused at once, with SCHEMA_ERROR', () => {
    const fields: any = {}
    Object.defineProperty(fields, '__proto__', { value: str(), enumerable: true, configurable: true, writable: true })
    expectCode(() => shape('Proto', fields), 'SCHEMA_ERROR')
  })

  it('fields written with a literal __proto__ key are refused at once: SCHEMA_ERROR', () => {
    expectCode(() => shape('P', { __proto__: { slot: STR } } as any), 'SCHEMA_ERROR')
    expectCode(() => shape('P', { a: str(), __proto__: () => num() } as any), 'SCHEMA_ERROR')
  })

  it('fields that are not a plain object are refused at once: SCHEMA_ERROR', () => {
    class Fields { a = str() }
    for (const fields of [[str()], new Map(), Object.create({ a: str() }), new Fields(), null, undefined]) {
      expectCode(() => shape('NotPlain', fields as any), 'SCHEMA_ERROR')
    }
  })

  it('control: fields with a null prototype are accepted', () => {
    const fields = Object.create(null)
    fields.a = str()
    const S = shape('NullProto', fields)
    const { c } = rigOf(S, { a: 'x' })
    expect(c.getSnapshot()).toEqual({ a: 'x' })
  })

  it('control: a name that merely contains proto or a dollar is accepted', () => {
    const S = shape('Fine', { proto: str(), a__proto__: str(), a$: str() })
    const { root } = rigOf(S, { proto: 'x', a__proto__: 'y', a$: 'z' })
    expect([root.proto, root.a__proto__, root.a$]).toEqual(['x', 'y', 'z'])
  })

  it('the snapshot has exactly the declared fields, in the declared order', () => {
    const S = shape('Ordered', { z: str(), a: num(), m: bool(), l: { slot: LIST, item: STR } })
    const { c } = rigOf(S, { z: 'z', a: 1, m: true })
    expect(Object.keys(c.getSnapshot())).toEqual(['z', 'a', 'm', 'l'])
  })
})

// ---- 2. the seal: errors and their moment ------------------------------------------------------------------------

describe('shape(): errors raised at the seal, not at the declaration', () => {
  const Todo = shape('SealTodo', { title: str() })

  it('an unknown slot number is accepted by shape() and refused by the first container', () => {
    let S: any
    expect(() => { S = shape('Unknown', { x: { slot: 99 } as any }) }).not.toThrow()
    expectCode(() => createContainer(S, { input: {} as any }), 'SCHEMA_ERROR')
    expectCode(() => createContainer(S, { input: {} as any }), 'SCHEMA_ERROR') // not cached as sealed
  })

  it('a list of lists is refused at the seal', () => {
    const S = shape('ListOfLists', { l: { slot: LIST, item: LIST } })
    expectCode(() => createContainer(S), 'SCHEMA_ERROR')
  })

  it('a map of maps and a list with neither item nor shape are refused at the seal', () => {
    expectCode(() => createContainer(shape('MapOfMaps', { m: { slot: MAP, item: MAP } })), 'SCHEMA_ERROR')
    expectCode(() => createContainer(shape('Bare', { l: { slot: LIST } })), 'SCHEMA_ERROR')
  })

  it('a set of nodes is refused at the seal: a set holds STR, NUM or BOOL', () => {
    const S = shape('SetOfNodes', { s: { slot: SET, shape: Todo } })
    expectCode(() => createContainer(S), 'SCHEMA_ERROR')
    expectCode(() => createContainer(shape('SetOfSets', { s: { slot: SET, item: SET } })), 'SCHEMA_ERROR')
  })

  it('a REF without a target shape, and a NODE without a shape, are refused at the seal', () => {
    expectCode(() => createContainer(shape('RefNothing', { r: { slot: REF } })), 'SCHEMA_ERROR')
    expectCode(() => createContainer(shape('NodeNothing', { n: { slot: NODE } })), 'SCHEMA_ERROR')
  })

  it('a bad child is found by the first container of its parent', () => {
    const Bad = shape('BadChild', { l: { slot: LIST, item: LIST } })
    const Parent = shape('BadParent', { kid: { slot: NODE, shape: Bad } })
    expect(Parent.name).toBe('BadParent')
    expectCode(() => createContainer(Parent), 'SCHEMA_ERROR')
  })

  it('a shape that is never used in a container never raises', () => {
    expect(() => shape('Unused', { x: { slot: 99 } as any, l: { slot: LIST, item: LIST } })).not.toThrow()
  })

  it('create() outside a step is WRITE_OUTSIDE_STEP whatever the shape, and seals nothing', () => {
    const Good = shape('CreateGood', { n: num() })
    let calls = 0
    const Bad = shape('CreateBad', { x: () => { calls++; return { slot: 99 } as any } })
    const c: any = createContainer(Good, { input: { n: 1 } })
    expectCode(() => c.create(Bad, {}), 'WRITE_OUTSIDE_STEP')
    expect(calls).toBe(0)
    c.transaction(() => { c.root.n = 2 })
    expect(c.getSnapshot()).toEqual({ n: 2 })
  })

  it('a nullify REF that is not nullable is refused at the seal; nullify is not read on another kind', () => {
    const P = shape('NullifyTarget', { name: str() })
    for (const extra of [{}, { nullable: false }]) {
      let S: any
      expect(() => { S = shape('NullifyBad', { r: { slot: REF, shape: P, nullify: true, ...extra } }) }).not.toThrow()
      expectCode(() => createContainer(S, { input: {} as any }), 'SCHEMA_ERROR')
    }
    const Plain = shape('NullifyPlain', { s: { slot: STR, nullify: true } as any })
    const { c } = rigOf(Plain, { s: 'x' })
    expect(c.getSnapshot()).toEqual({ s: 'x' })
  })

  it('an EXTERN class that declares constructor parameters needs create, or a nullable field', () => {
    const plain = shape('ArgPlain', { x: { slot: EXTERN, name: 'NeedsArg', cls: NeedsArg } })
    const thunk = shape('ArgThunk', { x: () => ({ slot: EXTERN, name: 'NeedsArg', cls: NeedsArg }) })
    const wire = { x: { $custom: 'NeedsArg', state: { n: 4 } } }
    expectCode(() => createContainer(plain, { input: wire as any }), 'SCHEMA_ERROR')
    expectCode(() => createContainer(thunk, { input: wire as any }), 'SCHEMA_ERROR')

    const made = shape('ArgCreate', { x: { slot: EXTERN, name: 'NeedsArg', cls: NeedsArg, create: () => new NeedsArg(0) } })
    const { root } = rigOf(made, wire)
    expect(root.x).toBeInstanceOf(NeedsArg)
    expect(root.x.n).toBe(4)

    const optional = shape('ArgNullable', { x: { slot: EXTERN, name: 'NeedsArg', cls: NeedsArg, nullable: true } })
    const nullable = rigOf(optional, {})
    expect(nullable.root.x).toBeNull()
    expect(nullable.c.getSnapshot()).toEqual({ x: null })
  })

  it('an EXTERN without cls, or with a cls that is not a function, is refused at the seal', () => {
    const wire = { x: { $custom: 'C', state: {} } }
    const noCls = shape('NoCls', { x: { slot: EXTERN, name: 'C' } as any })
    expectCode(() => createContainer(noCls, { input: wire as any }), 'SCHEMA_ERROR')
    const noClsNullable = shape('NoClsNullable', { x: { slot: EXTERN, name: 'C', nullable: true } as any })
    expectCode(() => createContainer(noClsNullable, { input: {} as any }), 'SCHEMA_ERROR')
    const objCls = shape('ObjCls', { x: { slot: EXTERN, name: 'C', cls: {} } as any })
    expectCode(() => createContainer(objCls, { input: wire as any }), 'SCHEMA_ERROR')
  })

  it('a LOCAL or an EXTERN without a name string is refused at the seal', () => {
    const fields: any[] = [
      { slot: LOCAL },
      { slot: LOCAL, name: 5 },
      { slot: EXTERN, cls: Counter, nullable: true },
    ]
    fields.forEach((f, i) => {
      const S = shape(`NoName${i}`, { x: f })
      expectCode(() => createContainer(S, { input: {} as any }), 'SCHEMA_ERROR')
    })
  })

  it('a create that is not a function is refused at the seal', () => {
    const fields: any[] = [
      { slot: LOCAL, name: 'S', create: 5 },
      { slot: LOCAL, name: 'S', create: 5, nullable: true },
      { slot: EXTERN, name: 'Counter', cls: Counter, create: 'x', nullable: true },
    ]
    fields.forEach((f, i) => {
      const S = shape(`BadCreate${i}`, { x: f })
      expectCode(() => createContainer(S, { input: {} as any }), 'SCHEMA_ERROR')
    })
  })

  it('a field that is not a FieldSpec is refused at the seal', () => {
    const values: any[] = [undefined, null]
    values.forEach((f, i) => {
      let S: any
      expect(() => { S = shape(`NotSpec${i}`, { a: f }) }).not.toThrow()
      expectCode(() => createContainer(S, { input: {} as any }), 'SCHEMA_ERROR')
    })
  })

  it('the root of a container must be a shape: anything else is SCHEMA_ERROR', () => {
    expectCode(() => createContainer({ name: 'x' } as any), 'SCHEMA_ERROR')
    for (const root of [null, undefined, 'Good', { slot: NODE, shape: Todo }, () => Todo]) {
      expectCode(() => createContainer(root as any), 'SCHEMA_ERROR')
    }
  })
})

describe('shape(): create(), the step and the seal', () => {
  const Good = shape('StepGood', { n: num() })
  let calls = 0
  const Bad = shape('StepBad', { x: () => { calls++; return { slot: 99 } as any } })
  const rig = (): any => rigOf(Good, { n: 1 })

  it('a bad shape given to create inside a step is SCHEMA_ERROR, and the step is refused with it', () => {
    const { c, root, batches } = rig()
    expectCode(() => c.transaction(() => { root.n = 2; c.create(Bad, {}) }), 'SCHEMA_ERROR')
    expectCode(() => c.transaction(() => { root.n = 2; c.create(Bad, {}) }), 'SCHEMA_ERROR') // not marked sealed
    expect(c.getSnapshot()).toEqual({ n: 1 })
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
  })

  it('a seal error caught inside the transaction dooms it: TRANSACTION_DOOMED', () => {
    const { c, root, batches } = rig()
    expectCode(() => c.transaction(() => {
      root.n = 2
      try { c.create(Bad, {}) } catch { /* caught by the function */ }
    }), 'TRANSACTION_DOOMED')
    expect(c.getSnapshot()).toEqual({ n: 1 })
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    c.transaction(() => { root.n = 3 })
    expect(c.getSnapshot()).toEqual({ n: 3 })
    expect(c.batchId).toBe(1)
  })

  it('the type given to create must be a shape: SCHEMA_ERROR inside a transaction, which dooms it', () => {
    const { c, root } = rig()
    for (const v of [{ name: 'x' }, { slot: NODE, shape: Good }, () => Good, 'Good', null, undefined]) {
      expectCode(() => c.transaction(() => c.create(v, {})), 'SCHEMA_ERROR')
      expectCode(() => c.transaction(() => {
        root.n = 2
        try { c.create(v, {}) } catch { /* caught by the function */ }
      }), 'TRANSACTION_DOOMED')
      expectCode(() => c.create(v, {}), 'WRITE_OUTSIDE_STEP')
    }
    expect(c.getSnapshot()).toEqual({ n: 1 })
    expect(c.batchId).toBe(0)
  })

  it('a shape sealed by a create stays sealed when the step is refused', () => {
    let thunkCalls = 0
    const Counted = shape('StepCounted', { v: () => { thunkCalls++; return num() } })
    const { c } = rig()
    expect(() => c.transaction(() => { c.create(Counted, { v: 1 }); throw new Error('refused') })).toThrow('refused')
    expect(thunkCalls).toBe(1)
    c.transaction(() => { c.create(Counted, { v: 2 }) })
    expect(thunkCalls).toBe(1)
  })
})

// ---- 3. identity: one class per declaration ----------------------------------------------------------------------

describe('shape(): one class per declaration', () => {
  const Item = shape('IdItem', { title: str() })
  const Shelf = shape('IdShelf', { items: { slot: LIST, shape: Item }, best: { slot: NODE, shape: Item, nullable: true } })
  const input = { items: [{ title: 'a' }, { title: 'b' }] }

  it('two containers of one shape give instances of the same prototype, children included', () => {
    const a: any = createContainer(Shelf, { input, origin: 'a' })
    const b: any = createContainer(Shelf, { input, origin: 'b' })
    expect(Object.getPrototypeOf(a.root)).toBe(Object.getPrototypeOf(b.root))
    expect(Object.getPrototypeOf(a.root.items.at(0))).toBe(Object.getPrototypeOf(b.root.items.at(1)))
  })

  it('an instance made by create() has the prototype of the instances the container builds itself', () => {
    const a: any = createContainer(Shelf, { input })
    let made: any
    a.transaction(() => { made = a.create(Item, { title: 'z' }) }) // create() is only allowed inside a step
    expect(Object.getPrototypeOf(made)).toBe(Object.getPrototypeOf(a.root.items.at(0)))
  })

  it('the same shape under two parents is the same class', () => {
    const Other = shape('IdOther', { first: { slot: NODE, shape: Item } })
    const a: any = createContainer(Shelf, { input })
    const b: any = createContainer(Other, { input: { first: { title: 'f' } } })
    expect(Object.getPrototypeOf(a.root.items.at(0))).toBe(Object.getPrototypeOf(b.root.first))
  })

  it('two shape() of the same name are two forms: own class, independent instances', () => {
    const One = shape('Twin', { n: num() })
    const Two = shape('Twin', { n: num(), extra: str({ nullable: true }) })
    const a: any = createContainer(One, { input: { n: 1 } })
    const b: any = createContainer(Two, { input: { n: 2 } })
    expect(Object.getPrototypeOf(a.root)).not.toBe(Object.getPrototypeOf(b.root))
    b.transaction(() => { b.root.extra = 'e'; b.root.n = 3 })
    a.transaction(() => { a.root.n = 9 })
    expect(a.getSnapshot()).toEqual({ n: 9 })
    expect(b.getSnapshot()).toEqual({ n: 3, extra: 'e' })
  })

  it('two shape() of the same name and the same fields are still two forms', () => {
    const One = shape('Same', { n: num() })
    const Two = shape('Same', { n: num() })
    const a: any = createContainer(One, { input: { n: 1 } })
    const b: any = createContainer(Two, { input: { n: 1 } })
    expect(Object.getPrototypeOf(a.root)).not.toBe(Object.getPrototypeOf(b.root))
  })

  it('creating containers of another shape does not touch the instances of the first', () => {
    const a: any = createContainer(Shelf, { input })
    createContainer(shape('IdNoise', { q: str() }), { input: { q: 'q' } })
    a.transaction(() => { a.root.items.at(0).title = 'changed' })
    expect(a.getSnapshot().items[0]).toEqual({ title: 'changed' })
  })
})

// ---- 4. the declaration is read once -----------------------------------------------------------------------------

describe('shape(): the fields are copied and read once', () => {
  it('adding, removing or replacing a key of the object given to shape() afterwards changes nothing', () => {
    const fields: any = { a: str(), b: num() }
    const S = shape('Copied', fields)
    fields.c = bool()
    delete fields.a
    fields.b = str()
    const { c, root } = rigOf(S, { a: 'x', b: 1 })
    expect(c.getSnapshot()).toEqual({ a: 'x', b: 1 })
    expect(Object.keys(c.getSnapshot())).toEqual(['a', 'b'])
    expectCode(() => c.transaction(() => { root.b = 'text' }), 'INVALID_VALUE')
  })

  it('mutating a FieldSpec afterwards changes nothing, before or after the first container', () => {
    const spec = num()
    const other = str({ nullable: true })
    const S = shape('Mutated', { n: spec, s: other })
    spec.slot = STR // before the seal
    const a: any = createContainer(S, { input: { n: 1 } })
    other.nullable = false // after the seal
    spec.slot = BOOL
    const b: any = createContainer(S, { input: { n: 2 } })
    expect(a.getSnapshot()).toEqual({ n: 1, s: null })
    expect(b.getSnapshot()).toEqual({ n: 2, s: null })
    b.transaction(() => { b.root.s = null })
    expectCode(() => b.transaction(() => { b.root.n = 'x' }), 'INVALID_VALUE')
  })

  it('a thunk is not called by shape(), and called once per shape whatever the number of containers', () => {
    let calls = 0
    const S = shape('Thunky', { n: num(), kids: () => { calls++; return { slot: LIST, item: NUM } } })
    expect(calls).toBe(0)
    const a: any = createContainer(S, { input: { n: 1, kids: [1, 2] } })
    expect(calls).toBe(1)
    const b: any = createContainer(S, { input: { n: 2 } })
    a.transaction(() => { a.root.kids.push(3) })
    b.transaction(() => { b.create(S, { n: 3 }) }) // create() is only allowed inside a step
    expect(calls).toBe(1)
    expect(a.getSnapshot()).toEqual({ n: 1, kids: [1, 2, 3] })
  })

  it('two shapes with a thunk each: each thunk is called once, by the first container that meets its shape', () => {
    let a = 0
    let b = 0
    const A = shape('ThunkA', { x: () => { a++; return num() } })
    const B = shape('ThunkB', { y: () => { b++; return num() }, a: () => ({ slot: NODE, shape: A }) })
    createContainer(A, { input: { x: 1 } })
    expect([a, b]).toEqual([1, 0])
    createContainer(B, { input: { y: 1, a: { x: 2 } } })
    createContainer(B, { input: { y: 3, a: { x: 4 } } })
    expect([a, b]).toEqual([1, 1])
  })
})

// ---- 5. recursion ------------------------------------------------------------------------------------------------

describe('shape(): recursion through a thunk', () => {
  const Tree: any = shape('Tree', {
    name: str(),
    kids: () => ({ slot: LIST, shape: Tree }),
    up: () => ({ slot: REF, shape: Tree, nullable: true, nullify: true }),
  })

  it('a tree builds from nested input, is one class at every depth, and follows by batches', () => {
    const c: any = createContainer(Tree, {
      input: { name: 'r', kids: [{ name: 'a', kids: [{ name: 'a1' }] }, { name: 'b' }] },
      inverse: true,
    })
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    const from = c.getHydration()
    expect(Object.getPrototypeOf(c.root)).toBe(Object.getPrototypeOf(c.root.kids.at(0).kids.at(0)))
    c.transaction(() => {
      const a = c.root.kids.at(0)
      a.kids.push(c.create(Tree, { name: 'a2' }))
      c.root.kids.push(a.kids.shift())
      c.root.up = c.root.kids.at(1)
    })
    expect(c.getSnapshot().kids.map((k: any) => k.name)).toEqual(['a', 'b', 'a1'])
    expect(c.getSnapshot().up).toEqual({ $ref: idOf(c.root.kids.at(1)) })
    expectTwinFollows(Tree, c, batches, from)
  })
})

// ---- 6. every kind of field, through create, write, snapshot, wire ----------------------------------------------

describe('shape(): primitives', () => {
  const P = shape('Prims', { s: str(), n: num(), b: bool(), ns: str({ nullable: true }), nn: num({ nullable: true }), nb: bool({ nullable: true }) })

  it('create, read, write and snapshot of STR, NUM and BOOL; nullable ones start as null when absent', () => {
    const { c, root, batches } = rigOf(P, { s: 'a', n: 1, b: false })
    const from = c.getHydration()
    expect(c.getSnapshot()).toEqual({ s: 'a', n: 1, b: false, ns: null, nn: null, nb: null })
    c.transaction(() => { root.s = 'b'; root.n = 2; root.b = true; root.ns = 'x'; root.nn = 0; root.nb = false })
    expect(root.ns).toBe('x')
    expect(c.getSnapshot()).toEqual({ s: 'b', n: 2, b: true, ns: 'x', nn: 0, nb: false })
    expect(batches).toHaveLength(1)
    expectTwinFollows(P, c, batches, from)
  })

  it('a write of the wrong type is INVALID_VALUE and changes nothing; so is null on a field that is not nullable', () => {
    const { c, root, batches } = rigOf(P, { s: 'a', n: 1, b: false })
    expectCode(() => c.transaction(() => { root.s = 5 }), 'INVALID_VALUE')
    expectCode(() => c.transaction(() => { root.n = 'x' }), 'INVALID_VALUE')
    expectCode(() => c.transaction(() => { root.b = 1 }), 'INVALID_VALUE')
    expectCode(() => c.transaction(() => { root.s = null }), 'INVALID_VALUE')
    expectCode(() => c.transaction(() => { root.ns = 3 }), 'INVALID_VALUE')
    expect(batches).toHaveLength(0)
    expect(c.getSnapshot().s).toBe('a')
  })

  it('writing the same value is no change: no batch', () => {
    const { c, root, batches } = rigOf(P, { s: 'a', n: 1, b: false })
    c.transaction(() => { root.s = 'a'; root.n = 1; root.ns = null })
    expect(batches).toHaveLength(0)
  })

  it('a write outside a step is refused: WRITE_OUTSIDE_STEP', () => {
    const { root } = rigOf(P, { s: 'a', n: 1, b: false })
    expectCode(() => { root.s = 'z' }, 'WRITE_OUTSIDE_STEP')
  })
})

describe('shape(): JSON (the frozen kind)', () => {
  const Doc = shape('JsonDoc', {
    cfg: { slot: JSON_SLOT, init: { theme: 'light', sizes: [1, 2] } },
    loose: { slot: JSON_SLOT, init: { k: 1 }, eqContent: true },
    maybe: { slot: JSON_SLOT, init: null, nullable: true },
  })

  it('the key absent from the input takes `init`; the snapshot carries the value itself', () => {
    const { c, root } = rigOf(Doc, {})
    expect(root.cfg).toEqual({ theme: 'light', sizes: [1, 2] })
    expect(c.getSnapshot()).toEqual({ cfg: { theme: 'light', sizes: [1, 2] }, loose: { k: 1 }, maybe: null })
  })

  it('compare by reference by default: the same reference is no change, an equal copy is one', () => {
    const { c, root, batches } = rigOf(Doc, {})
    c.transaction(() => { root.cfg = root.cfg })
    expect(batches).toHaveLength(0)
    c.transaction(() => { root.cfg = { theme: 'light', sizes: [1, 2] } })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/cfg', value: { theme: 'light', sizes: [1, 2] } }])
  })

  it('eqContent: an equal copy is no change, a different content is', () => {
    const { c, root, batches } = rigOf(Doc, {})
    c.transaction(() => { root.loose = { k: 1 } })
    expect(batches).toHaveLength(0)
    c.transaction(() => { root.loose = { k: 2 } })
    expect(batches).toHaveLength(1)
  })

  it('what is not pure JSON is INVALID_VALUE and the previous value stays', () => {
    const { c, root } = rigOf(Doc, {})
    for (const v of [new Date(), new Socket(), () => 1, undefined, { a: undefined }, NaN, new Map()]) {
      expectCode(() => c.transaction(() => { root.cfg = v }), 'INVALID_VALUE')
    }
    expect(root.cfg.theme).toBe('light')
  })

  it('a nullable JSON field takes null and a value, and the twin follows', () => {
    const { c, root, batches } = rigOf(Doc, {})
    const from = c.getHydration()
    c.transaction(() => { root.maybe = { a: [1] } })
    c.transaction(() => { root.maybe = null })
    expect(batches).toHaveLength(2)
    expectTwinFollows(Doc, c, batches, from)
  })
})

describe('shape(): LOCAL (the opaque kind)', () => {
  const Hub = shape('LocalHub', {
    built: { slot: LOCAL, name: 'Socket', create: () => new Socket(100) },
    maybe: { slot: LOCAL, name: 'Socket', nullable: true },
    bare: { slot: LOCAL, name: 'Socket' },
  })

  it('starts with the factory value; the snapshot and the hydration carry the marker only', () => {
    const { c, root } = rigOf(Hub, {})
    expect(root.built).toBeInstanceOf(Socket)
    expect(root.built.id).toBe(100)
    expect(root.maybe).toBeNull()
    expect(c.getSnapshot().built).toEqual({ $opaque: 'Socket' })
    expect(c.getSnapshot().maybe).toBeNull()
    expect(c.getHydration().state.built).toEqual({ $opaque: 'Socket' })
  })

  it('reassigning emits a replace with the marker; the same object is no change', () => {
    const { c, root, batches } = rigOf(Hub, {})
    c.transaction(() => { root.built = root.built })
    expect(batches).toHaveLength(0)
    const s = new Socket(5)
    c.transaction(() => { root.built = s })
    expect(root.built).toBe(s)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/built', value: { $opaque: 'Socket' } }])
  })

  it('a field without factory keeps what is assigned; nullable takes null and the object', () => {
    const { c, root, batches } = rigOf(Hub, {})
    const s = new Socket(2)
    c.transaction(() => { root.maybe = s; root.bare = s })
    expect(root.maybe).toBe(s)
    expect(root.bare).toBe(s)
    c.transaction(() => { root.maybe = null })
    expect(c.getSnapshot().maybe).toBeNull()
    expect(batches).toHaveLength(2)
  })

  it('a replica takes the marker and builds its own value with the factory', () => {
    const { c, root, batches } = rigOf(Hub, {})
    const twin: any = createContainer(Hub, { hydration: copyOf(c.getHydration()), origin: 'twin' })
    expect(twin.root.built).toBeInstanceOf(Socket)
    expect(twin.root.built).not.toBe(root.built)
    c.transaction(() => { root.built = new Socket(7) })
    feed(twin, batches[0])
    expect(twin.getSnapshot()).toEqual(c.getSnapshot())
  })
})

describe('shape(): EXTERN (the custom kind)', () => {
  const Panel = shape('ExternPanel', {
    title: str(),
    gauge: { slot: EXTERN, name: 'Counter', cls: Counter },
    spare: { slot: EXTERN, name: 'Counter', cls: Counter, nullable: true },
  })
  const state = (n: number): any => ({ $custom: 'Counter', state: { n } })
  const rig = (): any => rigOf(Panel, { title: 't', gauge: state(3) }, { inverse: true })

  it('builds the class, hydrates it, subscribes to it; the snapshot carries the state', () => {
    const { c, root } = rig()
    expect(root.gauge).toBeInstanceOf(Counter)
    expect(root.gauge.n).toBe(3)
    expect(root.gauge.listeners.size).toBe(1)
    expect(root.spare).toBeNull()
    expect(c.getSnapshot().gauge).toEqual(state(3))
  })

  it('the signal of the object is a change of the field, with the new state', () => {
    const { c, root, batches } = rig()
    c.transaction(() => { root.gauge.set(8) })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/gauge', value: state(8) }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/gauge', value: state(3) }])
  })

  it('assigning a new object unsubscribes the old one and subscribes the new one', () => {
    const { c, root } = rig()
    const old = root.gauge
    const fresh = new Counter()
    c.transaction(() => { root.gauge = fresh; fresh.set(4) })
    expect(old.listeners.size).toBe(0)
    expect(fresh.listeners.size).toBe(1)
    expect(c.getSnapshot().gauge).toEqual(state(4))
  })

  it('a state with another name in the input is refused: INVALID_VALUE', () => {
    expectCode(() => createContainer(Panel, { input: { title: 't', gauge: { $custom: 'Other', state: { n: 1 } } } as any }), 'INVALID_VALUE')
  })

  it('a replica follows the signals through the batches', () => {
    const { c, root, batches } = rig()
    const from = c.getHydration()
    c.transaction(() => { root.gauge.set(11) })
    c.transaction(() => { root.spare = new Counter(); root.spare.set(2) })
    expectTwinFollows(Panel, c, batches, from)
  })
})

describe('shape(): REF', () => {
  const Person = shape('RefPerson', { name: str() })
  const Mentor = shape('RefMentor', { who: { slot: REF, shape: Person } })
  const Team = shape('RefTeam', {
    people: { slot: LIST, shape: Person },
    alumni: { slot: LIST, shape: Person },
    mentors: { slot: LIST, shape: Mentor },
    lead: { slot: REF, shape: Person, nullable: true, nullify: true },
  })
  const rig = (): any => rigOf(Team, { people: [{ name: 'ann' }, { name: 'bob' }, { name: 'cy' }] } as any, { inverse: true })

  it('a reference is written with the id of its target; the snapshot carries {$ref}', () => {
    const { c, root, batches } = rig()
    const [ann, bob] = root.people.toArray()
    c.transaction(() => { root.mentors.push(c.create(Mentor, { who: { $ref: idOf(ann) } })); root.lead = bob })
    expect(root.mentors.at(0).who).toBe(ann)
    expect(root.lead).toBe(bob)
    expect(c.getSnapshot().mentors).toEqual([{ who: { $ref: idOf(ann) } }])
    expect(c.getSnapshot().lead).toEqual({ $ref: idOf(bob) })
    expect(root.people.length).toBe(3)
    expect(batches).toHaveLength(1)
  })

  it('retargeting emits one replace with {$ref}; the twin follows', () => {
    const { c, root, batches } = rig()
    const [ann, bob] = root.people.toArray()
    c.transaction(() => { root.mentors.push(c.create(Mentor, { who: { $ref: idOf(ann) } })) })
    const from = c.getHydration()
    const mId = idOf(root.mentors.at(0))
    batches.length = 0
    c.transaction(() => { root.mentors.at(0).who = bob })
    expect(batches[0].patches).toEqual([{ op: 'replace', path: `/mentors/${mId}/who`, value: { $ref: idOf(bob) } }])
    expectTwinFollows(Team, c, batches, from)
  })

  it('without nullify, deleting a referenced target is refused: DANGLING_REFERENCE, nothing changes', () => {
    const { c, root, batches } = rig()
    const ann = root.people.at(0)
    c.transaction(() => { root.mentors.push(c.create(Mentor, { who: { $ref: idOf(ann) } })) })
    batches.length = 0
    expectCode(() => c.transaction(() => { root.people.shift() }), 'DANGLING_REFERENCE')
    expect(batches).toHaveLength(0)
    expect(root.people.at(0)).toBe(ann)
    expect(root.mentors.at(0).who).toBe(ann)
  })

  it('moving the target to another list is not a deletion', () => {
    const { c, root } = rig()
    const ann = root.people.at(0)
    c.transaction(() => { root.mentors.push(c.create(Mentor, { who: { $ref: idOf(ann) } })) })
    c.transaction(() => { root.alumni.push(root.people.shift()) })
    expect(root.mentors.at(0).who).toBe(ann)
    expect(root.alumni.at(0)).toBe(ann)
  })

  it('with nullify, deleting the target sets the field to null in the same step; the twin follows', () => {
    const { c, root, batches } = rig()
    const from = c.getHydration()
    const bob = root.people.at(1)
    c.transaction(() => { root.lead = bob })
    c.transaction(() => { root.people.splice(1, 1) })
    expect(root.lead).toBeNull()
    expect(c.getSnapshot().lead).toBeNull()
    expect(batches).toHaveLength(2)
    expectTwinFollows(Team, c, batches, from)
  })

  it('a reference that is not nullable must be given by the input: SCHEMA_ERROR when absent', () => {
    expectCode(() => createContainer(Mentor, { input: {} as any }), 'SCHEMA_ERROR')
  })
})

// ---- 7. collections and nested nodes -----------------------------------------------------------------------------

describe('shape(): LIST, MAP and SET', () => {
  const Todo = shape('CollTodo', { title: str(), done: bool() })
  const Board = shape('CollBoard', {
    tags: { slot: LIST, item: STR },
    nums: { slot: LIST, item: NUM },
    flags: { slot: LIST, item: BOOL },
    todos: { slot: LIST, shape: Todo },
    scores: { slot: MAP, item: NUM },
    byKey: { slot: MAP, shape: Todo },
    labels: { slot: SET, item: STR },
    sizes: { slot: SET, item: NUM },
  })
  const todo = (title: string, done = false): any => ({ title, done })

  it('absent collections start empty; the snapshot shows arrays and records', () => {
    const { c } = rigOf(Board, {})
    expect(c.getSnapshot()).toEqual({ tags: [], nums: [], flags: [], todos: [], scores: {}, byKey: {}, labels: [], sizes: [] })
  })

  it('lists and maps of primitives: input, writes, snapshot, and the twin follows', () => {
    const { c, root, batches } = rigOf(Board, { tags: ['x', 'y'], nums: [3, 1, 2], scores: { a: 1 } }, { inverse: true })
    const from = c.getHydration()
    c.transaction(() => { root.tags.push('z'); root.nums.sort((a: number, b: number) => a - b); root.flags.push(true) })
    c.transaction(() => { root.scores.set('b', 2); root.scores.delete('a'); root.tags.reverse() })
    expect(c.getSnapshot().tags).toEqual(['z', 'y', 'x'])
    expect(c.getSnapshot().nums).toEqual([1, 2, 3])
    expect(c.getSnapshot().scores).toEqual({ b: 2 })
    expect(batches).toHaveLength(2)
    expectTwinFollows(Board, c, batches, from)
  })

  it('an item of the wrong primitive kind is INVALID_VALUE and nothing changes', () => {
    const { c, root, batches } = rigOf(Board, {})
    expectCode(() => c.transaction(() => { root.tags.push(1) }), 'INVALID_VALUE')
    expectCode(() => c.transaction(() => { root.nums.push('1') }), 'INVALID_VALUE')
    expectCode(() => c.transaction(() => { root.scores.set('k', 'v') }), 'INVALID_VALUE')
    expect(batches).toHaveLength(0)
  })

  it('lists and maps of nodes: ids, moves keep the identity, the twin follows', () => {
    const { c, root, batches } = rigOf(Board, { todos: [todo('a'), todo('b'), todo('c')], byKey: { k: todo('k') } }, { inverse: true })
    const from = c.getHydration()
    const [a, b, cc] = root.todos.toArray()
    c.transaction(() => { root.todos.move(0, 2); root.byKey.set('j', c.create(Todo, todo('j'))) })
    const order = root.todos.toArray()
    expect(order[0]).toBe(b)
    expect(order[1]).toBe(cc)
    expect(order[2]).toBe(a)
    expect(root.todos.indexOf(a)).toBe(2)
    c.transaction(() => { root.todos.at(0).done = true; root.byKey.get('k').title = 'kk' })
    c.transaction(() => { root.todos.pop() })
    expect(c.getSnapshot().todos).toEqual([todo('b', true), todo('c')])
    expect(c.getSnapshot().byKey).toEqual({ k: todo('kk'), j: todo('j') })
    expect(batches).toHaveLength(3)
    expectTwinFollows(Board, c, batches, from)
  })

  it('a node removed from a list is dead and refuses to be read: DEAD_INSTANCE', () => {
    const { c, root } = rigOf(Board, { todos: [todo('a'), todo('b')] })
    const a = root.todos.at(0)
    c.transaction(() => { root.todos.shift() })
    expectCode(() => a.title, 'DEAD_INSTANCE')
  })

  it('a node of another shape in a list of nodes is refused: INVALID_VALUE', () => {
    const { c, root } = rigOf(Board, {})
    const Alien = shape('CollAlien', { title: str(), done: bool() })
    expectCode(() => c.transaction(() => { root.todos.push(c.create(Alien, todo('x'))) }), 'INVALID_VALUE')
    expect(root.todos.length).toBe(0)
  })

  it('sets of primitives: add, delete, duplicates, snapshot, and the twin follows', () => {
    const { c, root, batches } = rigOf(Board, { labels: ['a', 'b'], sizes: [1] })
    const from = c.getHydration()
    c.transaction(() => { root.labels.add('c'); root.labels.delete('a'); root.sizes.add(2) })
    c.transaction(() => { root.labels.add('c') })
    expect(root.labels.has('c')).toBe(true)
    expect(root.labels.has('a')).toBe(false)
    expect([...root.sizes]).toEqual([1, 2])
    expect(batches).toHaveLength(1) // the second step changed nothing
    expectTwinFollows(Board, c, batches, from)
    expectCode(() => c.transaction(() => { root.labels.add(5) }), 'INVALID_VALUE')
  })
})

describe('shape(): NODE (a nested model)', () => {
  const Address = shape('NodeAddress', { street: str(), zip: num() })
  const User = shape('NodeUser', {
    name: str(),
    home: { slot: NODE, shape: Address },
    work: { slot: NODE, shape: Address, nullable: true },
  })
  const input = { name: 'u', home: { street: 'a', zip: 1 } }

  it('a child is built from nested input; an absent nullable child is null; the snapshot nests', () => {
    const { c, root } = rigOf(User, input)
    expect(root.home.street).toBe('a')
    expect(root.work).toBeNull()
    expect(c.getSnapshot()).toEqual({ name: 'u', home: { street: 'a', zip: 1 }, work: null })
  })

  it('a field of the child is written in place: one replace patch, a path ending in zip', () => {
    const { c, root, batches } = rigOf(User, input)
    c.transaction(() => { root.home.zip = 2 })
    expect(batches[0].patches).toHaveLength(1)
    expect(batches[0].patches[0]).toMatchObject({ op: 'replace', value: 2 })
    expect(String(batches[0].patches[0].path).endsWith('/zip')).toBe(true)
  })

  it('a nullable child is set from create(), set back to null, and the twin follows', () => {
    const { c, root, batches } = rigOf(User, input)
    const from = c.getHydration()
    c.transaction(() => { root.work = c.create(Address, { street: 'w', zip: 9 }) })
    c.transaction(() => { root.work = null })
    expect(c.getSnapshot().work).toBeNull()
    expectTwinFollows(User, c, batches, from)
  })

  it('a child that is not nullable cannot be nulled: INVALID_VALUE', () => {
    const { c, root } = rigOf(User, input)
    expectCode(() => c.transaction(() => { root.home = null }), 'INVALID_VALUE')
  })

})

// ---- 8. the shape is the root of the engine's own services -------------------------------------------------------

describe('shape(): the services of the container over a shape', () => {
  const S = shape('Services', { name: str(), tags: { slot: LIST, item: STR } })

  it('computed and autorun see the writes of a step, once per commit', () => {
    const { c, root } = rigOf(S, { name: 'a' })
    let runs = 0
    const comp = c.computed(() => { runs++; return root.name + root.tags.length })
    const seen: any[] = []
    const stop = c.autorun(() => { seen.push(comp.get()) })
    c.transaction(() => { root.name = 'b'; root.tags.push('t') })
    expect(seen).toEqual(['a0', 'b1'])
    expect(runs).toBe(2)
    stop()
  })

  it('hydration round trip: a container made from the hydration of another one is the same state, same batch number', () => {
    const { c, root } = rigOf(S, { name: 'a', tags: ['x'] })
    c.transaction(() => { root.tags.push('y') })
    const twin: any = createContainer(S, { hydration: copyOf(c.getHydration()), origin: 'r' })
    expect(twin.getSnapshot()).toEqual(c.getSnapshot())
    expect(twin.batchId).toBe(c.batchId)
  })

  it('the deterministic ids are the same for two shapes declared alike and run alike', () => {
    const A = shape('IdsA', { name: str(), tags: { slot: LIST, item: STR } })
    const B = shape('IdsB', { name: str(), tags: { slot: LIST, item: STR } })
    const a: any = createContainer(A, { input: { name: 'n' }, origin: 'o' })
    const b: any = createContainer(B, { input: { name: 'n' }, origin: 'o' })
    expect(copyOf(a.getHydration())).toEqual(copyOf(b.getHydration()))
  })
})

// ---- choice 56: DATE and number keys -----------------------------------------------------------------------------

describe('shape(): DATE (choice 56)', () => {
  const T0 = 1766102400000
  const T1 = T0 + 1000
  const marker = (ms: number): any => ({ $custom: 'Date', state: ms })
  const D = shape('DateShape', { name: str(), due: { slot: DATE }, end: { slot: DATE, nullable: true } })

  it('DATE is a number, a twelfth slot kind distinct from the eleven others', () => {
    expect(typeof DATE).toBe('number')
    for (const other of [STR, NUM, BOOL, JSON_SLOT, LOCAL, EXTERN, REF, NODE, LIST, MAP, SET]) expect(DATE).not.toBe(other)
  })

  it('DATE declares a date field, nullable or not: create, write, snapshot, twin replay', () => {
    const { c, root, batches } = rigOf(D, { name: 'e', due: new Date(T0) }, { inverse: true })
    const from = c.getHydration()
    expect(root.due).toBeInstanceOf((Crafter as any).CrafterDate)
    expect(root.due.getTime()).toBe(T0)
    expect(root.end).toBeNull()
    expect(c.getSnapshot()).toEqual({ name: 'e', due: marker(T0), end: null })
    c.transaction(() => { root.due = new Date(T1); root.end = new (Crafter as any).CrafterDate(T0) })
    c.transaction(() => { root.end = null })
    expect(c.getSnapshot()).toEqual({ name: 'e', due: marker(T1), end: null })
    expect(batches).toHaveLength(2)
    expect(batches[0].patches).toEqual([
      { op: 'replace', path: '/due', value: marker(T1) },
      { op: 'replace', path: '/end', value: marker(T0) },
    ])
    expectTwinFollows(D, c, batches, from)
  })

  it('a DATE field that is not nullable must be given by the input: SCHEMA_ERROR when absent', () => {
    expectCode(() => createContainer(D, { input: { name: 'e' } as any }), 'SCHEMA_ERROR')
  })

  it('a MAP key that is neither STR nor NUM is refused at the seal', () => {
    expectCode(() => createContainer(shape('KeyBool', { m: { slot: MAP, item: STR, key: BOOL } as any })), 'SCHEMA_ERROR')
    expectCode(() => createContainer(shape('KeyText', { m: { slot: MAP, item: STR, key: 'number' } as any })), 'SCHEMA_ERROR')
    expectCode(() => createContainer(shape('KeyDate', { m: { slot: MAP, item: STR, key: DATE } as any })), 'SCHEMA_ERROR')
    createContainer(shape('KeyStr', { m: { slot: MAP, item: STR, key: STR } as any })) // control
  })

  it('a MAP with key: NUM has number keys', () => {
    const S = shape('NumKeys', { m: { slot: MAP, item: STR, key: NUM } as any, t: { slot: MAP, item: STR } })
    const { c, root, batches } = rigOf(S, { m: { 2: 'b' } }, { inverse: true })
    const from = c.getHydration()
    expect(Array.from(root.m.keys())).toEqual([2])
    c.transaction(() => { root.m.set(1, 'a'); root.m.set(2.5, 'c'); root.t.set('k', 'v') })
    expect(Array.from(root.m.keys())).toEqual([2, 1, 2.5])
    expect(root.m.get('1')).toBeUndefined()
    expectCode(() => c.transaction(() => { root.m.set('1', 'x') }), 'INVALID_VALUE')
    expect(c.getSnapshot()).toEqual({ m: { 1: 'a', 2: 'b', 2.5: 'c' }, t: { k: 'v' } })
    expect(copyOf(c.getHydration().state).m.$keys).toBe('number')
    expect(batches).toHaveLength(1)
    expectTwinFollows(S, c, batches, from)
  })
})
