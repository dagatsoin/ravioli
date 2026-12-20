/**
 * observable() with an OPEN SHAPE (Daniel, Q5 and Q6, 2026-12-19; plan CRAFTER-PLAN.md "Reprise samedi"):
 * - a field of unknown type (`null`, empty list, empty Map, empty Set) is "pending": its type is fixed by the first
 *   real value; the type is kept per instance, so two objects of one shape may fix different types;
 * - a key added after creation is accepted and observable, its type fixed by its first value;
 * - afterwards a value of another type is refused (INVALID_VALUE, the step refused, the state unchanged);
 *   a field created as `null` stays nullable;
 * - `Object.keys(obj)` and spread do NOT see added keys (wanted); `keys(obj)` gives them and is observed;
 * - reading an absent key gives `undefined` and registers the reader on the presence of that key;
 * - adding gives `add /path/k`, `remove(obj, 'k')` gives `remove /path/k`, the inverse is the opposite, a replica does
 *   the same, a snapshot holds the key. `delete obj.k` cannot be seen (the language sends no hook for it): it does
 *   nothing, and the removal of an added key is `remove(obj, key)` (spec/API.md choice 57, point 5);
 * - `rig.batches` also holds the batch of each creation (one per `observable()` outside an update), hence the
 *   offsets of the batch counts and indexes below (choice 57);
 * - a refused step has neither added a key nor fixed a type (full rollback).
 * Public API assumed: see observable-rig.ts. Written before the code: red until observable() exists.
 * The error for a value of another type is INVALID_VALUE (spec/API.md section 7, "wrong runtime type").
 */
import {
  update, autorun, computed, createObservableContainer, destroy, getSnapshot, idOf, isAlive, keys, observable, remove,
  sharedContainer,
} from '../../src'
import { applyPatches, fingerprint } from '../replay/tools/applier'
import { Board, boardRig, expectCode, feed, replicaOf } from './fixtures'
import { copyOf, freshShared, patchAtKey, replicaOfShared } from './observable-rig'

let rig: ReturnType<typeof freshShared>
beforeEach(() => { rig = freshShared() })

const write = (fn: () => void): void => update(fn)()

describe('a pending type: null, empty list, empty Map, empty Set', () => {
  it('a field created as null reads null, and the first real value fixes its type', () => {
    const o: any = observable({ v: null })
    expect(o.v).toBeNull()
    write(() => { o.v = 5 })
    expect(o.v).toBe(5)
    expectCode(() => write(() => { o.v = 'x' }), 'INVALID_VALUE')
    expect(o.v).toBe(5)
    write(() => { o.v = 6 })
    expect(o.v).toBe(6)
  })

  it('a field created as null stays nullable after its type is fixed, and null does not unfix it', () => {
    const o: any = observable({ v: null })
    write(() => { o.v = 'a' })
    write(() => { o.v = null })
    expect(o.v).toBeNull()
    expectCode(() => write(() => { o.v = 3 }), 'INVALID_VALUE')
    write(() => { o.v = 'b' })
    expect(o.v).toBe('b')
  })

  it('null is accepted while the type is still pending (null to null is no change, no batch)', () => {
    const o: any = observable({ v: null })
    write(() => { o.v = null })
    expect(rig.batches).toHaveLength(1) // the creation only
    expect(o.v).toBeNull()
  })

  it('a field created with a value is not nullable', () => {
    const o: any = observable({ v: 1 })
    expectCode(() => write(() => { o.v = null }), 'INVALID_VALUE')
  })

  it('a field created as null can take a nested object, whose shape is then fixed', () => {
    const o: any = observable({ v: null })
    write(() => { o.v = { x: 1 } })
    expect(o.v.x).toBe(1)
    write(() => { o.v.x = 2 })
    expect(getSnapshot(o)).toEqual({ v: { x: 2 } })
    expectCode(() => write(() => { o.v = 7 }), 'INVALID_VALUE')
  })

  it('an empty list: the first pushed value fixes the item type', () => {
    const o: any = observable({ xs: [] })
    expect(o.xs.length).toBe(0)
    write(() => { o.xs.push(1, 2) })
    expect(o.xs.toArray()).toEqual([1, 2])
    expectCode(() => write(() => { o.xs.push('a') }), 'INVALID_VALUE')
    expect(o.xs.toArray()).toEqual([1, 2])
  })

  it('an empty Map: the first set value fixes the value type', () => {
    const o: any = observable({ m: new Map() })
    expect(o.m.size).toBe(0)
    write(() => { o.m.set('a', 'x') })
    expect(o.m.get('a')).toBe('x')
    expectCode(() => write(() => { o.m.set('b', 1) }), 'INVALID_VALUE')
    write(() => { o.m.set('c', 'y') })
    expect(getSnapshot(o)).toEqual({ m: { a: 'x', c: 'y' } })
  })

  it('an empty Set: the first added value fixes the member type', () => {
    const o: any = observable({ s: new Set() })
    write(() => { o.s.add(1) })
    expectCode(() => write(() => { o.s.add('a') }), 'INVALID_VALUE')
    expect([...o.s]).toEqual([1])
  })

  it('an emptied list keeps the type it had fixed', () => {
    const o: any = observable({ xs: [] })
    write(() => { o.xs.push(1) })
    write(() => { o.xs.clear() })
    expectCode(() => write(() => { o.xs.push('a') }), 'INVALID_VALUE')
    write(() => { o.xs.push(2) })
    expect(o.xs.toArray()).toEqual([2])
  })

  it('two objects of the same shape may fix different types: the type belongs to the instance', () => {
    const a: any = observable({ v: null, xs: [] })
    const b: any = observable({ v: null, xs: [] })
    write(() => { a.v = 1; a.xs.push(1); b.v = 'x'; b.xs.push('x') })
    expectCode(() => write(() => { a.v = 'x' }), 'INVALID_VALUE')
    expectCode(() => write(() => { b.v = 1 }), 'INVALID_VALUE')
    expectCode(() => write(() => { a.xs.push('x') }), 'INVALID_VALUE')
    expectCode(() => write(() => { b.xs.push(1) }), 'INVALID_VALUE')
    write(() => { a.v = 2; b.v = 'y' })
    expect([a.v, b.v]).toEqual([2, 'y'])
    expect(Object.getPrototypeOf(a)).toBe(Object.getPrototypeOf(b)) // same class, per-instance pending types
  })

  it('fixing a type is a write: it makes one replace, and wakes a reader of the field', () => {
    const o: any = observable({ v: null })
    const seen: unknown[] = []
    autorun(() => { seen.push(o.v) })
    write(() => { o.v = 5 })
    expect(seen).toEqual([null, 5])
    expect(rig.batches).toHaveLength(2)
    expect(rig.batches[1].patches).toEqual([{ op: 'replace', path: expect.stringMatching(/\/v$/), value: 5 }])
  })

  it('a pending type that is refused is not fixed: a rollback leaves it pending', () => {
    const o: any = observable({ v: null, xs: [], n: 1 })
    expectCode(() => write(() => { o.v = 5; o.xs.push(1); o.n = 'wrong' }), 'INVALID_VALUE')
    expect(o.v).toBeNull()
    expect(o.xs.length).toBe(0)
    write(() => { o.v = 'now a string'; o.xs.push('now strings') })
    expect([o.v, o.xs.toArray()]).toEqual(['now a string', ['now strings']])
    expect(rig.batches).toHaveLength(2)
  })

  it('an update that throws after fixing a type leaves it pending', () => {
    const o: any = observable({ v: null })
    expect(() => update(() => { o.v = 5; throw new Error('boom') })()).toThrow('boom')
    write(() => { o.v = 'x' })
    expect(o.v).toBe('x')
  })
})

describe('keys added after creation', () => {
  it('an added key is accepted, read back, rewritten and deleted', () => {
    const o: any = observable({ a: 1 })
    expect(o.k).toBeUndefined()
    write(() => { o.k = 'x' })
    expect(o.k).toBe('x')
    write(() => { o.k = 'y' })
    expect(o.k).toBe('y')
    let removed: unknown
    write(() => { removed = remove(o, 'k') })
    expect(removed).toBe(true)
    expect(o.k).toBeUndefined()
    expect(getSnapshot(o)).toEqual({ a: 1 })
  })

  it('the type of an added key is fixed by its first value: another type is refused', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 5 })
    expectCode(() => write(() => { o.k = 'x' }), 'INVALID_VALUE')
    expect(o.k).toBe(5)
    write(() => { o.k = 6 })
    expect(o.k).toBe(6)
  })

  it('two keys added with different types on two objects of one shape are independent', () => {
    const a: any = observable({ a: 1 })
    const b: any = observable({ a: 1 })
    write(() => { a.k = 1; b.k = 'x' })
    expectCode(() => write(() => { a.k = 'x' }), 'INVALID_VALUE')
    expectCode(() => write(() => { b.k = 1 }), 'INVALID_VALUE')
  })

  it('an added key can hold a list, a Map or a nested object, observable like the others', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.xs = [1, 2]; o.m = new Map([['a', 1]]); o.child = { x: 1 } })
    write(() => { o.xs.push(3); o.m.set('b', 2); o.child.x = 2 })
    expect(getSnapshot(o)).toEqual({ a: 1, xs: [1, 2, 3], m: { a: 1, b: 2 }, child: { x: 2 } })
    expectCode(() => { o.child.x = 3 }, 'WRITE_OUTSIDE_STEP')
  })

  it('adding, writing or deleting an added key outside an update throws WRITE_OUTSIDE_STEP, state unchanged', () => {
    const o: any = observable({ a: 1 })
    expectCode(() => { o.k = 1 }, 'WRITE_OUTSIDE_STEP')
    expect(o.k).toBeUndefined()
    write(() => { o.k = 1 })
    expectCode(() => { o.k = 2 }, 'WRITE_OUTSIDE_STEP')
    expectCode(() => { remove(o, 'k') }, 'WRITE_OUTSIDE_STEP')
    expect(o.k).toBe(1)
    expect(rig.batches).toHaveLength(2)
  })

  it('a field of the layout cannot be removed (INVALID_VALUE), and writing undefined to a key is refused (use remove)', () => {
    const o: any = observable({ a: 1 })
    expectCode(() => write(() => { remove(o, 'a') }), 'INVALID_VALUE')
    expect(o.a).toBe(1)
    write(() => { o.k = 1 })
    expectCode(() => write(() => { o.k = undefined }), 'INVALID_VALUE')
    expect(o.k).toBe(1)
  })

  it('deleting a key that is absent is not a change and makes no batch', () => {
    const o: any = observable({ a: 1 })
    let removed: unknown
    write(() => { removed = remove(o, 'nope') })
    expect(removed).toBe(false)
    expect(rig.batches).toHaveLength(1)
  })

  it('an add then a delete of the same key in one update is no change: no batch', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 1; remove(o, 'k') })
    expect(rig.batches).toHaveLength(1)
    expect(o.k).toBeUndefined()
  })

  it('a key added to an object does not appear on another object of the same shape', () => {
    const a: any = observable({ a: 1 })
    const b: any = observable({ a: 1 })
    write(() => { a.k = 1 })
    expect(b.k).toBeUndefined()
    expect(keys(b)).toEqual(['a'])
  })
})

