/**
 * `$id` is the identity of a free object, and which object an entry is for (spec/API.md section 5, rules RC18 to RC20, RC22,
 * RC24, RC27; choice 68, lot C68b; tests 43 to 53 of its list, in its order). Public API only, through `any` (c68-rig.ts).
 * Red today: `createFreeContainer` is not exported. The container is made with `alwaysEmit` where a batch is read:
 * `lastBatch` is the batch of the last reconcile.
 *
 * Tags: [Q n] rests on the provisional answer to question n of Daniel (choice 68); [SPEC-SILENT] the contract does not say.
 */
import { idOf, isAlive, keys, getSnapshot } from '../../src'
import { copyOf, expectCode, makeFree, opsOf, watch } from './c68-rig'

function rig(input: any, extra: any = {}): { owner: any; c: any; root: any } {
  const owner = makeFree({ origin: 'o', input, alwaysEmit: true, ...extra })
  return { owner, c: owner.container, root: owner.container.root }
}

describe('free ids and lists', () => {
  // 43
  it('43. $id is the id: idOf(item) is the $id, list.getById($id) finds it, neither keys(item) nor the snapshot holds it; without $id the id is <origin>:<key>:<rank> (RC18)', () => {
    const { owner, c, root } = rig({})
    owner.reconcile({ rows: [{ $id: 'r1', t: 'a' }, { t: 'b' }], o: { $id: 'oo', k: 1 }, p: { t: 'c' } })
    const first = root.rows.at(0)
    expect(idOf(first)).toBe('r1')
    expect(root.rows.getById('r1')).toBe(first)
    expect(keys(first)).toEqual(['t'])
    expect(getSnapshot(first)).toEqual({ t: 'a' })
    expect(c.getSnapshot()).toEqual({ rows: [{ t: 'a' }, { t: 'b' }], o: { k: 1 }, p: { t: 'c' } })
    expect(idOf(root.o)).toBe('oo')
    expect(idOf(root.rows.at(1))).toMatch(/^o:1:\d+$/)
    expect(idOf(root.p)).toMatch(/^o:1:\d+$/)
    expect(idOf(root.p)).not.toBe(idOf(root.rows.at(1)))
    expect(root.rows.getById(idOf(root.rows.at(1)))).toBe(root.rows.at(1))
    expect(root.rows.getById('nope')).toBeUndefined()
    // the wire form carries the ids, the snapshot does not
    const rows = c.getHydration().state.$added.find((x: any) => x.$key === 'rows').value
    expect(rows.$list[0].$id).toBe('r1')
  })

  // 44
  it('44. a list by identity, the first item removed: the others are the same objects; a reader that holds one did not run, a reader of the length did (RC20, RC22)', () => {
    const { owner, root } = rig({ rows: [{ $id: 'a', v: 1 }, { $id: 'b', v: 2 }, { $id: 'c', v: 3 }] })
    const [a, b, c3] = root.rows.toArray()
    const holdsB = watch(owner.container, () => { void b.v })
    const holdsC = watch(owner.container, () => { void c3.v })
    const length = watch(owner.container, () => { void root.rows.length })
    owner.reconcile({ rows: [{ $id: 'b', v: 2 }, { $id: 'c', v: 3 }] })
    expect(root.rows.length).toBe(2)
    expect(root.rows.at(0)).toBe(b)
    expect(root.rows.at(1)).toBe(c3)
    expect(isAlive(a)).toBe(false)
    expect(holdsB.runs).toBe(1)
    expect(holdsC.runs).toBe(1)
    expect(length.runs).toBe(2)
  })

  // 45
  it('45. the same items in another order: the same objects; a reader of a key of an item did not run, a reader of position 0 did (RC20, RC22)', () => {
    const { owner, c, root } = rig({ rows: [{ $id: 'a', v: 1 }, { $id: 'b', v: 2 }, { $id: 'c', v: 3 }] })
    const [a, b, c3] = root.rows.toArray()
    const onKey = watch(c, () => { void a.v; void b.v; void c3.v })
    const onFirst = watch(c, () => { void root.rows.at(0) })
    const onLength = watch(c, () => { void root.rows.length })
    owner.reconcile({ rows: [{ $id: 'c', v: 3 }, { $id: 'a', v: 1 }, { $id: 'b', v: 2 }] })
    expect(root.rows.at(0)).toBe(c3)
    expect(root.rows.at(1)).toBe(a)
    expect(root.rows.at(2)).toBe(b)
    expect(onKey.runs).toBe(1)
    expect(onFirst.runs).toBe(2)
    expect(onLength.runs).toBe(1)
    expect(c.lastBatch.patches.every((p: any) => p.op === 'move' || p.op === 'reorder')).toBe(true)
  })

  // 46
  it('46. an item whose $id is gone is dead and its readers are released; a new $id is a new object; a $id that died and comes back is a new object with that id (RC20, RC27)', () => {
    const { owner, c, root } = rig({ rows: [{ $id: 'a', v: 1 }, { $id: 'b', v: 2 }] })
    const [a, b] = root.rows.toArray()
    const onA = watch(c, () => { void a.v })
    owner.reconcile({ rows: [{ $id: 'b', v: 2 }, { $id: 'n', v: 9 }] })
    expect(isAlive(a)).toBe(false)
    expect(root.rows.at(0)).toBe(b)
    const n = root.rows.at(1)
    expect(idOf(n)).toBe('n')
    expect(isAlive(n)).toBe(true)
    expectCode(() => a.v, 'DEAD_INSTANCE')
    // its reader is released: it ran once and runs no more
    owner.reconcile({ rows: [{ $id: 'b', v: 3 }, { $id: 'n', v: 9 }] })
    expect(onA.runs).toBe(1)
    // the $id that died comes back: a new object with that id
    owner.reconcile({ rows: [{ $id: 'a', v: 1 }, { $id: 'b', v: 3 }, { $id: 'n', v: 9 }] })
    const back = root.rows.at(0)
    expect(idOf(back)).toBe('a')
    expect(back).not.toBe(a)
    expect(isAlive(back)).toBe(true)
    expect(isAlive(a)).toBe(false)
    expect(root.rows.getById('a')).toBe(back)
    expect(onA.runs).toBe(1)
  })

  // 47
  it('47. without $id the rows are kept by position: the first removed, the object at position 0 is the same object with the content of the next (RC20)', () => {
    const { owner, c, root } = rig({ rows: [{ v: 1 }, { v: 2 }, { v: 3 }] })
    const [x, y, z] = root.rows.toArray()
    const ids = root.rows.toArray().map((r: any) => idOf(r))
    const onZero = watch(c, () => { void root.rows.at(0).v })
    owner.reconcile({ rows: [{ v: 2 }, { v: 3 }] })
    expect(root.rows.length).toBe(2)
    expect(root.rows.at(0)).toBe(x)
    expect(root.rows.at(1)).toBe(y)
    expect(x.v).toBe(2)
    expect(y.v).toBe(3)
    expect(isAlive(z)).toBe(false)
    expect(root.rows.toArray().map((r: any) => idOf(r))).toEqual(ids.slice(0, 2))
    expect(onZero.runs).toBe(2)
    // it grows at its end
    owner.reconcile({ rows: [{ v: 2 }, { v: 3 }, { v: 4 }] })
    expect(root.rows.at(0)).toBe(x)
    expect(root.rows.length).toBe(3)
  })

  // 48
  it('48. scalars by value: [1, 2, 3] then [0, 1, 2, 3] is one add (RC20)', () => {
    const { owner, c, root } = rig({ l: [1, 2, 3] })
    const l = root.l
    owner.reconcile({ l: [0, 1, 2, 3] })
    expect(root.l).toBe(l)
    expect(l.toArray()).toEqual([0, 1, 2, 3])
    const patches: any[] = c.lastBatch.patches
    expect(patches).toHaveLength(1)
    expect(patches[0].op).toBe('add')
    expect(patches[0].value).toBe(0)
    expect(patches[0].after).toBeNull()
    expect(String(patches[0].path).startsWith('/l/')).toBe(true)
  })

  // 49
  it('49. a list where some items carry $id: an item without $id is a new object at every reconcile (RC20)', () => {
    const { owner, root } = rig({ rows: [{ $id: 'a', v: 1 }, { v: 2 }] })
    const [a, plain] = root.rows.toArray()
    const plainId = idOf(plain)
    owner.reconcile({ rows: [{ $id: 'a', v: 1 }, { v: 2 }] })
    expect(root.rows.at(0)).toBe(a)
    expect(root.rows.at(1)).not.toBe(plain)
    expect(isAlive(plain)).toBe(false)
    expect(idOf(root.rows.at(1))).not.toBe(plainId)
    const second = root.rows.at(1)
    owner.reconcile({ rows: [{ $id: 'a', v: 1 }, { v: 2 }] })
    expect(root.rows.at(1)).not.toBe(second)
    expect(isAlive(second)).toBe(false)
  })

  // 50
  it('50. the same $id twice is INVALID_VALUE and nothing changes: in one list, in two lists, in a list and at a key, in a Map value, under a new object, and when no object holds it; the message holds the $id and the two places (RC19)', () => {
    const { owner, c, root } = rig({ open: [{ $id: 'k1', v: 1 }], done: [{ $id: 'k2', v: 2 }], o: { n: 1 } })
    const before = copyOf(c.getHydration())
    const x = (v = 0): any => ({ $id: 'dup-id', v })
    const cases: Array<[string, any, string[]]> = [
      ['one list', { open: [x(), x(1)], done: [] }, ['/open/0', '/open/1']],
      ['two lists', { open: [x()], done: [{ $id: 'k2', v: 2 }, { v: 3 }, x(1)] }, ['/open/0', '/done/2']],
      ['a list and a key', { open: [x()], done: [], k: x(1) }, ['/open/0', '/k']],
      ['a Map value', { open: [x()], m: new Map([['a', x(1)]]) }, ['/open/0', '/m/a']],
      ['under a new object', { o: { n: 1 }, fresh: { inner: x(), other: x(1) } }, ['/fresh/inner', '/fresh/other']],
      ['no object holds it', { a: x(), b: x(1) }, ['/a', '/b']],
      ['an id that a live object holds', { open: [{ $id: 'k1', v: 1 }], done: [{ $id: 'k1', v: 1 }] }, ['/open/0', '/done/0']],
    ]
    for (const [name, entry, places] of cases) {
      const e = expectCode(() => owner.reconcile(entry), 'INVALID_VALUE')
      const id = name === 'an id that a live object holds' ? 'k1' : 'dup-id'
      const msg = String(e.message)
      expect([name, msg.includes(id)]).toEqual([name, true])
      for (const place of places) expect([name, place, msg.includes(place)]).toEqual([name, place, true])
      expect([name, copyOf(c.getHydration())]).toEqual([name, before])
      expect([name, c.batchId]).toEqual([name, 0])
      expect([name, c.lastBatch]).toEqual([name, undefined])
    }
    expect(root.open.at(0).v).toBe(1)
  })

  // 51
  it('51. an object that carries its $id elsewhere is the same object: from a list to another, from a list to a key, from a key into a list, under a new object; its reader does not run when its values are the same; the patches are moves (RC19, RC22, RC24)', () => {
    const run = (from: any, to: any, readBefore: (root: any) => any, readAfter: (root: any) => any): void => {
      const { owner, c, root } = rig(from)
      const obj = readBefore(root) // the object at its first place
      const w = watch(c, () => { void obj.v })
      owner.reconcile(to)
      expect(readAfter(root)).toBe(obj)
      expect(isAlive(obj)).toBe(true)
      expect(idOf(obj)).toBe('x')
      expect(w.runs).toBe(1)
      const ops = opsOf(c.lastBatch)
      expect(ops).toContain('move')
      expect(ops).not.toContain('remove')
      expect(ops.filter((o: string) => o === 'add').length).toBe(to.fresh !== undefined ? 1 : 0)
    }
    const x = (): any => ({ $id: 'x', v: 1 })
    const y = (): any => ({ $id: 'y', v: 2 })
    // from a list to another (the second list keeps an occupant, so that both places exist)
    run({ open: [x(), y()], done: [] }, { open: [y()], done: [x()] }, root => root.open.at(0), root => root.done.at(0))
    // from a list to a key, and from a key into a list
    run({ open: [x()] }, { open: [], k: x() }, root => root.open.at(0), root => root.k)
    run({ k: x(), open: [] }, { open: [x()] }, root => root.k, root => root.open.at(0))
    // under a new object
    run({ open: [x()] }, { open: [], fresh: { inner: x() } }, root => root.open.at(0), root => root.fresh.inner)
  })

  // 52
  it('52. the root: the $id of the root at the top is accepted, another is INVALID_VALUE, the root named below is CYCLE (RC19)', () => {
    const { owner, c, root } = rig({ a: 1, k: { j: 1 } })
    const id = idOf(root)
    const before = copyOf(c.getHydration())
    owner.reconcile({ $id: id, a: 2, k: { j: 1 } })
    expect(root.a).toBe(2)
    expect(c.batchId).toBe(1)
    const after = copyOf(c.getHydration())
    expectCode(() => owner.reconcile({ $id: 'another', a: 3 }), 'INVALID_VALUE')
    expect(copyOf(c.getHydration())).toEqual(after)
    expectCode(() => owner.reconcile({ a: 3, k: { $id: id } }), 'CYCLE')
    expect(copyOf(c.getHydration())).toEqual(after)
    expectCode(() => owner.reconcile({ a: 3, l: [{ $id: id }] }), 'CYCLE')
    expect(copyOf(c.getHydration())).toEqual(after)
    expectCode(() => owner.reconcile({ a: 3, k: root }), 'CYCLE') // as an instance
    expect(copyOf(c.getHydration())).toEqual(after)
    expectCode(() => owner.reconcile({ $id: id, a: 3, k: { $id: id } }), 'INVALID_VALUE') // the top names it too
    expect(copyOf(c.getHydration())).toEqual(after)
    expect(c.batchId).toBe(1)
    expect(before).not.toEqual(after)
  })

  // 53
  it('53. a $id that is not a non-empty string is INVALID_VALUE; a minted id that meets a given one is DUPLICATE_ID and the reconcile is refused (RC18) [SPEC-SILENT: the first id minted of a step has rank 0]', () => {
    const { owner, c } = rig({ a: { $id: 'a1', v: 1 } })
    const before = copyOf(c.getHydration())
    for (const bad of [5, '', null, true, {}, [], 1.5]) {
      expectCode(() => owner.reconcile({ a: { $id: 'a1', v: 1 }, b: { $id: bad } }), 'INVALID_VALUE')
      expectCode(() => owner.reconcile({ l: [{ $id: bad }] }), 'INVALID_VALUE')
      expect(copyOf(c.getHydration())).toEqual(before)
    }
    expect(c.batchId).toBe(0)

    // a live object holds an id that the next step would mint: <origin>:1:0
    const dup = rig({ a: { $id: 'o:1:0', v: 1 } })
    const dupBefore = copyOf(dup.c.getHydration())
    expectCode(() => dup.owner.reconcile({ a: { $id: 'o:1:0', v: 1 }, b: { v: 2 } }), 'DUPLICATE_ID')
    expect(copyOf(dup.c.getHydration())).toEqual(dupBefore)
    expect(dup.c.batchId).toBe(0)
    expect(dup.c.lastBatch).toBeUndefined()
    // without the object that is new, nothing is minted: accepted
    dup.owner.reconcile({ a: { $id: 'o:1:0', v: 2 } })
    expect(dup.c.batchId).toBe(1)
  })
})
