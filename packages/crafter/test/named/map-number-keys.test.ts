/**
 * Maps with number keys (spec/API.md choice 56, point 3; section 5 "Number keys", section 6 "Paths" and "Wire form"):
 * `map(V, { key: 'number' })`. RED until `map` takes the option. Public API only. The numbers below are those of the
 * choice's list of tests (25 to 40).
 *
 * Test 40 (choice 55: an entry) is red until the reconciliation lot is in the code.
 */
import { createContainer, map, model, str } from '../../src'
import { copyOf, expectBatchReplays, expectCode, feed, replicaOf, rigOf, Todo, todo, wireOf } from './fixtures'

const N = model('N', { m: map(str, { key: 'number' }), byId: map(Todo, { key: 'number' }), t: map(str) })

const rig = (input: any = {}, options: any = { inverse: true }): any => rigOf(N, input, options)

const keysOf = (m: any): any[] => Array.from(m.keys())

/** `write` in a step is INVALID_VALUE: the step is refused, the state and the wire are as they were, no batch. */
function expectRefused(input: any, write: (root: any, c: any) => void): void {
  const { c, root, batches } = rig(input)
  const snap = JSON.stringify(c.getSnapshot())
  const wire = JSON.stringify(c.getHydration())
  expectCode(() => c.transaction(() => write(root, c)), 'INVALID_VALUE')
  expect(JSON.stringify(c.getSnapshot())).toBe(snap)
  expect(JSON.stringify(c.getHydration())).toBe(wire)
  expect(batches).toHaveLength(0)
}

