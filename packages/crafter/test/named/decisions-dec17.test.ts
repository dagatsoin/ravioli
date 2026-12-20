/**
 * Three decisions of Daniel (2026-12-17), written before the core follows them (spec/API.md section 5 and 10,
 * choices 34 (completed), 39 and 40). Public API only. Some tests are red until the core is adapted.
 *
 *  1. a `custom` field given an object of the same state is not a change (nobody woken, no batch);
 *     an object of another state is: wake-up and `replace`, as before;
 *  2. `opaque` has an optional factory: on reception the declared factory, else `null` if the field is nullable,
 *     else the field keeps its local value, without error;
 *  3. an autorun that throws keeps the sources it read before the error and the error stays visible: `onError` if
 *     there is one, else rethrown to the caller of the step once every observer has run (commit standing;
 *     several errors: an `AggregateError`).
 */
import { createContainer, custom, list, model, nullable, num, opaque, str } from '../../src'

// ---- 1. custom: a replacement of the same state is not a change ------------------------------------------------

class Gauge {
  n = 0
  private listeners = new Set<(s: { n: number }) => void>()
  hydrate(s: { n: number }): void { this.n = s.n }
  subscribe(listener: (s: { n: number }) => void): () => void {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }
  set(n: number): void {
    this.n = n
    for (const l of [...this.listeners]) l({ n })
  }
}

const Panel = model('Panel', { title: str, gauge: custom('Gauge', Gauge) })

function panelRig(): { c: any; root: any; batches: any[] } {
  const c: any = createContainer(Panel, { input: { title: 't', gauge: { $custom: 'Gauge', state: { n: 3 } } } as any, inverse: true })
  const batches: any[] = []
  c.subscribe((b: any) => batches.push(b))
  return { c, root: c.root, batches }
}

describe('decision 1: custom replaced by an object of the same state', () => {
  it('is not a change: no batch, no batch number, nobody woken, the new object is the one held', () => {
    const { c, root, batches } = panelRig()
    let runs = 0
    c.autorun(() => { runs++; void root.gauge })
    let nth = 0
    c.autorun(() => { nth++; void root.gauge.n })
    const twin = new Gauge()
    c.transaction(() => { root.gauge = twin; twin.set(3) })
    expect(root.gauge).toBe(twin)
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    expect(runs).toBe(1)
    expect(nth).toBe(1)
    expect(c.getSnapshot().gauge).toEqual({ $custom: 'Gauge', state: { n: 3 } })
  })

  it('stays wired: a later signal of the new object is a change like any other', () => {
    const { c, root, batches } = panelRig()
    const twin = new Gauge()
    c.transaction(() => { root.gauge = twin; twin.set(3) })
    c.transaction(() => { twin.set(4) })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/gauge', value: { $custom: 'Gauge', state: { n: 4 } } }])
  })

  it('in a step that changes something else, only the other change is emitted and woken', () => {
    const { c, root, batches } = panelRig()
    let gaugeRuns = 0
    let titleRuns = 0
    c.autorun(() => { gaugeRuns++; void root.gauge })
    c.autorun(() => { titleRuns++; void root.title })
    const twin = new Gauge()
    c.transaction(() => { root.gauge = twin; twin.set(3); root.title = 'u' })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/title', value: 'u' }])
    expect(gaugeRuns).toBe(1)
    expect(titleRuns).toBe(2)
  })

  it('two successive replacements ending on the first state are not a change either', () => {
    const { c, root, batches } = panelRig()
    let runs = 0
    c.autorun(() => { runs++; void root.gauge })
    const a = new Gauge()
    const b = new Gauge()
    c.transaction(() => { root.gauge = a; a.set(9); root.gauge = b; b.set(3) })
    expect(root.gauge).toBe(b)
    expect(batches).toHaveLength(0)
    expect(runs).toBe(1)
  })

  it('an object of another state is a change: one replace, its inverse, one wake-up', () => {
    const { c, root, batches } = panelRig()
    let runs = 0
    c.autorun(() => { runs++; void root.gauge })
    const other = new Gauge()
    c.transaction(() => { root.gauge = other; other.set(8) })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/gauge', value: { $custom: 'Gauge', state: { n: 8 } } }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/gauge', value: { $custom: 'Gauge', state: { n: 3 } } }])
    expect(runs).toBe(2)
  })

  it('a computed never keeps a replaced object: it returns the one now held, nobody woken, no batch', () => {
    const { c, root, batches } = panelRig()
    const first = root.gauge
    const k = c.computed(() => root.gauge)
    const unobserved = c.computed(() => root.gauge)
    let runs = 0
    c.autorun(() => { runs++; void k.get() })
    expect(k.get()).toBe(first)
    expect(unobserved.get()).toBe(first)
    const twin = new Gauge()
    c.transaction(() => { root.gauge = twin; twin.set(3) })
    expect(runs).toBe(1)
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    expect(k.get()).toBe(twin)
    expect(unobserved.get()).toBe(twin)
    expect(k.get()).toBe(root.gauge)
    c.transaction(() => { k.get().set(4) })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/gauge', value: { $custom: 'Gauge', state: { n: 4 } } }])
  })

  it('a refused step that replaced the object leaves the computed on the first object', () => {
    const { c, root, batches } = panelRig()
    const first = root.gauge
    const k = c.computed(() => root.gauge)
    expect(k.get()).toBe(first)
    const twin = new Gauge()
    expect(() => c.transaction(() => { root.gauge = twin; twin.set(3); throw new Error('refused') })).toThrow('refused')
    expect(k.get()).toBe(first)
    expect(root.gauge).toBe(first)
    expect(batches).toHaveLength(0)
  })
})

