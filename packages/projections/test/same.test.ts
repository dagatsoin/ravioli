/**
 * EQ1 (spec/VIEWS.md section 5): the core's own `sameContent` gives the answers of Crafter's, on the table of
 * packages/crafter/test/named/same-content.test.ts (copied, since the boundary forbids the path) and of its accessor pins,
 * and on random values, cycles, accessors and leaves by identity included.
 */
import { createContainer, list, model, num, sameContent as crafterSame } from '@warfog/crafter'
import { sameContent } from '../src/core'
import { Rng } from './replay-tools'

/** The answer is the expected one, and Crafter's. */
const answers = (rows: Array<[unknown, unknown, boolean]>): void => {
  const got = rows.map(([a, b]) => sameContent(a, b))
  const reference = rows.map(([a, b]) => crafterSame(a, b))
  expect(reference).toEqual(rows.map(r => r[2]))
  expect(got).toEqual(reference)
}

class Thing { constructor(public v: number) {} }
const cyc = (): any => { const o: any = { n: 1 }; o.self = o; return o }
const boom = (): never => { throw new Error('getter called') }

describe('EQ1: the core equality is the content equality of Crafter', () => {
  it('EQ1 the same reference is equal at once, and nothing is read', () => {
    const o = { get x(): number { return boom() } }
    const big = Array.from({ length: 100 }, (_, i) => ({ i }))
    answers([[o, o, true], [big, big, true]])
  })

  it('EQ1 arrays: same length, each element equal, in order', () => {
    answers([
      [[1, 2, 3], [1, 2, 3], true], [[], [], true], [[1, 2, 3], [1, 2], false], [[1, 2, 3], [1, 3, 2], false],
      [[[1], [2]], [[1], [2]], true], [[[1], [2]], [[1], [3]], false], [[], {}, false], [[1, 2], [1, 3], false],
    ])
  })

  it('EQ1 plain objects: the same own enumerable string keys in the same order, each value equal', () => {
    answers([
      [{ a: 1, b: { c: [1, 2] } }, { a: 1, b: { c: [1, 2] } }, true], [{ a: 1, b: 2 }, { b: 2, a: 1 }, false],
      [{ a: 1 }, { a: 1, b: undefined }, false], [{ a: 1 }, { a: 2 }, false],
      [Object.create(null, { a: { value: 1, enumerable: true } }), { a: 1 }, true],
    ])
  })

  it('EQ1 leaves by identity, 0 equal to -0, NaN equal to NaN', () => {
    answers([
      [1, 1, true], [1, 2, false], ['a', 'a', true], [NaN, NaN, true], [0, -0, true], [-0, 0, true], [[0], [-0], true],
      [{ x: -0 }, { x: 0 }, true], [null, null, true], [undefined, undefined, true], [null, undefined, false], [1, '1', false], [0, false, false],
    ])
  })

  it('EQ1 instances are leaves compared by identity: a Date, a Map, a Set, a class instance, a function', () => {
    const d = new Date(5)
    const t = new Thing(1)
    const f = () => 1
    answers([
      [new Date(5), new Date(5), false], [new Map([[1, 2]]), new Map([[1, 2]]), false], [new Set([1]), new Set([1]), false],
      [new Thing(1), new Thing(1), false], [() => 1, () => 1, false], [[d, t, f], [d, t, f], true], [{ d }, { d: new Date(5) }, false],
    ])
  })

  it('EQ1 a model node and a list are leaves, their content is never walked', () => {
    const Todo = model('SameTodo', { n: num })
    const Board = model('SameBoard', { todos: list(Todo), archive: list(Todo) })
    const c: any = createContainer(Board, { input: { todos: [{ n: 1 }, { n: 1 }], archive: [] } as any })
    const a = c.root.todos.at(0)
    const b = c.root.todos.at(1)
    answers([
      [a, a, true], [a, b, false], [[a, b], [a, b], true], [[a, b], [b, a], false], [c.root.todos, c.root.todos, true],
      [c.root.todos, c.root.archive, false], [{ n: a }, { n: a }, true],
    ])
  })

  it('EQ1 an accessor makes a leaf, never called; a setter alone too', () => {
    let reads = 0
    const mk = () => ({ get x() { reads++; return 1 } })
    const shared = mk()
    const setter = () => ({ set x(_v: number) {} })
    const one = setter()
    answers([
      [mk(), mk(), false], [[mk()], [mk()], false], [{ inner: mk() }, { inner: mk() }, false], [{ inner: shared }, { inner: shared }, true],
      [mk(), { x: 1 }, false], [{ x: 1 }, mk(), false], [{ a: 1, x: 1 }, { a: 1, get x() { reads++; return 1 } }, false],
      [setter(), setter(), false], [one, one, true],
    ])
    expect(reads).toBe(0)
  })

  it('EQ1 a getter that throws is never called, whatever its place', () => {
    const mk = (a: number) => ({ a, get t(): number { return boom() }, z: 1 })
    const m = mk(1)
    answers([
      [mk(1), mk(1), false], [mk(1), mk(2), false], [[mk(1)], [mk(1)], false], [{ deep: { deeper: mk(1) } }, { deep: { deeper: mk(1) } }, false], [m, m, true],
    ])
  })

  it('EQ1 a cycle does not overflow: a revisit counts as different, a value is equal to itself, deep cycles too', () => {
    const one = cyc()
    const a: any = { n: 1, kids: [] }
    a.kids.push(a)
    const b: any = { n: 1, kids: [] }
    b.kids.push(b)
    const deep = (): any => { let h: any = { end: true }; const root = h; for (let i = 0; i < 100; i++) { h.next = { i }; h = h.next }; h.back = root; return root }
    answers([[cyc(), cyc(), false], [one, one, true], [[one], [one], true], [a, b, false], [deep(), deep(), false]])
  })

  it('EQ1 no user code runs: toJSON, valueOf and Symbol.toPrimitive are not called', () => {
    let calls = 0
    const mk = () => ({ n: 1, toJSON() { calls++; return 1 }, valueOf() { calls++; return 1 }, [Symbol.toPrimitive]() { calls++; return 1 } })
    const m = mk()
    answers([[mk(), mk(), false], [m, m, true], [{ m }, { m }, true]])
    expect(calls).toBe(0)
  })

  it('EQ1 non-enumerable and symbol keys are not compared; holes read as undefined; other keys of an array are ignored', () => {
    const hide = (v: number) => Object.defineProperty({ a: 1 }, 'h', { value: v, enumerable: false })
    const s = Symbol('s')
    // eslint-disable-next-line no-sparse-arrays
    const holey = (): any[] => [1, , 3]
    const extra: any = [1, 2]
    Object.defineProperty(extra, 'extra', { get: boom, enumerable: true })
    answers([
      [hide(1), hide(2), true], [hide(1), { a: 1 }, true], [hide(1), { a: 2 }, false], [{ a: 1, [s]: 1 }, { a: 1, [s]: 2 }, true],
      [{ a: 1, [s]: 1 }, { a: 2, [s]: 1 }, false], [holey(), holey(), true], [holey(), [1, undefined, 3], true], [holey(), [1, 2, 3], false],
      [new Array(3), new Array(2), false], [new Array(2), [undefined, undefined], true], [extra, [1, 2], true],
    ])
  })

  it('EQ1 it never throws, and answers as Crafter on every pair of a table, in both orders', () => {
    const table: unknown[] = [
      undefined, null, 0, -0, 1, NaN, '', 'a', true, [], [1], [[1]], {}, { a: 1 }, { a: [1] }, new Date(1), new Thing(1), () => 1, Symbol.for('s'),
    ]
    const got: boolean[] = []
    const reference: boolean[] = []
    for (const a of table) for (const b of table) {
      got.push(sameContent(a, b))
      reference.push(crafterSame(a, b))
    }
    expect(got).toEqual(reference)
  })

  it('EQ1 random plain values, cycles, accessors and leaves included: the answer of Crafter', () => {
    const rng = new Rng(65)
    const leaves: unknown[] = [0, -0, 1, NaN, '', 'a', true, false, null, undefined, new Date(1), new Thing(1), Math.max]
    const make = (depth: number): any => {
      const k = rng.int(depth > 3 ? 1 : 6)
      if (k === 0) return rng.pick(leaves)
      if (k === 1) return Array.from({ length: rng.int(4) }, () => make(depth + 1))
      const o: any = k === 5 ? Object.create(null) : {}
      for (let i = 0, n = rng.int(4); i < n; i++) o[`k${rng.int(4)}`] = make(depth + 1)
      if (k === 3) Object.defineProperty(o, 'g', { get: () => 1, enumerable: true, configurable: true })
      if (k === 4) o.self = o
      return o
    }
    // a structural copy that keeps the leaves, with a change now and then
    const near = (v: any, seen: Map<any, any>): any => {
      if (rng.bool(0.04)) return make(3)
      if (v === null || typeof v !== 'object') return v
      if (seen.has(v)) return seen.get(v)
      if (Array.isArray(v)) {
        const a: any[] = []
        seen.set(v, a)
        for (const x of v) a.push(near(x, seen))
        return a
      }
      const proto = Object.getPrototypeOf(v)
      if (proto !== Object.prototype && proto !== null) return v
      const o: any = Object.create(proto)
      seen.set(v, o)
      for (const key of Object.keys(v)) {
        const d = Object.getOwnPropertyDescriptor(v, key)!
        if (d.get !== undefined) Object.defineProperty(o, key, d)
        else o[key] = near(d.value, seen)
      }
      return o
    }
    const got: boolean[] = []
    const reference: boolean[] = []
    for (let i = 0; i < 3000; i++) {
      const a = make(0)
      const b = rng.bool(0.1) ? make(0) : near(a, new Map())
      got.push(sameContent(a, b))
      reference.push(crafterSame(a, b))
    }
    expect(reference.filter(x => x).length).toBeGreaterThan(300)
    expect(reference.filter(x => !x).length).toBeGreaterThan(300)
    expect(got).toEqual(reference)
  })
})
