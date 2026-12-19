/**
 * observable(): the shape is deduced from the value on the fly (Daniel, Q1 of 2026-12-17).
 * Public API assumed (see observable-rig.ts): `import { observable, action, ... } from '../../src'`.
 * Written before the code: every test is red until `observable()` exists.
 * Objects are typed `any` here on purpose: the inferred TypeScript type is the job of test/types/observable-*.ts.
 */
import { action, getSnapshot, idOf, isAlive, observable } from '../../src'
import { expectCode } from './fixtures'
import { freshShared } from './observable-rig'

beforeEach(() => { freshShared() })

describe('primitives and nested objects', () => {
  it('reads back what it was created with, and a snapshot is the plain value', () => {
    const o: any = observable({ n: 1, s: 'a', b: true })
    expect([o.n, o.s, o.b]).toEqual([1, 'a', true])
    expect(getSnapshot(o)).toEqual({ n: 1, s: 'a', b: true })
  })

  it('a write inside an action is kept', () => {
    const o: any = observable({ n: 1, s: 'a', b: true })
    action(() => { o.n = 2; o.s = 'z'; o.b = false })()
    expect([o.n, o.s, o.b]).toEqual([2, 'z', false])
  })

  it('a value of another type is refused with INVALID_VALUE, the state unchanged', () => {
    const o: any = observable({ n: 1, s: 'a' })
    expectCode(() => action(() => { o.n = 'x' })(), 'INVALID_VALUE')
    expectCode(() => action(() => { o.s = 5 })(), 'INVALID_VALUE')
    expectCode(() => action(() => { o.s = undefined })(), 'INVALID_VALUE')
    expect(getSnapshot(o)).toEqual({ n: 1, s: 'a' })
  })

  it('null in a field created with a value is refused (only a field created as null is nullable)', () => {
    const o: any = observable({ n: 1 })
    expectCode(() => action(() => { o.n = null })(), 'INVALID_VALUE')
    expect(o.n).toBe(1)
  })

  it('a nested plain object is an observable node of its own, with its own id', () => {
    const o: any = observable({ child: { x: 1, deep: { y: 'a' } } })
    expect(o.child.x).toBe(1)
    expect(o.child.deep.y).toBe('a')
    expect(typeof idOf(o)).toBe('string')
    expect(typeof idOf(o.child)).toBe('string')
    expect(idOf(o.child)).not.toBe(idOf(o))
    action(() => { o.child.x = 2; o.child.deep.y = 'b' })()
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
    action(() => { o.xs.push(4) })()
    expect(o.xs.toArray()).toEqual([1, 2, 3, 4])
    expect(getSnapshot(o)).toEqual({ xs: [1, 2, 3, 4] })
  })

  it('a list item of another type than the first item is refused with INVALID_VALUE', () => {
    const o: any = observable({ xs: [1, 2] })
    expectCode(() => action(() => { o.xs.push('a') })(), 'INVALID_VALUE')
    expect(o.xs.toArray()).toEqual([1, 2])
  })

  it('a list of objects: the items are observable nodes', () => {
    const o: any = observable({ todos: [{ title: 'a', done: false }, { title: 'b', done: true }] })
    expect(o.todos.length).toBe(2)
    expect(o.todos.at(1).title).toBe('b')
    action(() => { o.todos.at(0).done = true })()
    expect(getSnapshot(o)).toEqual({ todos: [{ title: 'a', done: true }, { title: 'b', done: true }] })
    expect(idOf(o.todos.at(0))).not.toBe(idOf(o.todos.at(1)))
  })

  it('a Map: get, has, size, set, delete, snapshot as a record', () => {
    const o: any = observable({ m: new Map([['a', 1], ['b', 2]]) })
    expect(o.m.size).toBe(2)
    expect(o.m.get('b')).toBe(2)
    expect(o.m.has('c')).toBe(false)
    action(() => { o.m.set('c', 3); o.m.delete('a') })()
    expect([...o.m.keys()]).toEqual(['b', 'c'])
    expect(getSnapshot(o)).toEqual({ m: { b: 2, c: 3 } })
    expectCode(() => action(() => { o.m.set('d', 'x') })(), 'INVALID_VALUE')
  })

  it('a Set: has, size, add, delete, snapshot as an array', () => {
    const o: any = observable({ s: new Set(['x', 'y']) })
    expect(o.s.size).toBe(2)
    expect(o.s.has('x')).toBe(true)
    action(() => { o.s.add('z'); o.s.delete('x') })()
    expect([...o.s]).toEqual(['y', 'z'])
    expect(getSnapshot(o)).toEqual({ s: ['y', 'z'] })
    expectCode(() => action(() => { o.s.add(5) })(), 'INVALID_VALUE')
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
    action(() => { a.extra = 'e' })()
    expect(Object.getPrototypeOf(a)).toBe(before)
    expect(Object.getPrototypeOf(b)).toBe(before)
    expect(Object.getPrototypeOf(observable({ x: 3 }))).toBe(before)
  })
})