// ---- 4. reserved prop name `__proto__` ---------------------------------------------------------------------------

describe('decision 4: `__proto__` is a reserved prop name', () => {
  it('model() refuses a field named __proto__ with SCHEMA_ERROR', () => {
    const props: any = {}
    Object.defineProperty(props, '__proto__', { value: str, enumerable: true, configurable: true, writable: true })
    let thrown: any
    try {
      createContainer(model('Proto', props) as any)
    } catch (e) {
      thrown = e
    }
    expect(thrown).toBeDefined()
    expect(thrown.code).toBe('SCHEMA_ERROR')
  })

  it('control: an ordinary name and a name that merely contains proto are accepted', () => {
    expect(() => createContainer(model('Fine', { proto: str, a__proto__: str } as any) as any, { input: { proto: 'x', a__proto__: 'y' } as any })).not.toThrow()
  })
})

// ---- 5. a computed that holds a node by closure -------------------------------------------------------------------

describe('decision 5: a computed over a dead node throws DEAD_INSTANCE', () => {
  const Item = model('Item', { x: num })
  const Holder = model('Holder', { items: list(Item) })

  function holderRig(): { c: any; root: any } {
    const c: any = createContainer(Holder, { input: { items: [{ x: 1 }, { x: 2 }] } as any })
    return { c, root: c.root }
  }

  function codeOf(fn: () => unknown): string | undefined {
    try { fn() } catch (e: any) { return e.code }
    return undefined
  }

  it('read by an autorun: after the node dies, get() throws instead of returning the cached value', () => {
    const { c, root } = holderRig()
    const node = root.items.at(0)
    const k = c.computed(() => node.x)
    const seen: Array<number | string> = []
    c.autorun(() => { try { seen.push(k.get()) } catch (e: any) { seen.push(e.code) } })
    expect(seen).toEqual([1])
    try { c.transaction(() => { root.items.shift() }) } catch { /* an observer may rethrow */ }
    expect(codeOf(() => k.get())).toBe('DEAD_INSTANCE')
  })

  it('not read by an autorun: the same', () => {
    const { c, root } = holderRig()
    const node = root.items.at(0)
    const k = c.computed(() => node.x)
    expect(k.get()).toBe(1)
    c.transaction(() => { root.items.shift() })
    expect(codeOf(() => k.get())).toBe('DEAD_INSTANCE')
  })
})

