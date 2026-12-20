/**
 * Guard tests before the speed fix of ROOT-READERS.md (node classes shared by all containers of a schema, two views
 * taken out of the constructor). Nothing may change in behaviour: containers built from the SAME schema (the same
 * `model(...)` object) stay fully isolated from each other. Public API only (spec/API.md); no timing.
 * Several tests give the containers the same origin and the same input on purpose: identical ids in two containers is
 * the worst case for a core that would share anything by id or by type.
 */
import {
  createContainer, custom, getSnapshot, idOf, isAlive, list, map, model, nullable, num, opaque, reference, set, str,
} from '../../src'
import { copyOf, expectCode, feed, replicaOf } from './fixtures'

// ---- one schema, used by every container of the first groups ------------------------------------------------------

const Item = model('SharedItem', { title: str, n: num })

class Probe {
  static all: Probe[] = []
  n = 0
  listeners = new Set<(s: { n: number }) => void>()
  subscribes = 0
  unsubCalls = 0
  constructor() { Probe.all.push(this) }
  hydrate(s: { n: number }): void { this.n = s.n }
  subscribe(l: (s: { n: number }) => void): () => void {
    this.subscribes++
    this.listeners.add(l)
    return () => { this.unsubCalls++; this.listeners.delete(l) }
  }
  set(n: number): void {
    this.n = n
    for (const l of [...this.listeners]) l({ n })
  }
}

class Sock { constructor(public tag = 0) {} }
let sockMade = 0

const Shop = model('SharedShop', {
  name: str,
  count: num,
  items: list(Item),
  byKey: map(Item),
  pinned: nullable(Item),
  tags: set(str),
  fav: reference(Item, { onDelete: 'nullify' }),
  probe: custom('SharedProbe', Probe),
  sock: opaque('SharedSock', () => { sockMade++; return new Sock() }),
})

const shopInput = (name = 's'): any => ({
  name, count: 0, items: [{ title: 'i0', n: 0 }, { title: 'i1', n: 1 }], byKey: { k: { title: 'k', n: 9 } },
  tags: ['x'], probe: { $custom: 'SharedProbe', state: { n: 0 } },
})

interface Rig { c: any; root: any; batches: any[] }

function shop(options: { origin?: string; inverse?: boolean; alwaysEmit?: boolean; name?: string; onError?: any } = {}): Rig {
  const { name, ...rest } = options
  const c: any = createContainer(Shop, { input: shopInput(name), ...rest })
  const batches: any[] = []
  c.subscribe((b: any) => batches.push(b))
  return { c, root: c.root, batches }
}

const snap = (c: any): any => copyOf(c.getSnapshot())

// ---- 1. interleaved, independent state -----------------------------------------------------------------------------

describe('two containers of one schema: independent state, ids, batches', () => {
  it('interleaved steps: each keeps its own state, snapshot, batch numbers and batches', () => {
    const A = shop({ origin: 'a' })
    const B = shop({ origin: 'b' })
    const bAtStart = snap(B.c)
    A.c.transaction((r: any) => { r.count = 1; r.items.push(A.c.create(Item, { title: 'a1', n: 1 })) })
    expect(snap(B.c)).toEqual(bAtStart)
    expect(B.c.batchId).toBe(0)
    expect(B.batches).toHaveLength(0)
    B.c.transaction((r: any) => { r.count = 50; r.byKey.set('z', B.c.create(Item, { title: 'bz', n: 5 })) })
    A.c.transaction((r: any) => { r.name = 'A2' })
    B.c.transaction((r: any) => { r.tags.add('t') })
    B.c.transaction((r: any) => { r.tags.add('u') })

    expect(A.c.batchId).toBe(2)
    expect(B.c.batchId).toBe(3)
    expect(A.batches.map(b => b.id)).toEqual([1, 2])
    expect(B.batches.map(b => b.id)).toEqual([1, 2, 3])
    expect(A.batches.every(b => b.origin === 'a')).toBe(true)
    expect(B.batches.every(b => b.origin === 'b')).toBe(true)
    expect(A.root.count).toBe(1)
    expect(B.root.count).toBe(50)
    expect(A.root.name).toBe('A2')
    expect(B.root.name).toBe('s')
    expect(A.root.items.length).toBe(3)
    expect(B.root.items.length).toBe(2)
    expect(A.root.byKey.has('z')).toBe(false)
    expect(B.root.byKey.has('z')).toBe(true)
    expect(snap(A.c).tags).toEqual(['x'])
    expect(snap(B.c).tags).toEqual(['x', 't', 'u'])
    // the patches name only the writer's changes
    expect(JSON.stringify(A.batches)).not.toContain('"bz"')
    expect(JSON.stringify(B.batches)).not.toContain('"a1"')
  })

  it('same origin, same input, same keys: same ids in both, no DUPLICATE_ID, no leak from one to the other', () => {
    const A = shop()
    const B = shop()
    expect(idOf(A.root)).toBe(idOf(B.root))
    expect(A.c.getHydration()).toEqual(B.c.getHydration())
    let ida = ''
    let idb = ''
    A.c.transaction((r: any) => { const x = A.c.create(Item, { title: 'n', n: 1 }); ida = idOf(x); r.items.push(x) })
    // B has not seen A's step: the same step in B mints the very same id and is accepted
    B.c.transaction((r: any) => { const x = B.c.create(Item, { title: 'n', n: 1 }); idb = idOf(x); r.items.push(x) })
    expect(idb).toBe(ida)
    expect(A.root.items.length).toBe(3)
    expect(B.root.items.length).toBe(3)
    expect(A.root.items.at(2)).not.toBe(B.root.items.at(2))
    // a resent step in A is refused by A alone
    expectCode(() => A.c.transaction((r: any) => { r.items.push(A.c.create(Item, { title: 'n', n: 1 })) }, { key: 1 }), 'DUPLICATE_ID')
    expect(A.root.items.length).toBe(3)
    B.c.transaction((r: any) => { r.items.push(B.c.create(Item, { title: 'm', n: 2 })) })
    expect(B.root.items.length).toBe(4)
    expect(A.root.items.length).toBe(3)
  })

  it('a write in one is invisible in the other, also through the same node ids', () => {
    const A = shop()
    const B = shop()
    A.c.transaction((r: any) => { r.items.at(0).title = 'changed'; r.items.at(1).n = 77; r.byKey.get('k').title = 'kk' })
    expect(B.root.items.at(0).title).toBe('i0')
    expect(B.root.items.at(1).n).toBe(1)
    expect(B.root.byKey.get('k').title).toBe('k')
    expect(idOf(A.root.items.at(0))).toBe(idOf(B.root.items.at(0)))
    expect(getSnapshot(A.root.items.at(0)).title).toBe('changed')
    expect(getSnapshot(B.root.items.at(0)).title).toBe('i0')
    // writing outside a step is refused for each, whatever the other does
    expectCode(() => { A.root.count = 3 }, 'WRITE_OUTSIDE_STEP')
    expectCode(() => { B.root.count = 3 }, 'WRITE_OUTSIDE_STEP')
  })

  it('a node that dies in one is dead there only (same id alive in the other)', () => {
    const A = shop()
    const B = shop()
    const a0 = A.root.items.at(0)
    const b0 = B.root.items.at(0)
    A.c.transaction((r: any) => { r.items.shift() })
    expect(isAlive(a0)).toBe(false)
    expect(isAlive(b0)).toBe(true)
    expectCode(() => a0.title, 'DEAD_INSTANCE')
    expect(b0.title).toBe('i0')
    expect(() => idOf(b0)).not.toThrow()
    expectCode(() => idOf(a0), 'DEAD_INSTANCE')
  })

  it('hydration: a container built from the hydration of another keeps its own state afterwards', () => {
    const A = shop({ origin: 'a' })
    A.c.transaction((r: any) => { r.count = 4 })
    const B: any = createContainer(Shop, { hydration: copyOf(A.c.getHydration()), origin: 'b' })
    expect(B.batchId).toBe(1)
    A.c.transaction((r: any) => { r.count = 5 })
    B.transaction((r: any) => { r.count = 6 })
    expect(A.root.count).toBe(5)
    expect(B.root.count).toBe(6)
    expect(A.c.batchId).toBe(2)
    expect(B.batchId).toBe(2)
    expect(A.root.items.at(0)).not.toBe(B.root.items.at(0))
  })
})

