/**
 * Finding of the design arbiter (not confirmed when it was written): a Map of models `{a b p u z}`, in one step:
 * `delete a`, `delete b`, `set(p, another instance)`, `set(a)`, `set(b)`.
 *
 * By the Map contract (spec/API.md section 5): `set` of an existing key replaces the occupant and keeps its place
 * (model: detach old, attach new); re-inserting a key after deleting it in the same step puts it at the end. So the map
 * reads `p u z a b` after the step. The batch, applied on a twin (a JSON copy and a replica), must give that same order.
 * The arbiter reports that the core today would give `p a b u z`.
 *
 * This file is separate from reorder-patch.test.ts on purpose: it is about the emission of the arrivals and of the
 * residents of a map, whatever the form (moves or reorder) the batch takes. It is red or green on the present core
 * independently of the `reorder` operation.
 */
import { idOf, isAlive, map, model, num, str } from '../../src'
import { applyPatches, fingerprint } from '../replay/tools/applier'
import { copyOf, feed, replicaOf, rigOf, wireOf } from './fixtures'

const Item = model('Item', { n: num, label: str })
const Box = model('Box', { byKey: map(Item) })

const input = (keys: string[]): any => {
  const byKey: Record<string, any> = {}
  keys.forEach((k, i) => { byKey[k] = { n: i, label: k } })
  return { byKey }
}

const keysOfWire = (wire: any): string[] => wire.byKey.$map.map((e: any) => e.$key)