// ---- 2. opaque: the factory is optional ---------------------------------------------------------------------------

class Socket {
  constructor(public id = 0) {}
}

// Called through `any` so that this file compiles (and each test runs on its own) before the signature follows;
// the signature itself is checked by test/types/opaque-optional.ts.
const bareOpaque = (): ReturnType<typeof opaque> => (opaque as any)('Socket')

const Hub = model('Hub', {
  title: str,
  built: opaque('Socket', () => new Socket(100)), // declared factory
  maybeBuilt: nullable(opaque('Socket', () => new Socket(7))), // nullable, with a factory: the factory wins
  bare: bareOpaque(), // no factory, not nullable: keeps its local value
  maybeBare: nullable(bareOpaque()), // no factory, nullable: null on reception
})

function hubRig(extra: { replica?: boolean } = {}): { c: any; root: any; batches: any[] } {
  const c: any = createContainer(Hub, { input: { title: 't' } as any, origin: 'a', ...extra })
  const batches: any[] = []
  c.subscribe((b: any) => batches.push(b))
  return { c, root: c.root, batches }
}

/** A writable container started from the hydration of `c` (it receives batches, and may write locally). */
function copyOf(c: any, origin = 'b'): any {
  return createContainer(Hub, { hydration: JSON.parse(JSON.stringify(c.getHydration())), origin })
}

const wire = (b: any): any => JSON.parse(JSON.stringify(b))

