/**
 * Key index guard (public API only). The index of the keys of a collection (set, map, list) has to survive churn:
 * the same key deleted and added again hundreds of times, in separate steps and in one step, with collections that
 * hold 0, 1, 3 or about 100 live elements. After every step the collection is compared with a reference model written
 * in plain JS (`Set` / `Map` / array semantics of spec/API.md section 5): `has`, `get`, `size`, iteration order (a
 * re-added element goes to the end), user snapshot, and the batches a subscriber gets (section 6: a batch exists
 * exactly when the net change of the tree is not empty, and a twin that applies it holds the same tree).
 *
 * Nothing here reads an internal structure: the tests must pass whatever the core uses to index the keys.
 */
import { createContainer, idOf, isAlive, list, map, model, num, set, str } from '../../src'
import { fingerprint } from '../replay/tools/applier'
import { feed, replicaOf } from './fixtures'

const Item = model('Item', { n: num, label: str })

const Bag = model('Bag', {
  sset: set(str),
  smap: map(num),
  mmap: map(Item),
  lnum: list(num),
  lstr: list(str),
  litem: list(Item),
})

// ---------------------------------------------------------------------------------------------------------------------
// Reference model: an ordered list of keys and a value per key, with the semantics of the JS collections.

type Kind = 'set' | 'map' | 'list'

