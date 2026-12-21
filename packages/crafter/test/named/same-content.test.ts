/**
 * `sameContent(a, b)` (spec/API.md section 6, "Place of a node: `pathOf`, and the content equality `sameContent`"; choice 65, lot
 * P0): the equality of "Compared by content" (section 5), exported as one function and the one `computed(fn)` calls. Public
 * API only. Written before the code: the function is read through the namespace, so every test is red on its assertion
 * until it is exported.
 */
import { createContainer, list, model, num } from '../../src'
import * as api from '../../src'
import { boardRig, todo, Todo } from './fixtures'

const sameContent = (a: unknown, b: unknown): boolean =>
  (api as unknown as { sameContent: (a: unknown, b: unknown) => boolean }).sameContent(a, b)

class Thing { constructor(public v: number) {} }

const cyc = (): any => { const o: any = { n: 1 }; o.self = o; return o }
const withGetter = (read: () => number): any => ({ get x() { return read() } })

describe('choice 65: sameContent, exported', () => {
  it('65.21 it is a function of two arguments, exported by the public entry', () => {
    expect(typeof (api as any).sameContent).toBe('function')
    expect((api as any).sameContent.length).toBe(2)
  })

  it('65.22 the same reference is equal at once, and nothing is read: a getter that would throw is never called', () => {
    const o = withGetter(() => { throw new Error('read') })
    expect(sameContent(o, o)).toBe(true)
    const big: any[] = []
    for (let i = 0; i < 1000; i++) big.push({ i })
    expect(sameContent(big, big)).toBe(true)
  })

  it('65.23 arrays: same length, each element equal, in order', () => {
    expect(sameContent([1, 2, 3], [1, 2, 3])).toBe(true)
    expect(sameContent([], [])).toBe(true)
    expect(sameContent([1, 2, 3], [1, 2])).toBe(false)
    expect(sameContent([1, 2, 3], [1, 3, 2])).toBe(false)
    expect(sameContent([[1], [2]], [[1], [2]])).toBe(true)
    expect(sameContent([[1], [2]], [[1], [3]])).toBe(false)
    expect(sameContent([], {})).toBe(false)
  })

  it('65.24 plain objects: the same own enumerable string keys in the same order, each value equal', () => {
    expect(sameContent({ a: 1, b: { c: [1, 2] } }, { a: 1, b: { c: [1, 2] } })).toBe(true)
    expect(sameContent({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(false)
    expect(sameContent({ a: 1 }, { a: 1, b: undefined })).toBe(false)
    expect(sameContent({ a: 1 }, { a: 2 })).toBe(false)
    expect(sameContent(Object.create(null, { a: { value: 1, enumerable: true } }), { a: 1 })).toBe(true)
  })

  it('65.25 leaves by Object.is, with 0 and -0 the same value; NaN equals NaN', () => {
    expect(sameContent(1, 1)).toBe(true)
    expect(sameContent(1, 2)).toBe(false)
    expect(sameContent('a', 'a')).toBe(true)
    expect(sameContent(NaN, NaN)).toBe(true)
    expect(sameContent(0, -0)).toBe(true)
    expect(sameContent(-0, 0)).toBe(true)
    expect(sameContent([0], [-0])).toBe(true)
    expect(sameContent({ x: -0 }, { x: 0 })).toBe(true)
    expect(sameContent(null, null)).toBe(true)
    expect(sameContent(undefined, undefined)).toBe(true)
    expect(sameContent(null, undefined)).toBe(false)
    expect(sameContent(1, '1')).toBe(false)
    expect(sameContent(0, false)).toBe(false)
  })

  it('65.26 instances by identity: a Date, a Map, a Set, a class instance, a function', () => {
    expect(sameContent(new Date(5), new Date(5))).toBe(false)
    expect(sameContent(new Map([[1, 2]]), new Map([[1, 2]]))).toBe(false)
    expect(sameContent(new Set([1]), new Set([1]))).toBe(false)
    expect(sameContent(new Thing(1), new Thing(1))).toBe(false)
    expect(sameContent(() => 1, () => 1)).toBe(false)
    const d = new Date(5)
    const t = new Thing(1)
    const f = () => 1
    expect(sameContent([d, t, f], [d, t, f])).toBe(true)
    expect(sameContent({ d }, { d: new Date(5) })).toBe(false)
  })

  it('65.27 instances by identity: a model node, a list, a dead node (no error), the content of a node is never walked', () => {
    const { c, root } = boardRig()
    const a = root.todos.at(0)
    const b = root.todos.at(1)
    expect(sameContent(a, a)).toBe(true)
    expect(sameContent(a, b)).toBe(false)
    expect(sameContent([a, b], [a, b])).toBe(true)
    expect(sameContent([a, b], [b, a])).toBe(false)
    expect(sameContent(root.todos, root.todos)).toBe(true)
    expect(sameContent(root.todos, root.archive)).toBe(false)
    expect(sameContent({ n: a }, { n: a })).toBe(true)
    c.transaction(() => { root.todos.pop() })
    const dead = c.root.archive.at(0)
    c.transaction(() => { root.archive.pop() })
    expect(() => sameContent(dead, dead)).not.toThrow()
    expect(sameContent(dead, dead)).toBe(true)
    expect(sameContent(dead, a)).toBe(false)
    // two nodes with the same content are two nodes
    const twin = createContainer(Todo, { input: todo('t0') as any }).root
    expect(sameContent(twin, a)).toBe(false)
  })

  it('65.28 an accessor makes the object a leaf: compared by identity, and the accessor is never called', () => {
    let reads = 0
    const mk = () => withGetter(() => { reads++; return 1 })
    expect(sameContent(mk(), mk())).toBe(false)
    expect(sameContent([mk()], [mk()])).toBe(false)
    expect(sameContent({ inner: mk() }, { inner: mk() })).toBe(false)
    const shared = mk()
    expect(sameContent({ inner: shared }, { inner: shared })).toBe(true)
    expect(reads).toBe(0)
  })

  it('65.29 a cycle does not overflow the stack: a revisit counts as different; a value is equal to itself', () => {
    expect(() => sameContent(cyc(), cyc())).not.toThrow()
    expect(sameContent(cyc(), cyc())).toBe(false)
    const one = cyc()
    expect(sameContent(one, one)).toBe(true)
    expect(sameContent([one], [one])).toBe(true)
    const a: any = { n: 1, kids: [] }
    a.kids.push(a)
    const b: any = { n: 1, kids: [] }
    b.kids.push(b)
    expect(() => sameContent(a, b)).not.toThrow()
    expect(sameContent(a, b)).toBe(false)
  })

  it('65.30 it runs no user code: a Symbol.toPrimitive, a toJSON and a valueOf are not called', () => {
    let calls = 0
    const mk = () => ({ n: 1, toJSON() { calls++; return 1 }, valueOf() { calls++; return 1 }, [Symbol.toPrimitive]() { calls++; return 1 } })
    expect(sameContent(mk(), mk())).toBe(false) // functions are leaves compared by identity: two literals differ
    expect(calls).toBe(0)
  })

  it('65.31 it never throws on a value, and takes the same answer whatever the order of the arguments', () => {
    const table: unknown[] = [
      undefined, null, 0, -0, 1, NaN, '', 'a', true, [], [1], [[1]], {}, { a: 1 }, { a: [1] }, new Date(1), new Thing(1), () => 1, Symbol.for('s'),
    ]
    for (const a of table) for (const b of table) {
      expect(sameContent(a, b)).toBe(sameContent(b, a))
      if (a === a) expect(sameContent(a, a)).toBe(true)
    }
    expect(sameContent(NaN, NaN)).toBe(true)
  })
})

describe('choice 65: sameContent is the equality of computeds', () => {
  const Row = model('Row', { n: num })
  const Doc = model('Doc', { tick: num, rows: list(Row) })

  it('65.32 the same cases through computed(fn): a computed that returns b after a wakes its reader exactly when sameContent(a, b) is false', () => {
    const shared = { k: 1 }
    const f = () => 1
    const cases: [unknown, unknown][] = [
      [[1, 2], [1, 2]], [[1, 2], [2, 1]], [{ a: 1, b: 2 }, { b: 2, a: 1 }], [{ a: 1 }, { a: 1 }], [{ a: 0 }, { a: -0 }],
      [NaN, NaN], [{ s: shared }, { s: shared }], [{ d: new Date(1) }, { d: new Date(1) }], [{ f }, { f }], [[cyc()], [cyc()]],
      [{ a: [{ b: 1 }] }, { a: [{ b: 2 }] }], [[], []], [[], {}], [{ x: 1 }, { x: 1, y: 2 }], [1, '1'], [0, -0],
    ]
    for (const [a, b] of cases) {
      const c: any = createContainer(Doc, { input: { tick: 0, rows: [] } as any })
      let wakes = 0
      const cmp = c.computed(() => (c.root.tick === 0 ? a : b), { compare: 'content' })
      c.autorun(() => { wakes++; cmp.get() })
      c.transaction(() => { c.root.tick = 1 })
      expect({ pair: [a, b], woke: wakes === 2 }).toEqual({ pair: [a, b], woke: !sameContent(a, b) })
    }
  })

  it('65.33 a content computed that returns the same content keeps the previous object: the answer a caller sees is the one sameContent gives', () => {
    const c: any = createContainer(Doc, { input: { tick: 0, rows: [{ n: 1 }, { n: 2 }] } as any })
    const cmp = c.computed(() => { c.root.tick; return c.root.rows.toArray().map((r: any) => ({ n: r.n })) })
    const first = cmp.get()
    c.transaction(() => { c.root.tick = 1 })
    const second = cmp.get()
    expect(second).toBe(first)
    expect(sameContent(first, [{ n: 1 }, { n: 2 }])).toBe(true)
  })
})

/**
 * Pins before the one-pass rewrite of the object comparison (perf fix: accessors checked while the values are compared).
 * "Spec" = API.md section 6, "Place of a node: `pathOf`, and the content equality `sameContent`" (and section 5, "Compared by
 * content"). "Pin" = the spec is silent, today's behaviour is written down.
 */
describe('choice 65: sameContent with accessors and odd objects (pins)', () => {
  const boom = (): never => { throw new Error('getter called') }

  it('65.34 spec: an accessor on an own key makes the object a leaf, never called: getter on one side only', () => {
    let reads = 0
    const g = { get x() { reads++; return 1 } }
    expect(sameContent(g, { x: 1 })).toBe(false)
    expect(sameContent({ x: 1 }, g)).toBe(false)
    expect(sameContent({ a: 1, x: 1 }, { a: 1, get x() { reads++; return 1 } })).toBe(false)
    expect(reads).toBe(0)
  })

  it('65.35 spec: a getter on both sides is a leaf, even when both return the same value; the same object is still equal', () => {
    let reads = 0
    const mk = () => ({ a: 1, get x() { reads++; return 1 } })
    expect(sameContent(mk(), mk())).toBe(false)
    const m = mk()
    expect(sameContent(m, m)).toBe(true)
    expect(sameContent({ k: m }, { k: m })).toBe(true)
    expect(reads).toBe(0)
  })

  it('65.36 spec: a getter that throws is never called, whatever the position of the accessor or of a difference', () => {
    const mk = (a: number) => ({ a, get t(): number { return boom() }, z: 1 })
    expect(() => sameContent(mk(1), mk(1))).not.toThrow()
    expect(sameContent(mk(1), mk(1))).toBe(false)
    expect(sameContent(mk(1), mk(2))).toBe(false)
    const mkLast = (z: number) => ({ z, get t(): number { return boom() } })
    expect(sameContent(mkLast(1), mkLast(2))).toBe(false)
    expect(sameContent(mkLast(1), mkLast(1))).toBe(false)
    expect(sameContent([mk(1)], [mk(1)])).toBe(false)
    expect(sameContent({ deep: { deeper: mk(1) } }, { deep: { deeper: mk(1) } })).toBe(false)
  })

  it('65.37 spec: a setter-only accessor is an accessor too (a leaf)', () => {
    const mk = () => ({ set x(_v: number) {} })
    expect(sameContent(mk(), mk())).toBe(false)
    const m = mk()
    expect(sameContent(m, m)).toBe(true)
  })

  it('65.38 spec: an accessor object differs from a plain one at any depth, and a plain sibling does not rescue it', () => {
    const acc = () => ({ get x() { return 1 } })
    expect(sameContent({ p: { n: 1 }, q: acc() }, { p: { n: 1 }, q: acc() })).toBe(false)
    expect(sameContent([{ n: 1 }, acc()], [{ n: 1 }, acc()])).toBe(false)
    const s = acc()
    expect(sameContent([{ n: 1 }, s], [{ n: 1 }, s])).toBe(true)
  })

  it('65.39 pin (spec silent on non-enumerable keys beyond "own enumerable string keys"): a non-enumerable own property is not part of the content, accessor or not', () => {
    const hide = (v: number) => Object.defineProperty({ a: 1 }, 'h', { value: v, enumerable: false })
    expect(sameContent(hide(1), hide(2))).toBe(true)
    expect(sameContent(hide(1), { a: 1 })).toBe(true)
    let reads = 0
    const hiddenGetter = () => Object.defineProperty({ a: 1 }, 'g', { get() { reads++; return 1 }, enumerable: false })
    expect(sameContent(hiddenGetter(), hiddenGetter())).toBe(true)
    expect(sameContent(hiddenGetter(), { a: 1 })).toBe(true)
    expect(reads).toBe(0)
    expect(sameContent(hide(1), { a: 2 })).toBe(false)
  })

  it('65.40 pin (spec: "string keys" only): symbol keys are not compared, accessor or not, and never read', () => {
    const s = Symbol('s')
    expect(sameContent({ a: 1, [s]: 1 }, { a: 1, [s]: 2 })).toBe(true)
    expect(sameContent({ a: 1, [s]: 1 }, { a: 1 })).toBe(true)
    let reads = 0
    const g = () => ({ a: 1, get [s]() { reads++; return 1 } })
    expect(sameContent(g(), g())).toBe(true)
    expect(reads).toBe(0)
    expect(sameContent({ a: 1, [s]: 1 }, { a: 2, [s]: 1 })).toBe(false)
  })

  it('65.41 spec (plain object = prototype Object.prototype or null, 65.24): prototype-less objects are walked, with and without an accessor', () => {
    const nul = (o: Record<string, unknown>) => Object.assign(Object.create(null), o)
    expect(sameContent(nul({ a: 1, b: [1] }), nul({ a: 1, b: [1] }))).toBe(true)
    expect(sameContent(nul({ a: 1 }), nul({ a: 2 }))).toBe(false)
    expect(sameContent(nul({ a: 1 }), { a: 1 })).toBe(true)
    expect(sameContent({ a: 1 }, nul({ a: 1 }))).toBe(true)
    expect(sameContent(nul({}), {})).toBe(true)
    const g = () => Object.create(null, { x: { get: () => 1, enumerable: true } })
    expect(sameContent(g(), g())).toBe(false)
    expect(sameContent(g(), { x: 1 })).toBe(false)
    expect(sameContent({ x: 1 }, g())).toBe(false)
  })

  it('65.42 pin (spec silent on holes): an array hole reads as undefined, so a hole equals an explicit undefined, and holes on both sides are equal', () => {
    // eslint-disable-next-line no-sparse-arrays
    const holey = (): any[] => [1, , 3]
    expect(sameContent(holey(), holey())).toBe(true)
    expect(sameContent(holey(), [1, undefined, 3])).toBe(true)
    expect(sameContent([1, undefined, 3], holey())).toBe(true)
    expect(sameContent(holey(), [1, 2, 3])).toBe(false)
    expect(sameContent(new Array(3), new Array(3))).toBe(true)
    expect(sameContent(new Array(3), new Array(2))).toBe(false)
    expect(sameContent(new Array(2), [undefined, undefined])).toBe(true)
  })

  it('65.43 spec (API.md "Compared by content", ~1362-1383 amended: an array is its length and its elements, its other own keys are never read): extra own properties on an array are ignored', () => {
    const a: any = [1, 2]
    a.extra = 1
    expect(sameContent(a, [1, 2])).toBe(true)
    const b: any = [1, 2]
    Object.defineProperty(b, 'extra', { get() { throw new Error('extra read') }, enumerable: true })
    expect(() => sameContent(b, [1, 2])).not.toThrow()
    expect(sameContent(b, [1, 2])).toBe(true)
  })

  it('65.44 spec: 0 and -0 are the same value, NaN equals NaN, also beside accessors and as sole content', () => {
    expect(sameContent({ x: -0, y: NaN }, { x: 0, y: NaN })).toBe(true)
    expect(sameContent({ x: 0 }, { x: -0 })).toBe(true)
    expect(sameContent([[-0], NaN], [[0], NaN])).toBe(true)
    expect(sameContent({ x: NaN }, { x: 0 })).toBe(false)
    expect(sameContent({ x: -0, get y() { return 1 } }, { x: 0, get y() { return 1 } })).toBe(false)
  })

  it('65.45 spec: model instances by identity as values of an object next to plain content and an accessor', () => {
    const { root } = boardRig()
    const a = root.todos.at(0)
    const b = root.todos.at(1)
    expect(sameContent({ n: a, k: 1 }, { n: a, k: 1 })).toBe(true)
    expect(sameContent({ n: a, k: 1 }, { n: b, k: 1 })).toBe(false)
    expect(sameContent({ n: a, get g() { return 1 } }, { n: a, get g() { return 1 } })).toBe(false)
    expect(sameContent({ n: a, k: 1 }, { n: a, k: 2 })).toBe(false)
  })

  it('65.46 spec: a cycle through a plain object or array does not overflow, and a getter on the cycle changes nothing', () => {
    expect(sameContent(cyc(), cyc())).toBe(false)
    const withGet = (): any => { const o: any = { n: 1, get g() { return 1 } }; o.self = o; return o }
    expect(() => sameContent(withGet(), withGet())).not.toThrow()
    expect(sameContent(withGet(), withGet())).toBe(false)
    const one = withGet()
    expect(sameContent(one, one)).toBe(true)
    // a cycle deeper than the depth from which the path is remembered
    const deep = (): any => { let h: any = { end: true }; const root = h; for (let i = 0; i < 100; i++) { h.next = { i }; h = h.next }; h.back = root; return root }
    expect(() => sameContent(deep(), deep())).not.toThrow()
    expect(sameContent(deep(), deep())).toBe(false)
  })

  it('65.47 spec: the answer is symmetric for objects without accessor, whatever the pair', () => {
    const s = Symbol('s')
    const table: any[] = [
      { a: 1 }, { a: 1, [s]: 1 }, { a: -0 }, { a: 0 }, { a: NaN }, { a: [1, , 3] }, { a: [1, undefined, 3] },
      Object.create(null, { a: { value: 1, enumerable: true } }), Object.defineProperty({ a: 1 }, 'h', { value: 1 }), { b: 1, a: 1 }, [], {},
    ]
    for (const a of table) for (const b of table) expect(sameContent(a, b)).toBe(sameContent(b, a))
  })

  it('65.48 spec: through computed(fn), accessor objects wake their reader exactly when sameContent says they differ', () => {
    const Doc = model('DocAcc', { tick: num })
    const shared = { get x() { return 1 } }
    const cases: [unknown, unknown][] = [
      [{ get x() { return 1 } }, { get x() { return 1 } }], [shared, shared], [{ a: 1, get x() { return 1 } }, { a: 1, x: 1 }],
      [{ h: Object.defineProperty({}, 'n', { value: 1, enumerable: false }) }, { h: {} }], [[1, , 3], [1, undefined, 3]],
    ]
    for (const [a, b] of cases) {
      const c: any = createContainer(Doc, { input: { tick: 0 } as any })
      let wakes = 0
      const cmp = c.computed(() => (c.root.tick === 0 ? a : b), { compare: 'content' })
      c.autorun(() => { wakes++; cmp.get() })
      c.transaction(() => { c.root.tick = 1 })
      expect({ pair: [a, b], woke: wakes === 2 }).toEqual({ pair: [a, b], woke: !sameContent(a, b) })
    }
  })
})