describe('decision 2: opaque without a factory', () => {
  it('declaring one is allowed: the container builds, with no SCHEMA_ERROR', () => {
    expect(() => hubRig()).not.toThrow()
  })

  it('a nullable one without factory starts as null, and still holds what is assigned', () => {
    const { c, root, batches } = hubRig()
    expect(root.maybeBare).toBeNull()
    const s = new Socket(1)
    c.transaction(() => { root.maybeBare = s })
    expect(root.maybeBare).toBe(s)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/maybeBare', value: { $opaque: 'Socket' } }])
    expect(c.getSnapshot().maybeBare).toEqual({ $opaque: 'Socket' })
  })

  it('a non-nullable one without factory takes an assigned value like any opaque (marker in snapshot and patch)', () => {
    const { c, root, batches } = hubRig()
    const s = new Socket(2)
    c.transaction(() => { root.bare = s })
    expect(root.bare).toBe(s)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/bare', value: { $opaque: 'Socket' } }])
    expect(c.getSnapshot().bare).toEqual({ $opaque: 'Socket' })
    c.transaction(() => { root.bare = s })
    expect(batches).toHaveLength(1) // the same object is not a change
  })

  it('a patch received by a nullable field without factory sets it to null (the local value is dropped)', () => {
    const a = hubRig()
    const b = copyOf(a.c)
    const mine = new Socket(5)
    b.transaction(() => { b.root.maybeBare = mine; b.root.title = 's' }) // local batch 1 of b
    expect(b.root.maybeBare).toBe(mine)
    a.c.transaction(() => { a.root.title = 's' }) // batch 1 of a, not applied on b: the batch ids stay aligned
    a.c.transaction(() => { a.root.maybeBare = new Socket(6) }) // batch 2 carries the marker
    b.applyBatch(wire(a.batches[1]))
    expect(b.root.maybeBare).toBeNull()
    expect(b.batchId).toBe(2)
  })

  it('a hydration gives null to a nullable field without factory even if the producer held an object', () => {
    const a = hubRig()
    a.c.transaction(() => { a.root.maybeBare = new Socket(6) })
    const b = copyOf(a.c)
    expect(b.root.maybeBare).toBeNull()
  })

  it('a patch received by a non-nullable field without factory leaves its local value, with no error', () => {
    const a = hubRig()
    const b = copyOf(a.c)
    const mine = new Socket(5)
    b.transaction(() => { b.root.bare = mine; b.root.title = 's' }) // local batch 1 of b
    a.c.transaction(() => { a.root.title = 's' }) // batch 1 of a, not applied on b: the batch ids stay aligned
    a.c.transaction(() => { a.root.bare = new Socket(6) }) // batch 2 carries the marker
    expect(() => b.applyBatch(wire(a.batches[1]))).not.toThrow()
    expect(b.root.bare).toBe(mine) // not the producer's, not a new one: the local value
    expect(b.batchId).toBe(2)
    expect(a.root.bare).not.toBe(b.root.bare) // instances may differ
    // a second patch changes nothing either, and the applier is not broken
    a.c.transaction(() => { a.root.title = 'u' })
    b.applyBatch(wire(a.batches[2]))
    expect(b.root.title).toBe('u')
    expect(b.root.bare).toBe(mine)
  })

  it('a hydration of a non-nullable field without factory raises no error', () => {
    const a = hubRig()
    a.c.transaction(() => { a.root.bare = new Socket(6) })
    const b = (): any => copyOf(a.c)
    expect(b).not.toThrow()
    expect(b().root.bare).not.toBe(a.root.bare)
  })

  it('a replica (read-only) applies the same rule: no error on a marker for a field without factory', () => {
    const a = hubRig()
    const r: any = createContainer(Hub, { hydration: JSON.parse(JSON.stringify(a.c.getHydration())), origin: 'r' })
    a.c.transaction(() => { a.root.bare = new Socket(1); a.root.maybeBare = new Socket(2) })
    expect(() => r.applyBatch(wire(a.batches[0]))).not.toThrow()
    expect(r.root.maybeBare).toBeNull()
    expect(r.batchId).toBe(1)
  })

  it('a declared factory wins, nullable field or not: the received marker becomes the factory object', () => {
    const a = hubRig()
    const b = copyOf(a.c)
    expect(b.root.built).toBeInstanceOf(Socket)
    expect(b.root.built.id).toBe(100)
    a.c.transaction(() => { a.root.built = new Socket(1); a.root.maybeBuilt = new Socket(2) })
    b.applyBatch(wire(a.batches[0]))
    expect(b.root.built).toBeInstanceOf(Socket)
    expect(b.root.built.id).toBe(100)
    expect(b.root.maybeBuilt).toBeInstanceOf(Socket) // not null: the factory exists
    expect(b.root.maybeBuilt.id).toBe(7)
  })
})

// ---- 3. an autorun that throws -----------------------------------------------------------------------------------

const Cell = model('Cell', { n: num, other: num })

function cellRig(options: { onError?: (e: unknown) => void } = {}): { c: any; root: any; batches: any[] } {
  const c: any = createContainer(Cell, { input: { n: 0, other: 0 } as any, ...options })
  const batches: any[] = []
  c.subscribe((b: any) => batches.push(b))
  return { c, root: c.root, batches }
}

