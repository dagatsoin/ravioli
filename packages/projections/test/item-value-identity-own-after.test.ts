/**
 * SR5, SR4: a nested object that is its own value, placed after a member whose value is another object, stays the given
 * object. The companion of `item-value-identity.test.ts`, whose own nested objects come before such a member or with
 * none. Identity is read on what a function receives: a row of unchanged content stays the held object (IN3).
 */
import { createEngine } from '../src/core'
import type { Engine } from '../src/core'
import { chain, keep, listOf, recSink } from './rig'

/** A source `/units` of one item, and every value the head of its one projection receives. */
function built(item: any): { e: Engine; seen: any[] } {
  const e = createEngine()
  const seen: any[] = []
  e.define('/units', chain([keep((u: any) => { seen.push(u); return true })], listOf()), recSink())
  e.load('/units', { $list: [{ $id: item.$id, value: item }] })
  expect(e.flush().faults).toEqual([])
  return { e, seen }
}

describe('an own nested object after a member whose value is another object (SR5, SR4)', () => {
  it('SR5 it is the given object, at the build and after that member is replaced', () => {
    const item = { $id: 'a', l: { $list: [] }, sub: { $id: 's', n: 1 } }
    const { e, seen } = built(item)
    expect(seen).toHaveLength(1)
    const [v] = seen
    expect(v).not.toBe(item)
    expect(v.sub).toBe(item.sub)

    e.feed({ patches: [{ op: 'replace', path: '/units/a/l', value: { $list: [] } }] })
    expect(e.flush().faults).toEqual([])
    expect(seen).toHaveLength(2)
    const w = seen[1]
    expect(w).not.toBe(v)
    expect(w.sub).toBe(item.sub)
  })

  it('SR5 it is the given object beside $nullable and $added', () => {
    const item = {
      $id: 'a', $nullable: ['none'], none: null,
      sub: { $id: 's', $nullable: ['k'], k: null, $added: [{ $key: 'z', value: { $id: 'z', n: 1 } }] },
      plain: { $id: 'p', n: 1 },
    }
    const { seen } = built(item)
    expect(seen).toHaveLength(1)
    expect(seen[0].plain).toBe(item.plain)
  })
})
