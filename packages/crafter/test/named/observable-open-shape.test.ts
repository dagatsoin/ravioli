/**
 * observable() with an OPEN SHAPE (Daniel, Q5 and Q6, 2026-12-19; plan CRAFTER-PLAN.md "Reprise samedi"):
 * - a field of unknown type (`null`, empty list, empty Map, empty Set) is "pending": its type is fixed by the first
 *   real value; the type is kept per instance, so two objects of one shape may fix different types;
 * - a key added after creation is accepted and observable, its type fixed by its first value;
 * - afterwards a value of another type is refused (INVALID_VALUE, the step refused, the state unchanged);
 *   a field created as `null` stays nullable;
 * - `Object.keys(obj)` and spread do NOT see added keys (wanted); `keys(obj)` gives them and is observed;
 * - reading an absent key gives `undefined` and registers the reader on the presence of that key;
 * - adding gives `add /path/k`, `delete obj.k` gives `remove /path/k`, the inverse is the opposite, a replica does the
 *   same, a snapshot holds the key;
 * - a refused step has neither added a key nor fixed a type (full rollback).
 * Public API assumed: see observable-rig.ts. Written before the code: red until observable() exists.
 * The error for a value of another type is INVALID_VALUE (spec/API.md section 7, "wrong runtime type").
 */
import { action, autorun, computed, getSnapshot, idOf, keys, observable, sharedContainer } from '../../src'
import { applyPatches, fingerprint } from '../replay/tools/applier'
import { expectCode } from './fixtures'
import { copyOf, freshShared, patchAtKey, replicaOfShared } from './observable-rig'

let rig: ReturnType<typeof freshShared>
beforeEach(() => { rig = freshShared() })

const write = (fn: () => void): void => action(fn)()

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
    expect(rig.batches).toHaveLength(0)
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
    expect(rig.batches).toHaveLength(1)
    expect(rig.batches[0].patches).toEqual([{ op: 'replace', path: expect.stringMatching(/\/v$/), value: 5 }])
  })

  it('a pending type that is refused is not fixed: a rollback leaves it pending', () => {
    const o: any = observable({ v: null, xs: [], n: 1 })
    expectCode(() => write(() => { o.v = 5; o.xs.push(1); o.n = 'wrong' }), 'INVALID_VALUE')
    expect(o.v).toBeNull()
    expect(o.xs.length).toBe(0)
    write(() => { o.v = 'now a string'; o.xs.push('now strings') })
    expect([o.v, o.xs.toArray()]).toEqual(['now a string', ['now strings']])
    expect(rig.batches).toHaveLength(1)
  })

  it('an action that throws after fixing a type leaves it pending', () => {
    const o: any = observable({ v: null })
    expect(() => action(() => { o.v = 5; throw new Error('boom') })()).toThrow('boom')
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
    write(() => { delete o.k })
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

  it('adding, writing or deleting an added key outside an action throws WRITE_OUTSIDE_STEP, state unchanged', () => {
    const o: any = observable({ a: 1 })
    expectCode(() => { o.k = 1 }, 'WRITE_OUTSIDE_STEP')
    expect(o.k).toBeUndefined()
    write(() => { o.k = 1 })
    expectCode(() => { o.k = 2 }, 'WRITE_OUTSIDE_STEP')
    expectCode(() => { delete o.k }, 'WRITE_OUTSIDE_STEP')
    expect(o.k).toBe(1)
    expect(rig.batches).toHaveLength(1)
  })

  it('a declared key cannot be deleted (an error, code left open), and writing undefined to a key is refused (use delete)', () => {
    const o: any = observable({ a: 1 })
    expect(() => write(() => { delete o.a })).toThrow()
    expect(o.a).toBe(1)
    write(() => { o.k = 1 })
    expectCode(() => write(() => { o.k = undefined }), 'INVALID_VALUE')
    expect(o.k).toBe(1)
  })

  it('deleting a key that is absent is not a change and makes no batch', () => {
    const o: any = observable({ a: 1 })
    write(() => { delete o.nope })
    expect(rig.batches).toHaveLength(0)
  })

  it('an add then a delete of the same key in one action is no change: no batch', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 1; delete o.k })
    expect(rig.batches).toHaveLength(0)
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
  it('Object.keys and spread give the declared keys only, keys(obj) gives all, in insertion order', () => {
    const o: any = observable({ a: 1, b: 2 })
    write(() => { o.k = 'x'; o.j = 'y' })
    expect(Object.keys(o)).toEqual(['a', 'b'])
    expect({ ...o }).toEqual({ a: 1, b: 2 })
    expect(keys(o)).toEqual(['a', 'b', 'k', 'j'])
  })

  it('keys(obj) follows deletions and a re-add goes to the end', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 1; o.j = 1 })
    write(() => { delete o.k })
    expect(keys(o)).toEqual(['a', 'j'])
    write(() => { o.k = 2 })
    expect(keys(o)).toEqual(['a', 'j', 'k'])
  })

  it('a reader of keys(obj) is woken by an add and by a delete, once per action, not by a value write', () => {
    const o: any = observable({ a: 1 })
    const seen: string[][] = []
    autorun(() => { seen.push(keys(o)) })
    write(() => { o.k = 1 })
    write(() => { o.k = 2 })
    write(() => { o.a = 5 })
    write(() => { o.j = 1; o.i = 1 })
    write(() => { delete o.k })
    expect(seen).toEqual([['a'], ['a', 'k'], ['a', 'k', 'j', 'i'], ['a', 'j', 'i']])
  })

  it('a rolled back add wakes the reader of keys(obj) never', () => {
    const o: any = observable({ a: 1 })
    let runs = 0
    autorun(() => { runs++; void keys(o) })
    expect(() => action(() => { o.k = 1; throw new Error('x') })()).toThrow('x')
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
    write(() => { delete o.k })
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
    write(() => { delete o.k })
    expect(c.get()).toBe('none')
  })

})