describe('decision 3: an autorun that throws', () => {
  it('keeps the sources it read before the error: it runs again when one of them changes', () => {
    const errors: unknown[] = []
    const { c, root } = cellRig({ onError: e => errors.push(e) })
    let runs = 0
    c.autorun(() => {
      runs++
      void root.other // read before the error
      if (root.n === 1) throw new Error('boom')
    })
    c.transaction(() => { root.n = 1 })
    expect(runs).toBe(2)
    expect(errors).toHaveLength(1)
    c.transaction(() => { root.other = 5 }) // a source read before the error: wakes it again, it fails again
    expect(runs).toBe(3)
    expect(errors).toHaveLength(2)
    c.transaction(() => { root.n = 2 }) // the cause is gone
    expect(runs).toBe(4)
    expect(errors).toHaveLength(2)
  })

  it('with an onError, the error goes there: the step returns normally, the commit stands, other observers run', () => {
    const errors: unknown[] = []
    const { c, root, batches } = cellRig({ onError: e => errors.push(e) })
    const boom = new Error('boom')
    const seen: number[] = []
    c.autorun(() => { if (root.n === 1) throw boom })
    c.autorun(() => { seen.push(root.n) })
    let returned: unknown
    expect(() => { returned = c.transaction(() => { root.n = 1; return 'done' }) }).not.toThrow()
    expect(returned).toBe('done')
    expect(errors).toEqual([boom])
    expect(root.n).toBe(1)
    expect(batches).toHaveLength(1)
    expect(seen).toEqual([0, 1])
  })

  it('with an onError and several failing autoruns, each error goes to it, one by one', () => {
    const errors: unknown[] = []
    const { c, root } = cellRig({ onError: e => errors.push(e) })
    const e1 = new Error('one')
    const e2 = new Error('two')
    c.autorun(() => { if (root.n === 1) throw e1 })
    c.autorun(() => { if (root.n === 1) throw e2 })
    c.transaction(() => { root.n = 1 })
    expect(errors).toEqual([e1, e2])
  })

  it('without an onError, the error is rethrown to the caller of the step, once every observer has run', () => {
    const { c, root, batches } = cellRig()
    const boom = new Error('boom')
    const seen: number[] = []
    c.autorun(() => { if (root.n === 1) throw boom }) // fails first
    c.autorun(() => { seen.push(root.n) }) // registered after: must still run
    let thrown: unknown
    try {
      c.transaction(() => { root.n = 1; return 'ignored' })
    } catch (e) {
      thrown = e
    }
    expect(thrown).toBe(boom) // the very error, not a wrapper, when there is only one
    expect(seen).toEqual([0, 1]) // the other observer ran before the throw
    expect(root.n).toBe(1) // the commit stands
    expect(batches).toHaveLength(1)
    expect(c.batchId).toBe(1)
  })

  it('without an onError, the failing autorun stays alive and the container stays usable', () => {
    const { c, root, batches } = cellRig()
    let runs = 0
    c.autorun(() => { runs++; if (root.n === 1) throw new Error('boom') })
    expect(() => c.transaction(() => { root.n = 1 })).toThrow('boom')
    expect(runs).toBe(2)
    expect(() => c.transaction(() => { root.n = 2 })).not.toThrow() // the cause is gone: it runs, no error
    expect(runs).toBe(3)
    expect(root.n).toBe(2)
    expect(batches).toHaveLength(2)
  })

  it('without an onError, several errors come back together as one AggregateError, in observer order', () => {
    const { c, root, batches } = cellRig()
    const e1 = new Error('one')
    const e2 = new Error('two')
    const seen: number[] = []
    c.autorun(() => { if (root.n === 1) throw e1 })
    c.autorun(() => { seen.push(root.n) })
    c.autorun(() => { if (root.n === 1) throw e2 })
    let thrown: any
    try {
      c.transaction(() => { root.n = 1 })
    } catch (e) {
      thrown = e
    }
    expect(thrown).toBeDefined()
    expect(thrown.constructor.name).toBe('AggregateError')
    expect(thrown.errors).toEqual([e1, e2])
    expect(seen).toEqual([0, 1])
    expect(root.n).toBe(1)
    expect(batches).toHaveLength(1)
  })

  it('a step that is refused still throws its own error, and no autorun runs for it', () => {
    const { c, root } = cellRig()
    let runs = 0
    c.autorun(() => { runs++; if (root.n === 1) throw new Error('observer') })
    const own = new Error('own')
    expect(() => c.transaction(() => { root.n = 1; throw own })).toThrow(own)
    expect(runs).toBe(1)
    expect(root.n).toBe(0)
  })

  it('a step that wakes no failing autorun does not throw (the rule is only for errors of observers)', () => {
    const { c, root } = cellRig()
    c.autorun(() => { if (root.n === 1) throw new Error('boom') })
    expect(() => c.transaction(() => { root.other = 3 })).not.toThrow()
    expect(root.other).toBe(3)
  })
})
