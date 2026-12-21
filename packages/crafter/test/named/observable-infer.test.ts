/**
 * observable(): the shape is deduced from the value on the fly (Daniel, Q1 of 2026-12-17).
 * Public API assumed (see observable-rig.ts): `import { observable, update, ... } from '../../src'`.
 * Written before the code: every test is red until `observable()` exists.
 * Objects are typed `any` here on purpose: the inferred TypeScript type is the job of test/types/observable-*.ts.
 */
import { CrafterDate, getSnapshot, idOf, isAlive, keys, observable, sharedContainer, update } from '../../src'
import { expectCode } from './fixtures'
import { freshShared } from './observable-rig'

let rig: ReturnType<typeof freshShared>
beforeEach(() => { rig = freshShared() })

describe('primitives and nested objects', () => {
  it('reads back what it was created with, and a snapshot is the plain value', () => {
    const o: any = observable({ n: 1, s: 'a', b: true })
    expect([o.n, o.s, o.b]).toEqual([1, 'a', true])
    expect(getSnapshot(o)).toEqual({ n: 1, s: 'a', b: true })
  })

  it('a write inside an update is kept', () => {
    const o: any = observable({ n: 1, s: 'a', b: true })
    update(() => { o.n = 2; o.s = 'z'; o.b = false })()
    expect([o.n, o.s, o.b]).toEqual([2, 'z', false])
  })

  it('a value of another type is refused with INVALID_VALUE, the state unchanged', () => {
    const o: any = observable({ n: 1, s: 'a' })
    expectCode(() => update(() => { o.n = 'x' })(), 'INVALID_VALUE')
    expectCode(() => update(() => { o.s = 5 })(), 'INVALID_VALUE')
    expectCode(() => update(() => { o.s = undefined })(), 'INVALID_VALUE')
    expect(getSnapshot(o)).toEqual({ n: 1, s: 'a' })
  })

  it('null in a field created with a value is refused (only a field created as null is nullable)', () => {
    const o: any = observable({ n: 1 })
    expectCode(() => update(() => { o.n = null })(), 'INVALID_VALUE')
    expect(o.n).toBe(1)
  })

  it('a nested plain object is an observable node of its own, with its own id', () => {
    const o: any = observable({ child: { x: 1, deep: { y: 'a' } } })
    expect(o.child.x).toBe(1)
    expect(o.child.deep.y).toBe('a')
    expect(typeof idOf(o)).toBe('string')
    expect(typeof idOf(o.child)).toBe('string')
    expect(idOf(o.child)).not.toBe(idOf(o))
    update(() => { o.child.x = 2; o.child.deep.y = 'b' })()
    expect(getSnapshot(o)).toEqual({ child: { x: 2, deep: { y: 'b' } } })
  })

  it('an observable is alive; the shared container is the one that holds it', () => {
    const o: any = observable({ n: 1 })
    expect(isAlive(o)).toBe(true)
  })
})

describe('lists, maps and sets', () => {
  it('a list: length, at, toArray, iteration, push', () => {
    const o: any = observable({ xs: [1, 2, 3] })
    expect(o.xs.length).toBe(3)
    expect(o.xs.at(1)).toBe(2)
    expect(o.xs.toArray()).toEqual([1, 2, 3])
    expect([...o.xs]).toEqual([1, 2, 3])
    update(() => { o.xs.push(4) })()
    expect(o.xs.toArray()).toEqual([1, 2, 3, 4])
    expect(getSnapshot(o)).toEqual({ xs: [1, 2, 3, 4] })
  })

  it('a list item of another type than the first item is refused with INVALID_VALUE', () => {
    const o: any = observable({ xs: [1, 2] })
    expectCode(() => update(() => { o.xs.push('a') })(), 'INVALID_VALUE')
    expect(o.xs.toArray()).toEqual([1, 2])
  })

  it('a list of objects: the items are observable nodes', () => {
    const o: any = observable({ todos: [{ title: 'a', done: false }, { title: 'b', done: true }] })
    expect(o.todos.length).toBe(2)
    expect(o.todos.at(1).title).toBe('b')
    update(() => { o.todos.at(0).done = true })()
    expect(getSnapshot(o)).toEqual({ todos: [{ title: 'a', done: true }, { title: 'b', done: true }] })
    expect(idOf(o.todos.at(0))).not.toBe(idOf(o.todos.at(1)))
  })

  it('a Map: get, has, size, set, delete, snapshot as a record', () => {
    const o: any = observable({ m: new Map([['a', 1], ['b', 2]]) })
    expect(o.m.size).toBe(2)
    expect(o.m.get('b')).toBe(2)
    expect(o.m.has('c')).toBe(false)
    update(() => { o.m.set('c', 3); o.m.delete('a') })()
    expect([...o.m.keys()]).toEqual(['b', 'c'])
    expect(getSnapshot(o)).toEqual({ m: { b: 2, c: 3 } })
    expectCode(() => update(() => { o.m.set('d', 'x') })(), 'INVALID_VALUE')
  })

  it('a Set: has, size, add, delete, snapshot as an array', () => {
    const o: any = observable({ s: new Set(['x', 'y']) })
    expect(o.s.size).toBe(2)
    expect(o.s.has('x')).toBe(true)
    update(() => { o.s.add('z'); o.s.delete('x') })()
    expect([...o.s]).toEqual(['y', 'z'])
    expect(getSnapshot(o)).toEqual({ s: ['y', 'z'] })
    expectCode(() => update(() => { o.s.add(5) })(), 'INVALID_VALUE')
  })
})