// ---- 2. an instance of one container placed in the other ------------------------------------------------------------

describe('an instance of one container placed in another of the same schema', () => {
  it('is refused with CROSS_CONTAINER_MOVE in a list, a map, a nullable field and a reference-free path; both untouched', () => {
    const A = shop()
    const B = shop()
    const aItem = A.root.items.at(0)
    const before = [snap(A.c), snap(B.c)]
    expectCode(() => B.c.transaction((r: any) => { r.items.push(aItem) }), 'CROSS_CONTAINER_MOVE')
    expectCode(() => B.c.transaction((r: any) => { r.items.set(0, aItem) }), 'CROSS_CONTAINER_MOVE')
    expectCode(() => B.c.transaction((r: any) => { r.items.insert(1, aItem) }), 'CROSS_CONTAINER_MOVE')
    expectCode(() => B.c.transaction((r: any) => { r.byKey.set('x', aItem) }), 'CROSS_CONTAINER_MOVE')
    expectCode(() => B.c.transaction((r: any) => { r.pinned = aItem }), 'CROSS_CONTAINER_MOVE')
    expectCode(() => A.c.transaction((r: any) => { r.pinned = B.root.items.at(1) }), 'CROSS_CONTAINER_MOVE')
    expect([snap(A.c), snap(B.c)]).toEqual(before)
    expect(A.c.batchId).toBe(0)
    expect(B.c.batchId).toBe(0)
    expect(A.batches).toHaveLength(0)
    expect(B.batches).toHaveLength(0)
    expect(A.root.items.at(0)).toBe(aItem)
    expect(isAlive(aItem)).toBe(true)
    expect(idOf(aItem)).toBe(idOf(B.root.items.at(0)))
    expect(getSnapshot(aItem)).toEqual({ title: 'i0', n: 0 })
    // both are usable afterwards
    A.c.transaction((r: any) => { r.count = 1 })
    B.c.transaction((r: any) => { r.count = 2 })
    expect([A.root.count, B.root.count]).toEqual([1, 2])
  })

  it('an instance created (detached) in one container, handed to the other, is refused too', () => {
    const A = shop()
    const B = shop()
    let caught: any
    A.c.transaction(() => {
      const x = A.c.create(Item, { title: 'loose', n: 1 })
      try {
        B.c.transaction((r: any) => { r.items.push(x) })
      } catch (e) { caught = e }
    })
    expect(caught && caught.code).toBe('CROSS_CONTAINER_MOVE')
    expect(B.root.items.length).toBe(2)
    expect(B.c.batchId).toBe(0)
  })

  it('moves inside one container still work while the other holds a same-id node', () => {
    const A = shop()
    const B = shop()
    A.c.transaction((r: any) => { r.pinned = r.items.at(0) })
    expect(A.root.pinned).not.toBeNull()
    expect(A.root.items.length).toBe(1)
    expect(B.root.pinned).toBeNull()
    expect(B.root.items.length).toBe(2)
  })
})

