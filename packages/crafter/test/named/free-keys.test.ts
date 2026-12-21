/**
 * Keys come and go in a free container (spec/API.md section 5, rules RC15 to RC17, RC19, RC27, RC13; choice 68, lot C68b;
 * tests 37 to 42 of its list, in its order). Each case runs at the root, in a nested object and in a row of a list: the
 * object under test is `at(place, root)`, and a second object (`other`) sits beside it in the same entry. Public API only,
 * through `any` (c68-rig.ts). Red today: `createFreeContainer` is not exported.
 *
 * Tags: [Q n] rests on the provisional answer to question n of Daniel (choice 68); [SPEC-SILENT] the contract does not say.
 */
import { getSnapshot, idOf, isAlive, keys } from '../../src'
import { copyOf, expectCode, makeFree, watch } from './c68-rig'

type Place = 'root' | 'nested' | 'row'
const PLACES: Place[] = ['root', 'nested', 'row']

/** The whole entry that holds `obj` at the place, and `other` beside it. */
const wrap = (p: Place, obj: any, other: any = {}): any =>
  p === 'root' ? { ...obj, x: other } : p === 'nested' ? { o: obj, x: other } : { rows: [obj, other] }
/** The object under test, and the other one. */
const at = (p: Place, root: any): any => (p === 'root' ? root : p === 'nested' ? root.o : root.rows.at(0))
const otherAt = (p: Place, root: any): any => (p === 'row' ? root.rows.at(1) : root.x)

/** The keys of the entry that belong to the container's own frame, not to the object under test. */
const frameKeys = (p: Place): string[] => (p === 'root' ? ['x'] : [])

function start(p: Place, obj: any, other: any = {}, options: any = {}): { owner: any; c: any; root: any } {
  const owner = makeFree({ origin: 'o', input: wrap(p, obj, other), ...options })
  return { owner, c: owner.container, root: owner.container.root }
}

