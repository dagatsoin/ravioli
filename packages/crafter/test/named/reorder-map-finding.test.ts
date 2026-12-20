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
import { idOf, isAlive, map, model, num, set, str } from '../../src'
import { applyPatches, fingerprint } from '../replay/tools/applier'
import { Rng } from '../replay/tools/rng'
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
    rig.c.transaction(() => step(rig.root, rig.c))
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

/**
 * Second finding (Opus review): a Map of models where ONE resident is touched (deleted and set back, so it goes to the
 * end) next to cells that are replaced in place (`set(k, anotherInstance)` keeps the place of the key) and cells that
 * are not touched at all. The emission must not forget the replaced cells when only one resident stays, and the batch
 * must give the producer's order on a JSON twin, on a replica, and through the inverse.
 */
describe('a Map of models: one touched resident next to replaced cells', () => {
  type Step = (root: any, c: any) => void
  const fresh = (c: any, label: string): any => c.create(Item, { n: 100, label })

  /** Checks, for one step: the producer order, the JSON twin, the replica (same instances), and the inverse on both. */
  function check(keys: string[], step: Step, expected: string[]): void {
    const rig: any = rigOf(Box, input(keys), { inverse: true })
    const replica = replicaOf(Box, rig.c)
    const wireBefore = wireOf(rig.c)
    const before = new Map<string, any>(Array.from(replica.root.byKey.entries()) as Array<[string, any]>)
    rig.c.transaction(() => step(rig.root, rig.c))
    expect(Array.from(rig.root.byKey.keys())).toEqual(expected)
    expect(rig.batches).toHaveLength(1)
    const batch = rig.batches[0]
    const after = wireOf(rig.c)
    // the JSON twin
    const twin = applyPatches(wireBefore, copyOf(batch.patches))
    expect(keysOfWire(twin)).toEqual(expected)
    expect(fingerprint(twin)).toBe(fingerprint(after))
    // the replica
    feed(replica, batch)
    expect(Array.from(replica.root.byKey.keys())).toEqual(expected)
    expect(fingerprint(wireOf(replica))).toBe(fingerprint(after))
    // an untouched, not replaced cell is still the same instance on the replica
    for (const [k, inst] of before) {
      if (isAlive(inst)) expect(replica.root.byKey.get(k)).toBe(inst)
    }
    // the inverse, on a JSON twin and on the replica
    const inverse = applyPatches(after, copyOf(batch.inverse))
    expect(keysOfWire(inverse)).toEqual(keys)
    expect(fingerprint(inverse)).toBe(fingerprint(wireBefore))
    replica.applyBatch({ id: replica.batchId + 1, origin: 'inv', patches: copyOf(batch.inverse) })
    expect(Array.from(replica.root.byKey.keys())).toEqual(keys)
    expect(fingerprint(wireOf(replica))).toBe(fingerprint(wireBefore))
  }

  const bounce = (key: string): Step => root => {
    const held = root.byKey.get(key)
    root.byKey.delete(key)
    root.byKey.set(key, held)
  }
  const replace = (...keys: string[]): Step => (root, c) => keys.forEach(k => root.byKey.set(k, fresh(c, `${k}2`)))
  const both = (a: Step, b: Step): Step => (root, c) => { a(root, c); b(root, c) }

  it('the exact scenario: {s p u q}, s deleted, p replaced, s set back, q replaced -> p u q s', () => {
    check(['s', 'p', 'u', 'q'], (root, c) => {
      const s0 = root.byKey.get('s')
      root.byKey.delete('s')
      root.byKey.set('p', fresh(c, 'p2'))
      root.byKey.set('s', s0)
      root.byKey.set('q', fresh(c, 'q2'))
    }, ['p', 'u', 'q', 's'])
  })

  it('the same scenario with the replacements done before the delete of s', () => {
    check(['s', 'p', 'u', 'q'], (root, c) => {
      const s0 = root.byKey.get('s')
      root.byKey.set('p', fresh(c, 'p2'))
      root.byKey.set('q', fresh(c, 'q2'))
      root.byKey.delete('s')
      root.byKey.set('s', s0)
    }, ['p', 'u', 'q', 's'])
  })

  it('one cell replaced, the touched resident before the untouched group: {s u v p} -> u v p s', () => {
    check(['s', 'u', 'v', 'p'], both(replace('p'), bounce('s')), ['u', 'v', 'p', 's'])
  })

  it('one cell replaced right after the touched resident: {s p u v} -> p u v s', () => {
    check(['s', 'p', 'u', 'v'], both(replace('p'), bounce('s')), ['p', 'u', 'v', 's'])
  })

  it('one cell replaced inside the untouched group, the resident before it: {s u p v} -> u p v s', () => {
    check(['s', 'u', 'p', 'v'], both(replace('p'), bounce('s')), ['u', 'p', 'v', 's'])
  })

  it('one cell replaced, the touched resident after the untouched group: {u v p s}: s is already last', () => {
    check(['u', 'v', 'p', 's'], both(replace('p'), bounce('s')), ['u', 'v', 'p', 's'])
  })

  it('one cell replaced, the touched resident in the middle of the group: {u p s v} -> u p v s', () => {
    check(['u', 'p', 's', 'v'], both(replace('p'), bounce('s')), ['u', 'p', 'v', 's'])
  })

  it('a cell replaced at the head: {p u v s w} -> p u v w s', () => {
    check(['p', 'u', 'v', 's', 'w'], both(replace('p'), bounce('s')), ['p', 'u', 'v', 'w', 's'])
  })

  it('a cell replaced at the tail, the resident before it: {u s v p} -> u v p s', () => {
    check(['u', 's', 'v', 'p'], both(replace('p'), bounce('s')), ['u', 'v', 'p', 's'])
  })

  it('replaced at the head and at the tail: {p u s v q} -> p u v q s', () => {
    check(['p', 'u', 's', 'v', 'q'], both(replace('p', 'q'), bounce('s')), ['p', 'u', 'v', 'q', 's'])
  })

  it('several cells replaced, scattered: {s p u q v r w} -> p u q v r w s', () => {
    check(['s', 'p', 'u', 'q', 'v', 'r', 'w'], both(replace('p', 'q', 'r'), bounce('s')), ['p', 'u', 'q', 'v', 'r', 'w', 's'])
  })

  it('several cells replaced, the resident in the middle: {p u s q v r} -> p u q v r s', () => {
    check(['p', 'u', 's', 'q', 'v', 'r'], both(replace('p', 'q', 'r'), bounce('s')), ['p', 'u', 'q', 'v', 'r', 's'])
  })

  it('two cells replaced and a single untouched one: {s p q u} -> p q u s', () => {
    check(['s', 'p', 'q', 'u'], both(replace('p', 'q'), bounce('s')), ['p', 'q', 'u', 's'])
  })

  it('the exact shape with a longer untouched group: {s p u v w q x} -> p u v w q x s', () => {
    check(['s', 'p', 'u', 'v', 'w', 'q', 'x'], both(replace('p', 'q'), bounce('s')), ['p', 'u', 'v', 'w', 'q', 'x', 's'])
  })

  it('the exact shape with the first replaced cell not next to the resident: {s u p v q} -> u p v q s', () => {
    check(['s', 'u', 'p', 'v', 'q'], both(replace('p', 'q'), bounce('s')), ['u', 'p', 'v', 'q', 's'])
  })

  it('the exact shape with three replaced cells: {s p u q v r} -> p u q v r s', () => {
    check(['s', 'p', 'u', 'q', 'v', 'r'], both(replace('p', 'q', 'r'), bounce('s')), ['p', 'u', 'q', 'v', 'r', 's'])
  })

  it('the touched resident is also replaced after it came back: delete s, set s back, then set s to a new instance', () => {
    check(['s', 'p', 'u', 'q'], (root, c) => {
      const s0 = root.byKey.get('s')
      root.byKey.delete('s')
      root.byKey.set('p', fresh(c, 'p2'))
      root.byKey.set('s', s0)
      root.byKey.set('s', fresh(c, 's2'))
    }, ['p', 'u', 'q', 's'])
  })

  it('control, one resident touched and no cell replaced: {s p u q} -> p u q s', () => {
    check(['s', 'p', 'u', 'q'], bounce('s'), ['p', 'u', 'q', 's'])
  })

  it('control, a push (new key at the end) and a pop (last key deleted): no cell replaced', () => {
    check(['u', 'v', 'w'], root => {
      root.byKey.delete('w')
    }, ['u', 'v'])
    check(['u', 'v', 'w'], (root, c) => {
      root.byKey.set('x', fresh(c, 'x'))
    }, ['u', 'v', 'w', 'x'])
    check(['u', 'v', 'w'], (root, c) => {
      root.byKey.set('x', fresh(c, 'x'))
      root.byKey.delete('w')
    }, ['u', 'v', 'x'])
    check(['u', 'v', 'w'], (root, c) => {
      root.byKey.delete('u')
      root.byKey.set('x', fresh(c, 'x'))
    }, ['v', 'w', 'x'])
  })

  it('control, replacements alone and a touched resident alone, no other cell moves', () => {
    check(['u', 'p', 'v', 'q'], replace('p', 'q'), ['u', 'p', 'v', 'q'])
    check(['s', 'p', 'u'], root => root.byKey.delete('s'), ['p', 'u'])
  })
})