describe('enumeration: Object.keys does not see added keys, keys(obj) does', () => {
  it('keys(obj) gives the fields then the added keys; Object.keys, spread and `in` do not see an added key', () => {
    const o: any = observable({ a: 1, b: 2 })
    write(() => { o.k = 'x'; o.j = 'y' })
    expect(keys(o)).toEqual(['a', 'b', 'k', 'j'])
    expect(Object.keys(o)).not.toContain('k')
    expect(Object.keys(o)).not.toContain('j')
    expect(({ ...o }).k).toBeUndefined()
    expect('k' in o).toBe(false)
    // nothing else is asserted on Object.keys and spread: the fields are accessors of the class (choice 57)
  })

  it('keys(obj) follows deletions and a re-add goes to the end', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 1; o.j = 1 })
    write(() => { remove(o, 'k') })
    expect(keys(o)).toEqual(['a', 'j'])
    write(() => { o.k = 2 })
    expect(keys(o)).toEqual(['a', 'j', 'k'])
  })

  it('a reader of keys(obj) is woken by an add and by a delete, once per update, not by a value write', () => {
    const o: any = observable({ a: 1 })
    const seen: string[][] = []
    autorun(() => { seen.push(keys(o)) })
    write(() => { o.k = 1 })
    write(() => { o.k = 2 })
    write(() => { o.a = 5 })
    write(() => { o.j = 1; o.i = 1 })
    write(() => { remove(o, 'k') })
    expect(seen).toEqual([['a'], ['a', 'k'], ['a', 'k', 'j', 'i'], ['a', 'j', 'i']])
  })

  it('a rolled back add wakes the reader of keys(obj) never', () => {
    const o: any = observable({ a: 1 })
    let runs = 0
    autorun(() => { runs++; void keys(o) })
    expect(() => update(() => { o.k = 1; throw new Error('x') })()).toThrow('x')
    expect(runs).toBe(1)
  })
})

describe('reading an absent key registers the reader on its presence', () => {
  it('an absent key reads undefined, and the reader is woken at the add and at the delete', () => {
    const o: any = observable({ a: 1 })
    const seen: unknown[] = []
    autorun(() => { seen.push(o.k) })
    expect(seen).toEqual([undefined])
    write(() => { o.k = 'x' })
    write(() => { remove(o, 'k') })
    expect(seen).toEqual([undefined, 'x', undefined])
  })

  it('a reader of the key is woken by its value writes, a reader of another key is not', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 1 })
    let k = 0
    let other = 0
    autorun(() => { k++; void o.k })
    autorun(() => { other++; void o.j })
    write(() => { o.k = 2 })
    expect([k, other]).toEqual([2, 1])
    write(() => { o.j = 1 })
    expect([k, other]).toEqual([2, 2])
  })

  it('the presence is per object: adding the key to another object wakes nobody', () => {
    const a: any = observable({ a: 1 })
    const b: any = observable({ a: 1 })
    let runs = 0
    autorun(() => { runs++; void a.k })
    write(() => { b.k = 1 })
    expect(runs).toBe(1)
    write(() => { a.k = 1 })
    expect(runs).toBe(2)
  })

  it('a computed that reads an absent key is invalidated by its add', () => {
    const o: any = observable({ a: 1 })
    const c = computed(() => o.k ?? 'none')
    expect(c.get()).toBe('none')
    write(() => { o.k = 'x' })
    expect(c.get()).toBe('x')
    write(() => { remove(o, 'k') })
    expect(c.get()).toBe('none')
  })

})

describe('batches: add and remove of a key, inverse, replica, snapshot', () => {
  it('adding a key emits add /path/k with its value; the inverse is a remove of the same path', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 'x' })
    expect(rig.batches).toHaveLength(2)
    const add = patchAtKey(rig.batches[1], 'k')
    expect(add).toBeDefined()
    expect(add.op).toBe('add')
    expect(add.value).toBe('x')
    expect(add.after).toBeNull()
    const undo = patchAtKey({ patches: rig.batches[1].inverse }, 'k')
    expect(undo).toEqual({ op: 'remove', path: add.path })
  })

  it('deleting a key emits remove /path/k; the inverse is an add of the value it had', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 'x' })
    write(() => { remove(o, 'k') })
    const removal = patchAtKey(rig.batches[2], 'k')
    expect(removal).toEqual({ op: 'remove', path: patchAtKey(rig.batches[1], 'k').path })
    const undo = patchAtKey({ patches: rig.batches[2].inverse }, 'k')
    expect(undo.op).toBe('add')
    expect(undo.path).toBe(removal.path)
    expect(undo.value).toBe('x')
    expect(undo.after).toBeNull()
  })

  it('rewriting an added key emits a replace, not an add', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 1 })
    write(() => { o.k = 2 })
    expect(patchAtKey(rig.batches[2], 'k')).toEqual({ op: 'replace', path: patchAtKey(rig.batches[1], 'k').path, value: 2 })
  })

  it('an added key that holds a list or a Map emits an add of its wire form', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.xs = [1, 2] })
    const add = patchAtKey(rig.batches[1], 'xs')
    expect(add.op).toBe('add')
    expect(JSON.stringify(add.value)).toContain('$list')
  })

  it('the batch replays on the hydration taken before (reference applier), and its inverse gives it back', () => {
    const o: any = observable({ a: 1 })
    const before = copyOf(rig.c.getHydration().state)
    write(() => { o.k = 'x'; o.j = 2; o.a = 3 })
    const after = copyOf(rig.c.getHydration().state)
    const b = rig.batches[1]
    expect(fingerprint(applyPatches(before, copyOf(b.patches)))).toBe(fingerprint(after))
    expect(fingerprint(applyPatches(after, copyOf(b.inverse)))).toBe(fingerprint(before))
    write(() => { remove(o, 'k') })
    const gone = copyOf(rig.c.getHydration().state)
    expect(fingerprint(applyPatches(after, copyOf(rig.batches[2].patches)))).toBe(fingerprint(gone))
  })

  it('a replica that applies the batches adds and removes the same key, and ends in the same state', () => {
    const o: any = observable({ a: 1 })
    const replica = replicaOfShared(rig.c)
    write(() => { o.k = 'x' })
    replica.applyBatch(copyOf(rig.batches[1]))
    expect(replica.getSnapshot()).toEqual(rig.c.getSnapshot())
    expect(JSON.stringify(replica.getHydration())).toBe(JSON.stringify(rig.c.getHydration()))
    write(() => { remove(o, 'k') })
    replica.applyBatch(copyOf(rig.batches[2]))
    expect(replica.getSnapshot()).toEqual(rig.c.getSnapshot())
    expect(JSON.stringify(replica.getHydration())).toBe(JSON.stringify(rig.c.getHydration()))
  })

  it('on a replica the type of the added key is the one of its first value: a replace of another type is BAD_PATCH', () => {
    const o: any = observable({ a: 1 })
    const replica = replicaOfShared(rig.c)
    write(() => { o.k = 5 })
    const added = copyOf(rig.batches[1])
    replica.applyBatch(added)
    const path = patchAtKey(added, 'k').path
    const bad = { id: replica.batchId + 1, origin: 'p', patches: [{ op: 'replace', path, value: 'text' }] }
    expectCode(() => replica.applyBatch(bad), 'BAD_PATCH')
    const good = { id: replica.batchId + 1, origin: 'p', patches: [{ op: 'replace', path, value: 6 }] }
    replica.applyBatch(good)
    expect(JSON.stringify(replica.getHydration()).includes('"k"')).toBe(true)
  })

  it('on a replica an add of a key already present is BAD_PATCH, a remove of an absent key is BAD_PATCH, nothing changes', () => {
    const o: any = observable({ a: 1 })
    const replica = replicaOfShared(rig.c)
    write(() => { o.k = 1 })
    const added = copyOf(rig.batches[1])
    replica.applyBatch(added)
    const before = JSON.stringify(replica.getHydration())
    const path = patchAtKey(added, 'k').path
    expectCode(() => replica.applyBatch({ id: replica.batchId + 1, origin: 'p', patches: [{ op: 'add', path, value: 2, after: null }] }), 'BAD_PATCH')
    expectCode(() => replica.applyBatch({ id: replica.batchId + 1, origin: 'p', patches: [{ op: 'remove', path: path.replace(/k$/, 'nope') }] }), 'BAD_PATCH')
    expect(JSON.stringify(replica.getHydration())).toBe(before)
  })

  it('a hydrated replica restores the added keys with their fixed types', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 5; o.j = 'x' })
    const replica = replicaOfShared(rig.c)
    expect(replica.getSnapshot()).toEqual(rig.c.getSnapshot())
    expect(JSON.stringify(replica.getHydration())).toBe(JSON.stringify(rig.c.getHydration()))
  })

  it('the snapshot of the object holds the added keys, and no deleted one', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 'x'; o.xs = [1] })
    expect(getSnapshot(o)).toEqual({ a: 1, k: 'x', xs: [1] })
    write(() => { remove(o, 'k') })
    expect(getSnapshot(o)).toEqual({ a: 1, xs: [1] })
  })

  it('a reader of getSnapshot(obj) in an autorun is woken by an added key', () => {
    const o: any = observable({ a: 1 })
    const seen: unknown[] = []
    autorun(() => { seen.push(getSnapshot(o)) })
    write(() => { o.k = 1 })
    expect(seen).toEqual([{ a: 1 }, { a: 1, k: 1 }])
  })

  it('a key added to a nested object has its path under it', () => {
    const o: any = observable({ child: { x: 1 } })
    write(() => { o.child.k = 1 })
    const add = patchAtKey(rig.batches[1], 'k', 'add')
    expect(add.path.endsWith('/child/k')).toBe(true)
  })
})