describe.each(PLACES)('free keys, at the %s', place => {
  // 37
  it('37. a key appears, disappears and comes back: it reads undefined while absent; its reader runs at each of the three, a reader of another key at none; the same key appearing on another object wakes nobody (RC15)', () => {
    const { owner, c, root } = start(place, { a: 1 })
    const seen: any[] = []
    const onK = watch(c, () => { seen.push(at(place, root).k) })
    const onA = watch(c, () => { void at(place, root).a })
    expect(seen).toEqual([undefined])
    expect(at(place, root).k).toBeUndefined()

    owner.reconcile(wrap(place, { a: 1, k: 'v' }))
    expect(at(place, root).k).toBe('v')
    expect(onK.runs).toBe(2)
    owner.reconcile(wrap(place, { a: 1 }))
    expect(at(place, root).k).toBeUndefined()
    expect(onK.runs).toBe(3)
    owner.reconcile(wrap(place, { a: 1, k: 'w' }))
    expect(at(place, root).k).toBe('w')
    expect(onK.runs).toBe(4)
    expect(seen).toEqual([undefined, 'v', undefined, 'w'])
    expect(onA.runs).toBe(1)

    // the same key on another object
    const n = c.batchId
    owner.reconcile(wrap(place, { a: 1, k: 'w' }, { k: 1 }))
    expect(c.batchId).toBe(n + 1)
    expect(otherAt(place, root).k).toBe(1)
    expect(onK.runs).toBe(4)
    expect(onA.runs).toBe(1)
  })

  // 38
  it('38. keys(obj): the keys kept stay where they are and the new ones go to the end; its reader runs when a key appears or disappears, not at a value; the same keys in another order are no change and no batch (RC15) [Q 6]', () => {
    const { owner, c, root } = start(place, { a: 1, b: 2, c: 3 }, {}, { alwaysEmit: true })
    const own = (): string[] => keys(at(place, root)).filter((k: string) => !frameKeys(place).includes(k))
    expect(own()).toEqual(['a', 'b', 'c'])
    const onKeys = watch(c, () => { void keys(at(place, root)) })
    const onValue = watch(c, () => { void at(place, root).a })

    owner.reconcile(wrap(place, { a: 9, b: 2, c: 3 })) // a value only
    expect(onKeys.runs).toBe(1)
    expect(onValue.runs).toBe(2)
    expect(own()).toEqual(['a', 'b', 'c'])

    owner.reconcile(wrap(place, { c: 3, d: 4, a: 9, e: 5 })) // b leaves, d and e arrive
    expect(own()).toEqual(['a', 'c', 'd', 'e'])
    expect(onKeys.runs).toBe(2)
    expect(Object.keys(getSnapshot(at(place, root))).filter(k => !frameKeys(place).includes(k))).toEqual(['a', 'c', 'd', 'e'])

    // the same keys given in another order: no change, no batch, nobody woken
    const n = c.batchId
    const last = c.lastBatch
    owner.reconcile(wrap(place, { e: 5, a: 9, d: 4, c: 3 }))
    expect(c.batchId).toBe(n)
    expect(c.lastBatch).toBe(last)
    expect(onKeys.runs).toBe(2)
    expect(own()).toEqual(['a', 'c', 'd', 'e'])
    // the order did not change in the snapshot either
    expect(Object.keys(getSnapshot(at(place, root))).filter(k => !frameKeys(place).includes(k))).toEqual(['a', 'c', 'd', 'e'])
  })

  // 39
  it('39. null at any key: after a string, after an object, after a list, and back to each; keys(obj) lists a null key and the snapshot holds it; a key given as undefined is absent (RC16) [Q 3]', () => {
    for (const value of ['s', { z: 1 }, [1, 2]]) {
      const { owner, c, root } = start(place, { a: 1, k: value })
      const onK = watch(c, () => { void at(place, root).k })
      const mine = (): any => getSnapshot(at(place, root))
      owner.reconcile(wrap(place, { a: 1, k: null }))
      expect(at(place, root).k).toBeNull()
      expect(keys(at(place, root))).toContain('k')
      expect(mine().k).toBeNull()
      expect('k' in mine()).toBe(true)
      expect(onK.runs).toBe(2)
      // and back to the same kind of value
      owner.reconcile(wrap(place, { a: 1, k: value }))
      expect(mine().k).toEqual(value)
      expect(onK.runs).toBe(3)
      // null again, and then another kind than the first
      owner.reconcile(wrap(place, { a: 1, k: null }))
      owner.reconcile(wrap(place, { a: 1, k: 5 }))
      expect(at(place, root).k).toBe(5)
      // null is a key: given as undefined it is absent
      owner.reconcile(wrap(place, { a: 1, k: undefined }))
      expect(at(place, root).k).toBeUndefined()
      expect(keys(at(place, root))).not.toContain('k')
      expect('k' in mine()).toBe(false)
      // null where nothing was
      owner.reconcile(wrap(place, { a: 1, k: null }))
      expect(keys(at(place, root))).toContain('k')
      expect(at(place, root).k).toBeNull()
    }
  })

  // 40
  it('40. a kind changes: a number then a string, a leaf then an object, an object then a list, a list of numbers then of strings, then of objects, a list emptied then given another kind: what stood there is dead after the commit, the key holds the new value at the same rank, its reader ran once each time and a reader of keys(obj) never (RC17, RC27) [Q 3]', () => {
    // every step is a change of kind (an emptied list that keeps its kind is the next case)
    const sequence: any[] = [1, 'two', { x: 1 }, [1, 2], ['a'], [{ y: 1 }], 5, new Map([['m', 1]]), new Set(['s']), 'end']
    const { owner, c, root } = start(place, { a: 1, k: sequence[0], z: 1 })
    const own = (): string[] => keys(at(place, root)).filter((k: string) => !frameKeys(place).includes(k))
    const onK = watch(c, () => { void at(place, root).k })
    const onKeys = watch(c, () => { void keys(at(place, root)) })
    expect(own()).toEqual(['a', 'k', 'z'])
    let previous: any = at(place, root).k
    for (let i = 1; i < sequence.length; i++) {
      const runs = onK.runs
      owner.reconcile(wrap(place, { a: 1, k: sequence[i], z: 1 }))
      const now = at(place, root).k
      expect([i, onK.runs]).toEqual([i, runs + 1])
      expect([i, onKeys.runs]).toEqual([i, 1])
      expect([i, own()]).toEqual([i, ['a', 'k', 'z']]) // the same rank
      if (typeof previous === 'object' && previous !== null) expect([i, isAlive(previous)]).toEqual([i, false])
      expect(now).not.toBe(previous)
      previous = now
    }
    expect(at(place, root).k).toBe('end')
  })

  // 40 (the part of the rule about collections that keep their kind)
  it('40. a collection that never held an item takes the kind of the first one in place, and one that was emptied keeps its kind: the same instance (RC17) [Q 3]', () => {
    const { owner, root } = start(place, { k: [] })
    const list0 = at(place, root).k
    owner.reconcile(wrap(place, { k: ['a'] })) // the first item gives the kind
    expect(at(place, root).k).toBe(list0)
    expect(list0.toArray()).toEqual(['a'])
    owner.reconcile(wrap(place, { k: [] })) // emptied: still strings
    expect(at(place, root).k).toBe(list0)
    owner.reconcile(wrap(place, { k: ['b', 'c'] }))
    expect(at(place, root).k).toBe(list0)
    expect(list0.toArray()).toEqual(['b', 'c'])
    owner.reconcile(wrap(place, { k: [] }))
    owner.reconcile(wrap(place, { k: [1] })) // emptied, then another kind: replaced
    expect(at(place, root).k).not.toBe(list0)
    expect(isAlive(list0)).toBe(false)
    expect(at(place, root).k.toArray()).toEqual([1])
  })

  // 41
  it('41. a key that changes kind keeps the object the entry names elsewhere: { a: { $id: x } } then { a: 5, b: { $id: x } } leaves the same object under b (RC17, RC19)', () => {
    const { owner, root } = start(place, { a: { $id: 'x', v: 1 } })
    const x = at(place, root).a
    expect(idOf(x)).toBe('x')
    owner.reconcile(wrap(place, { a: 5, b: { $id: 'x', v: 1 } }))
    expect(at(place, root).a).toBe(5)
    expect(at(place, root).b).toBe(x)
    expect(isAlive(x)).toBe(true)
    expect(idOf(x)).toBe('x')
    expect(keys(at(place, root)).filter((k: string) => !frameKeys(place).includes(k))).toEqual(['a', 'b'])
  })

  // 42
  it('42. a refused reconcile gives the keys and the kinds back: an entry that changes a kind, removes a key and then holds a function leaves the object as it was, and the next reconcile is judged against that (RC13)', () => {
    const { owner, c, root } = start(place, { a: 1, b: 's', c: [1], d: { j: 1 } }, {}, { alwaysEmit: true })
    const own = (): string[] => keys(at(place, root)).filter((k: string) => !frameKeys(place).includes(k))
    const list0 = at(place, root).c
    const d0 = at(place, root).d
    const before = copyOf(c.getHydration())
    expectCode(() => owner.reconcile(wrap(place, { a: 'now a string', c: { not: 'a list' }, d: [1], e: () => 1 })), 'INVALID_VALUE')
    expect(copyOf(c.getHydration())).toEqual(before)
    expect(own()).toEqual(['a', 'b', 'c', 'd'])
    expect(at(place, root).a).toBe(1)
    expect(at(place, root).b).toBe('s')
    expect(at(place, root).c).toBe(list0)
    expect(at(place, root).d).toBe(d0)
    expect(isAlive(list0)).toBe(true)
    expect(isAlive(d0)).toBe(true)
    expect(c.batchId).toBe(0)
    expect(c.lastBatch).toBeUndefined()
    // the next reconcile is judged against the kinds that stand: a stays a number, so this is one replace
    owner.reconcile(wrap(place, { a: 2, b: 's', c: [1], d: { j: 1 } }))
    expect(c.batchId).toBe(1)
    const patches: any[] = c.lastBatch.patches
    expect(patches).toHaveLength(1)
    expect(patches[0].op).toBe('replace')
    expect(patches[0].value).toBe(2)
    expect(String(patches[0].path).endsWith('/a')).toBe(true)
    expect(at(place, root).c).toBe(list0)
    expect(at(place, root).d).toBe(d0)
  })
})