// ---- 3. refused step / rollback ---------------------------------------------------------------------------------------

describe('a refused step or a rollback in one container changes nothing in the other', () => {
  it('a throwing step in A (inverse on A, alwaysEmit on B) leaves B and its lastBatch alone', () => {
    const A = shop({ inverse: true })
    const B = shop({ alwaysEmit: true })
    B.c.transaction((r: any) => { r.count = 2 })
    const bBatch = B.c.lastBatch
    const bSnap = snap(B.c)
    const aSnap = snap(A.c)
    expect(() => A.c.transaction((r: any) => { r.count = 99; r.items.push(A.c.create(Item, { title: 'x', n: 1 })); throw new Error('boom') })).toThrow('boom')
    expect(snap(A.c)).toEqual(aSnap)
    expect(A.c.batchId).toBe(0)
    expect(A.batches).toHaveLength(0)
    expect(snap(B.c)).toEqual(bSnap)
    expect(B.c.batchId).toBe(1)
    expect(B.c.lastBatch).toBe(bBatch)
    expect(B.batches).toHaveLength(1)
    expect(A.c.lastBatch).toBeUndefined()
  })

  it('a commit-check refusal in A (dangling reference, nested doom) leaves B intact, ids included', () => {
    const A = shop()
    const B = shop({ alwaysEmit: true })
    A.c.transaction((r: any) => { r.fav = r.items.at(0) })
    B.c.transaction((r: any) => { r.fav = r.items.at(0) })
    const bSnap = snap(B.c)
    const bLast = B.c.lastBatch
    // remove the target of a plain-but-nullified reference: not a refusal (nullify). Use a doomed transaction instead:
    // an invalid write caught at the root dooms it.
    expectCode(() => A.c.transaction((r: any) => {
      try { r.count = 'x' as any } catch { /* swallowed on purpose */ }
      r.count = 5
    }), 'TRANSACTION_DOOMED')
    expect(A.root.count).toBe(0)
    expect(snap(B.c)).toEqual(bSnap)
    expect(B.c.lastBatch).toBe(bLast)
    // B's own refusal does not touch A either
    const aSnap = snap(A.c)
    expect(() => B.c.transaction((r: any) => { r.count = 8; r.items.at(0).n = 'bad' as any })).toThrow()
    expect(snap(A.c)).toEqual(aSnap)
    expect(B.c.lastBatch).toBe(bLast)
    expect(B.root.count).toBe(0)
    // after the refusals the next ids are the ones a fresh step mints, in each
    let ia = ''
    let ib = ''
    A.c.transaction((r: any) => { const x = A.c.create(Item, { title: 'q', n: 1 }); ia = idOf(x); r.items.push(x) })
    B.c.transaction((r: any) => { const x = B.c.create(Item, { title: 'q', n: 1 }); ib = idOf(x); r.items.push(x) })
    expect(ia).toBe(ib)
    expect(ia).toBe('o:2:0')
  })

  it('a rollback restores custom, opaque and computed state of its own container only', () => {
    const A = shop()
    const B = shop()
    const aProbe = A.root.probe
    const bProbe = B.root.probe
    const aSock = A.root.sock
    const bSock = B.root.sock
    let runs = 0
    const comp = B.c.computed(() => { runs++; return B.root.count })
    expect(comp.get()).toBe(0)
    expect(() => A.c.transaction((r: any) => { aProbe.set(8); r.sock = new Sock(5); r.count = 1; throw new Error('no') })).toThrow('no')
    expect(A.root.probe).toBe(aProbe)
    expect(A.root.sock).toBe(aSock)
    expect(aProbe.n).toBe(0)
    expect(B.root.probe).toBe(bProbe)
    expect(B.root.sock).toBe(bSock)
    expect(bProbe.n).toBe(0)
    expect(bProbe.subscribes).toBe(1)
    expect(bProbe.unsubCalls).toBe(0)
    expect(comp.get()).toBe(0)
    expect(runs).toBe(1)
  })
})

// ---- 4. alwaysEmit and lastBatch ------------------------------------------------------------------------------------

describe('alwaysEmit and lastBatch belong to each container', () => {
  it('only the containers created with the option build and keep a last batch', () => {
    const A = shop({ alwaysEmit: true, origin: 'a', inverse: true })
    const B = shop({ origin: 'b' })
    const C = shop({ alwaysEmit: true, origin: 'c' })
    expect(A.c.lastBatch).toBeUndefined()
    A.c.transaction((r: any) => { r.count = 1 })
    B.c.transaction((r: any) => { r.count = 2 })
    expect(A.c.lastBatch).toBeDefined()
    expect(A.c.lastBatch.origin).toBe('a')
    expect(A.c.lastBatch.id).toBe(1)
    expect(A.c.lastBatch.inverse).toBeDefined()
    expect(B.c.lastBatch).toBeUndefined()
    expect(C.c.lastBatch).toBeUndefined()
    C.c.transaction((r: any) => { r.count = 3 })
    expect(C.c.lastBatch.origin).toBe('c')
    expect(C.c.lastBatch.inverse).toBeUndefined()
    expect(A.c.lastBatch.origin).toBe('a')
    expect(A.c.lastBatch.patches).toEqual([{ op: 'replace', path: '/count', value: 1 }])
    expect(C.c.lastBatch.patches).toEqual([{ op: 'replace', path: '/count', value: 3 }])
    // a step with no net change in one does not move the other's
    const aLast = A.c.lastBatch
    C.c.transaction((r: any) => { r.count = 3 })
    expect(C.c.lastBatch.id).toBe(1)
    A.c.transaction((r: any) => { r.count = 1 })
    expect(A.c.lastBatch).toBe(aLast)
    // the subscriber of a twin gets the same object as lastBatch, for its own container only
    A.c.transaction((r: any) => { r.count = 10 })
    expect(A.batches[A.batches.length - 1]).toBe(A.c.lastBatch)
    expect(B.batches).toHaveLength(1)
    expect(B.c.lastBatch).toBeUndefined()
    // applyBatch does not set lastBatch, in a replica of A while A's lastBatch moves
    const R = replicaOf(Shop, A.c)
    A.c.transaction((r: any) => { r.count = 11 })
    const R2: any = createContainer(Shop, { hydration: copyOf(A.c.getHydration()), alwaysEmit: true })
    A.c.transaction((r: any) => { r.count = 12 })
    feed(R2, A.c.lastBatch)
    expect(R2.lastBatch).toBeUndefined()
    expect(R.lastBatch).toBeUndefined()
    expect(R2.root.count).toBe(12)
  })

  it('a batch of A, built twin-like, equals what a twin B of the same schema builds for the same step', () => {
    const A = shop({ alwaysEmit: true, inverse: true })
    const B = shop({ alwaysEmit: true, inverse: true })
    const act = (c: any) => c.transaction((r: any) => { r.items.push(c.create(Item, { title: 'p', n: 4 })); r.count = 2; r.items.swap(0, 1) })
    act(A.c)
    act(B.c)
    expect(A.c.lastBatch).toEqual(B.c.lastBatch)
    expect(A.c.lastBatch).not.toBe(B.c.lastBatch)
  })
})