describe('batches: add and remove of a key, inverse, replica, snapshot', () => {
  it('adding a key emits add /path/k with its value; the inverse is a remove of the same path', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 'x' })
    expect(rig.batches).toHaveLength(1)
    const add = patchAtKey(rig.batches[0], 'k')
    expect(add).toBeDefined()
    expect(add.op).toBe('add')
    expect(add.value).toBe('x')
    const undo = patchAtKey({ patches: rig.batches[0].inverse }, 'k')
    expect(undo).toEqual({ op: 'remove', path: add.path })
  })

  it('deleting a key emits remove /path/k; the inverse is an add of the value it had', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 'x' })
    write(() => { delete o.k })
    const remove = patchAtKey(rig.batches[1], 'k')
    expect(remove).toEqual({ op: 'remove', path: patchAtKey(rig.batches[0], 'k').path })
    const undo = patchAtKey({ patches: rig.batches[1].inverse }, 'k')
    expect(undo.op).toBe('add')
    expect(undo.path).toBe(remove.path)
    expect(undo.value).toBe('x')
  })

  it('rewriting an added key emits a replace, not an add', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 1 })
    write(() => { o.k = 2 })
    expect(patchAtKey(rig.batches[1], 'k')).toEqual({ op: 'replace', path: patchAtKey(rig.batches[0], 'k').path, value: 2 })
  })

  it('an added key that holds a list or a Map emits an add of its wire form', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.xs = [1, 2] })
    const add = patchAtKey(rig.batches[0], 'xs')
    expect(add.op).toBe('add')
    expect(JSON.stringify(add.value)).toContain('$list')
  })

  it('the batch replays on the hydration taken before (reference applier), and its inverse gives it back', () => {
    const o: any = observable({ a: 1 })
    const before = copyOf(rig.c.getHydration().state)
    write(() => { o.k = 'x'; o.j = 2; o.a = 3 })
    const after = copyOf(rig.c.getHydration().state)
    const b = rig.batches[0]
    expect(fingerprint(applyPatches(before, copyOf(b.patches)))).toBe(fingerprint(after))
    expect(fingerprint(applyPatches(after, copyOf(b.inverse)))).toBe(fingerprint(before))
    write(() => { delete o.k })
    const gone = copyOf(rig.c.getHydration().state)
    expect(fingerprint(applyPatches(after, copyOf(rig.batches[1].patches)))).toBe(fingerprint(gone))
  })

  it('a replica that applies the batches adds and removes the same key, and ends in the same state', () => {
    const o: any = observable({ a: 1 })
    const replica = replicaOfShared(rig.c)
    write(() => { o.k = 'x' })
    replica.applyBatch(copyOf(rig.batches[0]))
    expect(replica.getSnapshot()).toEqual(rig.c.getSnapshot())
    expect(JSON.stringify(replica.getHydration())).toBe(JSON.stringify(rig.c.getHydration()))
    write(() => { delete o.k })
    replica.applyBatch(copyOf(rig.batches[1]))
    expect(replica.getSnapshot()).toEqual(rig.c.getSnapshot())
    expect(JSON.stringify(replica.getHydration())).toBe(JSON.stringify(rig.c.getHydration()))
  })

  it('on a replica the type of the added key is the one of its first value: a replace of another type is BAD_PATCH', () => {
    const o: any = observable({ a: 1 })
    const replica = replicaOfShared(rig.c)
    write(() => { o.k = 5 })
    const added = copyOf(rig.batches[0])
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
    const added = copyOf(rig.batches[0])
    replica.applyBatch(added)
    const before = JSON.stringify(replica.getHydration())
    const path = patchAtKey(added, 'k').path
    expectCode(() => replica.applyBatch({ id: replica.batchId + 1, origin: 'p', patches: [{ op: 'add', path, value: 2 }] }), 'BAD_PATCH')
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
    write(() => { delete o.k })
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
    const add = patchAtKey(rig.batches[0], 'k', 'add')
    expect(add.path.endsWith('/child/k')).toBe(true)
  })
})