/**
 * Maps of primitives and Sets: a `set(k, otherValue)` on a primitive Map is a `replace` patch on the same cell and a Set
 * has no replacement at all (a value is in or out), so the defect of replaced cells does not apply to them: these are
 * controls with the same shape of step. They are expected to be green.
 */
describe('a Map of primitives and a Set: the same shape of step (controls)', () => {
  const Nums = model('Nums', { m: map(num) })
  const Tags = model('Tags', { t: set(str) })

  function checkWith(schema: any, field: string, input: any, step: (root: any) => void, expected: string[]): void {
    const rig: any = rigOf(schema, input, { inverse: true })
    const replica = replicaOf(schema, rig.c)
    const wireBefore = wireOf(rig.c)
    rig.c.transaction(() => step(rig.root))
    const keys = (coll: any): string[] => Array.from(coll.keys())
    expect(keys(rig.root[field])).toEqual(expected)
    expect(rig.batches).toHaveLength(1)
    const batch = rig.batches[0]
    const after = wireOf(rig.c)
    expect(fingerprint(applyPatches(wireBefore, copyOf(batch.patches)))).toBe(fingerprint(after))
    feed(replica, batch)
    expect(keys(replica.root[field])).toEqual(expected)
    expect(fingerprint(wireOf(replica))).toBe(fingerprint(after))
    expect(fingerprint(applyPatches(after, copyOf(batch.inverse)))).toBe(fingerprint(wireBefore))
    replica.applyBatch({ id: replica.batchId + 1, origin: 'inv', patches: copyOf(batch.inverse) })
    expect(fingerprint(wireOf(replica))).toBe(fingerprint(wireBefore))
  }

  it('Map of numbers: s deleted, p and q overwritten, s set back -> p u q s', () => {
    checkWith(Nums, 'm', { m: { s: 1, p: 2, u: 3, q: 4 } }, root => {
      const s0 = root.m.get('s')
      root.m.delete('s')
      root.m.set('p', 20)
      root.m.set('s', s0)
      root.m.set('q', 40)
    }, ['p', 'u', 'q', 's'])
  })

  it('Map of numbers: scattered overwrites and the resident in the middle', () => {
    checkWith(Nums, 'm', { m: { p: 1, u: 2, s: 3, q: 4, v: 5, r: 6 } }, root => {
      root.m.delete('s')
      root.m.set('p', 10)
      root.m.set('q', 40)
      root.m.set('r', 60)
      root.m.set('s', 30)
    }, ['p', 'u', 'q', 'v', 'r', 's'])
  })

  it('Set of strings: s deleted and added back next to untouched values -> p u q s (no replacement exists in a Set)', () => {
    checkWith(Tags, 't', { t: ['s', 'p', 'u', 'q'] }, root => {
      root.t.delete('s')
      root.t.add('s')
    }, ['p', 'u', 'q', 's'])
  })

  it('Set of strings: one value touched in the middle of a long run, one value added', () => {
    checkWith(Tags, 't', { t: ['a', 'b', 's', 'c', 'd'] }, root => {
      root.t.delete('s')
      root.t.add('s')
      root.t.add('z')
    }, ['a', 'b', 'c', 'd', 's', 'z'])
  })
})

