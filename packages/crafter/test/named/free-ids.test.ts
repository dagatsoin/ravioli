/**
 * `$id` is the identity of a free object, and which object an entry is for (spec/API.md section 5, rules RC18 to RC20, RC22,
 * RC24, RC27; choice 68, lot C68b; tests 43 to 53 of its list, in its order). Public API only, through `any` (c68-rig.ts).
 * Red today: `createFreeContainer` is not exported. The container is made with `alwaysEmit` where a batch is read:
 * `lastBatch` is the batch of the last reconcile.
 *
 * Tags: [Q n] rests on the provisional answer to question n of Daniel (choice 68); [SPEC-SILENT] the contract does not say.
 */
import { CrafterDate, idOf, isAlive, keys, getSnapshot } from '../../src'
import { applyPatches, fingerprint } from '../replay/tools/applier'
import { copyOf, expectCode, makeFree, opsOf, watch } from './c68-rig'

const T0 = 1766102400000
const T1 = T0 + 1000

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

// ---- choice 68, ruling on pass 1 of G6: the entry is read where it stands (W1 to W6); tests 67 to 69 --------------------------
// The first-version code copied the entry and walked the copy; the ruling asks for a walk in place that gives up for the general
// walk of choice 55, and that must write nothing that is seen (W3). Everything here is behaviour: what is kept, moved, born and
// dead, which reader runs, the batch and its inverse (replayed by the reference applier), a replica, and what a refusal leaves.

/** The container, with its replica made from the hydration before the call (`inverse: true`, `alwaysEmit`: `lastBatch`). */
function prepared(input: any): { owner: any; c: any; root: any; before: any; replica: any } {
  const { owner, c, root } = rig(input, { inverse: true })
  const before = copyOf(c.getHydration())
  const replica = makeFree({ hydration: copyOf(before), origin: 'r' })
  return { owner, c, root, before, replica }
}

/** The last batch replays on the hydration before and its inverse gives it back (reference applier); the replica follows. */
function expectReplayed(p: { c: any; before: any; replica: any }, what: string): void {
  const batch = copyOf(p.c.lastBatch)
  const after = copyOf(p.c.getHydration())
  expect([what, 'the batch does not replay', fingerprint(applyPatches(copyOf(p.before.state), copyOf(batch.patches)))])
    .toEqual([what, 'the batch does not replay', fingerprint(after.state)])
  expect([what, 'the inverse does not replay', fingerprint(applyPatches(copyOf(after.state), copyOf(batch.inverse)))])
    .toEqual([what, 'the inverse does not replay', fingerprint(p.before.state)])
  p.replica.applyBatch(copyOf(batch))
  expect([what, 'the replica differs', copyOf(p.replica.container.getHydration())]).toEqual([what, 'the replica differs', after])
}

/** What the snapshot of an entry is: `$id` dropped, at every depth. */
function snapshotOf(v: any): any {
  if (Array.isArray(v)) return v.map(snapshotOf)
  if (v !== null && typeof v === 'object') {
    const out: any = {}
    for (const k of Object.keys(v)) if (k !== '$id') out[k] = snapshotOf(v[k])
    return out
  }
  return v
}