// ---- 5. observers ---------------------------------------------------------------------------------------------------

describe('autoruns and computed values never cross containers', () => {
  it('an autorun on A is not woken by steps on B, and the reverse; dispose is local', () => {
    const A = shop()
    const B = shop()
    let ra = 0
    let rb = 0
    const seenA: number[] = []
    const seenB: number[] = []
    const stopA = A.c.autorun(() => { ra++; seenA.push(A.root.count); void A.root.items.length; void A.root.items.at(0).title })
    const stopB = B.c.autorun(() => { rb++; seenB.push(B.root.count); void B.root.items.length; void B.root.items.at(0).title })
    expect([ra, rb]).toEqual([1, 1])
    B.c.transaction((r: any) => { r.count = 1; r.items.at(0).title = 'x'; r.items.push(B.c.create(Item, { title: 'n', n: 0 })) })
    expect([ra, rb]).toEqual([1, 2])
    A.c.transaction((r: any) => { r.count = 7 })
    expect([ra, rb]).toEqual([2, 2])
    A.c.transaction((r: any) => { r.items.at(0).title = 'y' })
    expect([ra, rb]).toEqual([3, 2])
    stopA()
    A.c.transaction((r: any) => { r.count = 8 })
    B.c.transaction((r: any) => { r.count = 9 })
    expect([ra, rb]).toEqual([3, 3])
    stopB()
    B.c.transaction((r: any) => { r.count = 10 })
    expect([ra, rb]).toEqual([3, 3])
    expect(seenA).toEqual([0, 7, 7])
    expect(seenB).toEqual([0, 1, 9])
  })

  it('a refused or empty step in one wakes nobody in either', () => {
    const A = shop()
    const B = shop()
    let ra = 0
    let rb = 0
    A.c.autorun(() => { ra++; void A.root.count })
    B.c.autorun(() => { rb++; void B.root.count })
    expect(() => A.c.transaction((r: any) => { r.count = 5; throw new Error('x') })).toThrow('x')
    B.c.transaction((r: any) => { r.count = 0 })
    expect([ra, rb]).toEqual([1, 1])
  })

  it('a computed of A is not invalidated by writes in B, nor by writes to B nodes with the same ids', () => {
    const A = shop()
    const B = shop()
    let runsA = 0
    let runsB = 0
    const ca = A.c.computed(() => { runsA++; return A.root.items.at(0).n + A.root.count })
    const cb = B.c.computed(() => { runsB++; return B.root.items.at(0).n + B.root.count })
    expect([ca.get(), cb.get()]).toEqual([0, 0])
    B.c.transaction((r: any) => { r.items.at(0).n = 5; r.count = 1 })
    expect(ca.get()).toBe(0)
    expect(runsA).toBe(1)
    expect(cb.get()).toBe(6)
    expect(runsB).toBe(2)
    A.c.transaction((r: any) => { r.count = 3 })
    expect(cb.get()).toBe(6)
    expect(runsB).toBe(2)
    expect(ca.get()).toBe(3)
    expect(runsA).toBe(2)
  })

  it('an autorun reading a computed: only the owner container wakes it', () => {
    const A = shop()
    const B = shop()
    const ca = A.c.computed(() => A.root.count * 2)
    const cb = B.c.computed(() => B.root.count * 2)
    const seen: string[] = []
    A.c.autorun(() => { seen.push(`a${ca.get()}`) })
    B.c.autorun(() => { seen.push(`b${cb.get()}`) })
    A.c.transaction((r: any) => { r.count = 1 })
    B.c.transaction((r: any) => { r.count = 2 })
    A.c.transaction((r: any) => { r.name = 'other' })
    expect(seen).toEqual(['a0', 'b0', 'a2', 'b4'])
  })

  it('an observer error in A does not reach B, and onError is per container', () => {
    const errsA: any[] = []
    const A = shop({ onError: (e: any) => errsA.push(e) })
    const B = shop()
    A.c.autorun(() => { if (A.root.count === 1) throw new Error('A-obs') })
    B.c.autorun(() => { if (B.root.count === 1) throw new Error('B-obs') })
    A.c.transaction((r: any) => { r.count = 1 })
    expect(errsA.map(e => e.message)).toEqual(['A-obs'])
    expect(() => B.c.transaction((r: any) => { r.count = 1 })).toThrow('B-obs')
    expect(errsA).toHaveLength(1)
    expect(B.root.count).toBe(1)
  })

  it('a step queued by an autorun of A runs in A only', () => {
    const A = shop()
    const B = shop()
    A.c.autorun(() => { if (A.root.count === 1) A.c.transaction((r: any) => { r.name = 'queued' }) })
    A.c.transaction((r: any) => { r.count = 1 })
    expect(A.root.name).toBe('queued')
    expect(B.root.name).toBe('s')
    expect(A.c.batchId).toBe(2)
    expect(B.c.batchId).toBe(0)
  })
})