describe('a Map of models: delete a, delete b, set(p, another instance), set(a), set(b)', () => {
  function run(keys: string[], step: (root: any, c: any) => void): { rig: any; replica: any; wireBefore: any; membersBefore: Map<string, any> } {
    const rig: any = rigOf(Box, input(keys), { inverse: true })
    const replica = replicaOf(Box, rig.c)
    const wireBefore = wireOf(rig.c)
    const membersBefore = new Map<string, any>(Array.from(replica.root.byKey.entries()) as Array<[string, any]>)
    rig.c.step(() => step(rig.root, rig.c))
    return { rig, replica, wireBefore, membersBefore }
  }

  const finding = (root: any, c: any): void => {
    const a = root.byKey.get('a')
    const b = root.byKey.get('b')
    root.byKey.delete('a')
    root.byKey.delete('b')
    root.byKey.set('p', c.create(Item, { n: 100, label: 'p2' }))
    root.byKey.set('a', a)
    root.byKey.set('b', b)
  }

  it('the producer holds p u z a b (the contract of the Map)', () => {
    const { rig } = run(['a', 'b', 'p', 'u', 'z'], finding)
    expect(Array.from(rig.root.byKey.keys())).toEqual(['p', 'u', 'z', 'a', 'b'])
    expect(rig.root.byKey.get('p').label).toBe('p2')
  })

  it('the batch applied on a JSON twin gives p u z a b', () => {
    const { rig, wireBefore } = run(['a', 'b', 'p', 'u', 'z'], finding)
    expect(rig.batches).toHaveLength(1)
    const twin = applyPatches(wireBefore, copyOf(rig.batches[0].patches))
    expect(keysOfWire(twin)).toEqual(['p', 'u', 'z', 'a', 'b'])
    expect(fingerprint(twin)).toBe(fingerprint(wireOf(rig.c)))
  })

  it('the batch applied on a replica (applyBatch) gives p u z a b, with the same instances for a, b, u, z', () => {
    const { rig, replica, membersBefore } = run(['a', 'b', 'p', 'u', 'z'], finding)
    feed(replica, rig.batches[0])
    expect(Array.from(replica.root.byKey.keys())).toEqual(['p', 'u', 'z', 'a', 'b'])
    expect(fingerprint(wireOf(replica))).toBe(fingerprint(wireOf(rig.c)))
    for (const k of ['a', 'b', 'u', 'z']) expect(replica.root.byKey.get(k)).toBe(membersBefore.get(k))
    expect(isAlive(membersBefore.get('p'))).toBe(false)
    expect(idOf(replica.root.byKey.get('p'))).toBe(idOf(rig.root.byKey.get('p')))
  })

  it('the inverse gives {a b p u z} back on a JSON twin and on the replica', () => {
    const { rig, replica, wireBefore } = run(['a', 'b', 'p', 'u', 'z'], finding)
    const after = wireOf(rig.c)
    expect(keysOfWire(applyPatches(after, copyOf(rig.batches[0].inverse)))).toEqual(['a', 'b', 'p', 'u', 'z'])
    expect(fingerprint(applyPatches(after, copyOf(rig.batches[0].inverse)))).toBe(fingerprint(wireBefore))
    feed(replica, rig.batches[0])
    replica.applyBatch({ id: replica.batchId + 1, origin: 'inv', patches: copyOf(rig.batches[0].inverse) })
    expect(fingerprint(wireOf(replica))).toBe(fingerprint(wireBefore))
  })

  it('the same step without the replacement of p: a b go to the end, same result for the keys', () => {
    const { rig, replica, wireBefore } = run(['a', 'b', 'p', 'u', 'z'], root => {
      const a = root.byKey.get('a')
      const b = root.byKey.get('b')
      root.byKey.delete('a')
      root.byKey.delete('b')
      root.byKey.set('a', a)
      root.byKey.set('b', b)
    })
    expect(Array.from(rig.root.byKey.keys())).toEqual(['p', 'u', 'z', 'a', 'b'])
    expect(keysOfWire(applyPatches(wireBefore, copyOf(rig.batches[0].patches)))).toEqual(['p', 'u', 'z', 'a', 'b'])
    feed(replica, rig.batches[0])
    expect(Array.from(replica.root.byKey.keys())).toEqual(['p', 'u', 'z', 'a', 'b'])
  })

  it('the replaced key can be anywhere: replaced in the middle of the re-inserted ones (a p b u z -> p replaced, a b re-set)', () => {
    const { rig, replica, wireBefore } = run(['a', 'p', 'b', 'u', 'z'], (root, c) => {
      const a = root.byKey.get('a')
      const b = root.byKey.get('b')
      root.byKey.delete('a')
      root.byKey.delete('b')
      root.byKey.set('p', c.create(Item, { n: 100, label: 'p2' }))
      root.byKey.set('a', a)
      root.byKey.set('b', b)
    })
    const expected = ['p', 'u', 'z', 'a', 'b']
    expect(Array.from(rig.root.byKey.keys())).toEqual(expected)
    expect(keysOfWire(applyPatches(wireBefore, copyOf(rig.batches[0].patches)))).toEqual(expected)
    feed(replica, rig.batches[0])
    expect(Array.from(replica.root.byKey.keys())).toEqual(expected)
  })

  it('with more elements: three re-inserted and one replaced among eight keys', () => {
    const keys = ['a', 'b', 'c', 'p', 'u', 'v', 'w', 'z']
    const { rig, replica, wireBefore } = run(keys, (root, c) => {
      const held = ['a', 'b', 'c'].map(k => root.byKey.get(k))
      ;['a', 'b', 'c'].forEach(k => root.byKey.delete(k))
      root.byKey.set('p', c.create(Item, { n: 100, label: 'p2' }))
      ;['a', 'b', 'c'].forEach((k, i) => root.byKey.set(k, held[i]))
    })
    const expected = ['p', 'u', 'v', 'w', 'z', 'a', 'b', 'c']
    expect(Array.from(rig.root.byKey.keys())).toEqual(expected)
    expect(keysOfWire(applyPatches(wireBefore, copyOf(rig.batches[0].patches)))).toEqual(expected)
    feed(replica, rig.batches[0])
    expect(Array.from(replica.root.byKey.keys())).toEqual(expected)
    expect(fingerprint(wireOf(replica))).toBe(fingerprint(wireOf(rig.c)))
  })
})