describe('67. a leaf differs before an object named elsewhere (RC19, RC20, RC22; W3)', () => {
  // 67
  it('67. { a: { x: 1, y: 1 } } then { a: { x: 2, y: 1 }, b: { $id: <the id of the object under a>, x: 1, y: 1 } }: the object that was under a is under b, a new object is under a; the readers of x, y and keys of the moved object did not run', () => {
    const p = prepared({ a: { x: 1, y: 1 } })
    const { owner, c, root } = p
    const m = root.a
    const mid = idOf(m)
    const onX = watch(c, () => { void m.x })
    const onY = watch(c, () => { void m.y })
    const onKeys = watch(c, () => { void keys(m) })
    owner.reconcile({ a: { x: 2, y: 1 }, b: { $id: mid, x: 1, y: 1 } })
    expect(root.b).toBe(m)
    expect(isAlive(m)).toBe(true)
    expect(idOf(m)).toBe(mid)
    const fresh = root.a
    expect(fresh).not.toBe(m)
    expect(isAlive(fresh)).toBe(true)
    expect(idOf(fresh)).not.toBe(mid)
    expect(idOf(fresh)).toMatch(/^o:1:\d+$/)
    expect(fresh.x).toBe(2)
    expect(fresh.y).toBe(1)
    expect([m.x, m.y]).toEqual([1, 1])
    expect(keys(m)).toEqual(['x', 'y'])
    expect(c.getSnapshot()).toEqual({ a: { x: 2, y: 1 }, b: { x: 1, y: 1 } })
    expect([onX.runs, onY.runs, onKeys.runs]).toEqual([1, 1, 1])
    expect(c.batchId).toBe(1)
    expectReplayed(p, 'one leaf')
  })

  it('67. the same when the entry, at the old place, also takes a leaf key away, changes one from a number to a string and gives a date another time: the keys of the moved object are those of before in their order, and its date is the same object', () => {
    const p = prepared({ a: { x: 1, y: 1, z: 1, n: 5, d: new Date(T0) } })
    const { owner, c, root } = p
    const m = root.a
    const mid = idOf(m)
    const date = m.d
    expect(date).toBeInstanceOf(CrafterDate)
    const onEach = ['x', 'y', 'z', 'n', 'd'].map(k => watch(c, () => { void m[k] }))
    const onKeys = watch(c, () => { void keys(m) })
    owner.reconcile({
      a: { x: 2, y: 1, n: 'five', d: new Date(T1) },
      b: { $id: mid, x: 1, y: 1, z: 1, n: 5, d: new Date(T0) },
    })
    expect(root.b).toBe(m)
    expect(keys(m)).toEqual(['x', 'y', 'z', 'n', 'd'])
    expect([m.x, m.y, m.z, m.n]).toEqual([1, 1, 1, 5])
    expect(m.d).toBe(date)
    expect(m.d.getTime()).toBe(T0)
    const fresh = root.a
    expect(fresh).not.toBe(m)
    expect(idOf(fresh)).not.toBe(mid)
    expect(keys(fresh)).toEqual(['x', 'y', 'n', 'd'])
    expect([fresh.x, fresh.y, fresh.n]).toEqual([2, 1, 'five'])
    expect(fresh.d.getTime()).toBe(T1)
    expect(onEach.map(w => w.runs)).toEqual([1, 1, 1, 1, 1])
    expect(onKeys.runs).toBe(1)
    expect(c.getSnapshot().b).toEqual({ x: 1, y: 1, z: 1, n: 5, d: { $custom: 'Date', state: T0 } })
    expectReplayed(p, 'old place changes keys, kind and date')
  })

  it('67. a list [{ v: 1 }, { v: 2 }, { v: 3 }] then [{ v: 10 }, { v: 20 }, { $id: <the id of row 0>, v: 1 }]: row 2 is the object that was row 0 and its reader of v did not run, rows 0 and 1 are new objects, the objects that were rows 1 and 2 are dead', () => {
    const p = prepared({ rows: [{ v: 1 }, { v: 2 }, { v: 3 }] })
    const { owner, c, root } = p
    const [r0, r1, r2] = root.rows.toArray()
    const id0 = idOf(r0)
    const onV = watch(c, () => { void r0.v })
    owner.reconcile({ rows: [{ v: 10 }, { v: 20 }, { $id: id0, v: 1 }] })
    expect(root.rows.length).toBe(3)
    expect(root.rows.at(2)).toBe(r0)
    expect(isAlive(r0)).toBe(true)
    expect(idOf(root.rows.at(2))).toBe(id0)
    expect(r0.v).toBe(1)
    for (const fresh of [root.rows.at(0), root.rows.at(1)]) {
      expect([r0, r1, r2]).not.toContain(fresh)
      expect(isAlive(fresh)).toBe(true)
      expect(idOf(fresh)).toMatch(/^o:1:\d+$/)
    }
    expect(root.rows.at(0).v).toBe(10)
    expect(root.rows.at(1).v).toBe(20)
    expect(idOf(root.rows.at(0))).not.toBe(idOf(root.rows.at(1)))
    expect(isAlive(r1)).toBe(false)
    expect(isAlive(r2)).toBe(false)
    expectCode(() => r1.v, 'DEAD_INSTANCE')
    expect(onV.runs).toBe(1)
    expect(c.getSnapshot()).toEqual({ rows: [{ v: 10 }, { v: 20 }, { v: 1 }] })
    expectReplayed(p, 'list')
  })
})