// ---- 6. applyBatch with a live twin -------------------------------------------------------------------------------

describe('applyBatch on a replica of A while B (same schema) lives and writes', () => {
  it('batches of A applied in order on its replica, with B stepping between, give A\'s state and not B\'s', () => {
    const A = shop({ origin: 'a' })
    const B = shop({ origin: 'b' })
    const R: any = replicaOf(Shop, A.c, 'ra')
    const S: any = replicaOf(Shop, B.c, 'rb')
    const rBatches: any[] = []
    R.subscribe((b: any) => rBatches.push(b))
    let wakesR = 0
    R.autorun(() => { wakesR++; void R.root.count })
    const aSteps = [
      (r: any) => { r.count = 1 },
      (r: any) => { r.items.push(A.c.create(Item, { title: 'a2', n: 2 })); r.items.swap(0, 1) },
      (r: any) => { r.byKey.delete('k'); r.tags.add('ta'); r.pinned = r.items.at(0) },
      (r: any) => { r.items.at(0).title = 'moved'; r.fav = r.items.at(1) },
    ]
    const bSteps = [
      (r: any) => { r.count = 100 },
      (r: any) => { r.items.clear() },
      (r: any) => { r.byKey.set('bk', B.c.create(Item, { title: 'bk', n: 3 })) },
      (r: any) => { r.name = 'B!' },
    ]
    aSteps.forEach((sa, i) => {
      A.c.transaction(sa)
      B.c.transaction(bSteps[i])
      feed(R, A.batches[i])
      if (i === 0) feed(S, B.batches[i])
      expect(copyOf(R.getHydration().state)).toEqual(copyOf(A.c.getHydration().state))
      expect(R.batchId).toBe(A.c.batchId)
    })
    expect(R.getSnapshot()).toEqual(A.c.getSnapshot())
    expect(R.getSnapshot()).not.toEqual(B.c.getSnapshot())
    expect(rBatches).toHaveLength(4)
    expect(rBatches.every(b => b.origin === 'a')).toBe(true)
    expect(wakesR).toBe(2) // initial run + the one step that changed count
    // S only saw B's first batch; the gap check is its own
    expect(S.batchId).toBe(1)
    expectCode(() => feed(S, B.batches[2]), 'BATCH_GAP')
    expect(S.batchId).toBe(1)
    feed(S, B.batches[1])
    feed(S, B.batches[2])
    feed(S, B.batches[3])
    expect(S.getSnapshot()).toEqual(B.c.getSnapshot())
  })

  it('a batch of A on B (another writer of the same schema and origin, already ahead) is refused and changes nothing', () => {
    const A = shop()
    const B = shop()
    A.c.transaction((r: any) => { r.count = 1 })
    B.c.transaction((r: any) => { r.count = 2 })
    const bSnap = snap(B.c)
    expectCode(() => B.c.applyBatch(copyOf(A.batches[0])), 'BATCH_GAP')
    expect(snap(B.c)).toEqual(bSnap)
    expect(B.batches).toHaveLength(1)
    // a patch that does not apply is refused in the receiving container only, with no write anywhere
    const C = shop()
    const bad = copyOf(A.batches[0])
    bad.patches = [{ op: 'replace', path: '/nothere', value: 1 }]
    expectCode(() => C.c.applyBatch(bad), 'BAD_PATCH')
    expect(snap(C.c)).toEqual(snap(shop().c))
    expect(C.c.batchId).toBe(0)
  })

  it('a twin that has not stepped accepts A\'s batch (same schema, same state) and stays a replica of A afterwards', () => {
    const A = shop({ origin: 'a' })
    const B = shop({ origin: 'a' })
    A.c.transaction((r: any) => { r.items.push(A.c.create(Item, { title: 'z', n: 1 })); r.count = 4 })
    feed(B.c, A.batches[0])
    expect(B.c.getHydration()).toEqual(A.c.getHydration())
    expect(B.root.items.at(2)).not.toBe(A.root.items.at(2))
    A.c.transaction((r: any) => { r.items.at(2).n = 9 })
    expect(B.root.items.at(2).n).toBe(1)
    feed(B.c, A.batches[1])
    expect(B.root.items.at(2).n).toBe(9)
  })
})

// ---- 7. custom and opaque ----------------------------------------------------------------------------------------

