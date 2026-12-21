/**
 * `sameContent` with accessors that return arrays or objects. Pins what the SPEC says (spec/API.md section 5 "Compared by
 * content" around lines 1362-1383, section 6 `sameContent` around lines 2909-2927): a plain object with an accessor on an own
 * key is a leaf, compared by identity, and the accessor is never called. An accessor on an ARRAY INDEX is a documented limit,
 * like a Proxy (arbiter decision, option B): an array is its length and its elements read by an ordinary read, its other own
 * keys are never read, and no test pins that limit. Not a duplicate of the pins 65.34 to 65.38 (same-content.test.ts, commit
 * 5a7c9bc), which cover accessors on plain objects returning numbers, a throwing getter on an object, and a setter-only
 * accessor.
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

  // An accessor on an array INDEX is a documented limit (arbiter, option B), as for a Proxy: no test pins its behaviour. Only
  // reflexivity is pinned, which holds whatever the array holds.
  it('spec 2911-2913: an array with an index accessor is equal to itself, as an element or a value', () => {
    const a: any[] = [1, 2]
    Object.defineProperty(a, 1, { get() { return boom() }, enumerable: true })
    expect(sameContent(a, a)).toBe(true)
    expect(sameContent({ k: a }, { k: a })).toBe(true)
    expect(sameContent([a], [a])).toBe(true)
  })
})