describe('the same layout shares one node class (no class per call)', () => {
  it('two observables of one layout share their class, a different layout does not', () => {
    const a: any = observable({ x: 1, y: 'a' })
    const b: any = observable({ x: 2, y: 'b' })
    const c: any = observable({ x: 1, z: 'a' })
    const d: any = observable({ y: 'a', x: 1 })
    expect(Object.getPrototypeOf(a)).toBe(Object.getPrototypeOf(b))
    expect(Object.getPrototypeOf(a)).not.toBe(Object.getPrototypeOf(c))
    expect(Object.getPrototypeOf(a)).not.toBe(Object.getPrototypeOf(d)) // names in order: the order is part of the signature
  })

  it('1000 observables of one layout make one class', () => {
    const protos = new Set<object>()
    for (let i = 0; i < 1000; i++) protos.add(Object.getPrototypeOf(observable({ i, name: 'n' })))
    expect(protos.size).toBe(1)
  })

  it('an object that gets a key added keeps its class and does not change the class of its siblings', () => {
    const a: any = observable({ x: 1 })
    const b: any = observable({ x: 2 })
    const before = Object.getPrototypeOf(a)
    update(() => { a.extra = 'e' })()
    expect(Object.getPrototypeOf(a)).toBe(before)
    expect(Object.getPrototypeOf(b)).toBe(before)
    expect(Object.getPrototypeOf(observable({ x: 3 }))).toBe(before)
  })

  it('the kinds are part of the layout', () => {
    const proto = (v: unknown): object => Object.getPrototypeOf(observable(v as any))
    expect(proto({ x: 1 })).not.toBe(proto({ x: 'a' }))
    expect(proto({ v: null })).toBe(proto({ v: null }))
  })

  it('the class holds what every wire form shows: a collection is its kind, not its items or its keys (choice 59)', () => {
    const proto = (v: unknown): object => Object.getPrototypeOf(observable(v as any))
    expect(proto({ xs: [] })).toBe(proto({ xs: [1] }))
    expect(proto({ xs: [1] })).toBe(proto({ xs: ['a'] }))
    expect(proto({ m: new Map() })).toBe(proto({ m: new Map([[1, 'a']]) }))
    expect(proto({ s: new Set() })).toBe(proto({ s: new Set(['a']) }))
    expect(proto({ xs: [] })).not.toBe(proto({ s: new Set() })) // the kind of collection is in it
    expect(proto({ v: null })).toBe(proto({ v: null }))
    expect(proto({ v: null })).not.toBe(proto({ v: 1 })) // created as null is in it
    expect(proto({ x: 1 })).not.toBe(proto({ x: 'a' }))
  })
})

// ---- choice 57: dates, what cannot be held, the plain object given, copies, nesting ------------------------------------

const T0 = 1766102400000
const T1 = T0 + 1000

describe('dates', () => {
  it('a Date becomes a CrafterDate field; a native Date assigned is copied', () => {
    const o: any = observable({ d: new Date(T0) })
    expect(o.d).toBeInstanceOf(CrafterDate)
    expect(o.d.getTime()).toBe(T0)
    expect(getSnapshot(o)).toEqual({ d: { $custom: 'Date', state: T0 } })
    const native = new Date(T1)
    update(() => { o.d = native })()
    expect(rig.batches).toHaveLength(2)
    expect(rig.batches[1].patches).toEqual([{ op: 'replace', path: '/' + idOf(o) + '/d', value: { $custom: 'Date', state: T1 } }])
    native.setTime(T0)
    expect(o.d.getTime()).toBe(T1)
  })
})