describe('custom and opaque fields belong to their container', () => {
  it('each container has its own custom object, subscribed once, signalling only its own container', () => {
    const A = shop({ origin: 'a' })
    const B = shop({ origin: 'b' })
    const pa: Probe = A.root.probe
    const pb: Probe = B.root.probe
    expect(pa).not.toBe(pb)
    expect(pa.subscribes).toBe(1)
    expect(pb.subscribes).toBe(1)
    expect(pa.listeners.size).toBe(1)
    expect(pb.listeners.size).toBe(1)
    pa.set(3) // outside a step: implicit root step in A only
    expect(A.c.batchId).toBe(1)
    expect(B.c.batchId).toBe(0)
    expect(A.batches[0].patches).toEqual([{ op: 'replace', path: '/probe', value: { $custom: 'SharedProbe', state: { n: 3 } } }])
    expect(B.batches).toHaveLength(0)
    expect(pb.n).toBe(0)
    pb.set(4)
    expect(B.c.batchId).toBe(1)
    expect(A.c.batchId).toBe(1)
    expect(snap(A.c).probe.state).toEqual({ n: 3 })
    expect(snap(B.c).probe.state).toEqual({ n: 4 })
  })

  it('replacing the object of A unsubscribes the old one once and leaves B\'s subscription alone', () => {
    const A = shop()
    const B = shop()
    const pa: Probe = A.root.probe
    const pb: Probe = B.root.probe
    const fresh = new Probe()
    A.c.transaction((r: any) => { r.probe = fresh; fresh.set(1) })
    expect(pa.unsubCalls).toBe(1)
    expect(pa.listeners.size).toBe(0)
    expect(fresh.subscribes).toBe(1)
    expect(pb.subscribes).toBe(1)
    expect(pb.unsubCalls).toBe(0)
    expect(pb.listeners.size).toBe(1)
    // the old object of A signals into the void; B's object still works
    pa.set(50)
    expect(A.c.batchId).toBe(1)
    expect(B.c.batchId).toBe(0)
    pb.set(2)
    expect(B.c.batchId).toBe(1)
    expect(B.root.probe).toBe(pb)
  })

  it('an object attached in A cannot be attached in B (CUSTOM_ALREADY_ATTACHED), B keeps its own', () => {
    const A = shop()
    const B = shop()
    const pa: Probe = A.root.probe
    const pb: Probe = B.root.probe
    expectCode(() => B.c.transaction((r: any) => { r.probe = pa }), 'CUSTOM_ALREADY_ATTACHED')
    expect(B.root.probe).toBe(pb)
    expect(pa.listeners.size).toBe(1)
    expect(pb.listeners.size).toBe(1)
    expect(B.c.batchId).toBe(0)
  })

  it('a dying node holding a custom object unsubscribes only its own', () => {
    const Rowed = model('SharedRowed', { rows: list(model('SharedRow', { p: custom('SharedProbe', Probe) })) })
    const mk = (): any => createContainer(Rowed, { input: { rows: [{ p: { $custom: 'SharedProbe', state: { n: 0 } } }] } as any })
    const A = mk()
    const B = mk()
    const pa: Probe = A.root.rows.at(0).p
    const pb: Probe = B.root.rows.at(0).p
    A.transaction((r: any) => { r.rows.clear() })
    expect(pa.unsubCalls).toBe(1)
    expect(pb.unsubCalls).toBe(0)
    expect(pb.listeners.size).toBe(1)
    pb.set(2)
    expect(B.batchId).toBe(1)
    expect(A.batchId).toBe(1)
  })

  it('opaque: each container makes its own value; assigning in one leaves the other', () => {
    const made = sockMade
    const A = shop()
    const B = shop()
    expect(sockMade).toBe(made + 2)
    const sa: Sock = A.root.sock
    const sb: Sock = B.root.sock
    expect(sa).toBeInstanceOf(Sock)
    expect(sb).toBeInstanceOf(Sock)
    expect(sa).not.toBe(sb)
    const mine = new Sock(7)
    A.c.transaction((r: any) => { r.sock = mine })
    expect(A.root.sock).toBe(mine)
    expect(B.root.sock).toBe(sb)
    expect(A.batches[0].patches).toEqual([{ op: 'replace', path: '/sock', value: { $opaque: 'SharedSock' } }])
    expect(B.batches).toHaveLength(0)
    // same object in both is allowed for opaque (stored as given) and tracked per container
    B.c.transaction((r: any) => { r.sock = mine })
    expect(B.root.sock).toBe(mine)
    A.c.transaction((r: any) => { r.sock = sa })
    expect(A.root.sock).toBe(sa)
    expect(B.root.sock).toBe(mine)
  })

  it('opaque and custom on a replica of A come from the factory of the receiving container, not from A or B', () => {
    const A = shop()
    const B = shop()
    const R: any = replicaOf(Shop, A.c)
    expect(R.root.sock).not.toBe(A.root.sock)
    expect(R.root.sock).not.toBe(B.root.sock)
    expect(R.root.probe).not.toBe(A.root.probe)
    const mine = new Sock(3)
    A.c.transaction((r: any) => { r.sock = mine; r.probe.set(2) })
    B.c.transaction((r: any) => { r.sock = new Sock(4) })
    const before = R.root.sock
    feed(R, A.batches[0])
    expect(R.root.sock).not.toBe(mine)
    expect(R.root.sock).toBeInstanceOf(Sock)
    expect(R.root.sock).not.toBe(before) // the marker makes a fresh value
    expect(R.root.probe.n).toBe(2)
    expect(B.root.probe.n).toBe(0)
  })
})

// ---- 8. references ----------------------------------------------------------------------------------------------------