class Ref {
  keys: string[] = []
  vals = new Map<string, number>()
  constructor(readonly kind: Kind) {}
  has(k: string): boolean { return this.vals.has(k) }
  /** Set: no-op when present. Map: value replaced, place kept. List: callers never add a key twice. */
  add(k: string, v: number): void {
    if (this.vals.has(k)) {
      if (this.kind === 'map') this.vals.set(k, v)
      return
    }
    this.keys.push(k)
    this.vals.set(k, v)
  }
  ins(i: number, k: string, v: number): void {
    if (this.vals.has(k)) return
    this.keys.splice(Math.min(i, this.keys.length), 0, k)
    this.vals.set(k, v)
  }
  del(k: string): void {
    if (!this.vals.has(k)) return
    this.keys.splice(this.keys.indexOf(k), 1)
    this.vals.delete(k)
  }
  clone(): Ref {
    const r = new Ref(this.kind)
    r.keys = this.keys.slice()
    r.vals = new Map(this.vals)
    return r
  }
  adopt(o: Ref): void {
    this.keys = o.keys
    this.vals = o.vals
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// One driver per kind of collection: the same abstract operations on the real field.

interface Driver {
  name: string
  kind: Kind
  field: string
  add(root: any, c: any, k: string, v: number): void
  ins(root: any, c: any, i: number, k: string, v: number): void
  del(root: any, k: string): void
  keys(root: any): string[]
  size(root: any): number
  has(root: any, k: string): boolean
  val(root: any, k: string): any
  expVal(k: string, v: number): any
  expected(ref: Ref): any
}

// Keys are one letter (`x`, `y`, `a`...) or `n<digits>`; a list of numbers stores a number per key, both ways.
const numOf = (k: string): number => (k.length === 1 ? 1000000 + k.charCodeAt(0) : Number(k.slice(1)))
const keyOfNum = (x: number): string => (x >= 1000000 ? String.fromCharCode(x - 1000000) : `n${x}`)
const mkItem = (c: any, k: string, v: number): any => c.create(Item, { n: v, label: k })

const DRIVERS: Driver[] = [
  {
    name: 'set of strings', kind: 'set', field: 'sset',
    add: (r, _c, k) => { r.sset.add(k) },
    ins: (r, _c, _i, k) => { r.sset.add(k) },
    del: (r, k) => { r.sset.delete(k) },
    keys: r => Array.from(r.sset),
    size: r => r.sset.size,
    has: (r, k) => r.sset.has(k),
    val: (r, k) => (r.sset.has(k) ? k : undefined),
    expVal: k => k,
    expected: ref => ref.keys.slice(),
  },
  {
    name: 'map of numbers', kind: 'map', field: 'smap',
    add: (r, _c, k, v) => { r.smap.set(k, v) },
    ins: (r, _c, _i, k, v) => { r.smap.set(k, v) },
    del: (r, k) => { r.smap.delete(k) },
    keys: r => Array.from(r.smap.keys()),
    size: r => r.smap.size,
    has: (r, k) => r.smap.has(k),
    val: (r, k) => r.smap.get(k),
    expVal: (_k, v) => v,
    expected: ref => Object.fromEntries(ref.keys.map(k => [k, ref.vals.get(k)])),
  },
  {
    name: 'map of models', kind: 'map', field: 'mmap',
    add: (r, c, k, v) => { r.mmap.set(k, mkItem(c, k, v)) },
    ins: (r, c, _i, k, v) => { r.mmap.set(k, mkItem(c, k, v)) },
    del: (r, k) => { r.mmap.delete(k) },
    keys: r => Array.from(r.mmap.keys()),
    size: r => r.mmap.size,
    has: (r, k) => r.mmap.has(k),
    val: (r, k) => { const t = r.mmap.get(k); return t === undefined ? undefined : t.n },
    expVal: (_k, v) => v,
    expected: ref => Object.fromEntries(ref.keys.map(k => [k, { n: ref.vals.get(k), label: k }])),
  },
  {
    name: 'list of numbers', kind: 'list', field: 'lnum',
    add: (r, _c, k) => { r.lnum.push(numOf(k)) },
    ins: (r, _c, i, k) => { r.lnum.insert(i, numOf(k)) },
    del: (r, k) => { r.lnum.splice(r.lnum.indexOf(numOf(k)), 1) },
    keys: r => r.lnum.toArray().map(keyOfNum),
    size: r => r.lnum.length,
    has: (r, k) => r.lnum.indexOf(numOf(k)) >= 0,
    val: (r, k) => (r.lnum.indexOf(numOf(k)) >= 0 ? numOf(k) : undefined),
    expVal: k => numOf(k),
    expected: ref => ref.keys.map(numOf),
  },
  {
    name: 'list of strings', kind: 'list', field: 'lstr',
    add: (r, _c, k) => { r.lstr.push(k) },
    ins: (r, _c, i, k) => { r.lstr.insert(i, k) },
    del: (r, k) => { r.lstr.splice(r.lstr.indexOf(k), 1) },
    keys: r => r.lstr.toArray(),
    size: r => r.lstr.length,
    has: (r, k) => r.lstr.indexOf(k) >= 0,
    val: (r, k) => (r.lstr.indexOf(k) >= 0 ? k : undefined),
    expVal: k => k,
    expected: ref => ref.keys.slice(),
  },
  {
    name: 'list of models', kind: 'list', field: 'litem',
    add: (r, c, k, v) => { r.litem.push(mkItem(c, k, v)) },
    ins: (r, c, i, k, v) => { r.litem.insert(i, mkItem(c, k, v)) },
    del: (r, k) => {
      const i = r.litem.toArray().findIndex((t: any) => t.label === k)
      r.litem.splice(i, 1)
    },
    keys: r => r.litem.toArray().map((t: any) => t.label),
    size: r => r.litem.length,
    has: (r, k) => r.litem.toArray().some((t: any) => t.label === k),
    val: (r, k) => { const t = r.litem.toArray().find((x: any) => x.label === k); return t === undefined ? undefined : t.n },
    expVal: (_k, v) => v,
    expected: ref => ref.keys.map(k => ({ n: ref.vals.get(k), label: k })),
  },
]

const DRIVER_CASES: Array<[string, Driver]> = DRIVERS.map(d => [d.name, d])

// ---------------------------------------------------------------------------------------------------------------------
// Rig: a container with a subscriber that feeds a twin built from the first hydration.

interface Rig {
  c: any
  root: any
  batches: any[]
  twin: any
  ghosts: Set<string>
  ref: Ref
  d: Driver
}

function rig(d: Driver): Rig {
  const c: any = createContainer(Bag, { origin: 'p' })
  const twin = replicaOf(Bag, c)
  const batches: any[] = []
  c.subscribe((b: any) => { batches.push(b); feed(twin, b) })
  return { c, root: c.root, batches, twin, ghosts: new Set(), ref: new Ref(d.kind), d }
}

type Op = { t: 'add'; k: string; v: number } | { t: 'del'; k: string } | { t: 'ins'; i: number; k: string; v: number }

/** Applies an operation to the real collection and to the reference; list duplicates and absent deletions are skipped. */
function applyOp(rg: Rig, ref: Ref, op: Op): void {
  const { d, root, c } = rg
  rg.ghosts.add(op.k)
  if (op.t === 'add') {
    if (d.kind === 'list' && ref.has(op.k)) return
    d.add(root, c, op.k, op.v)
    ref.add(op.k, op.v)
  } else if (op.t === 'ins') {
    if (d.kind !== 'list') { d.add(root, c, op.k, op.v); ref.add(op.k, op.v); return }
    if (ref.has(op.k)) return
    const i = Math.min(op.i, ref.keys.length)
    d.ins(root, c, i, op.k, op.v)
    ref.ins(i, op.k, op.v)
  } else {
    if (d.kind === 'list' && !ref.has(op.k)) return
    d.del(root, op.k)
    ref.del(op.k)
  }
}

const wireOf = (c: any): string => fingerprint(c.getHydration().state)

/** The whole comparison of a collection with its reference. */
function checkFull(rg: Rig): void {
  const { d, root, c, ref, twin } = rg
  expect(d.keys(root)).toEqual(ref.keys)
  expect(d.size(root)).toBe(ref.keys.length)
  const snap = c.getSnapshot()[d.field]
  expect(snap).toEqual(d.expected(ref))
  if (d.kind === 'map') expect(Object.keys(snap).sort()).toEqual(ref.keys.slice().sort())
  for (const k of rg.ghosts) {
    if (ref.has(k)) {
      expect(d.has(root, k)).toBe(true)
      expect(d.val(root, k)).toEqual(d.expVal(k, ref.vals.get(k) as number))
    } else {
      expect(d.has(root, k)).toBe(false)
      expect(d.val(root, k)).toBeUndefined()
      expect(snap instanceof Array ? snap.some((e: any) => e === k || e?.label === k) : Object.prototype.hasOwnProperty.call(snap, k)).toBe(false)
    }
  }
  expect(twin.getSnapshot()).toEqual(c.getSnapshot())
  expect(wireOf(twin)).toBe(wireOf(c))
}

/** Cheap check after each step of a long churn: size, one key, order of the first and last. */
function checkLight(rg: Rig, k: string): void {
  const { d, root, ref } = rg
  expect(d.size(root)).toBe(ref.keys.length)
  expect(d.has(root, k)).toBe(ref.has(k))
  if (ref.has(k)) expect(d.val(root, k)).toEqual(d.expVal(k, ref.vals.get(k) as number))
  else expect(d.val(root, k)).toBeUndefined()
}

/**
 * One step made of operations. Checks the number of batches (one exactly when the net change of the tree is not
 * empty) and that the twin, fed by the subscriber, holds the same tree. Returns the number of batches it produced.
 */
function play(rg: Rig, ops: Op[]): number {
  const { c, batches, ref } = rg
  const before = wireOf(c)
  const idBefore = c.batchId
  const n = batches.length
  const trial = ref.clone()
  c.transaction(() => { for (const op of ops) applyOp(rg, trial, op) })
  ref.adopt(trial)
  const after = wireOf(c)
  const made = batches.length - n
  expect(made).toBe(before === after ? 0 : 1)
  expect(c.batchId).toBe(idBefore + made)
  expect(wireOf(rg.twin)).toBe(after)
  return made
}

/** A step that throws after the operations: nothing changes, nothing is emitted, no number is consumed. */
function playRefused(rg: Rig, ops: Op[]): void {
  const { c, batches, ref } = rg
  const before = wireOf(c)
  const idBefore = c.batchId
  const n = batches.length
  const trial = ref.clone()
  expect(() => c.transaction(() => { for (const op of ops) applyOp(rg, trial, op); throw new Error('boom') })).toThrow('boom')
  expect(wireOf(c)).toBe(before)
  expect(c.batchId).toBe(idBefore)
  expect(batches).toHaveLength(n)
  checkFull(rg)
}

const add = (k: string, v = 1): Op => ({ t: 'add', k, v })
const del = (k: string): Op => ({ t: 'del', k })

/** Fills a rig with `count` live elements `a0..a<count-1>` in one step. */
function fill(rg: Rig, count: number): void {
  play(rg, Array.from({ length: count }, (_, i) => add(`n${i}`, i)))
  checkFull(rg)
}

const SIZES = [0, 1, 3, 100]

// ---------------------------------------------------------------------------------------------------------------------

describe.each(DRIVER_CASES)('key index, %s', (_name, d) => {
  describe.each(SIZES)('with %i live elements', live => {
    const every = live <= 3 ? 1 : 25

    it('a key added and deleted in separate steps, 400 times: always the right state', () => {
      const rg = rig(d)
      fill(rg, live)
      for (let i = 0; i < 400; i++) {
        play(rg, [add('x', i)])
        checkLight(rg, 'x')
        expect(d.keys(rg.root)[d.keys(rg.root).length - 1]).toBe('x')
        if (i % every === 0) checkFull(rg)
        play(rg, [del('x')])
        checkLight(rg, 'x')
        if (i % every === 0) checkFull(rg)
      }
      checkFull(rg)
    })

    it('a key deleted then added, in separate steps, 400 times: it goes to the end each time', () => {
      const rg = rig(d)
      fill(rg, live)
      play(rg, [add('x', 0)])
      for (let i = 0; i < 400; i++) {
        play(rg, [del('x')])
        expect(d.has(rg.root, 'x')).toBe(false)
        expect(d.val(rg.root, 'x')).toBeUndefined()
        play(rg, [add('x', i)])
        expect(d.has(rg.root, 'x')).toBe(true)
        if (i % every === 0) checkFull(rg)
      }
      checkFull(rg)
    })

    it('a live key deleted and added again, 400 times (rotation): order, size and values follow', () => {
      if (live === 0) return
      const rg = rig(d)
      fill(rg, live)
      for (let i = 0; i < 400; i++) {
        const k = `n${i % live}`
        play(rg, [del(k)])
        if (i % every === 0) checkFull(rg)
        play(rg, [add(k, i)])
        if (i % every === 0) checkFull(rg)
      }
      checkFull(rg)
    })

    it('delete then add of the same key repeated 300 times inside one step, key present before', () => {
      const rg = rig(d)
      fill(rg, live)
      play(rg, [add('x', 0)])
      play(rg, Array.from({ length: 300 }, () => [del('x'), add('x', 5)]).flat())
      expect(d.keys(rg.root)[d.keys(rg.root).length - 1]).toBe('x')
      checkFull(rg)
      play(rg, Array.from({ length: 300 }, () => [del('x'), add('x', 6)]).flat())
      checkFull(rg)
    })

    it('add then delete of the same key repeated 300 times inside one step, key absent before: no net change', () => {
      const rg = rig(d)
      fill(rg, live)
      const id = rg.c.batchId
      const made = play(rg, Array.from({ length: 300 }, () => [add('x', 5), del('x')]).flat())
      expect(made).toBe(0)
      expect(rg.c.batchId).toBe(id)
      checkFull(rg)
    })

    it('delete, add and delete of the same key in one step, key present or absent before, ends deleted', () => {
      for (const present of [true, false]) {
        const rg = rig(d)
        fill(rg, live)
        if (present) play(rg, [add('x', 1)])
        for (let i = 0; i < 100; i++) {
          play(rg, [del('x'), add('x', i), del('x')])
          if (i % every === 0) checkFull(rg)
          if (present) play(rg, [add('x', i)])
        }
        checkFull(rg)
      }
    })

    it('every key deleted then added again, with an empty collection in between', () => {
      if (live === 0) return
      const rg = rig(d)
      fill(rg, live)
      for (let round = 0; round < 4; round++) {
        const keys = rg.ref.keys.slice()
        play(rg, keys.map(del))
        expect(d.size(rg.root)).toBe(0)
        expect(d.keys(rg.root)).toEqual([])
        expect(rg.c.getSnapshot()[d.field]).toEqual(d.kind === 'map' ? {} : [])
        checkFull(rg)
        const order = round % 2 === 0 ? keys.slice().reverse() : keys
        play(rg, order.map((k, i) => add(k, i)))
        checkFull(rg)
      }
    })

    it('every key deleted one step at a time, then added one step at a time', () => {
      if (live === 0) return
      const rg = rig(d)
      fill(rg, live)
      const keys = rg.ref.keys.slice()
      for (const k of keys) {
        play(rg, [del(k)])
        checkLight(rg, k)
      }
      checkFull(rg)
      expect(d.size(rg.root)).toBe(0)
      for (const k of keys.slice().reverse()) {
        play(rg, [add(k, 3)])
        checkLight(rg, k)
      }
      checkFull(rg)
    })

    it('a deleted key is not seen anywhere, even after several deletions and re-additions before', () => {
      const rg = rig(d)
      fill(rg, live)
      for (let i = 0; i < 40; i++) {
        play(rg, [add('x', i)])
        play(rg, [del('x')])
      }
      play(rg, [add('x', 1), del('x'), add('x', 2)])
      play(rg, [del('x')])
      checkFull(rg)
      expect(d.has(rg.root, 'x')).toBe(false)
      expect(d.val(rg.root, 'x')).toBeUndefined()
      expect(d.keys(rg.root)).not.toContain('x')
      expect(JSON.stringify(rg.c.getSnapshot()[d.field])).not.toContain('"x"')
      expect(JSON.stringify(rg.c.getHydration().state)).not.toContain('"x"')
      expect(d.size(rg.root)).toBe(live)
    })

    it('a refused step after delete, add and delete of the same key gives back the exact previous state, then mutations go on', () => {
      for (const present of [true, false]) {
        const rg = rig(d)
        fill(rg, live)
        if (present) play(rg, [add('x', 1)])
        for (let i = 0; i < 60; i++) {
          playRefused(rg, [del('x'), add('x', i), del('x')])
          playRefused(rg, [add('x', i), del('x'), add('x', i + 1)])
          playRefused(rg, [del('x'), add('x', i)])
          play(rg, present ? [del('x')] : [add('x', i)])
          play(rg, present ? [add('x', i)] : [del('x')])
          if (i % every === 0) checkFull(rg)
        }
        checkFull(rg)
      }
    })

    it('a refused step that churned many times leaves no trace; later churn crosses the thresholds as usual', () => {
      const rg = rig(d)
      fill(rg, live)
      play(rg, [add('x', 1)])
      playRefused(rg, Array.from({ length: 200 }, () => [del('x'), add('x', 2)]).flat())
      checkFull(rg)
      for (let i = 0; i < 300; i++) {
        play(rg, [del('x')])
        play(rg, [add('x', i)])
      }
      checkFull(rg)
    })

    it('delete and add of the same key: the batches follow the net change, and the twin that applies them agrees', () => {
      const rg = rig(d)
      fill(rg, live)
      play(rg, [add('x', 1)])
      // inside one step
      for (let i = 0; i < 30; i++) {
        play(rg, [del('x'), add('x', 1)])
        play(rg, [add('y', 2), del('y')])
        play(rg, [del('x'), add('x', 1), del('x'), add('x', 1)])
      }
      // across steps: two batches, one per step
      const id = rg.c.batchId
      const n = rg.batches.length
      play(rg, [del('x')])
      play(rg, [add('x', 1)])
      expect(rg.c.batchId).toBe(id + 2)
      expect(rg.batches).toHaveLength(n + 2)
      expect(rg.batches.slice(n).map((b: any) => b.id)).toEqual([id + 1, id + 2])
      expect(rg.twin.getSnapshot()).toEqual(rg.c.getSnapshot())
      checkFull(rg)
    })
  })

  describe('seeded random churn against the reference', () => {
    const CASES: Array<[number, number]> = [[1, 3], [7, 3], [12345, 3], [2, 40], [99, 40], [31337, 12]]
    it.each(CASES)('seed %i, %i possible keys, 500 steps', (seed, pool) => {
      const rnd = mulberry32(seed)
      const pick = (n: number): number => Math.floor(rnd() * n)
      const rg = rig(d)
      const key = (): string => `n${pick(pool)}`
      for (let s = 0; s < 500; s++) {
        const ops: Op[] = []
        const count = 1 + pick(6)
        for (let j = 0; j < count; j++) {
          const r = rnd()
          if (r < 0.4) ops.push(add(key(), pick(1000)))
          else if (r < 0.8) ops.push(del(key()))
          else if (r < 0.9) ops.push({ t: 'ins', i: pick(8), k: key(), v: pick(1000) })
          else { const k = key(); ops.push(del(k), add(k, pick(1000))) }
        }
        if (rnd() < 0.1) playRefused(rg, ops)
        else play(rg, ops)
        checkFull(rg)
      }
    })

    it('a collection that is emptied and refilled many times at random stays equal to the reference', () => {
      const rnd = mulberry32(4242)
      const pick = (n: number): number => Math.floor(rnd() * n)
      const rg = rig(d)
      for (let round = 0; round < 25; round++) {
        const size = pick(30)
        play(rg, Array.from({ length: size }, (_, i) => add(`n${pick(40)}`, i)))
        checkFull(rg)
        for (const k of rg.ref.keys.slice().sort(() => rnd() - 0.5)) {
          play(rg, [del(k), add(k, round), del(k)])
        }
        expect(d.size(rg.root)).toBe(0)
        checkFull(rg)
      }
    })
  })
})

// ---------------------------------------------------------------------------------------------------------------------
// What the contract states about the emission, for the kinds where a re-added value is the same value.

describe.each([DRIVERS[0], DRIVERS[1]].map(d => [d.name, d] as [string, Driver]))('key index emission, %s', (_name, d) => {
  it('delete then add of the last element: no net change, no batch; of a non-last element: one batch, it moves to the end', () => {
    const rg = rig(d)
    play(rg, [add('a', 1), add('b', 2), add('c', 3)])
    expect(play(rg, [del('c'), add('c', 3)])).toBe(0)
    expect(d.keys(rg.root)).toEqual(['a', 'b', 'c'])
    expect(play(rg, [del('a'), add('a', 1)])).toBe(1)
    expect(d.keys(rg.root)).toEqual(['b', 'c', 'a'])
    expect(rg.twin.getSnapshot()).toEqual(rg.c.getSnapshot())
    expect(d.keys(rg.twin.root)).toEqual(['b', 'c', 'a'])
  })

  it('a lone element deleted then added again in one step, 300 times: no batch at all', () => {
    const rg = rig(d)
    play(rg, [add('a', 1)])
    const id = rg.c.batchId
    expect(play(rg, Array.from({ length: 300 }, () => [del('a'), add('a', 1)]).flat())).toBe(0)
    expect(rg.c.batchId).toBe(id)
    checkFull(rg)
  })

  it('an element added and deleted in one step, and an element deleted and added in separate steps', () => {
    const rg = rig(d)
    play(rg, [add('a', 1), add('b', 2)])
    expect(play(rg, [add('z', 9), del('z')])).toBe(0)
    expect(play(rg, [del('a')])).toBe(1)
    expect(play(rg, [add('a', 1)])).toBe(1)
    expect(d.keys(rg.root)).toEqual(['b', 'a'])
    checkFull(rg)
  })
})

// ---------------------------------------------------------------------------------------------------------------------
// Models: identity of an instance that is taken out and put back.

describe('key index and model identities', () => {
  const setup = (count: number): { c: any; root: any } => {
    const c: any = createContainer(Bag, {
      input: {
        litem: Array.from({ length: count }, (_, i) => ({ n: i, label: `a${i}` })),
        mmap: Object.fromEntries(Array.from({ length: count }, (_, i) => [`a${i}`, { n: i, label: `a${i}` }])),
      } as any,
      origin: 'q',
    })
    return { c, root: c.root }
  }

  it.each([3, 100])('list of %i models: shift then push of the same instance, 301 times in one step, is a move', count => {
    const { c, root } = setup(count)
    const twin = replicaOf(Bag, c)
    c.subscribe((b: any) => feed(twin, b))
    const items: any[] = root.litem.toArray()
    const ids = items.map(t => idOf(t))
    c.transaction(() => {
      for (let i = 0; i < 301; i++) root.litem.push(root.litem.shift())
    })
    const shift = 301 % count
    expect(root.litem.toArray()).toEqual([...items.slice(shift), ...items.slice(0, shift)])
    expect(root.litem.toArray().map((t: any) => idOf(t))).toEqual([...ids.slice(shift), ...ids.slice(0, shift)])
    for (const t of items) expect(isAlive(t)).toBe(true)
    expect(root.litem.length).toBe(count)
    expect(twin.getSnapshot()).toEqual(c.getSnapshot())
  })

  it('list of models: the same instance spliced out and inserted back in one step keeps its id, 300 times, at several places', () => {
    const { c, root } = setup(5)
    const items: any[] = root.litem.toArray()
    const ids = items.map(t => idOf(t))
    c.transaction(() => {
      for (let i = 0; i < 300; i++) {
        const [t] = root.litem.splice(i % 5, 1)
        root.litem.insert((i * 3) % 5, t)
      }
    })
    expect(new Set(root.litem.toArray())).toEqual(new Set(items))
    expect(root.litem.toArray().map((t: any) => idOf(t)).sort()).toEqual(ids.slice().sort())
    for (const t of items) expect(isAlive(t)).toBe(true)
  })

  it('list of models: an element removed in one step is dead; a new one with the same label put back later is alive and distinct', () => {
    const { c, root } = setup(3)
    let previous = root.litem.at(0)
    for (let i = 0; i < 300; i++) {
      c.transaction(() => { root.litem.shift() })
      expect(isAlive(previous)).toBe(false)
      c.transaction(() => { root.litem.push(c.create(Item, { n: i, label: 'a0' })) })
      const fresh = root.litem.at(root.litem.length - 1)
      expect(fresh).not.toBe(previous)
      expect(isAlive(fresh)).toBe(true)
      expect(fresh.label).toBe('a0')
      previous = root.litem.at(0)
    }
    expect(root.litem.length).toBe(3)
    expect(new Set(root.litem.toArray().map((t: any) => idOf(t))).size).toBe(3)
  })

  it.each([3, 100])('map of %i models: delete then set of the same instance, 300 times in one step, is a move to the end', count => {
    const { c, root } = setup(count)
    const twin = replicaOf(Bag, c)
    c.subscribe((b: any) => feed(twin, b))
    const first = root.mmap.get('a0')
    const id = idOf(first)
    c.transaction(() => {
      for (let i = 0; i < 300; i++) {
        const t = root.mmap.get('a0')
        root.mmap.delete('a0')
        expect(root.mmap.has('a0')).toBe(false)
        root.mmap.set('a0', t)
      }
    })
    expect(root.mmap.get('a0')).toBe(first)
    expect(idOf(first)).toBe(id)
    expect(isAlive(first)).toBe(true)
    expect(Array.from(root.mmap.keys())[count - 1]).toBe('a0')
    expect(root.mmap.size).toBe(count)
    expect(twin.getSnapshot()).toEqual(c.getSnapshot())
  })

  it('map of models: a model deleted in one step is dead; a new one set under the same key later is alive and distinct, 300 times', () => {
    const { c, root } = setup(3)
    for (let i = 0; i < 300; i++) {
      const old = root.mmap.get('a1')
      c.transaction(() => { root.mmap.delete('a1') })
      expect(isAlive(old)).toBe(false)
      expect(root.mmap.get('a1')).toBeUndefined()
      expect(root.mmap.has('a1')).toBe(false)
      c.transaction(() => { root.mmap.set('a1', c.create(Item, { n: i, label: 'a1' })) })
      const fresh = root.mmap.get('a1')
      expect(fresh).not.toBe(old)
      expect(isAlive(fresh)).toBe(true)
      expect(fresh.n).toBe(i)
    }
    expect(Array.from(root.mmap.keys())).toEqual(['a0', 'a2', 'a1'])
  })
})

// ---------------------------------------------------------------------------------------------------------------------

/** Small deterministic generator (mulberry32). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// A rebuild of the key index inside a step that is then refused. Emptying a big collection, or deleting more fresh keys
// than the live count plus a margin, is the moment an index is likely to compact itself: when the step throws, the
// state before the step has to come back exactly, and later mutations have to go on from it.

describe.each(DRIVER_CASES)('key index, rebuild inside a refused step, %s', (_name, d) => {
  const all = (count: number): string[] => Array.from({ length: count }, (_, i) => `n${i}`)

  it('a collection of 100 emptied then a throw: the state before comes back (wire, has, get, size, order), then mutations go on', () => {
    const rg = rig(d)
    fill(rg, 100)
    const wire = wireOf(rg.c)
    playRefused(rg, all(100).map(del))
    expect(wireOf(rg.c)).toBe(wire)
    expect(d.size(rg.root)).toBe(100)
    expect(d.keys(rg.root)).toEqual(all(100))
    for (const k of all(100)) expect(d.has(rg.root, k)).toBe(true)
    // mutations that continue: delete from the middle, add at the end, re-add a deleted key, empty for real
    play(rg, [del('n50'), add('z', 7)])
    checkFull(rg)
    play(rg, [add('n50', 8)])
    expect(d.keys(rg.root).slice(-2)).toEqual(['z', 'n50'])
    checkFull(rg)
    play(rg, all(100).map(del))
    expect(d.keys(rg.root)).toEqual(['z']) // n50 was re-added and is deleted with the rest
    checkFull(rg)
    play(rg, [del('z')])
    expect(d.size(rg.root)).toBe(0)
    checkFull(rg)
    play(rg, [add('a', 1), add('b', 2)])
    checkFull(rg)
  })

  it('emptied, a few elements added back, then a throw: the state before comes back; a repeated refusal changes nothing', () => {
    const rg = rig(d)
    fill(rg, 100)
    const wire = wireOf(rg.c)
    for (let i = 0; i < 5; i++) {
      playRefused(rg, [...all(100).map(del), add('x', 1), add('n7', 2), add('n3', 3)])
      expect(wireOf(rg.c)).toBe(wire)
    }
    play(rg, [del('n0')])
    checkFull(rg)
  })

  it('fresh keys added then deleted beyond the threshold (dead > live + 16), then a throw: exact state, mutations go on', () => {
    for (const live of [0, 3, 100]) {
      const rg = rig(d)
      fill(rg, live)
      const wire = wireOf(rg.c)
      const fresh = Array.from({ length: live + 40 }, (_, i) => `n${1000 + i}`)
      playRefused(rg, [...fresh.map(k => add(k, 1)), ...fresh.map(del)])
      expect(wireOf(rg.c)).toBe(wire)
      for (const k of fresh) {
        expect(d.has(rg.root, k)).toBe(false)
        expect(d.val(rg.root, k)).toBeUndefined()
      }
      expect(d.size(rg.root)).toBe(live)
      // the same, with fresh keys that are partly kept in the refused step, then the keys are added for real
      playRefused(rg, [...fresh.map(k => add(k, 2)), ...fresh.slice(0, -3).map(del)])
      expect(wireOf(rg.c)).toBe(wire)
      play(rg, fresh.map(k => add(k, 3)))
      checkFull(rg)
      play(rg, fresh.map(del))
      checkFull(rg)
      expect(d.size(rg.root)).toBe(live)
    }
  })

  it('fresh keys deleted in several waves inside one refused step, interleaved with live deletions', () => {
    const rg = rig(d)
    fill(rg, 100)
    const wire = wireOf(rg.c)
    const ops: Op[] = []
    for (let wave = 0; wave < 4; wave++) {
      const fresh = Array.from({ length: 60 }, (_, i) => `n${2000 + wave * 100 + i}`)
      ops.push(...fresh.map(k => add(k, wave)), ...fresh.map(del), del(`n${wave}`))
    }
    playRefused(rg, ops)
    expect(wireOf(rg.c)).toBe(wire)
    expect(d.keys(rg.root)).toEqual(all(100))
    // the same step accepted: the live deletions only
    play(rg, ops)
    expect(d.keys(rg.root)).toEqual(all(100).slice(4))
    checkFull(rg)
  })

  it('a refused rebuild step, then churn on the same key through the thresholds: always the right state', () => {
    const rg = rig(d)
    fill(rg, 100)
    playRefused(rg, all(100).map(del))
    for (let i = 0; i < 300; i++) {
      play(rg, [add('x', i)])
      checkLight(rg, 'x')
      play(rg, [del('x')])
      checkLight(rg, 'x')
    }
    checkFull(rg)
    playRefused(rg, all(100).map(del))
    play(rg, [del('n10'), add('n10', 5)])
    checkFull(rg)
  })
})
