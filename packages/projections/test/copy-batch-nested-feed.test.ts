/**
 * A given object whose accessor feeds another engine while the first edits (spec/VIEWS.md, SR4): the two copies are
 * each right and frozen. Beside `copy-batch-writes.test.ts`.
 */
import { createEngine } from '../src/core'
import type { Engine, Sink } from '../src/core'
import { feed, listWire, replace } from './bare'
import { chain, countOf } from './rig'

const COUNT = chain([], countOf)
const nothing: Sink = { assign: () => undefined, patch: () => undefined }

function sources(wires: Record<string, unknown>): Engine {
  const e = createEngine()
  for (const path of Object.keys(wires)) {
    e.define(path, COUNT, nothing)
    e.load(path, wires[path])
  }
  return e
}
const item = (e: Engine, id: string, path = '/units'): any =>
  (e.sourceWire(path) as any).$list.find((c: any) => c.$id === id)?.value

const deepFrozen = (v: any): boolean =>
  v === null || typeof v !== 'object' || (Object.isFrozen(v) && Object.values(v).every(deepFrozen))

describe('SR4: a feed of another engine in the middle of an edit', () => {
  it('SR4 a second engine fed in the middle of an edit of the first: both copies right and frozen', () => {
    const inner = sources({ '/xs': listWire({ $id: 'x', n: 0 }) })
    let calls = 0
    const fixed = { $id: 't1', n: 1 }
    const cell = {
      $id: 't1',
      get value() {
        calls++
        feed(inner, replace('/xs/x/n', calls))
        return fixed
      },
    }
    const outer = sources({ '/units': listWire({ $id: 'a', score: 1, tags: { $list: [cell] } }) })
    const atLoad = calls

    feed(outer, replace('/units/a/score', 2), replace('/units/a/tags/t1', { $id: 't1', n: 9 }))

    // the accessor did run during the batch
    expect(calls).toBeGreaterThan(atLoad)
    expect(outer.sourceState('/units')).toBe('present')
    expect(item(outer, 'a')).toEqual({ $id: 'a', score: 2, tags: listWire({ $id: 't1', n: 9 }) })
    expect(deepFrozen(item(outer, 'a'))).toBe(true)
    expect(inner.sourceState('/xs')).toBe('present')
    expect(item(inner, 'x', '/xs')).toEqual({ $id: 'x', n: calls })
    expect(deepFrozen(item(inner, 'x', '/xs'))).toBe(true)
  })
})