describe('deterministic ids', () => {
  const build = (): string[] => {
    const a: any = observable({ child: { x: 1 }, items: [{ t: 'a' }, { t: 'b' }] })
    const b: any = observable({ n: 1 })
    update(() => { a.items.push({ t: 'c' }); a.extra = { deep: 1 } })()
    return [idOf(a), idOf(a.child), idOf(a.items.at(0)), idOf(a.items.at(2)), idOf(b), idOf(a.extra)]
  }

  it('the same creations replayed in a fresh shared container give the same ids', () => {
    freshShared({ origin: 'p' })
    const first = build()
    freshShared({ origin: 'p' })
    const second = build()
    expect(second).toEqual(first)
    expect(new Set(first).size).toBe(first.length)
  })

  it('the ids carry the origin of the container', () => {
    freshShared({ origin: 'p' })
    const withP = build()
    freshShared({ origin: 'q' })
    const withQ = build()
    expect(withP.every(id => id.startsWith('p:'))).toBe(true)
    expect(withQ.every(id => id.startsWith('q:'))).toBe(true)
  })

  it('a refused update leaves no trace: the replayed one mints the same ids', () => {
    const o: any = observable({ items: [{ t: 'a' }] })
    expectCode(() => write(() => { o.items.push({ t: 'x' }); o.zzz = { d: 1 }; o.items.push(5) }), 'INVALID_VALUE')
    write(() => { o.items.push({ t: 'x' }); o.zzz = { d: 1 } })
    const ids = [idOf(o.items.at(1)), idOf(o.zzz)]
    freshShared({ origin: 'p' })
    const o2: any = observable({ items: [{ t: 'a' }] })
    write(() => { o2.items.push({ t: 'x' }); o2.zzz = { d: 1 } })
    expect([idOf(o2.items.at(1)), idOf(o2.zzz)]).toEqual(ids)
  })
})

describe('a refused step has neither added a key nor fixed a type', () => {
  it('a refused update adds no key: reading undefined, keys unchanged, no batch', () => {
    const o: any = observable({ a: 1 })
    expectCode(() => write(() => { o.k = 1; o.j = 'x'; o.a = 'wrong' }), 'INVALID_VALUE')
    expect(o.k).toBeUndefined()
    expect(o.j).toBeUndefined()
    expect(keys(o)).toEqual(['a'])
    expect(getSnapshot(o)).toEqual({ a: 1 })
    expect(rig.batches).toHaveLength(1)
    expect(rig.c.batchId).toBe(1)
  })

  it('a refused update fixes no type for a key: the same key then takes another type', () => {
    const o: any = observable({ a: 1 })
    expect(() => update(() => { o.k = 1; throw new Error('boom') })()).toThrow('boom')
    write(() => { o.k = 'now a string' })
    expect(o.k).toBe('now a string')
  })

  it('a refused update does not delete a key', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 1 })
    expect(() => update(() => { remove(o, 'k'); throw new Error('boom') })()).toThrow('boom')
    expect(o.k).toBe(1)
    expect(keys(o)).toEqual(['a', 'k'])
  })

  it('a refused update does not change the fixed type of a key', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 1 })
    expect(() => update(() => { remove(o, 'k'); o.k = 'x'; throw new Error('boom') })()).toThrow('boom')
    expectCode(() => write(() => { o.k = 'x' }), 'INVALID_VALUE')
    expect(o.k).toBe(1)
  })

  it('an inner update that failed and was caught adds no key', () => {
    const o: any = observable({ a: 1 })
    const inner = update(() => { o.k = 1; throw new Error('inner') })
    expect(() => update(() => { try { inner() } catch { /* caught: the outer update goes on */ } })()).not.toThrow()
    expect(o.k).toBeUndefined()
    expect(rig.batches).toHaveLength(1)
  })

  it('a refused update wakes no reader of the key, of its presence or of keys(obj)', () => {
    const o: any = observable({ a: 1 })
    let reads = 0
    let ks = 0
    autorun(() => { reads++; void o.k })
    autorun(() => { ks++; void keys(o) })
    expectCode(() => write(() => { o.k = 1; o.a = 'wrong' }), 'INVALID_VALUE')
    expect([reads, ks]).toEqual([1, 1])
  })

  it('a refused update on two objects rolls back the keys and the types of both', () => {
    const a: any = observable({ v: null })
    const b: any = observable({ v: null })
    expectCode(() => write(() => { a.v = 1; a.k = 1; b.v = 'x'; b.k = 'x'; b.v = 2 }), 'INVALID_VALUE')
    expect([a.v, b.v, a.k, b.k]).toEqual([null, null, undefined, undefined])
    write(() => { a.v = 'now'; a.k = 'now'; b.v = 2; b.k = 2 })
    expect([a.v, b.v, a.k, b.k]).toEqual(['now', 2, 'now', 2])
  })

  it('the shared container stays usable after refusals: batch numbers go on from the last accepted one', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 1 })
    expectCode(() => write(() => { o.j = 1; o.a = 'wrong' }), 'INVALID_VALUE')
    write(() => { o.j = 2 })
    expect(rig.batches.map(b => b.id)).toEqual([1, 2, 3]) // the creation is 1
    expect(sharedContainer().batchId).toBe(3)
  })
})

// ---- choice 57: names, remove, wire form, types fixed by a commit, Map keys, hydrations --------------------------------

const cellOf = (c: any, index = 0): any => copyOf(c.getHydration().state.$list[index].value)

describe('added keys: null, delete, remove, names', () => {
  it('a key cannot be added with null, and an added key never takes null', () => {
    const o: any = observable({ a: 1 })
    expectCode(() => write(() => { o.k = null }), 'INVALID_VALUE')
    expect(keys(o)).toEqual(['a'])
    write(() => { o.k = 1 })
    expectCode(() => write(() => { o.k = null }), 'INVALID_VALUE')
    expect(keys(o)).toEqual(['a', 'k'])
    expect(o.k).toBe(1)
  })

  it('delete does nothing (the language gives no hook): the key stays, no batch', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 1 })
    expect(rig.batches).toHaveLength(2)
    write(() => { delete o.k })
    expect(o.k).toBe(1)
    write(() => { delete o.a })
    expect(o.a).toBe(1)
    expect(keys(o)).toEqual(['a', 'k'])
    expect(rig.batches).toHaveLength(2)
  })

  it('remove: true when the key was there, false when absent; a field, a symbol and what is not an observable are INVALID_VALUE', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 1 })
    const results: boolean[] = []
    write(() => { results.push(remove(o, 'k'), remove(o, 'k')) })
    expect(results).toEqual([true, false])
    expectCode(() => write(() => { remove(o, 'a') }), 'INVALID_VALUE')
    expectCode(() => write(() => { remove(o, Symbol('s') as any) }), 'INVALID_VALUE')
    expectCode(() => write(() => { remove({} as any, 'k') }), 'INVALID_VALUE')
    expectCode(() => keys({} as any), 'INVALID_VALUE')
    expectCode(() => keys(5 as any), 'INVALID_VALUE')
    expect(o.a).toBe(1)
  })

  it('names: $x, __proto__, toString and a symbol cannot be added; o.toString still reads the function', () => {
    const o: any = observable({ a: 1 })
    expectCode(() => write(() => { o.$x = 1 }), 'INVALID_VALUE')
    expectCode(() => write(() => { o['__proto__'] = 1 }), 'INVALID_VALUE')
    expectCode(() => write(() => { o.toString = 'x' }), 'INVALID_VALUE')
    expectCode(() => write(() => { o[Symbol('s')] = 1 }), 'INVALID_VALUE')
    expect(typeof o.toString).toBe('function')
    expect(keys(o)).toEqual(['a'])
    expect(rig.batches).toHaveLength(1)
  })
})