describe('references never resolve across containers', () => {
  it('same ids in A and B: a reference of A reads A\'s node, B\'s reads B\'s', () => {
    const A = shop()
    const B = shop()
    A.c.transaction((r: any) => { r.fav = r.items.at(1) })
    expect(A.root.fav).toBe(A.root.items.at(1))
    expect(B.root.fav).toBeNull()
    B.c.transaction((r: any) => { r.fav = r.items.at(0) })
    expect(B.root.fav).toBe(B.root.items.at(0))
    expect(A.root.fav).toBe(A.root.items.at(1))
    expect(A.root.fav).not.toBe(B.root.items.at(1))
    // writes through the reference land in the owner container only
    A.c.transaction((r: any) => { r.fav.title = 'via-ref' })
    expect(A.root.items.at(1).title).toBe('via-ref')
    expect(B.root.items.at(1).title).toBe('i1')
    expect(getSnapshot(B.root.fav).title).toBe('i0')
  })

  it('removing the target in A nullifies A\'s reference only (B holds a node with the same id)', () => {
    const A = shop()
    const B = shop()
    A.c.transaction((r: any) => { r.fav = r.items.at(0) })
    B.c.transaction((r: any) => { r.fav = r.items.at(0) })
    A.c.transaction((r: any) => { r.items.shift() })
    expect(A.root.fav).toBeNull()
    expect(B.root.fav).toBe(B.root.items.at(0))
    expect(isAlive(B.root.fav)).toBe(true)
    expect(A.batches[1].patches.some((p: any) => p.path === '/fav' && p.value === null)).toBe(true)
    expect(B.batches).toHaveLength(1)
  })

  it('a node of A put in a reference field of B is refused, or, if accepted, never reads back as A\'s node', () => {
    const A = shop()
    const B = shop()
    const aNode = A.root.items.at(0)
    let threw: any
    try {
      B.c.transaction((r: any) => { r.fav = aNode })
    } catch (e) { threw = e }
    if (threw !== undefined) {
      expect(typeof threw.code).toBe('string')
      expect(B.root.fav).toBeNull()
    } else {
      expect(B.root.fav).not.toBe(aNode)
    }
    expect(isAlive(aNode)).toBe(true)
    expect(A.root.items.at(0)).toBe(aNode)
    expect(A.root.fav).toBeNull()
  })

  it('a container hydrated from A resolves its references to its own nodes', () => {
    const A = shop()
    A.c.transaction((r: any) => { r.fav = r.items.at(1) })
    const B: any = createContainer(Shop, { hydration: copyOf(A.c.getHydration()), origin: 'b' })
    expect(B.root.fav).toBe(B.root.items.at(1))
    expect(B.root.fav).not.toBe(A.root.items.at(1))
    expect(B.root.fav).not.toBe(A.root.fav)
    B.transaction((r: any) => { r.fav.title = 'only-b' })
    expect(A.root.fav.title).toBe('i1')
  })

  it('a replica of A applies a batch carrying a reference and resolves it in its own container', () => {
    const A = shop({ origin: 'a' })
    const B = shop({ origin: 'b' })
    const R: any = replicaOf(Shop, A.c)
    A.c.transaction((r: any) => { r.items.push(A.c.create(Item, { title: 'new', n: 3 })); r.fav = r.items.at(2) })
    B.c.transaction((r: any) => { r.fav = r.items.at(0) })
    feed(R, A.batches[0])
    expect(R.root.fav).toBe(R.root.items.at(2))
    expect(R.root.fav.title).toBe('new')
    expect(R.root.fav).not.toBe(A.root.fav)
  })
})

// ---- 9. different schemas with same model names or shapes -----------------------------------------------------------------

describe('two different schemas carrying models of the same name or shape do not mix', () => {
  const mkSchema = (kind: 'same' | 'other' | 'typed'): any => {
    const Leaf = kind === 'other'
      ? model('TwinLeaf', { v: num, label: str })
      : kind === 'typed' ? model('TwinLeaf', { v: str }) : model('TwinLeaf', { v: num })
    return model('TwinRoot', { leaves: list(Leaf), byName: map(Leaf), count: num })
  }
  const input = (kind: string): any => ({
    leaves: [kind === 'other' ? { v: 1, label: 'l' } : kind === 'typed' ? { v: '1' } : { v: 1 }],
    byName: {}, count: 0,
  })

  it('same names, same shape, two schema objects: independent, and instances cross-refused', () => {
    const S1 = mkSchema('same')
    const S2 = mkSchema('same')
    const A: any = createContainer(S1, { input: input('same') })
    const B: any = createContainer(S2, { input: input('same') })
    A.transaction((r: any) => { r.leaves.at(0).v = 10; r.count = 1 })
    expect(B.root.leaves.at(0).v).toBe(1)
    expect(B.root.count).toBe(0)
    // the two TwinLeaf types are different type objects: either refusal is faithful, never an acceptance
    const refused = (fn: () => unknown): void => {
      let thrown: any
      try { fn() } catch (e) { thrown = e }
      expect(['CROSS_CONTAINER_MOVE', 'INVALID_VALUE']).toContain(thrown && thrown.code)
    }
    refused(() => B.transaction((r: any) => { r.leaves.push(A.root.leaves.at(0)) }))
    refused(() => A.transaction((r: any) => { r.byName.set('x', B.root.leaves.at(0)) }))
    expect(A.root.leaves.length).toBe(1)
    expect(B.root.leaves.length).toBe(1)
    // a wire form of one schema read by the other schema's container is still just data for that schema
    const C: any = createContainer(S2, { hydration: copyOf(A.getHydration()) })
    expect(C.root.leaves.at(0).v).toBe(10)
    C.transaction((r: any) => { r.leaves.at(0).v = 11 })
    expect(A.root.leaves.at(0).v).toBe(10)
  })

  it('same names, different props: each container exposes its own model shape and validates with its own types', () => {
    const S1 = mkSchema('same')
    const S2 = mkSchema('other')
    const S3 = mkSchema('typed')
    const A: any = createContainer(S1, { input: input('same') })
    const B: any = createContainer(S2, { input: input('other') })
    const C: any = createContainer(S3, { input: input('typed') })
    expect(A.getSnapshot().leaves[0]).toEqual({ v: 1 })
    expect(B.getSnapshot().leaves[0]).toEqual({ v: 1, label: 'l' })
    expect(C.getSnapshot().leaves[0]).toEqual({ v: '1' })
    expect(A.root.leaves.at(0).label).toBeUndefined()
    expect(B.root.leaves.at(0).label).toBe('l')
    expectCode(() => A.transaction((r: any) => { r.leaves.at(0).v = 'text' }), 'INVALID_VALUE')
    expectCode(() => C.transaction((r: any) => { r.leaves.at(0).v = 5 }), 'INVALID_VALUE')
    B.transaction((r: any) => { r.leaves.at(0).label = 'm'; r.leaves.at(0).v = 2 })
    C.transaction((r: any) => { r.leaves.at(0).v = 'ok' })
    A.transaction((r: any) => { r.leaves.at(0).v = 3 })
    expect(B.getSnapshot().leaves[0]).toEqual({ v: 2, label: 'm' })
    expect(C.getSnapshot().leaves[0]).toEqual({ v: 'ok' })
    expect(A.getSnapshot().leaves[0]).toEqual({ v: 3 })
  })

  it('a replica of one schema fed with the batches of its own schema only, with a twin-named schema alive', () => {
    const S1 = mkSchema('same')
    const S2 = mkSchema('other')
    const A: any = createContainer(S1, { input: input('same'), origin: 'a' })
    const B: any = createContainer(S2, { input: input('other'), origin: 'b' })
    const R: any = createContainer(S1, { hydration: copyOf(A.getHydration()), origin: 'r' })
    const batchesA: any[] = []
    A.subscribe((b: any) => batchesA.push(b))
    A.transaction((r: any) => { r.leaves.at(0).v = 4 })
    B.transaction((r: any) => { r.leaves.at(0).label = 'b' })
    A.transaction((r: any) => { r.count = 2 })
    batchesA.forEach(b => feed(R, b))
    expect(R.getSnapshot()).toEqual(A.getSnapshot())
    expect(B.getSnapshot().leaves[0]).toEqual({ v: 1, label: 'b' })
  })
})