describe('68. a refused entry after leaves that differ leaves nothing (RC13; W3)', () => {
  const before = (): any => ({ r: 1, rows: [{ v: 1, w: 1 }, { p: 1, q: 2, n: 5 }] })
  // the leaves differ: the root, the first row, and the second row loses p, gains z and changes n from a number to a string
  const changed = (): any => ({ r: 2, rows: [{ v: 2, w: 1 }, { q: 2, n: 'five', z: 1 }] })

  const faults: Array<[string, string, (rootId: string) => any]> = [
    ['a function', 'INVALID_VALUE', () => ({ tail: () => 1 })],
    ['the same $id twice', 'INVALID_VALUE', () => ({ tail: [{ $id: 'dd' }, { $id: 'dd' }] })],
    ['the root named below', 'CYCLE', rootId => ({ tail: { $id: rootId } })],
  ]

  it.each(faults)('68. %s, further in the order of the entry: the code is that of the fault and nothing changed: the snapshot, the hydration, keys of each object, batchId; no reader ran, no listener was called, and the next reconcile is judged against the content of before', (_name, code, fault) => {
    const { owner, c, root } = rig(before())
    const hydration = copyOf(c.getHydration())
    const snapshot = copyOf(c.getSnapshot())
    const [row0, row1] = root.rows.toArray()
    const ids = [idOf(root), idOf(row0), idOf(row1)]
    const read = (): any[] => [keys(root), keys(row0), keys(row1)]
    const keysBefore = read()
    const called: any[] = []
    c.subscribe((b: any) => { called.push(b) })
    const watchers = [
      watch(c, () => { void root.r }),
      watch(c, () => { void row0.v }),
      watch(c, () => { void keys(row1) }),
      watch(c, () => { void row1.n }),
      watch(c, () => { void root.rows.length }),
    ]
    const entry = { ...changed(), ...fault(idOf(root)) }
    expectCode(() => owner.reconcile(entry), code)
    expect(copyOf(c.getHydration())).toEqual(hydration)
    expect(copyOf(c.getSnapshot())).toEqual(snapshot)
    expect(read()).toEqual(keysBefore)
    expect([idOf(root), idOf(root.rows.at(0)), idOf(root.rows.at(1))]).toEqual(ids)
    expect(root.rows.at(0)).toBe(row0)
    expect(root.rows.at(1)).toBe(row1)
    expect([root.r, row0.v, row1.p, row1.n, row1.z]).toEqual([1, 1, 1, 5, undefined])
    expect(c.batchId).toBe(0)
    expect(c.lastBatch).toBeUndefined()
    expect(called).toHaveLength(0)
    expect(watchers.map(w => w.runs)).toEqual([1, 1, 1, 1, 1])

    // judged against the content of before: the same content is nothing, then the corrected entry is the one change
    owner.reconcile(before())
    expect(c.batchId).toBe(0)
    expect(c.lastBatch).toBeUndefined()
    expect(called).toHaveLength(0)
    expect(watchers.map(w => w.runs)).toEqual([1, 1, 1, 1, 1])
    owner.reconcile(changed())
    expect(c.batchId).toBe(1)
    expect(called).toHaveLength(1)
    expect(c.getSnapshot()).toEqual(changed())
    expect(root.rows.at(0)).toBe(row0)
    expect(root.rows.at(1)).toBe(row1)
    expect(keys(row1)).toEqual(['q', 'n', 'z'])
    expect(watchers.map(w => w.runs)).toEqual([2, 2, 2, 2, 1])
  })
})