describe('the order and the kind of the added keys travel', () => {
  it('a key removed and added again in one update with another kind: remove then add, and the replica follows', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.j = 1; o.k = 1 })
    const replica = replicaOfShared(rig.c)
    write(() => { remove(o, 'k'); o.k = 'x' })
    const path = patchAtKey(rig.batches[2], 'k').path
    expect(rig.batches[2].patches).toEqual([{ op: 'remove', path }, { op: 'add', path, value: 'x', after: 'j' }])
    replica.applyBatch(copyOf(rig.batches[2]))
    expect(JSON.stringify(replica.getHydration())).toBe(JSON.stringify(rig.c.getHydration()))
    const mirror: any = replica.root.at(0)
    expect(mirror.k).toBe('x')
    expectCode(() => replica.update(() => { mirror.k = 5 })(), 'INVALID_VALUE')
    replica.update(() => { mirror.k = 'y' })()
    expect(mirror.k).toBe('y')
  })

  it('the order of the added keys travels', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 'x'; o.j = 'y' })
    expect(patchAtKey(rig.batches[1], 'k').after).toBeNull()
    expect(patchAtKey(rig.batches[1], 'j').after).toBe('k')
    const before = copyOf(rig.c.getHydration().state)
    expect(before.$list[0].value.$added.map((c: any) => c.$key)).toEqual(['k', 'j'])
    write(() => { remove(o, 'k') })
    const gone = copyOf(rig.c.getHydration().state)
    expect(gone.$list[0].value.$added.map((c: any) => c.$key)).toEqual(['j'])
    const undo = rig.batches[2].inverse
    expect(undo).toHaveLength(1)
    expect(undo[0]).toMatchObject({ op: 'add', value: 'x', after: null })
    const back = applyPatches(gone, copyOf(undo))
    expect(fingerprint(back)).toBe(fingerprint(before))
    expect(back.$list[0].value.$added.map((c: any) => c.$key)).toEqual(['k', 'j'])
  })

  it('four added keys removed and added again in the reverse order: one reorder at the path of the object', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k1 = 1; o.k2 = 2; o.k3 = 3; o.k4 = 4 })
    write(() => {
      remove(o, 'k1'); remove(o, 'k2'); remove(o, 'k3'); remove(o, 'k4')
      o.k4 = 4; o.k3 = 3; o.k2 = 2; o.k1 = 1
    })
    expect(rig.batches[2].patches).toEqual([{ op: 'reorder', path: '/' + idOf(o), order: ['k4', 'k3', 'k2', 'k1'] }])
    expect(keys(o)).toEqual(['a', 'k4', 'k3', 'k2', 'k1'])
  })
})

describe('wire form of an open object', () => {
  it('wire form: $added in order and absent when there is none; $nullable names the fields created as null', () => {
    const o: any = observable({ a: 1, v: null })
    write(() => { o.k = 'x' })
    expect(cellOf(rig.c)).toEqual({ $id: idOf(o), a: 1, v: null, $nullable: ['v'], $added: [{ $key: 'k', value: 'x' }] })
    write(() => { remove(o, 'k') })
    const cell = cellOf(rig.c)
    expect(cell).toEqual({ $id: idOf(o), a: 1, v: null, $nullable: ['v'] })
    expect('$added' in cell).toBe(false)
    const plain: any = observable({ b: 1 })
    const plainCell = cellOf(rig.c, 1)
    expect(plainCell).toEqual({ $id: idOf(plain), b: 1 })
    expect('$nullable' in plainCell).toBe(false)
    expect('$added' in plainCell).toBe(false)
  })
})

describe('an entry is the whole content of an open object', () => {
  it('an entry is the whole content of an open object', () => {
    const o: any = observable({ child: { x: 1 } })
    const node = o.child
    write(() => { o.child = { x: 2, extra: 1 } })
    expect(o.child).toBe(node)
    expect(keys(node)).toEqual(['x', 'extra'])
    expect([node.x, node.extra]).toEqual([2, 1])
    write(() => { o.child = { x: 2 } })
    expect(o.child).toBe(node)
    expect(keys(node)).toEqual(['x'])
    expect(node.extra).toBeUndefined()
    expectCode(() => write(() => { o.child = { extra: 1 } as any }), 'INVALID_VALUE')
    expect(keys(node)).toEqual(['x'])
  })
})

describe('a type is fixed by what a commit keeps', () => {
  it('a type is fixed by what a commit keeps', () => {
    const o: any = observable({ v: null, xs: [] })
    write(() => { o.v = 5; o.v = null })
    expect(rig.batches).toHaveLength(1)
    write(() => { o.v = 'x' })
    expect(o.v).toBe('x')
    write(() => { o.xs.push(1); o.xs.clear() })
    expect(rig.batches).toHaveLength(2)
    write(() => { o.xs.push('a') })
    expect(o.xs.toArray()).toEqual(['a'])
    const w: any = observable({ v: null })
    expectCode(() => write(() => { w.v = 5; w.v = 'x' }), 'INVALID_VALUE')
    expect(w.v).toBeNull()
  })

  it('a field created as null typed by an object: add of the node, remove back to null, another layout refused', () => {
    const o: any = observable({ v: null })
    const path = '/' + idOf(o) + '/v'
    write(() => { o.v = { x: 1 } })
    expect(rig.batches[1].patches).toEqual([{ op: 'add', path, value: { $id: idOf(o.v), x: 1 } }])
    write(() => { o.v = null })
    expect(rig.batches[2].patches).toEqual([{ op: 'remove', path }])
    expect(o.v).toBeNull()
    expectCode(() => write(() => { o.v = { y: 1 } }), 'INVALID_VALUE')
    write(() => { o.v = { x: 2 } })
    expect(o.v.x).toBe(2)
  })

  it('a replica fixes the same types as its source', () => {
    const o: any = observable({ v: null, xs: [] })
    const replica = replicaOfShared(rig.c)
    write(() => { o.v = 'a'; o.xs.push('b'); o.k = 1 })
    replica.applyBatch(copyOf(rig.batches[1]))
    const mirror: any = replica.root.at(0)
    expect(mirror.v).toBe('a')
    expectCode(() => replica.update(() => { mirror.v = 5 })(), 'INVALID_VALUE')
    expectCode(() => replica.update(() => { mirror.xs.push(5) })(), 'INVALID_VALUE')
    expectCode(() => replica.update(() => { mirror.k = 'x' })(), 'INVALID_VALUE')
    replica.update(() => { mirror.v = 'c'; mirror.xs.push('d'); mirror.k = 2 })()
    expect([mirror.v, mirror.xs.toArray(), mirror.k]).toEqual(['c', ['b', 'd'], 2])
  })

  it('a hydration carries no type where no value shows it', () => {
    const o: any = observable({ v: null, xs: [] })
    write(() => { o.v = 'a'; o.xs.push('x') })
    write(() => { o.v = null; o.xs.clear() })
    expectCode(() => write(() => { o.v = 1 }), 'INVALID_VALUE')
    expectCode(() => write(() => { o.xs.push(1) }), 'INVALID_VALUE')
    const replica = replicaOfShared(rig.c)
    const mirror: any = replica.root.at(0)
    replica.update(() => { mirror.v = 1; mirror.xs.push(1) })()
    expect([mirror.v, mirror.xs.toArray()]).toEqual([1, [1]])

    const p: any = observable({ v: null })
    write(() => { p.v = 5 })
    const second = replicaOfShared(rig.c)
    const path = '/' + idOf(p) + '/v'
    second.applyBatch({ id: second.batchId + 1, origin: 'p', patches: [{ op: 'replace', path, value: null }] })
    expect(second.root.at(1).v).toBeNull()
  })
})

describe('Map keys without schema (D8)', () => {
  it('Map keys: fixed by the first key, or by the keys given at creation', () => {
    const o: any = observable({ m: new Map() })
    write(() => { o.m.set(1, 'a') })
    expectCode(() => write(() => { o.m.set('b', 'x') }), 'INVALID_VALUE')
    expect(o.m.get(1)).toBe('a')
    expect(o.m.get('1')).toBeUndefined()
    const given: any = observable({ m: new Map([[1, 'a']]) })
    expectCode(() => write(() => { given.m.set('b', 'x') }), 'INVALID_VALUE')
    expect(given.m.get(1)).toBe('a')
    expect(given.m.get('1')).toBeUndefined()
  })

  it("the add that fixes number keys carries keys: 'number', and only that one", () => {
    const o: any = observable({ m: new Map() })
    const replica = replicaOfShared(rig.c)
    const mapPath = '/' + idOf(o) + '/m'
    write(() => { o.m.set(1, 'a') })
    expect(rig.batches[1].patches).toEqual([{ op: 'add', path: mapPath + '/1', value: 'a', after: null, keys: 'number' }])
    write(() => { o.m.set(2, 'b') })
    expect(rig.batches[2].patches).toEqual([{ op: 'add', path: mapPath + '/2', value: 'b', after: '1' }])
    expect('keys' in rig.batches[2].patches[0]).toBe(false)
    expect(cellOf(rig.c).m).toEqual({ $map: [{ $key: '1', value: 'a' }, { $key: '2', value: 'b' }], $keys: 'number' })
    replica.applyBatch(copyOf(rig.batches[1]))
    replica.applyBatch(copyOf(rig.batches[2]))
    const mirror: any = replica.root.at(0)
    expect(mirror.m.get(1)).toBe('a')
    expect(mirror.m.get('1')).toBeUndefined()
    expect(JSON.stringify(replica.getHydration())).toBe(JSON.stringify(rig.c.getHydration()))

    const t: any = observable({ t: new Map() })
    write(() => { t.t.set('a', 1) })
    const last = rig.batches[rig.batches.length - 1]
    expect(last.patches).toHaveLength(1)
    expect('keys' in last.patches[0]).toBe(false)
    const tCell = cellOf(rig.c, 1)
    expect(tCell.t).toEqual({ $map: [{ $key: 'a', value: 1 }] })
    expect('$keys' in tCell.t).toBe(false)
  })

  it('a Map emptied keeps the kind of its keys, also after the inverse batch; a key set and deleted in one update fixes nothing', () => {
    const o: any = observable({ m: new Map() })
    write(() => { o.m.set(1, 'a') })
    write(() => { o.m.delete(1) })
    expect(cellOf(rig.c).m).toEqual({ $map: [], $keys: 'number' })
    expectCode(() => write(() => { o.m.set('b', 'x') }), 'INVALID_VALUE')

    const source = createObservableContainer({ origin: 's', inverse: true })
    const batches: any[] = []
    source.subscribe(b => batches.push(b))
    const s: any = source.observable({ m: new Map() })
    source.update(() => { s.m.set(1, 'a') })()
    const replica = createObservableContainer({ hydration: copyOf(source.getHydration()), origin: 'r' })
    replica.applyBatch({ id: replica.batchId + 1, origin: 's', patches: copyOf(batches[1].inverse) } as any)
    const mirror: any = replica.root.at(0)
    expect(mirror.m.size).toBe(0)
    expect((replica.getHydration().state as any).$list[0].value.m).toEqual({ $map: [], $keys: 'number' })
    expectCode(() => replica.update(() => { mirror.m.set('b', 'x') })(), 'INVALID_VALUE')

    const fresh: any = observable({ m: new Map() })
    const count = rig.batches.length
    write(() => { fresh.m.set(1, 'a'); fresh.m.delete(1) })
    expect(rig.batches).toHaveLength(count)
    write(() => { fresh.m.set('b', 'x') })
    expect(fresh.m.get('b')).toBe('x')
    expect('$keys' in cellOf(rig.c, 1).m).toBe(false)
  })
})