describe('deterministic ids', () => {
  const build = (): string[] => {
    const a: any = observable({ child: { x: 1 }, items: [{ t: 'a' }, { t: 'b' }] })
    const b: any = observable({ n: 1 })
    action(() => { a.items.push({ t: 'c' }); a.extra = { deep: 1 } })()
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

  it('a refused action leaves no trace: the replayed one mints the same ids', () => {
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
  it('a refused action adds no key: reading undefined, keys unchanged, no batch', () => {
    const o: any = observable({ a: 1 })
    expectCode(() => write(() => { o.k = 1; o.j = 'x'; o.a = 'wrong' }), 'INVALID_VALUE')
    expect(o.k).toBeUndefined()
    expect(o.j).toBeUndefined()
    expect(keys(o)).toEqual(['a'])
    expect(getSnapshot(o)).toEqual({ a: 1 })
    expect(rig.batches).toHaveLength(0)
    expect(rig.c.batchId).toBe(0)
  })

  it('a refused action fixes no type for a key: the same key then takes another type', () => {
    const o: any = observable({ a: 1 })
    expect(() => action(() => { o.k = 1; throw new Error('boom') })()).toThrow('boom')
    write(() => { o.k = 'now a string' })
    expect(o.k).toBe('now a string')
  })

  it('a refused action does not delete a key', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 1 })
    expect(() => action(() => { delete o.k; throw new Error('boom') })()).toThrow('boom')
    expect(o.k).toBe(1)
    expect(keys(o)).toEqual(['a', 'k'])
  })

  it('a refused action does not change the fixed type of a key', () => {
    const o: any = observable({ a: 1 })
    write(() => { o.k = 1 })
    expect(() => action(() => { delete o.k; o.k = 'x'; throw new Error('boom') })()).toThrow('boom')
    expectCode(() => write(() => { o.k = 'x' }), 'INVALID_VALUE')
    expect(o.k).toBe(1)
  })

  it('a doomed root action (an inner action failed, the outer caught it) adds no key', () => {
    const o: any = observable({ a: 1 })
    const inner = action(() => { o.k = 1; throw new Error('inner') })
    expectCode(() => action(() => { try { inner() } catch { /* swallowed */ } })(), 'STEP_DOOMED')
    expect(o.k).toBeUndefined()
    expect(rig.batches).toHaveLength(0)
  })

  it('a refused action wakes no reader of the key, of its presence or of keys(obj)', () => {
    const o: any = observable({ a: 1 })
    let reads = 0
    let ks = 0
    autorun(() => { reads++; void o.k })
    autorun(() => { ks++; void keys(o) })
    expectCode(() => write(() => { o.k = 1; o.a = 'wrong' }), 'INVALID_VALUE')
    expect([reads, ks]).toEqual([1, 1])
  })

  it('a refused action on two objects rolls back the keys and the types of both', () => {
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
    expect(rig.batches.map(b => b.id)).toEqual([1, 2])
    expect(sharedContainer().batchId).toBe(2)
  })
})