describe('69. the way an entry is read is not seen: cases 44 to 51 with a leaf that differs before the change and one after it (RC19, RC20, RC22; W2 to W4)', () => {
  // `pre` stands before the change in the order of the entry and `post` after it; both leaves differ.
  const wrapFrom = (o: any): any => ({ pre: { l: 1 }, ...o, post: { l: 1 } })
  const wrapTo = (o: any): any => ({ pre: { l: 2 }, ...o, post: { l: 2 } })
  const mint = /^o:1:\d+$/

  interface Case {
    name: string
    from: any
    to: any
    /** Takes the handles and the readers before the call; the returned function asserts after it. */
    setup(root: any, c: any): (root: any, c: any) => void
  }

  const x = (): any => ({ $id: 'x', v: 1 })
  const y = (): any => ({ $id: 'y', v: 2 })

  const cases: Case[] = [
    {
      name: '44. a list by identity, the first item removed',
      from: { rows: [{ $id: 'a', v: 1 }, { $id: 'b', v: 2 }, { $id: 'c', v: 3 }] },
      to: { rows: [{ $id: 'b', v: 2 }, { $id: 'c', v: 3 }] },
      setup(root, c) {
        const [a, b, c3] = root.rows.toArray()
        const holdsB = watch(c, () => { void b.v })
        const holdsC = watch(c, () => { void c3.v })
        const length = watch(c, () => { void root.rows.length })
        return root2 => {
          expect(root2.rows.at(0)).toBe(b)
          expect(root2.rows.at(1)).toBe(c3)
          expect(isAlive(a)).toBe(false)
          expect([holdsB.runs, holdsC.runs, length.runs]).toEqual([1, 1, 2])
        }
      },
    },
    {
      name: '45. the same items in another order',
      from: { rows: [{ $id: 'a', v: 1 }, { $id: 'b', v: 2 }, { $id: 'c', v: 3 }] },
      to: { rows: [{ $id: 'c', v: 3 }, { $id: 'a', v: 1 }, { $id: 'b', v: 2 }] },
      setup(root, c) {
        const [a, b, c3] = root.rows.toArray()
        const onKey = watch(c, () => { void a.v; void b.v; void c3.v })
        const onFirst = watch(c, () => { void root.rows.at(0) })
        const onLength = watch(c, () => { void root.rows.length })
        return root2 => {
          expect([root2.rows.at(0), root2.rows.at(1), root2.rows.at(2)]).toEqual([c3, a, b])
          expect(root2.rows.at(0)).toBe(c3)
          expect(root2.rows.at(1)).toBe(a)
          expect(root2.rows.at(2)).toBe(b)
          expect([onKey.runs, onFirst.runs, onLength.runs]).toEqual([1, 2, 1])
        }
      },
    },
    {
      name: '46. an item whose $id is gone is dead, a new $id is a new object',
      from: { rows: [{ $id: 'a', v: 1 }, { $id: 'b', v: 2 }] },
      to: { rows: [{ $id: 'b', v: 2 }, { $id: 'n', v: 9 }] },
      setup(root) {
        const [a, b] = root.rows.toArray()
        return root2 => {
          expect(isAlive(a)).toBe(false)
          expectCode(() => a.v, 'DEAD_INSTANCE')
          expect(root2.rows.at(0)).toBe(b)
          const n = root2.rows.at(1)
          expect(idOf(n)).toBe('n')
          expect(isAlive(n)).toBe(true)
          expect(n.v).toBe(9)
        }
      },
    },
    {
      name: '47. without $id the rows are kept by position',
      from: { rows: [{ v: 1 }, { v: 2 }, { v: 3 }] },
      to: { rows: [{ v: 2 }, { v: 3 }] },
      setup(root, c) {
        const [rx, ry, rz] = root.rows.toArray()
        const ids = root.rows.toArray().map((r: any) => idOf(r))
        const onZero = watch(c, () => { void root.rows.at(0).v })
        return root2 => {
          expect(root2.rows.at(0)).toBe(rx)
          expect(root2.rows.at(1)).toBe(ry)
          expect([rx.v, ry.v]).toEqual([2, 3])
          expect(isAlive(rz)).toBe(false)
          expect(root2.rows.toArray().map((r: any) => idOf(r))).toEqual(ids.slice(0, 2))
          expect(onZero.runs).toBe(2)
        }
      },
    },
    {
      name: '48. scalars by value',
      from: { l: [1, 2, 3] },
      to: { l: [0, 1, 2, 3] },
      setup(root) {
        const l = root.l
        return root2 => {
          expect(root2.l).toBe(l)
          expect(l.toArray()).toEqual([0, 1, 2, 3])
        }
      },
    },
    {
      name: '49. a list where some items carry $id: an item without $id is a new object',
      from: { rows: [{ $id: 'a', v: 1 }, { v: 2 }] },
      to: { rows: [{ $id: 'a', v: 1 }, { v: 2 }] },
      setup(root) {
        const [a, plain] = root.rows.toArray()
        const plainId = idOf(plain)
        return root2 => {
          expect(root2.rows.at(0)).toBe(a)
          expect(root2.rows.at(1)).not.toBe(plain)
          expect(isAlive(plain)).toBe(false)
          expect(idOf(root2.rows.at(1))).not.toBe(plainId)
          expect(idOf(root2.rows.at(1))).toMatch(mint)
        }
      },
    },
    {
      name: '51. an object that carries its $id elsewhere: from a list to another',
      from: { open: [x(), y()], done: [] },
      to: { open: [y()], done: [x()] },
      setup(root, c) {
        const ox = root.open.at(0)
        const oy = root.open.at(1)
        const w = watch(c, () => { void ox.v })
        return (root2, c2) => {
          expect(root2.done.at(0)).toBe(ox)
          expect(root2.open.at(0)).toBe(oy)
          expect([isAlive(ox), idOf(ox), w.runs]).toEqual([true, 'x', 1])
          const ops = opsOf(c2.lastBatch)
          expect(ops).toContain('move')
          expect(ops).not.toContain('remove')
        }
      },
    },
    {
      name: '51. an object that carries its $id elsewhere: from a list to a key',
      from: { open: [x()] },
      to: { open: [], k: x() },
      setup(root, c) {
        const ox = root.open.at(0)
        const w = watch(c, () => { void ox.v })
        return (root2, c2) => {
          expect(root2.k).toBe(ox)
          expect([isAlive(ox), idOf(ox), w.runs]).toEqual([true, 'x', 1])
          const ops = opsOf(c2.lastBatch)
          expect(ops).toContain('move')
          expect(ops).not.toContain('remove')
        }
      },
    },
    {
      name: '51. an object that carries its $id elsewhere: from a key into a list',
      from: { k: x(), open: [] },
      to: { open: [x()] },
      setup(root, c) {
        const ox = root.k
        const w = watch(c, () => { void ox.v })
        return root2 => {
          expect(root2.open.at(0)).toBe(ox)
          expect(root2.k).toBeUndefined()
          expect([isAlive(ox), idOf(ox), w.runs]).toEqual([true, 'x', 1])
        }
      },
    },
    {
      name: '51. an object that carries its $id elsewhere: under a new object',
      from: { open: [x()] },
      to: { open: [], fresh: { inner: x() } },
      setup(root, c) {
        const ox = root.open.at(0)
        const w = watch(c, () => { void ox.v })
        return root2 => {
          expect(root2.fresh.inner).toBe(ox)
          expect([isAlive(ox), idOf(ox), w.runs]).toEqual([true, 'x', 1])
          expect(idOf(root2.fresh)).toMatch(mint)
        }
      },
    },
  ]

  it.each(cases)('$name, with a leaf that differs in an object before it and one after it: the objects kept, moved, born and dead and the minted ids are those of the case, the leaves are the entry\'s, the readers that run are those of the case and of the two leaves, the batch and its inverse replay, a replica follows', (cs: Case) => {
    const p = prepared(wrapFrom(cs.from))
    const { owner, c, root } = p
    const pre = root.pre
    const post = root.post
    const onPre = watch(c, () => { void pre.l })
    const onPost = watch(c, () => { void post.l })
    const asserts = cs.setup(root, c)
    const entry = wrapTo(cs.to)
    owner.reconcile(entry)
    expect(root.pre).toBe(pre)
    expect(root.post).toBe(post)
    expect([pre.l, post.l]).toEqual([2, 2])
    expect([onPre.runs, onPost.runs]).toEqual([2, 2])
    asserts(root, c)
    expect(c.getSnapshot()).toEqual(snapshotOf(entry))
    expect(c.batchId).toBe(1)
    expectReplayed(p, cs.name)
  })

  it('50. the same $id twice, with a leaf that differs before it and one after it: INVALID_VALUE, the message gives the $id and the two places, and nothing changed', () => {
    const { owner, c, root } = rig(wrapFrom({ open: [{ $id: 'k1', v: 1 }], done: [] }))
    const hydration = copyOf(c.getHydration())
    const onPre = watch(c, () => { void root.pre.l })
    const onPost = watch(c, () => { void root.post.l })
    const e = expectCode(() => owner.reconcile(wrapTo({ open: [{ $id: 'dup-id', v: 1 }], done: [{ $id: 'dup-id', v: 2 }] })), 'INVALID_VALUE')
    for (const s of ['dup-id', '/open/0', '/done/0']) expect([s, String(e.message).includes(s)]).toEqual([s, true])
    expect(copyOf(c.getHydration())).toEqual(hydration)
    expect(c.batchId).toBe(0)
    expect([onPre.runs, onPost.runs]).toEqual([1, 1])
  })
})