describe('a hydration that is not the wire form of an observable container', () => {
  it('a hydration that is not the wire form of an observable container is BAD_PATCH', () => {
    const o: any = observable({ a: 1, v: null })
    const good = copyOf(rig.c.getHydration())
    expect(() => createObservableContainer({ hydration: copyOf(good) })).not.toThrow()
    const bad = (change: (cell: any, h: any) => void): any => {
      const h = copyOf(good)
      change(h.state.$list[0].value, h)
      return h
    }
    // a state that is a model, not the list of the top-level objects
    expectCode(() => createObservableContainer({ hydration: bad((cell, h) => { h.state = cell }) }), 'BAD_PATCH')
    // a $ref
    expectCode(() => createObservableContainer({ hydration: bad(cell => { cell.a = { $ref: idOf(o) } }) }), 'BAD_PATCH')
    // a null in a field that $nullable does not name
    expectCode(() => createObservableContainer({ hydration: bad(cell => { cell.a = null }) }), 'BAD_PATCH')
    // an $added cell whose key is a field
    expectCode(() => createObservableContainer({ hydration: bad(cell => { cell.$added = [{ $key: 'a', value: 5 }] }) }), 'BAD_PATCH')
  })
})

// ---- choice 59: the class holds what every wire form shows; what a value fixes belongs to the instance ---------------
// Each replica is hydrated from the source, then applies its batches, and ends with hydrations equal as JSON.