/**
 * Seeded walk over a Map of models: delete, set of the same instance (back to the end after a delete, or a no-op on a
 * present key), set of a new instance (a replacement in place, or an arrival), clear. After each step, the batch applied
 * on a JSON twin and on a replica must give the producer's order, and the inverse must give the previous state back.
 * The generic generator of test/replay does not draw these step shapes (it has no map of models stepped this way), so
 * this walk is self-contained and uses only the seeded `Rng` of test/replay/tools.
 */
describe('seeded walk over a Map of models (delete / set same instance / set new instance / clear)', () => {
  const SEEDS = 200
  const STEPS = 40
  const KEYS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']

  function walk(seed: number): string | null {
    const rng = new Rng(seed)
    const initial = KEYS.slice(0, rng.range(2, KEYS.length))
    const rig: any = rigOf(Box, input(initial), { inverse: true })
    const replica = replicaOf(Box, rig.c)
    let counter = 0
    for (let s = 0; s < STEPS; s++) {
      const wireBefore = wireOf(rig.c)
      const taken = new Map<string, any>() // instances taken out during this step, by their original key
      const batchesBefore = rig.batches.length
      const ops: string[] = []
      rig.c.transaction(() => {
        const n = rng.range(1, 7)
        for (let i = 0; i < n; i++) {
          const kind = rng.weighted([['delete', 4], ['same', 4], ['new', 4], ['clear', 1]] as const)
          const key = rng.pick(KEYS)
          const m = rig.root.byKey
          if (kind === 'delete') {
            if (m.has(key)) {
              taken.set(key, m.get(key))
              m.delete(key)
              ops.push(`delete ${key}`)
            }
          } else if (kind === 'same') {
            if (taken.has(key) && !m.has(key)) {
              m.set(key, taken.get(key))
              taken.delete(key)
              ops.push(`set-same ${key}`)
            } else if (m.has(key)) {
              m.set(key, m.get(key))
              ops.push(`set-same-noop ${key}`)
            }
          } else if (kind === 'new') {
            m.set(key, rig.c.create(Item, { n: 1000 + counter++, label: key }))
            ops.push(`set-new ${key}`)
          } else {
            for (const k of Array.from(m.keys()) as string[]) taken.set(k, m.get(k))
            m.clear()
            ops.push('clear')
          }
        }
      })
      const where = `seed ${seed} step ${s} [${ops.join(', ')}]`
      const expected = Array.from(rig.root.byKey.keys()) as string[]
      const after = wireOf(rig.c)
      const emitted = rig.batches.slice(batchesBefore)
      if (emitted.length === 0) {
        if (fingerprint(after) !== fingerprint(wireBefore)) return `${where}: no batch but the state changed`
        continue
      }
      const batch = emitted[0]
      const twin = applyPatches(wireBefore, copyOf(batch.patches))
      if (keysOfWire(twin).join() !== expected.join()) return `${where}: JSON twin ${keysOfWire(twin).join()} instead of ${expected.join()}`
      if (fingerprint(twin) !== fingerprint(after)) return `${where}: JSON twin differs from the producer`
      feed(replica, batch)
      if (Array.from(replica.root.byKey.keys()).join() !== expected.join()) return `${where}: replica ${Array.from(replica.root.byKey.keys()).join()} instead of ${expected.join()}`
      if (fingerprint(wireOf(replica)) !== fingerprint(after)) return `${where}: replica differs from the producer`
      const inverse = applyPatches(after, copyOf(batch.inverse))
      if (fingerprint(inverse) !== fingerprint(wireBefore)) return `${where}: the inverse does not give the previous state back`
    }
    return null
  }

  it(`${SEEDS} seeds of ${STEPS} steps: twin, replica and inverse follow the producer's order`, () => {
    const failures: string[] = []
    for (let seed = 1; seed <= SEEDS; seed++) {
      const failure = walk(seed)
      if (failure !== null) failures.push(failure)
    }
    expect({ failing: failures.length, first: failures.slice(0, 5) }).toEqual({ failing: 0, first: [] })
  })
})