describe('the keys of a number map', () => {
  it('25. set, get, has, delete, size; keys, entries and forEach give numbers, in insertion order', () => {
    const { c, root } = rig()
    c.transaction(() => { root.m.set(2, 'b'); root.m.set(1, 'a'); root.m.set(10, 'j') })
    expect(root.m.size).toBe(3)
    expect(keysOf(root.m)).toEqual([2, 1, 10])
    expect(Array.from(root.m.entries())).toEqual([[2, 'b'], [1, 'a'], [10, 'j']])
    expect(Array.from(root.m)).toEqual([[2, 'b'], [1, 'a'], [10, 'j']])
    expect(Array.from(root.m.values())).toEqual(['b', 'a', 'j'])
    const seen: any[] = []
    root.m.forEach((v: string, k: number) => { seen.push([k, v]) })
    expect(seen).toEqual([[2, 'b'], [1, 'a'], [10, 'j']])
    expect(root.m.get(1)).toBe('a')
    expect(root.m.has(10)).toBe(true)
    expect(root.m.has(3)).toBe(false)
    c.transaction(() => { expect(root.m.delete(1)).toBe(true); expect(root.m.delete(1)).toBe(false) })
    expect(keysOf(root.m)).toEqual([2, 10])
    expect(root.m.size).toBe(2)
  })

  it('26. -0 is the key 0', () => {
    const { c, root } = rig()
    c.transaction(() => { root.m.set(-0, 'z') })
    expect(root.m.get(0)).toBe('z')
    expect(root.m.has(0)).toBe(true)
    expect(root.m.has(-0)).toBe(true)
    expect(Object.is(keysOf(root.m)[0], 0)).toBe(true)
    expect(c.getSnapshot().m).toEqual({ 0: 'z' })
    expect(wireOf(c).m.$map[0].$key).toBe('0')
    c.transaction(() => { root.m.set(0, 'y') })
    expect(root.m.size).toBe(1)
    expect(root.m.get(-0)).toBe('y')
  })

  it('27. NaN and the infinities are refused as keys: INVALID_VALUE, the step refused', () => {
    for (const bad of [NaN, Infinity, -Infinity]) {
      expectRefused({ m: { 1: 'a' } }, root => { root.m.set(bad, 'x') })
    }
  })

  it('28. a text key in a number map and a number key in a text map: INVALID_VALUE on set; absent on get, has, delete', () => {
    const { c, root, batches } = rig({ t: { 1: 'x' } })
    c.transaction(() => { root.m.set(1, 'a') })
    expect(root.m.get('1')).toBeUndefined()
    expect(root.m.has('1')).toBe(false)
    c.transaction(() => { expect(root.m.delete('1')).toBe(false) })
    expect(root.m.get(1)).toBe('a')
    expect(batches).toHaveLength(1)
    expectCode(() => c.transaction(() => { root.m.set('1', 'b') }), 'INVALID_VALUE')
    expectCode(() => c.transaction(() => { root.m.set('x', 'b') }), 'INVALID_VALUE')
    expect(root.m.get(1)).toBe('a')
    expect(root.m.size).toBe(1)
    expectCode(() => c.transaction(() => { root.t.set(1, 'b') }), 'INVALID_VALUE')
    expect(root.t.get('1')).toBe('x')
    expect(root.t.get(1 as any)).toBeUndefined()
    expect(batches).toHaveLength(1)
  })

  it('29. other keys are refused in both: a boolean, an object, a symbol, a bigint, null, undefined', () => {
    const others = [true, {}, Symbol('k'), (global as any).BigInt(1), null, undefined]
    for (const bad of others) {
      expectRefused({ m: { 1: 'a' }, t: { a: 'x' } }, root => { root.m.set(bad, 'x') })
      expectRefused({ m: { 1: 'a' }, t: { a: 'x' } }, root => { root.t.set(bad, 'x') })
    }
  })

  it('30. paths: the segment is String(key)', () => {
    const { c, root, batches } = rig()
    c.transaction(() => { root.m.set(1, 'a'); root.m.set(2.5, 'b'); root.m.set(-3, 'c'); root.m.set(1e21, 'd') })
    expect(batches).toHaveLength(1)
    const adds = batches[0].patches
    expect(adds.map((p: any) => p.op)).toEqual(['add', 'add', 'add', 'add'])
    expect(adds.map((p: any) => p.path)).toEqual(['/m/1', '/m/2.5', '/m/-3', '/m/1e+21'])
    expect(adds[0]).toEqual({ op: 'add', path: '/m/1', value: 'a', after: null })
    expect(adds[1]).toEqual({ op: 'add', path: '/m/2.5', value: 'b', after: '1' })
    c.transaction(() => { root.m.set(2.5, 'B'); root.m.delete(-3) })
    expect(batches).toHaveLength(2)
    // Emission rule (spec section 6): phase 1 detach (`remove`), phase 2 attach, phase 3 order, phase 4 values
    // (`replace`). So the removal of -3 comes before the replacement of 2.5, as for a map with text keys.
    expect(batches[1].patches).toEqual([
      { op: 'remove', path: '/m/-3' },
      { op: 'replace', path: '/m/2.5', value: 'B' },
    ])
  })

  it('31. wire form: $keys: "number" and each $key the text of its number; the user snapshot is a record', () => {
    const { c, root } = rig()
    expect(wireOf(c).m).toEqual({ $map: [], $keys: 'number' })
    c.transaction(() => { root.m.set(1, 'a') })
    expect(wireOf(c).m).toEqual({ $map: [{ $key: '1', value: 'a' }], $keys: 'number' })
    expect(c.getSnapshot().m).toEqual({ 1: 'a' })
    expect(Object.keys(c.getSnapshot().m)).toEqual(['1'])
    expect(wireOf(c).t).toEqual({ $map: [] })
    expect('$keys' in wireOf(c).t).toBe(false)
    c.transaction(() => { root.t.set('k', 'v') })
    expect('$keys' in wireOf(c).t).toBe(false)
  })

  it('32. hydration round trip: the keys come back as numbers, in order', () => {
    const { c, root } = rig()
    c.transaction(() => { root.m.set(10, 'j'); root.m.set(2, 'b'); root.m.set(1, 'a') })
    const hydration = copyOf(c.getHydration())
    expect(hydration.state.m.$map.map((e: any) => e.$key)).toEqual(['10', '2', '1'])
    const twin: any = createContainer(N, { hydration, origin: 'h' })
    expect(keysOf(twin.root.m)).toEqual([10, 2, 1])
    expect(twin.root.m.get(2)).toBe('b')
    expect(twin.root.m.get('2')).toBeUndefined()
    expect(copyOf(twin.getHydration())).toEqual(hydration)
  })

  it('33. replica: the batches apply; get(1) finds, get("1") does not', () => {
    const { c, root, batches } = rig({ m: { 5: 'e' } })
    const replica = replicaOf(N, c)
    c.transaction(() => { root.m.set(1, 'a'); root.m.set(2.5, 'b') })
    c.transaction(() => { root.m.set(1, 'A'); root.m.delete(5) })
    for (const b of batches) feed(replica, b)
    expect(replica.root.m.get(1)).toBe('A')
    expect(replica.root.m.get('1')).toBeUndefined()
    // By hand, in insertion order (decision D6): start [5]; step 1 adds 1 then 2.5 -> [5, 1, 2.5]; step 2 replaces the
    // value of 1 (its place does not change) and removes 5 -> [1, 2.5]. A `set` of an existing key keeps its place.
    expect(keysOf(root.m)).toEqual([1, 2.5])
    expect(keysOf(replica.root.m)).toEqual([1, 2.5])
    expect(replica.getSnapshot()).toEqual(c.getSnapshot())
    expect(copyOf(replica.getHydration().state)).toEqual(wireOf(c))
  })

  it('34. a received key that is not the canonical text of a finite number is BAD_PATCH, nothing changes', () => {
    const { c, root } = rig({ m: { 1: 'a', 2: 'b' } })
    c.transaction(() => { root.m.set(3, 'c') })
    const wire = wireOf(c)
    const replica = replicaOf(N, c)
    const batch = (patch: any): any => ({ id: replica.batchId + 1, origin: 'p', patches: [patch] })
    const expectUntouched = (): void => {
      expect(copyOf(replica.getHydration().state)).toEqual(wire)
      expect(replica.getSnapshot()).toEqual(c.getSnapshot())
    }
    for (const bad of ['01', '1.0', 'abc', 'NaN', '-0', '']) {
      expectCode(() => replica.applyBatch(batch({ op: 'add', path: `/m/${bad}`, value: 'x', after: null })), 'BAD_PATCH')
      expectUntouched()
    }
    expectCode(() => replica.applyBatch(batch({ op: 'replace', path: '/m/01', value: 'x' })), 'BAD_PATCH')
    expectCode(() => replica.applyBatch(batch({ op: 'remove', path: '/m/01' })), 'BAD_PATCH')
    expectCode(() => replica.applyBatch(batch({ op: 'add', path: '/m/4', value: 'x', after: '01' })), 'BAD_PATCH')
    expectUntouched()
    // control: the canonical form of a key is accepted
    replica.applyBatch(batch({ op: 'add', path: '/m/4', value: 'x', after: '3' }))
    expect(replica.root.m.get(4)).toBe('x')
    // a hydration
    const withKey = (key: string): any => {
      const h = copyOf(c.getHydration())
      h.state.m.$map[0].$key = key
      return h
    }
    expectCode(() => createContainer(N, { hydration: withKey('01'), origin: 'h' }), 'BAD_PATCH')
    expectCode(() => createContainer(N, { hydration: withKey('abc'), origin: 'h' }), 'BAD_PATCH')
    const noKeys = copyOf(c.getHydration())
    delete noKeys.state.m.$keys
    expectCode(() => createContainer(N, { hydration: noKeys, origin: 'h' }), 'BAD_PATCH')
    const wrongKeys = copyOf(c.getHydration())
    wrongKeys.state.t.$keys = 'number'
    expectCode(() => createContainer(N, { hydration: wrongKeys, origin: 'h' }), 'BAD_PATCH')
    createContainer(N, { hydration: copyOf(c.getHydration()), origin: 'h' }) // control
  })

  it('35. input: a record whose keys are the texts of numbers; another key is INVALID_VALUE', () => {
    const { c, root } = rig({ m: { 1: 'a', 2.5: 'b' } })
    expect(keysOf(root.m)).toEqual([1, 2.5])
    expect(root.m.get(2.5)).toBe('b')
    expect(c.getSnapshot().m).toEqual({ 1: 'a', 2.5: 'b' })
    for (const bad of [{ a: 'x' }, { '01': 'x' }, { '1.0': 'x' }, { '-0': 'x' }, { NaN: 'x' }]) {
      expectCode(() => createContainer(N, { input: { m: bad } as any }), 'INVALID_VALUE')
    }
  })

  it('36. a map of models with number keys: the path of a leaf goes through the key', () => {
    const { c, root, batches } = rig()
    c.transaction(() => { root.byId.set(7, c.create(Todo, todo('x'))) })
    expect(batches[0].patches).toHaveLength(1)
    expect(batches[0].patches[0].path).toBe('/byId/7')
    c.transaction(() => { root.byId.get(7).title = 'y' })
    expect(batches[1].patches).toEqual([{ op: 'replace', path: '/byId/7/title', value: 'y' }])
    expect(root.byId.get('7')).toBeUndefined()
    expect(keysOf(root.byId)).toEqual([7])
  })

  it('37. a change of order above the threshold is one reorder whose order holds the texts of the keys', () => {
    const { c, root, batches } = rig({ m: { 1: 'a', 2: 'b', 3: 'c', 4: 'd' } })
    const w0 = wireOf(c)
    c.transaction(() => {
      root.m.clear()
      root.m.set(4, 'd'); root.m.set(3, 'c'); root.m.set(2, 'b'); root.m.set(1, 'a')
    })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'reorder', path: '/m', order: ['4', '3', '2', '1'] }])
    expect(batches[0].inverse).toEqual([{ op: 'reorder', path: '/m', order: ['1', '2', '3', '4'] }])
    expect(keysOf(root.m)).toEqual([4, 3, 2, 1])
    expectBatchReplays(w0, wireOf(c), batches[0].patches)
    const replica = replicaOf(N, rig({ m: { 1: 'a', 2: 'b', 3: 'c', 4: 'd' } }).c)
    feed(replica, batches[0])
    expect(keysOf(replica.root.m)).toEqual([4, 3, 2, 1])
  })

  it('38. observers by key: a reader of get(1) wakes on set(1), not on set(2)', () => {
    const { c, root } = rig({ m: { 1: 'a' } })
    const seen: any[] = []
    c.autorun(() => { seen.push(root.m.get(1)) })
    expect(seen).toEqual(['a'])
    c.transaction(() => { root.m.set(2, 'b') })
    expect(seen).toEqual(['a'])
    c.transaction(() => { root.m.set(1, 'A') })
    expect(seen).toEqual(['a', 'A'])
    c.transaction(() => { root.m.delete(1) })
    expect(seen).toEqual(['a', 'A', undefined])
  })

  it('39. the key option: "string" is the default; anything else is SCHEMA_ERROR at the first container', () => {
    const S = model('S', { m: map(str, { key: 'string' }), d: map(str) })
    const { c, root, batches } = rigOf(S, {})
    c.transaction(() => { root.m.set('a', 'x'); root.d.set('a', 'x') })
    expect(batches[0].patches.map((p: any) => p.path).sort()).toEqual(['/d/a', '/m/a'])
    expect(wireOf(c).m).toEqual(wireOf(c).d)
    expectCode(() => c.transaction(() => { root.m.set(1 as any, 'x') }), 'INVALID_VALUE')
    let Bad: any
    expect(() => { Bad = model('Bad', { m: map(str, { key: 'boolean' } as any) }) }).not.toThrow()
    expectCode(() => createContainer(Bad), 'SCHEMA_ERROR')
  })

  it('40. in an entry (choice 55): a record of number texts reconciles by key', () => {
    const Holder = model('Holder', { n: N })
    const { c, root, batches } = rigOf(Holder, { n: { m: { 1: 'a', 2: 'b', 3: 'c' }, byId: {}, t: {} } }, { inverse: true })
    const m = root.n.m
    // the same record: nothing
    c.transaction(() => { root.n = { m: { '1': 'a', '2': 'b', '3': 'c' }, byId: {}, t: {} } })
    expect(batches).toHaveLength(0)
    expect(root.n.m).toBe(m)
    // one key leaves, one is rewritten, one arrives (a number text with a fraction): the map is the same object
    c.transaction(() => { root.n = { m: { '2': 'B', '3': 'c', '2.5': 'x' }, byId: {}, t: {} } })
    expect(root.n.m).toBe(m)
    expect(keysOf(root.n.m)).toEqual([2, 3, 2.5])
    expect(root.n.m.get(2)).toBe('B')
    expect(root.n.m.get(2.5)).toBe('x')
    expect(root.n.m.has(1)).toBe(false)
    expect(batches).toHaveLength(1)
    const patches = batches[0].patches
    expect(patches.filter((p: any) => p.op === 'remove')).toEqual([{ op: 'remove', path: '/n/m/1' }])
    expect(patches.filter((p: any) => p.op === 'replace')).toEqual([{ op: 'replace', path: '/n/m/2', value: 'B' }])
    expect(patches.filter((p: any) => p.op === 'add').map((p: any) => p.path)).toEqual(['/n/m/2.5'])
    expect(patches.every((p: any) => ['remove', 'replace', 'add', 'move'].includes(p.op))).toBe(true)
    // a text that is not the canonical text of a finite number is INVALID_VALUE: nothing changes, no batch
    const snap = JSON.stringify(c.getSnapshot())
    expectCode(() => c.transaction(() => { root.n = { m: { '01': 'x' }, byId: {}, t: {} } }), 'INVALID_VALUE')
    expect(JSON.stringify(c.getSnapshot())).toBe(snap)
    expect(batches).toHaveLength(1)
  })
})