describe('what observable() cannot hold, and what it is given', () => {
  class Point { x = 1 }
  const big = (globalThis as any)['BigInt'](1)

  it('what observable() cannot hold is INVALID_VALUE, never SCHEMA_ERROR, and nothing is created', () => {
    const refused: unknown[] = [
      { v: () => 1 },
      { v: new Point() },
      { v: Symbol('s') },
      { v: big },
      { v: NaN },
      { v: Infinity },
      { v: [[1]] },
      { v: [1, 'a'] },
      { v: [null] },
      { v: [{ a: 1 }, { b: 2 }] },
      { v: [new Date()] },
      { v: new Map<any, any>([['a', 1], [1, 2]]) },
      { v: new Map<any, any>([[true, 1]]) },
      { $x: 1 },
      { ['__proto__']: 1 },
    ]
    for (const value of refused) expectCode(() => observable(value as any), 'INVALID_VALUE')
    expect(sharedContainer().root.length).toBe(0)
    expect(rig.c.batchId).toBe(0)
    expect(rig.batches).toHaveLength(0)
  })

  it('the value given is a plain object; an observable of the container is returned as it is', () => {
    for (const value of [[1], new Map(), 5, null]) expectCode(() => observable(value as any), 'INVALID_VALUE')
    expect(rig.batches).toHaveLength(0)
    const o: any = observable({ n: 1 })
    expect(observable(o)).toBe(o)
    expect(rig.batches).toHaveLength(1) // the creation of o only
    expect(sharedContainer().root.length).toBe(1)
  })

  it('a key given as undefined is absent; a getter is read once', () => {
    const o: any = observable({ a: 1, b: undefined })
    expect(keys(o)).toEqual(['a'])
    update(() => { o.b = 2 })()
    expect(keys(o)).toEqual(['a', 'b'])
    expect(o.b).toBe(2)
    let n = 0
    const g: any = observable({ get t() { return n++ } })
    expect(g.t).toBe(g.t)
    expect(n).toBe(1)
  })

  it('a list of objects takes the layout of its first element; a key the first lacks is an added key of its element', () => {
    const o: any = observable({ todos: [{ t: 'a' }, { t: 'b', extra: 1 }] })
    expect(Object.getPrototypeOf(o.todos.at(0))).toBe(Object.getPrototypeOf(o.todos.at(1)))
    expect(keys(o.todos.at(1))).toEqual(['t', 'extra'])
    expect(Object.keys(o.todos.at(1))).not.toContain('extra')
    expect(o.todos.at(1).extra).toBe(1)
  })

  it('each collection of a row is typed on its own, by its first element (pending Daniel)', () => {
    const o: any = observable({ rows: [{ tags: [1] }, { tags: ['a'] }] })
    expect(o.rows.length).toBe(2)
    expect(Object.getPrototypeOf(o.rows.at(0))).toBe(Object.getPrototypeOf(o.rows.at(1)))
    expectCode(() => update(() => { o.rows.at(0).tags.push('b') })(), 'INVALID_VALUE')
    expectCode(() => update(() => { o.rows.at(1).tags.push(2) })(), 'INVALID_VALUE')
    update(() => { o.rows.at(0).tags.push(2); o.rows.at(1).tags.push('b') })()
    expect(getSnapshot(o)).toEqual({ rows: [{ tags: [1, 2] }, { tags: ['a', 'b'] }] })
    update(() => { o.rows.push({ tags: [true] }) })() // accepted by push as well
    expect(o.rows.at(2).tags.toArray()).toEqual([true])
    expectCode(() => observable({ v: [1, 'a'] } as any), 'INVALID_VALUE')
    expectCode(() => observable({ v: [{ a: 1 }, { a: 'x' }] } as any), 'INVALID_VALUE')
    // a list given with elements, emptied, still refuses the other kind
    const p: any = observable({ xs: [1] })
    update(() => { p.xs.clear() })()
    expectCode(() => update(() => { p.xs.push('a') })(), 'INVALID_VALUE')
    update(() => { p.xs.push(2) })()
    expect(p.xs.toArray()).toEqual([2])
  })

  it('the items given at creation are entries at every depth', () => {
    const o: any = observable({ rows: [{ c: { v: null } }, { c: { v: 1 } }] })
    const same: any = observable({ rows: [{ c: { v: null } }] })
    update(() => { same.rows.push({ c: { v: 1 } }) })()
    expect(getSnapshot(o)).toEqual(getSnapshot(same))
    expect(o.rows.at(1).c.v).toBe(1)
    expect(Object.getPrototypeOf(o.rows.at(1).c)).toBe(Object.getPrototypeOf(o.rows.at(0).c))
    expectCode(() => observable({ rows: [{ c: { v: 1 } }, { c: { v: null } }] } as any), 'INVALID_VALUE')
    const k: any = observable({ rows: [{ c: { a: 1 } }, { c: { a: 1, extra: 2 } }] })
    expect(keys(k.rows.at(1).c)).toEqual(['a', 'extra'])
    expect(k.rows.at(1).c.extra).toBe(2)
  })

  it('an observable given inside the value is moved under the new object', () => {
    const c: any = observable({ x: 1 })
    const id = idOf(c)
    const p: any = observable({ child: c })
    expect(p.child).toBe(c)
    expect(idOf(c)).toBe(id)
    expect(sharedContainer().root.toArray()).toEqual([p])
  })

  it('the value is copied: changing it afterwards changes nothing', () => {
    const xs = [1, 2]
    const input = { a: 1, xs }
    const o: any = observable(input)
    const before = rig.batches.length
    input.a = 9
    xs.push(3)
    expect(o.a).toBe(1)
    expect(o.xs.toArray()).toEqual([1, 2])
    expect(getSnapshot(o)).toEqual({ a: 1, xs: [1, 2] })
    expect(rig.batches).toHaveLength(before)
  })
})
