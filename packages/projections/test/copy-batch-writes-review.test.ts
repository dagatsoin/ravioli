/**
 * Three cases asked by the review of K3 (spec/VIEWS.md, SR4): an object of a given item that the deep freeze does not
 * reach is never written, an edit under it is not lost, and a node that arrives in two nested sources is edited once in
 * each. Beside `copy-batch-writes.test.ts`.
 */
import { add, bare, feed, listWire, move, on, remove, replace } from './bare'
import { chain, copyWire, countOf } from './rig'
import type { Engine } from '../src/core'

const COUNT = chain([], countOf)

const item = (e: Engine, id: string, path = '/units'): any =>
  (e.sourceWire(path) as any).$list.find((c: any) => c.$id === id)?.value
const wiresOf = (e: Engine, path = '/units'): unknown[] => (e.sourceWire(path) as any).$list.map((c: any) => c.value)

const deepFrozen = (v: any): boolean =>
  v === null || typeof v !== 'object' || (Object.isFrozen(v) && Object.values(v).every(deepFrozen))

describe('SR4: an object of a given item that the freeze does not reach', () => {
  it('SR4 IE2 a member that is not enumerable: a patch under it never writes the object of the caller, the source faults', () => {
    const { e, faults } = bare()
    on(e, '/units', COUNT)
    e.load('/units', listWire())
    const sub = { n: 1 }
    const given: any = { $id: 'a', score: 1 }
    Object.defineProperty(given, 'sub', { value: sub, enumerable: false })
    feed(e, add('/units/a', given), replace('/units/a/sub/n', 2))
    expect(sub.n).toBe(1)
    expect(given.sub).toBe(sub)
    expect(e.sourceState('/units')).toBe('unloaded')
    e.flush()
    expect(faults.map(f => [f.internal, f.kind])).toEqual([[true, 'route']])
  })

  it('SR4 FD3 an enumerable accessor: a patch under what it answers is applied', () => {
    const { e, faults } = bare()
    on(e, '/units', COUNT)
    e.load('/units', listWire())
    const given = { $id: 'a', get sub() { return { n: 1 } } }
    feed(e, add('/units/a', given), replace('/units/a/sub/n', 2))
    expect(e.sourceState('/units')).toBe('present')
    expect(item(e, 'a').sub.n).toBe(2)
    e.flush()
    expect(faults).toEqual([])
  })
})

describe('SR4: a node moved between two nested sources in one batch', () => {
  it('SR4 FD3 the outer and the inner source each take the patches under it once', () => {
    const { e, faults } = bare()
    on(e, '/units', COUNT)
    on(e, '/units/a/tags', COUNT)
    const t2 = { $id: 't2', n: 1, xs: listWire({ $id: 'x1' }, { $id: 'x2' }) }
    const outer = listWire({ $id: 'a', tags: listWire() }, { $id: 'b', tags: listWire(t2) })
    const inner = listWire()
    e.load('/units', outer)
    e.load('/units/a/tags', inner)
    const held = [outer, inner, ...wiresOf(e)]
    const was = held.map(copyWire)

    feed(e,
      replace('/units/b/tags/t2/n', 5),
      move('/units/b/tags/t2', '/units/a/tags/t2', null),
      remove('/units/a/tags/t2/xs/x1'),
      replace('/units/a/tags/t2/n', 6))

    expect([e.sourceState('/units'), e.sourceState('/units/a/tags')]).toEqual(['present', 'present'])
    const moved = listWire({ $id: 't2', n: 6, xs: listWire({ $id: 'x2' }) })
    expect(e.sourceWire('/units/a/tags')).toEqual(moved)
    expect(item(e, 'a').tags).toEqual(e.sourceWire('/units/a/tags'))
    expect(item(e, 'b').tags).toEqual(listWire())
    expect(wiresOf(e).every(deepFrozen)).toBe(true)
    expect(wiresOf(e, '/units/a/tags').every(deepFrozen)).toBe(true)
    held.forEach((o, i) => {
      expect(o).toEqual(was[i])
      expect(deepFrozen(o)).toBe(true)
    })
    e.flush()
    expect(faults).toEqual([])
  })
})