// ---- 10. many containers, created and dropped ---------------------------------------------------------------------------

describe('many containers of one schema', () => {
  it('50 alive at once: every one keeps its own state through interleaved steps, then a new one behaves normally', () => {
    const rigs: Rig[] = []
    for (let i = 0; i < 50; i++) rigs.push(shop({ origin: `o${i}`, name: `s${i}` }))
    for (let round = 0; round < 3; round++) {
      rigs.forEach((rg, i) => {
        rg.c.transaction((r: any) => { r.count = i * 10 + round + 1; if (round === 1) r.items.push(rg.c.create(Item, { title: `p${i}`, n: i })) })
      })
    }
    rigs.forEach((rg, i) => {
      expect(rg.root.name).toBe(`s${i}`)
      expect(rg.root.count).toBe(i * 10 + 3)
      expect(rg.root.items.length).toBe(3)
      expect(rg.root.items.at(2).title).toBe(`p${i}`)
      expect(rg.c.batchId).toBe(3)
      expect(rg.batches.map(b => b.origin)).toEqual([`o${i}`, `o${i}`, `o${i}`])
    })
    const fresh = shop({ origin: 'fresh', name: 'f' })
    expect(fresh.c.batchId).toBe(0)
    expect(fresh.root.count).toBe(0)
    expect(fresh.root.items.length).toBe(2)
    fresh.c.transaction((r: any) => { r.count = 1; r.items.push(fresh.c.create(Item, { title: 'n', n: 1 })) })
    expect(fresh.batches).toHaveLength(1)
    expect(fresh.batches[0].id).toBe(1)
    expect(fresh.batches[0].patches.some((p: any) => p.op === 'add')).toBe(true)
    expect(rigs[0].root.count).toBe(3)
    expect(rigs[49].root.count).toBe(493)
  })

  it('50 created, used (autorun, computed, subscriber, custom) and abandoned, then a new container is normal', () => {
    for (let i = 0; i < 50; i++) {
      const rg = shop({ origin: `t${i}`, alwaysEmit: i % 2 === 0, inverse: i % 3 === 0 })
      const stop = rg.c.autorun(() => { void rg.root.count })
      const comp = rg.c.computed(() => rg.root.items.length)
      rg.c.transaction((r: any) => { r.count = i; r.items.push(rg.c.create(Item, { title: 'x', n: i })) })
      expect(comp.get()).toBe(3)
      if (i % 5 === 0) stop()
      if (i % 7 === 0) expect(() => rg.c.transaction(() => { throw new Error('r') })).toThrow('r')
    }
    const probesBefore = Probe.all.length
    const A = shop({ origin: 'a' })
    const B = shop({ origin: 'b', alwaysEmit: true })
    expect(Probe.all.length).toBe(probesBefore + 2)
    expect(A.c.batchId).toBe(0)
    expect(A.c.lastBatch).toBeUndefined()
    let runs = 0
    A.c.autorun(() => { runs++; void A.root.count })
    A.c.transaction((r: any) => { r.count = 1 })
    B.c.transaction((r: any) => { r.count = 2 })
    expect(runs).toBe(2)
    expect(A.root.count).toBe(1)
    expect(B.root.count).toBe(2)
    expect(A.c.lastBatch).toBeUndefined()
    expect(B.c.lastBatch.id).toBe(1)
    expect(A.batches[0].patches).toEqual([{ op: 'replace', path: '/count', value: 1 }])
    expect(B.batches[0].patches).toEqual([{ op: 'replace', path: '/count', value: 2 }])
    expect(idOf(A.root)).toBe('a:0:0')
    expect(idOf(B.root)).toBe('b:0:0')
  })
})
