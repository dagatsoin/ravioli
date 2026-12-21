/**
 * Defects found by the Opus review R0 of the core, written against the public API only (spec/API.md section 5
 * "Computed", choice 34, and section 2: only the `$` prefix is reserved in field names).
 * Red until the core is fixed. The third defect of the review (key and position channels kept alive by an abandoned
 * computed) is not observable through the public API and has no test here.
 */
import { createContainer, model, str, num, list } from '../../src'
import { copyOf, replicaOf, expectCode } from './fixtures'

const Box = model('Box', { name: str })

describe('computed: a computed that catches the error of another', () => {
  function rig() {
    const c: any = createContainer(Box, { input: { name: 'bad' } as any })
    const root = c.root
    const B = c.computed(() => {
      if (root.name === 'bad') throw new Error('boom')
      return `ok:${root.name}`
    })
    let runsA = 0
    const A = c.computed(() => {
      runsA++
      try {
        return B.get()
      } catch {
        return 'n/a'
      }
    })
    return { c, root, A, B, runsA: () => runsA }
  }

  it('returns n/a at every read, the first and the following ones, without throwing', () => {
    const { A } = rig()
    expect(A.get()).toBe('n/a')
    expect(() => A.get()).not.toThrow()
    expect(A.get()).toBe('n/a')
    expect(A.get()).toBe('n/a')
  })

  it('returns the right value once B is repaired, and n/a again when B breaks again', () => {
    const { c, root, A } = rig()
    expect(A.get()).toBe('n/a')
    expect(A.get()).toBe('n/a')
    c.transaction(() => { root.name = 'fine' })
    expect(A.get()).toBe('ok:fine')
    expect(A.get()).toBe('ok:fine')
    c.transaction(() => { root.name = 'bad' })
    expect(A.get()).toBe('n/a')
    expect(A.get()).toBe('n/a')
    c.transaction(() => { root.name = 'again' })
    expect(A.get()).toBe('ok:again')
  })

  it('an autorun reading A sees n/a, does not report an error, and sees the repair', () => {
    const { c, root, A } = rig()
    const errors: unknown[] = []
    const c2: any = c
    const seen: string[] = []
    const stop = c2.autorun(() => { seen.push(A.get()) }, { onError: (e: unknown) => errors.push(e) })
    c.transaction(() => { root.name = 'bad2' })
    c.transaction(() => { root.name = 'good' })
    expect(errors).toEqual([])
    expect(seen[0]).toBe('n/a')
    expect(seen[seen.length - 1]).toBe('ok:good')
    if (typeof stop === 'function') stop()
  })
})

describe('field names that Object.prototype also has', () => {
  const Odd = model('Odd', {
    toString: str,
    valueOf: num,
    hasOwnProperty: str,
    constructor: str,
    items: list(str),
  })
  const input = () => ({ toString: 'a', valueOf: 1, hasOwnProperty: 'h', constructor: 'c', items: ['x'] }) as any

  function rig() {
    const c: any = createContainer(Odd, { input: input(), origin: 'p' })
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    return { c, root: c.root, batches }
  }

  it('creation and reads work as for an ordinary field', () => {
    const { root } = rig()
    expect(root.toString).toBe('a')
    expect(root.valueOf).toBe(1)
    expect(root.hasOwnProperty).toBe('h')
    expect(root.constructor).toBe('c')
    expect(root.items.toArray()).toEqual(['x'])
  })

  it('writes inside a step work and are visible, and a refused step rolls them back', () => {
    const { c, root } = rig()
    c.transaction(() => {
      root.toString = 'b'
      root.valueOf = 2
      root.hasOwnProperty = 'i'
      root.constructor = 'd'
    })
    expect(root.toString).toBe('b')
    expect(root.valueOf).toBe(2)
    expect(root.hasOwnProperty).toBe('i')
    expect(root.constructor).toBe('d')
    expect(() => c.transaction(() => {
      root.toString = 'zzz'
      root.valueOf = 99
      root.hasOwnProperty = 'zzz'
      root.constructor = 'zzz'
      throw new Error('refuse')
    })).toThrow('refuse')
    expect(root.toString).toBe('b')
    expect(root.valueOf).toBe(2)
    expect(root.hasOwnProperty).toBe('i')
    expect(root.constructor).toBe('d')
  })

  it('a wrong type written to such a field is refused like for any field', () => {
    const { c, root } = rig()
    expectCode(() => c.transaction(() => { root.valueOf = 'not a number' }), 'INVALID_VALUE')
    expect(root.valueOf).toBe(1)
  })

  it('the snapshot carries the fields', () => {
    const { c } = rig()
    const s = c.getSnapshot()
    expect(Object.prototype.hasOwnProperty.call(s, 'toString')).toBe(true)
    expect(s.toString).toBe('a')
    expect(s.valueOf).toBe(1)
    expect(s.hasOwnProperty).toBe('h')
    expect(s.constructor).toBe('c')
    expect(s.items).toEqual(['x'])
  })

  it('a batch replays on a replica and the replica equals the source', () => {
    const { c, root, batches } = rig()
    const replica: any = replicaOf(Odd, c)
    c.transaction(() => {
      root.toString = 'b'
      root.valueOf = 5
      root.hasOwnProperty = 'i'
      root.constructor = 'd'
      root.items.push('y')
    })
    expect(batches).toHaveLength(1)
    replica.applyBatch(copyOf(batches[0]))
    expect(replica.getSnapshot()).toEqual(c.getSnapshot())
    expect(replica.root.valueOf).toBe(5)
    expect(replica.root.constructor).toBe('d')
  })
})