describe('choice 59: the open shape of observable() on a replica', () => {
  /** Applies to `replica` every batch of the rig from index `from`. */
  const follow = (replica: any, from: number): void => {
    for (let i = from; i < rig.batches.length; i++) replica.applyBatch(copyOf(rig.batches[i]))
  }
  const sameHydration = (replica: any): void => {
    expect(JSON.stringify(replica.getHydration())).toBe(JSON.stringify(rig.c.getHydration()))
  }
  /** The reference applier: the batch replays on the hydration before, and its inverse gives it back. */
  const replaysBothWays = (before: any, after: any, batch: any): void => {
    expect(fingerprint(applyPatches(before, copyOf(batch.patches)))).toBe(fingerprint(after))
    expect(fingerprint(applyPatches(after, copyOf(batch.inverse)))).toBe(fingerprint(before))
  }
  const hydrationState = (): any => copyOf(rig.c.getHydration().state)

  // ---- rules 1 to 3: classes ----

  it('a row of another type is followed after a hydration', () => {
    const o: any = observable({ rows: [{ v: null }] })
    write(() => { o.rows.at(0).v = 5 })
    const replica = replicaOfShared(rig.c)
    const local = replicaOfShared(rig.c) // a container built from the hydration, written locally
    const mark = rig.batches.length
    write(() => { o.rows.push({ v: 'x' }) })
    follow(replica, mark)
    sameHydration(replica)
    expect(replica.root.at(0).rows.at(1).v).toBe('x')
    local.update(() => { local.root.at(0).rows.push({ v: 'x' }) })()
    expect(local.root.at(0).rows.at(1).v).toBe('x')
  })

  it('a list given empty and filled is still open to another kind in the next row', () => {
    const o: any = observable({ rows: [{ xs: [] }] })
    write(() => { o.rows.at(0).xs.push(1) })
    const replica = replicaOfShared(rig.c)
    const mark = rig.batches.length
    write(() => { o.rows.push({ xs: ['a'] }) })
    follow(replica, mark)
    sameHydration(replica)
    expect(replica.root.at(0).rows.at(1).xs.toArray()).toEqual(['a'])
    expectCode(() => replica.update(() => { replica.root.at(0).rows.at(1).xs.push(2) })(), 'INVALID_VALUE')
  })

  it('an object hydrated at the top level moves into a hydrated list of its layout', () => {
    const a: any = observable({ v: null })
    write(() => { a.v = 5 })
    const r: any = observable({ rows: [{ v: null }] })
    const replica = replicaOfShared(rig.c)
    const mark = rig.batches.length
    write(() => { r.rows.push(a) })
    follow(replica, mark)
    sameHydration(replica)
    expect(replica.root.length).toBe(1)
    expect(replica.root.at(0).rows.at(1).v).toBe(5)
  })

  it('the class of an object is the same whatever its values show, on the source and on a replica hydrated from it', () => {
    const o: any = observable({ v: null, xs: [], m: new Map() })
    write(() => { o.v = 5; o.xs.push(1); o.m.set(1, 'a') })
    const fresh: any = observable({ v: null, xs: [], m: new Map() })
    expect(Object.getPrototypeOf(o)).toBe(Object.getPrototypeOf(fresh))
    const replica = replicaOfShared(rig.c)
    expect(Object.getPrototypeOf(replica.root.at(0))).toBe(Object.getPrototypeOf(replica.root.at(1)))
  })

  it('a hydrated container knows the types of its source or less: what no value shows stays pending', () => {
    const o: any = observable({ v: null, xs: [] })
    write(() => { o.v = 5 })
    const replica = replicaOfShared(rig.c)
    const mirror: any = replica.root.at(0)
    expectCode(() => replica.update(() => { mirror.v = 'x' })(), 'INVALID_VALUE') // a value shows it: number
    replica.update(() => { mirror.xs.push('a') })() // an empty list: pending, as on the source
    expect(mirror.xs.toArray()).toEqual(['a'])
    write(() => { o.xs.push('a') })
    expect(o.xs.toArray()).toEqual(['a'])
  })

  // ---- rules 5 and 6: a first value that arrives by a move ----

  it('a field created as null typed by a moved object is followed', () => {
    const a: any = observable({ slot: null })
    const b: any = observable({ x: 1 })
    const replica = replicaOfShared(rig.c)
    const mark = rig.batches.length
    write(() => { a.slot = b })
    follow(replica, mark)
    sameHydration(replica)
    const mark2 = rig.batches.length
    write(() => { a.slot = null })
    follow(replica, mark2)
    sameHydration(replica)
    const mirror: any = replica.root.at(0)
    expectCode(() => replica.update(() => { mirror.slot = 5 })(), 'INVALID_VALUE')
    expectCode(() => replica.update(() => { mirror.slot = { y: 1 } })(), 'INVALID_VALUE')
    replica.update(() => { mirror.slot = { x: 2 } })()
    expect(mirror.slot.x).toBe(2)
  })

  it('an empty list typed by a moved object is followed', () => {
    const o: any = observable({ a: [], b: [{ x: 1 }] })
    const replica = replicaOfShared(rig.c)
    const mark = rig.batches.length
    write(() => { o.a.push(o.b.at(0)) })
    follow(replica, mark)
    sameHydration(replica)
    const mirror: any = replica.root.at(0)
    expect(mirror.a.length).toBe(1)
    expectCode(() => replica.update(() => { mirror.a.push({ y: 1 }) })(), 'INVALID_VALUE')
    replica.update(() => { mirror.a.push({ x: 2 }) })()
    expect(mirror.a.length).toBe(2)
  })

  it("the move that brings the first number key carries keys: 'number'", () => {
    const o: any = observable({ m: new Map(), kid: null })
    write(() => { o.kid = { x: 1 } })
    const replica = replicaOfShared(rig.c)
    const mark = rig.batches.length
    const mapPath = '/' + idOf(o) + '/m'
    write(() => { o.m.set(1, o.kid) })
    const move = rig.batches[mark].patches.find((p: any) => p.op === 'move' && p.path === mapPath + '/1')
    expect(move).toBeDefined()
    expect(move.keys).toBe('number')
    follow(replica, mark)
    sameHydration(replica)
    const mirror: any = replica.root.at(0)
    expect(mirror.m.get(1)).toBeDefined()
    expect(mirror.m.get('1')).toBeUndefined()
    expect(cellOf(rig.c).m.$keys).toBe('number')
    expect((replica.getHydration().state as any).$list[0].value.m.$keys).toBe('number')

    // a string key: no keys on the move
    const p: any = observable({ m: new Map(), kid: null })
    write(() => { p.kid = { x: 1 } })
    const replicaP = replicaOfShared(rig.c)
    const markP = rig.batches.length
    write(() => { p.m.set('a', p.kid) })
    const moveP = rig.batches[markP].patches.find((q: any) => q.op === 'move' && q.path === '/' + idOf(p) + '/m/a')
    expect(moveP).toBeDefined()
    expect('keys' in moveP).toBe(false)
    follow(replicaP, markP)
    sameHydration(replicaP)
  })

  it('a move and an add into a pending map in one batch: only the first patch carries keys', () => {
    for (const moveFirst of [true, false]) {
      const o: any = observable({ m: new Map(), kid: null })
      write(() => { o.kid = { x: 1 } })
      const replica = replicaOfShared(rig.c)
      const mark = rig.batches.length
      const mapPath = '/' + idOf(o) + '/m/'
      write(() => {
        if (moveFirst) { o.m.set(1, o.kid); o.m.set(2, { x: 2 }) } else { o.m.set(1, { x: 2 }); o.m.set(2, o.kid) }
      })
      const into = rig.batches[mark].patches.filter((p: any) => typeof p.path === 'string' && p.path.startsWith(mapPath))
      expect(into).toHaveLength(2)
      expect(into[0].keys).toBe('number')
      expect('keys' in into[1]).toBe(false)
      follow(replica, mark)
      sameHydration(replica)
      expect((replica.getHydration().state as any).$list[replica.root.length - 1].value.m.$keys).toBe('number')
    }
  })

  it('keys on a move is BAD_PATCH anywhere else: a typed map, a list, a field, a container with a schema', () => {
    const forge = (from: number): any => {
      const batch = copyOf(rig.batches[from])
      batch.patches.filter((p: any) => p.op === 'move').pop().keys = 'number'
      return batch
    }
    // a map whose kind is already fixed
    const o: any = observable({ m: new Map([[1, { x: 1 }]]), kid: null })
    write(() => { o.kid = { x: 2 } })
    const replica = replicaOfShared(rig.c)
    const mark = rig.batches.length
    write(() => { o.m.set(2, o.kid) })
    const before = JSON.stringify(replica.getHydration())
    expectCode(() => replica.applyBatch(forge(mark)), 'BAD_PATCH')
    expect(JSON.stringify(replica.getHydration())).toBe(before)
    follow(replica, mark) // the honest batch is still accepted

    // a list
    const q: any = observable({ rows: [{ x: 1 }], kid: null })
    write(() => { q.kid = { x: 2 } })
    const replicaQ = replicaOfShared(rig.c)
    const markQ = rig.batches.length
    write(() => { q.rows.push(q.kid) })
    expectCode(() => replicaQ.applyBatch(forge(markQ)), 'BAD_PATCH')

    // a field
    const f: any = observable({ slot: null, kid: null })
    write(() => { f.kid = { x: 2 } })
    const replicaF = replicaOfShared(rig.c)
    const markF = rig.batches.length
    write(() => { f.slot = f.kid })
    expectCode(() => replicaF.applyBatch(forge(markF)), 'BAD_PATCH')

    // a container with a schema
    const board = boardRig()
    const schemaReplica = replicaOf(Board, board.c)
    board.c.transaction(() => { board.root.archive.push(board.root.todos.at(0)) })
    const batch = copyOf(board.batches[0])
    batch.patches.filter((p: any) => p.op === 'move').pop().keys = 'number'
    expectCode(() => schemaReplica.applyBatch(batch), 'BAD_PATCH')
    feed(schemaReplica, board.batches[0])
  })

  // ---- rule 4: a field that waits for its object ----

  it('an observable given inside a new value is followed', () => {
    const c: any = observable({ x: 1 })
    const replica = replicaOfShared(rig.c)
    const forging = replicaOfShared(rig.c)
    const mark = rig.batches.length
    const p: any = observable({ child: c })
    follow(replica, mark)
    sameHydration(replica)
    expect(replica.root.at(0).child.x).toBe(1)

    const q: any = observable({ rows: [{ child: { x: 2 } }] })
    follow(replica, mark + 1)
    const mark2 = rig.batches.length
    write(() => { q.rows.push(p) })
    follow(replica, mark2)
    sameHydration(replica)
    expect(replica.root.at(0).rows.at(1).child.x).toBe(1)

    // a forged add with that null and no move is BAD_PATCH
    const forged = copyOf(rig.batches[mark])
    forged.patches = forged.patches.filter((x: any) => x.op === 'add')
    expect(forged.patches).toHaveLength(1)
    expectCode(() => forging.applyBatch(forged), 'BAD_PATCH')
  })

  it('a null that $nullable does not name is BAD_PATCH in a hydration, also under a nested object', () => {
    observable({ child: { x: 1 } })
    const good = copyOf(rig.c.getHydration())
    good.state.$list[0].value.child = null
    expectCode(() => createObservableContainer({ hydration: good }), 'BAD_PATCH')
  })

  // ---- rule 7: a collection that left its place is dead ----

  it('a collection that left its field is dead (pending Daniel)', () => {
    const o: any = observable({ xs: null })
    write(() => { o.xs = [1] })
    const replica = replicaOfShared(rig.c)
    const oldR = replica.root.at(0).xs
    const old = o.xs
    const mark = rig.batches.length
    write(() => { o.xs = null })
    expect(isAlive(old)).toBe(false)
    expectCode(() => old.length, 'DEAD_INSTANCE')
    expectCode(() => write(() => { old.length }), 'DEAD_INSTANCE')
    expectCode(() => write(() => { old.push(2) }), 'DEAD_INSTANCE')
    expect(rig.batches).toHaveLength(mark + 1) // the removal only
    write(() => { o.xs = [5] })
    expect(o.xs.toArray()).toEqual([5])
    expect(isAlive(old)).toBe(false)
    expect(isAlive(o.xs)).toBe(true)

    // a replica that applied the removal
    replica.applyBatch(copyOf(rig.batches[mark]))
    expect(isAlive(oldR)).toBe(false)
    expectCode(() => replica.update(() => { oldR.push(2) })(), 'DEAD_INSTANCE')

    // an added key that holds a list
    const p: any = observable({ a: 1 })
    write(() => { p.k = [1] })
    const replicaP = replicaOfShared(rig.c)
    const oldK = p.k
    const oldKR = replicaP.root.at(1).k
    const markP = rig.batches.length
    write(() => { remove(p, 'k') })
    expect(isAlive(oldK)).toBe(false)
    expectCode(() => oldK.length, 'DEAD_INSTANCE')
    expectCode(() => write(() => { oldK.push(2) }), 'DEAD_INSTANCE')
    replicaP.applyBatch(copyOf(rig.batches[markP]))
    expect(isAlive(oldKR)).toBe(false)
    expectCode(() => replicaP.update(() => { oldKR.push(2) })(), 'DEAD_INSTANCE')
  })

  it('inside the step the dropped collection is detached, and a refused step gives it back (pending Daniel)', () => {
    const o: any = observable({ xs: null, n: 1 })
    write(() => { o.xs = [1] })
    const path = '/' + idOf(o) + '/xs'
    const before = rig.batches.length
    write(() => {
      const old = o.xs
      o.xs = null
      old.push(2) // detached, still writable, not published
    })
    expect(rig.batches).toHaveLength(before + 1)
    expect(rig.batches[before].patches).toEqual([{ op: 'remove', path }])

    write(() => { o.xs = [1] })
    const count = rig.batches.length
    let old: any
    expectCode(() => write(() => {
      old = o.xs
      o.xs = null
      old.push(2)
      o.n = 'wrong'
    }), 'INVALID_VALUE')
    expect(rig.batches).toHaveLength(count)
    expect(isAlive(old)).toBe(true)
    expect(old.toArray()).toEqual([1])
    expect(o.xs.toArray()).toEqual([1])
  })

  // ---- rule 8: moving the object of an added key away removes the key ----

  it('moving the object of an added key away removes the key (pending Daniel)', () => {
    const a: any = observable({ a: 1 })
    write(() => { a.k = { y: 1 } })
    const b: any = observable({ slot: null })
    const seen: string[][] = []
    autorun(() => { seen.push(keys(a)) })
    const replica = replicaOfShared(rig.c)
    const mark = rig.batches.length
    const before = hydrationState()
    write(() => { b.slot = a.k })
    expect(keys(a)).toEqual(['a'])
    expect(seen).toEqual([['a', 'k'], ['a']]) // woken once
    expect(b.slot.y).toBe(1)
    const batch = rig.batches[mark]
    expect(batch.patches.map((p: any) => p.op)).toEqual(['move', 'move']) // through the limbo, no remove
    follow(replica, mark)
    sameHydration(replica)
    expect(keys(replica.root.at(0))).toEqual(['a'])
    replaysBothWays(before, hydrationState(), batch)

    // written again in the same step, the key goes to the end
    const e: any = observable({ a: 1 })
    write(() => { e.k = { y: 1 }; e.j = 2 })
    const f: any = observable({ slot: null })
    write(() => { f.slot = e.k; e.k = { y: 3 } })
    expect(keys(e)).toEqual(['a', 'j', 'k'])
  })

  // ---- rule 9: a collection that comes or goes is one patch ----

  it('a list of objects put into a field created as null, and into an added key, is one add', () => {
    const o: any = observable({ v: null, a: 1 })
    const replica = replicaOfShared(rig.c)
    let mark = rig.batches.length
    let before = hydrationState()
    write(() => { o.v = [{ t: 'x' }] })
    let batch = rig.batches[mark]
    expect(batch.patches.map((p: any) => p.op)).toEqual(['add'])
    expect(batch.patches[0].path).toBe('/' + idOf(o) + '/v')
    expect(JSON.stringify(batch.patches[0].value)).toContain('"t":"x"')
    follow(replica, mark)
    sameHydration(replica)
    replaysBothWays(before, hydrationState(), batch)

    mark = rig.batches.length
    before = hydrationState()
    write(() => { o.k = new Map([['a', { x: 1 }]]) })
    batch = rig.batches[mark]
    expect(batch.patches.map((p: any) => p.op)).toEqual(['add'])
    expect(batch.patches[0].path).toBe('/' + idOf(o) + '/k')
    expect(JSON.stringify(batch.patches[0].value)).toContain('"x":1')
    follow(replica, mark)
    sameHydration(replica)
    replaysBothWays(before, hydrationState(), batch)

    // the way out: one remove each
    mark = rig.batches.length
    write(() => { o.v = null })
    expect(rig.batches[mark].patches).toEqual([{ op: 'remove', path: '/' + idOf(o) + '/v' }])
    write(() => { remove(o, 'k') })
    expect(rig.batches[mark + 1].patches).toEqual([{ op: 'remove', path: '/' + idOf(o) + '/k' }])
    follow(replica, mark)
    sameHydration(replica)
  })

  // ---- rule 11: the inverse wire form is the object before the step ----

  it('the inverse of a removal gives back the keys the object had before the step', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 'x' })
    const mark = rig.batches.length
    const id = idOf(o)
    write(() => { remove(o, 'k'); destroy(o) })
    const readd = rig.batches[mark].inverse.find((p: any) => p.op === 'add' && p.value && p.value.$id === id)
    expect(readd).toBeDefined()
    expect(readd.value.$added).toEqual([{ $key: 'k', value: 'x' }])

    const p: any = observable({ a: 1 })
    const markP = rig.batches.length
    const idP = idOf(p)
    write(() => { p.j = 1; destroy(p) })
    const readdP = rig.batches[markP].inverse.find((q: any) => q.op === 'add' && q.value && q.value.$id === idP)
    expect(readdP).toBeDefined()
    expect('$added' in readdP.value).toBe(false)
    expect(JSON.stringify(readdP.value)).not.toContain('"j"')
  })

  // ---- rule 4, deeper: a waiting null below a value of the same batch ----

  it('a waiting null below a $nullable value is accepted by the replica, which ends equal', () => {
    const c: any = observable({ x: 1 })
    const replica = replicaOfShared(rig.c)
    const mark = rig.batches.length
    write(() => {
      const p: any = observable({ h: null })
      p.h = { child: c }
    })
    follow(replica, mark)
    sameHydration(replica)
    expect(JSON.stringify(replica.getSnapshot())).toBe(JSON.stringify(rig.c.getSnapshot()))
  })

  it('a waiting null below a collection item of a new object is accepted by the replica, which ends equal', () => {
    const c: any = observable({ x: 1 })
    const replica = replicaOfShared(rig.c)
    const mark = rig.batches.length
    write(() => {
      const p: any = observable({ xs: [] })
      p.xs.push({ child: c })
    })
    follow(replica, mark)
    sameHydration(replica)
    expect(JSON.stringify(replica.getSnapshot())).toBe(JSON.stringify(rig.c.getSnapshot()))
  })

  it('a waiting null below an added key of a new object is accepted by the replica, which ends equal', () => {
    const c: any = observable({ x: 1 })
    const replica = replicaOfShared(rig.c)
    const mark = rig.batches.length
    write(() => {
      const p: any = observable({})
      p.k = { child: c }
    })
    follow(replica, mark)
    sameHydration(replica)
    expect(JSON.stringify(replica.getSnapshot())).toBe(JSON.stringify(rig.c.getSnapshot()))
  })

  it('a waiting null in a row pushed into a list of a hydrated replica is accepted, which ends equal', () => {
    const c: any = observable({ x: 1 })
    const q: any = observable({ rows: [{ h: null }] })
    const replica = replicaOfShared(rig.c)
    const forging = replicaOfShared(rig.c)
    const mark = rig.batches.length
    write(() => { q.rows.push({ h: { child: c } }) })
    follow(replica, mark)
    sameHydration(replica)
    expect(JSON.stringify(replica.getSnapshot())).toBe(JSON.stringify(rig.c.getSnapshot()))

    // without its move, the same add is still BAD_PATCH
    const forged = copyOf(rig.batches[mark])
    forged.patches = forged.patches.filter((x: any) => x.op !== 'move')
    expectCode(() => forging.applyBatch(forged), 'BAD_PATCH')
  })

  // ---- rule 7 and the batch: a move into a collection dropped inside the step ----

  it('an object moved into a collection dropped in the same step is not published as moved: the batch is valid for a replica', () => {
    const o: any = observable({ xs: null })
    write(() => { o.xs = [{ a: 1 }] })
    const t: any = observable({ a: 2 })
    const replica = replicaOfShared(rig.c)
    const mark = rig.batches.length
    const before = hydrationState()
    write(() => {
      const old = o.xs
      o.xs = null
      old.push(t)
    })
    const batch = rig.batches[mark]
    expect(batch.patches.some((p: any) => p.op === 'move')).toBe(false)
    expect(batch.patches.some((p: any) => p.op === 'remove' && p.path === '/' + idOf(o) + '/xs')).toBe(true)
    follow(replica, mark) // no BAD_PATCH
    sameHydration(replica)
    expect(isAlive(t)).toBe(false) // the source and the replica agree: t is removed
    expect(JSON.stringify(rig.c.getHydration())).not.toContain('"a":2')
    expect(JSON.stringify(replica.getHydration())).not.toContain('"a":2')
    replaysBothWays(before, hydrationState(), batch)
  })

  // ---- rule 7 through emitOpen: what is written to the moved object after it joined a dropped collection ----

  it('an object moved into a dropped collection then given an added key publishes nothing under the dropped field, and a replica ends equal', () => {
    const o: any = observable({ xs: null })
    write(() => { o.xs = [{ a: 1 }] })
    const t: any = observable({ a: 2 })
    const replica = replicaOfShared(rig.c)
    const mark = rig.batches.length
    const before = hydrationState()
    write(() => {
      const old = o.xs
      o.xs = null
      old.push(t)
      t.extra = 1
    })
    const batch = rig.batches[mark]
    const under = '/' + idOf(o) + '/xs/'
    expect(batch.patches.some((p: any) => p.path.startsWith(under))).toBe(false)
    expect(batch.patches.some((p: any) => p.op === 'remove' && p.path === '/' + idOf(o) + '/xs')).toBe(true)
    follow(replica, mark) // no BAD_PATCH
    sameHydration(replica)
    expect(JSON.stringify(replica.getSnapshot())).toBe(JSON.stringify(rig.c.getSnapshot()))
    replaysBothWays(before, hydrationState(), batch)
  })

  it('an object moved into a dropped collection then given a field created as null that takes a list publishes nothing under the dropped field', () => {
    const o: any = observable({ xs: null })
    write(() => { o.xs = [{ a: 1, ys: null }] })
    const t: any = observable({ a: 2, ys: null })
    const replica = replicaOfShared(rig.c)
    const mark = rig.batches.length
    const before = hydrationState()
    write(() => {
      const old = o.xs
      o.xs = null
      old.push(t)
      t.ys = [1]
    })
    const batch = rig.batches[mark]
    const under = '/' + idOf(o) + '/xs/'
    expect(batch.patches.some((p: any) => p.path.startsWith(under))).toBe(false)
    follow(replica, mark) // no BAD_PATCH
    sameHydration(replica)
    expect(JSON.stringify(replica.getSnapshot())).toBe(JSON.stringify(rig.c.getSnapshot()))
    replaysBothWays(before, hydrationState(), batch)
  })

  // ---- rules 5 and 11: a Map emptied in the step it was given keys ----

  it('a Map whose keys were fixed to numbers and emptied in the same step is wired with pending keys, and a string key follows', () => {
    const o: any = observable({ m: null })
    const replica = replicaOfShared(rig.c)
    const mark = rig.batches.length
    write(() => {
      o.m = new Map()
      o.m.set(1, 'x')
      o.m.delete(1)
    })
    const added = rig.batches[mark].patches.find((p: any) => p.op === 'add' && p.path === '/' + idOf(o) + '/m')
    expect(added).toBeDefined()
    expect(added.value.$keys).toBeUndefined() // pending keys: the step kept no number key
    expect(added.keys).toBeUndefined()
    follow(replica, mark)
    sameHydration(replica)

    const mark2 = rig.batches.length
    write(() => { o.m.set('a', 'y') })
    follow(replica, mark2) // the replica accepts a string key, no BAD_PATCH
    sameHydration(replica)
    expect(JSON.stringify(replica.getSnapshot())).toBe(JSON.stringify(rig.c.getSnapshot()))
    expect(o.m.get('a')).toBe('y')
  })

  // ---- rule 9, in the inverse ----

  it('the inverse of a list of objects put into a field created as null is one remove', () => {
    const o: any = observable({ v: null, a: 1 })
    const mark = rig.batches.length
    write(() => { o.v = [{ t: 'x' }] })
    expect(rig.batches[mark].inverse).toEqual([{ op: 'remove', path: '/' + idOf(o) + '/v' }])

    write(() => { o.k = new Map([['a', { x: 1 }]]) })
    expect(rig.batches[mark + 1].inverse).toEqual([{ op: 'remove', path: '/' + idOf(o) + '/k' }])
  })

  // ---- rule 11: the kind of the keys in an inverse ----

  it('the inverse of a removed Map whose key kind was pending before the step has no $keys', () => {
    const o: any = observable({ m: null })
    write(() => { o.m = new Map() })
    const mark = rig.batches.length
    const path = '/' + idOf(o) + '/m'
    write(() => {
      o.m.set(1, 'x') // would fix number keys, but the step drops the map
      o.m = null
    })
    const readd = rig.batches[mark].inverse.find((p: any) => p.op === 'add' && p.path === path)
    expect(readd).toBeDefined()
    expect(readd.keys).toBeUndefined()
    expect(readd.value.$keys).toBeUndefined()
    expect(readd.value.$map).toEqual([])
  })

  it('the inverse of a removed Map whose keys were fixed to numbers before the step keeps $keys', () => {
    const o: any = observable({ m: null })
    write(() => { o.m = new Map([[1, 'a']]) })
    const mark = rig.batches.length
    const path = '/' + idOf(o) + '/m'
    write(() => { o.m = null })
    const readd = rig.batches[mark].inverse.find((p: any) => p.op === 'add' && p.path === path)
    expect(readd).toBeDefined()
    expect(readd.value.$keys).toBe('number')
    expect(readd.value.$map).toEqual([{ $key: '1', value: 'a' }])
  })

  // ---- S4, the guard: every $ property of a node is an own property from its construction ----

  describe('every $ property of a node is an own property after observable(v), whatever the kind of field', () => {
    const dollarKeys = (node: any): string[] => Object.getOwnPropertyNames(node).filter(k => k[0] === '$').sort()
    /** The own `$` names of each node, taken twice: after construction, then after every kind of use. */
    const guard = (nodes: () => any[], use: () => void): void => {
      const before = nodes().map(dollarKeys)
      use()
      expect(nodes().map(dollarKeys)).toEqual(before)
    }
    const modelNames = ['$c', '$chans', '$id', '$live', '$parent', '$pkey', '$t', '$tn', '$touched', '$v', '$vstep', '$why']
    const collNames = ['$c', '$chans', '$head', '$idx', '$len', '$owner', '$prop', '$tail']

    it('a leaf', () => {
      const o: any = observable({ n: 1, s: 'a', b: true })
      expect(dollarKeys(o)).toEqual(expect.arrayContaining(modelNames))
      guard(() => [o], () => {
        o.n; o.s; o.b
        write(() => { o.n = 2; o.s = 'b'; o.b = false })
        getSnapshot(o)
        autorun(() => { o.n })()
      })
    })

    it('a field created as null, before and after its type is fixed', () => {
      const o: any = observable({ v: null })
      expect(dollarKeys(o)).toEqual(expect.arrayContaining(modelNames))
      guard(() => [o], () => {
        write(() => { o.v = 5 })
        write(() => { o.v = null })
        write(() => { o.v = 6 })
        getSnapshot(o)
      })
    })

    it('a nested object', () => {
      const o: any = observable({ child: { x: 1, deeper: { y: 2 } } })
      guard(() => [o, o.child, o.child.deeper], () => {
        write(() => { o.child.x = 2; o.child.deeper.y = 3 })
        getSnapshot(o)
      })
    })

    it('a list', () => {
      const o: any = observable({ xs: [{ a: 1 }], ns: [1] })
      expect(dollarKeys(o.xs)).toEqual(expect.arrayContaining(collNames))
      guard(() => [o, o.xs, o.xs.at(0), o.ns], () => {
        write(() => { o.xs.push({ a: 2 }); o.ns.push(2); o.xs.at(0).a = 5 })
        write(() => { o.ns.pop() })
        getSnapshot(o)
      })
    })

    it('a Map', () => {
      const o: any = observable({ m: new Map([['a', { x: 1 }]]) })
      expect(dollarKeys(o.m)).toEqual(expect.arrayContaining(collNames))
      guard(() => [o, o.m, o.m.get('a')], () => {
        write(() => { o.m.set('b', { x: 2 }); o.m.get('a').x = 3 })
        write(() => { o.m.delete('b') })
        getSnapshot(o)
      })
    })

    it('a Set', () => {
      const o: any = observable({ s: new Set([1]) })
      expect(dollarKeys(o.s)).toEqual(expect.arrayContaining(collNames))
      guard(() => [o, o.s], () => {
        write(() => { o.s.add(2) })
        write(() => { o.s.delete(1) })
        getSnapshot(o)
      })
    })

    it('an added key, a leaf and an object', () => {
      const o: any = observable({ a: 1 })
      write(() => { o.k = 1; o.j = { y: 1 } })
      guard(() => [o, o.j], () => {
        write(() => { o.k = 2; o.j.y = 2 })
        write(() => { remove(o, 'k') })
        write(() => { o.k = [1] })
        getSnapshot(o)
        keys(o)
      })
    })

    it('a replica built from a hydration, then fed by a batch', () => {
      const o: any = observable({ v: null, xs: [] })
      const replica = replicaOfShared(rig.c)
      const mark = rig.batches.length
      write(() => { o.v = { x: 1 }; o.xs.push(1); o.k = 'x' })
      const node = replica.root.at(0)
      const before = dollarKeys(node)
      follow(replica, mark)
      expect(dollarKeys(node)).toEqual(before)
      expect(dollarKeys(node.xs)).toEqual(expect.arrayContaining(collNames))
    })
  })
})

