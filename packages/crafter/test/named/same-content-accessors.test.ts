/**
 * `sameContent` with accessors that return arrays or objects, and accessors on an array's own keys. Pins what the SPEC says
 * (spec/API.md section 5 "Compared by content", line 1371: "a plain object or array that has an accessor (a getter or a
 * setter) on an own key is a leaf, compared by identity, and the accessor is never called"; section 6 line 2909: "a plain
 * object or array with an accessor on an own key is a leaf, and the accessor is never called"; line 2914: "It runs no user
 * code"). Not a duplicate of the pins 65.34 to 65.38 (same-content.test.ts, commit 5a7c9bc), which cover accessors on plain
 * objects returning numbers, a throwing getter on an object, and a setter-only accessor.
 */
import { sameContent } from '../../src'

const boom = (): never => { throw new Error('getter called') }

describe('sameContent: accessors returning arrays or objects (spec/API.md 1371, 2909, 2914)', () => {
  it('spec 2909: an object whose own getter returns an array is a leaf: equal content behind it does not make it equal, never called', () => {
    let reads = 0
    const mk = () => ({ get xs() { reads++; return [1, 2, 3] } })
    expect(sameContent(mk(), mk())).toBe(false)
    expect(reads).toBe(0)
  })

  it('spec 2909: an object whose own getter returns an array is a leaf: different content is different too, never called', () => {
    let reads = 0
    const a = { get xs() { reads++; return [1, 2, 3] } }
    const b = { get xs() { reads++; return [4, 5, 6] } }
    expect(sameContent(a, b)).toBe(false)
    expect(sameContent(a, { xs: [1, 2, 3] })).toBe(false)
    expect(sameContent({ xs: [1, 2, 3] }, a)).toBe(false)
    expect(reads).toBe(0)
  })

  it('spec 2911-2913: the same object holding an array accessor is equal to itself (reflexive), also as an element or a value', () => {
    let reads = 0
    const o = { get xs() { reads++; return [1, 2, 3] } }
    expect(sameContent(o, o)).toBe(true)
    expect(sameContent([o], [o])).toBe(true)
    expect(sameContent({ k: o }, { k: o })).toBe(true)
    expect(reads).toBe(0)
  })

  it('spec 2909: a getter returning the same array reference on both sides is still an accessor: a leaf, never called', () => {
    let reads = 0
    const shared = [1, 2, 3]
    const a = { get xs() { reads++; return shared } }
    const b = { get xs() { reads++; return shared } }
    expect(sameContent(a, b)).toBe(false)
    expect(reads).toBe(0)
  })

  it('spec 2909: an object whose own getter returns a nested object is a leaf, never called', () => {
    let reads = 0
    const mk = () => ({ get inner() { reads++; return { n: 1, deep: { m: 2 } } } })
    expect(sameContent(mk(), mk())).toBe(false)
    expect(sameContent(mk(), { inner: { n: 1, deep: { m: 2 } } })).toBe(false)
    expect(sameContent({ outer: { a: 1 }, k: mk() }, { outer: { a: 1 }, k: mk() })).toBe(false)
    expect(reads).toBe(0)
  })

  it('spec 2914: a getter returning an array or an object that throws is never called, equal or different elsewhere', () => {
    const mkArr = (a: number) => ({ a, get xs(): number[] { return boom() } })
    const mkObj = (a: number) => ({ a, get inner(): object { return boom() } })
    expect(() => sameContent(mkArr(1), mkArr(1))).not.toThrow()
    expect(sameContent(mkArr(1), mkArr(1))).toBe(false)
    expect(sameContent(mkArr(1), mkArr(2))).toBe(false)
    expect(() => sameContent(mkObj(1), mkObj(1))).not.toThrow()
    expect(sameContent(mkObj(1), mkObj(1))).toBe(false)
    expect(sameContent([mkArr(1)], [mkArr(1)])).toBe(false)
    expect(sameContent({ deep: { deeper: mkObj(1) } }, { deep: { deeper: mkObj(1) } })).toBe(false)
  })

  // An ARRAY with an accessor on an own key (an index): the spec says "plain object or array", so the array is a leaf and the
  // accessor is never called. The code (observe.ts sameIn, `same(a[i], b[i])`) reads the elements through [[Get]].
  it('spec 1371: an array with a getter on an index is a leaf, compared by identity, the getter never called', () => {
    let reads = 0
    const mk = () => { const a: any[] = [1, 2]; Object.defineProperty(a, 1, { get() { reads++; return 2 }, enumerable: true }); return a }
    expect(sameContent(mk(), mk())).toBe(false)
    expect(sameContent(mk(), [1, 2])).toBe(false)
    expect(sameContent([1, 2], mk())).toBe(false)
    expect(reads).toBe(0)
  })

  it('spec 1371, 2914: an array with a getter that throws on an index: sameContent does not throw and answers false', () => {
    const mk = () => { const a: any[] = [1, 2]; Object.defineProperty(a, 0, { get() { return boom() }, enumerable: true }); return a }
    expect(() => sameContent(mk(), mk())).not.toThrow()
    expect(sameContent(mk(), mk())).toBe(false)
    expect(() => sameContent([1, 2], mk())).not.toThrow()
    expect(sameContent([1, 2], mk())).toBe(false)
  })

  it('spec 2911-2913: an array with an index accessor is equal to itself, as an element or a value', () => {
    const a: any[] = [1, 2]
    Object.defineProperty(a, 1, { get() { return boom() }, enumerable: true })
    expect(sameContent(a, a)).toBe(true)
    expect(sameContent({ k: a }, { k: a })).toBe(true)
    expect(sameContent([a], [a])).toBe(true)
  })

  it('spec 1371: an array holding an accessor array inside a plain object is a leaf at any depth', () => {
    let reads = 0
    const mk = () => { const a: any[] = [1]; Object.defineProperty(a, 0, { get() { reads++; return 1 }, enumerable: true }); return { list: a } }
    expect(sameContent(mk(), mk())).toBe(false)
    expect(reads).toBe(0)
  })
})