// ---- a replica applies every batch the source emits and ends equal: a key added with an OBJECT value ---------------
// Found by the bench (bench/mixed-repro.js): the add of such a key was ignored on a replica, which then differed from the
// source, and the next patch on that key threw BAD_PATCH "no field". A scalar or a list value worked. (choices 57, 59)

describe('a replica applies every batch the source emits and ends equal: a key added with an object value', () => {
  const follow = (replica: any, from: number): void => {
    for (let i = from; i < rig.batches.length; i++) replica.applyBatch(copyOf(rig.batches[i]))
  }
  const sameState = (replica: any): void => {
    expect(JSON.stringify(replica.getSnapshot())).toBe(JSON.stringify(rig.c.getSnapshot()))
    expect(JSON.stringify(replica.getHydration())).toBe(JSON.stringify(rig.c.getHydration()))
  }

  it('the replica applies the add of a key holding an object, ends equal, and follows a later write to a field of it', () => {
    const o: any = observable({ a: 1 })
    const replica = replicaOfShared(rig.c)
    const mark = rig.batches.length
    write(() => { o.k = { z: 0 } })
    follow(replica, mark)
    expect(replica.getSnapshot()).toEqual(rig.c.getSnapshot())
    expect(getSnapshot(replica.root.at(0))).toEqual({ a: 1, k: { z: 0 } })
    sameState(replica)

    const mark2 = rig.batches.length
    write(() => { o.k.z = 5 })
    follow(replica, mark2) // no BAD_PATCH "no field"
    expect(replica.root.at(0).k.z).toBe(5)
    expect(replica.getSnapshot()).toEqual(rig.c.getSnapshot())
    sameState(replica)
  })

  it('the same, with a replica hydrated before the object existed (the batch of the creation is applied too)', () => {
    const replica = replicaOfShared(rig.c)
    const mark = rig.batches.length
    const o: any = observable({ a: 1 })
    write(() => { o.k = { z: 0 } })
    write(() => { o.k.z = 5 })
    follow(replica, mark)
    expect(replica.getSnapshot()).toEqual(rig.c.getSnapshot())
    expect(replica.root.at(0).k.z).toBe(5)
    sameState(replica)
  })

  it('an object nested two levels under the added key is followed, and so is a write to its deepest field', () => {
    const o: any = observable({ a: 1 })
    const replica = replicaOfShared(rig.c)
    const mark = rig.batches.length
    write(() => { o.k = { inner: { z: 0 } } })
    write(() => { o.k.inner.z = 7 })
    follow(replica, mark)
    expect(getSnapshot(replica.root.at(0))).toEqual({ a: 1, k: { inner: { z: 7 } } })
    sameState(replica)
  })

  it('an object holding a list under the added key is followed, and so is a push to that list', () => {
    const o: any = observable({ a: 1 })
    const replica = replicaOfShared(rig.c)
    const mark = rig.batches.length
    write(() => { o.k = { xs: [1] } })
    write(() => { o.k.xs.push(2) })
    follow(replica, mark)
    expect(getSnapshot(replica.root.at(0))).toEqual({ a: 1, k: { xs: [1, 2] } })
    expect(replica.root.at(0).k.xs.toArray()).toEqual([1, 2])
    sameState(replica)
  })

  it('a key added with an object, then its object replaced in the next step, ends equal', () => {
    const o: any = observable({ a: 1 })
    const replica = replicaOfShared(rig.c)
    const mark = rig.batches.length
    write(() => { o.k = { z: 0 } })
    write(() => { o.k = { z: 1 } })
    follow(replica, mark)
    expect(getSnapshot(replica.root.at(0))).toEqual({ a: 1, k: { z: 1 } })
    sameState(replica)
    const mark2 = rig.batches.length
    write(() => { o.k.z = 2 })
    follow(replica, mark2)
    expect(replica.root.at(0).k.z).toBe(2)
    sameState(replica)
  })

  it('a key added with an object, then removed in the next step, ends equal', () => {
    const o: any = observable({ a: 1 })
    const replica = replicaOfShared(rig.c)
    const mark = rig.batches.length
    write(() => { o.k = { z: 0 } })
    write(() => { remove(o, 'k') })
    follow(replica, mark)
    expect(keys(replica.root.at(0))).toEqual(['a'])
    sameState(replica)
  })
})

