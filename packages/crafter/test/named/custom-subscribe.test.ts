/**
 * `custom` objects by `subscribe` (third decision of Daniel, 2026-12-17; spec/API.md section 5 "Custom", choice 48).
 * The object implements `hydrate(state)` and `subscribe(listener) => unsubscribe`; Crafter subscribes when an object is
 * attached to a field and unsubscribes when it leaves it. Public API only. Written before the core follows: the tests
 * that need the subscription are red until it does.
 *
 * The probe below counts what Crafter does to it: `subscribes`, `unsubCalls` (raw calls of the function returned by
 * `subscribe`) and `listeners` (what is live). Balanced bookkeeping (`subscribes - unsubCalls === listeners.size`,
 * at most one listener) is the invariant checked after every scenario.
 */
import { createContainer, custom, list, model, nullable, str } from '../../src'
import { copyOf, expectCode, feed, replicaOf } from './fixtures'

interface State { n: number }

class Probe {
  static all: Probe[] = []
  /** when true, `hydrate` signals its own new state: Crafter must not take that as a change */
  static echoOnHydrate = false
  n = 0
  listeners = new Set<(s: State) => void>()
  subscribes = 0
  unsubCalls = 0
  hydrateCalls: State[] = []
  constructor() {
    Probe.all.push(this)
  }
  hydrate(s: State): void {
    this.hydrateCalls.push(s)
    this.n = s.n
    if (Probe.echoOnHydrate) this.emit()
  }
  subscribe(listener: (s: State) => void): () => void {
    this.subscribes++
    this.listeners.add(listener)
    return () => {
      this.unsubCalls++
      this.listeners.delete(listener)
    }
  }
  /** the internal change of the object: it signals the whole state */
  set(n: number): void {
    this.n = n
    this.emit()
  }
  private emit(): void {
    for (const l of [...this.listeners]) l({ n: this.n })
  }
}

const Panel = model('Panel', { title: str, a: custom('Probe', Probe), b: nullable(custom('Probe', Probe)) })
const Row = model('Row', { p: custom('Probe', Probe) })
const Table = model('Table', { rows: list(Row) })

const stateOf = (n: number): any => ({ $custom: 'Probe', state: { n } })

interface Rig { c: any; root: any; batches: any[] }

function panelRig(): Rig {
  const c: any = createContainer(Panel, { input: { title: 't', a: stateOf(1) } as any, inverse: true })
  const batches: any[] = []
  c.subscribe((b: any) => batches.push(b))
  return { c, root: c.root, batches }
}

/** Every probe ever built is subscribed exactly when it is in `held`, once, with a balanced bookkeeping. */
function expectOnlyHeldSubscribed(held: Array<Probe | null>): void {
  const heldSet = new Set(held.filter((p): p is Probe => p !== null))
  for (const p of Probe.all) {
    expect(p.listeners.size).toBe(heldSet.has(p) ? 1 : 0)
    expect(p.subscribes - p.unsubCalls).toBe(p.listeners.size)
  }
}

beforeEach(() => {
  Probe.all = []
  Probe.echoOnHydrate = false
})

describe('subscription at attachment', () => {
  it('at construction: the object Crafter built is subscribed once', () => {
    const { root } = panelRig()
    const a: Probe = root.a
    expect(a.subscribes).toBe(1)
    expect(a.listeners.size).toBe(1)
    expect(a.n).toBe(1)
    expectOnlyHeldSubscribed([a])
  })

  it('at construction, a nullable field holding nothing subscribes nobody', () => {
    const { root } = panelRig()
    expect(root.b).toBeNull()
    expect(Probe.all).toHaveLength(1)
  })

  it('at assignment: the new object is subscribed once, at the latest at the commit, and its signal is a change', () => {
    const { c, root, batches } = panelRig()
    const fresh = new Probe()
    c.transaction(() => { root.a = fresh; fresh.set(5) })
    expect(root.a).toBe(fresh)
    expect(fresh.subscribes).toBe(1)
    expect(fresh.listeners.size).toBe(1)
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/a', value: stateOf(5) }])
    c.transaction(() => { fresh.set(6) })
    expect(batches).toHaveLength(2)
    expect(batches[1].patches).toEqual([{ op: 'replace', path: '/a', value: stateOf(6) }])
  })

  it('at assignment to a nullable field that was null', () => {
    const { c, root, batches } = panelRig()
    const b = new Probe()
    c.transaction(() => { root.b = b; b.set(2) })
    expect(b.listeners.size).toBe(1)
    c.transaction(() => { b.set(3) })
    expect(batches[batches.length - 1].patches).toEqual([{ op: 'replace', path: '/b', value: stateOf(3) }])
    c.transaction(() => { root.b = null })
    expect(b.listeners.size).toBe(0)
    expect(b.unsubCalls).toBe(1)
  })

  it('at the reception of a hydration: the objects of the new container are subscribed', () => {
    const { c } = panelRig()
    const before = Probe.all.length
    const twin: any = createContainer(Panel, { hydration: copyOf(c.getHydration()), origin: 'b' })
    expect(Probe.all.length).toBeGreaterThan(before)
    expectOnlyHeldSubscribed([c.root.a, twin.root.a])
    expect(twin.root.a.n).toBe(1)
    const batches: any[] = []
    twin.subscribe((b: any) => batches.push(b))
    twin.root.a.set(8) // a signal of a received object is a write like any other (implicit root step)
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/a', value: stateOf(8) }])
  })

  it('at the reception of a batch by a replica: the object now held is subscribed, the replaced one is not', () => {
    const { c, root, batches } = panelRig()
    const replica = replicaOf(Panel, c)
    expectOnlyHeldSubscribed([root.a, replica.root.a])
    c.transaction(() => { root.a.set(4) })
    feed(replica, batches[0])
    expect(replica.root.a.n).toBe(4)
    const fresh = new Probe()
    c.transaction(() => { root.a = fresh; fresh.set(7); root.b = new Probe(); root.b.set(1) })
    feed(replica, batches[1])
    expect(replica.root.a.n).toBe(7)
    expect(replica.root.b.n).toBe(1)
    expectOnlyHeldSubscribed([root.a, root.b, replica.root.a, replica.root.b])
  })
})

describe('unsubscription', () => {
  it('on replacement: the function returned by subscribe is called once, the new object is subscribed', () => {
    const { c, root } = panelRig()
    const old: Probe = root.a
    const fresh = new Probe()
    c.transaction(() => { root.a = fresh; fresh.set(2) })
    expect(old.unsubCalls).toBe(1)
    expect(old.listeners.size).toBe(0)
    expect(fresh.listeners.size).toBe(1)
    expectOnlyHeldSubscribed([fresh])
  })

  it('on replacement by null (nullable field)', () => {
    const { c, root } = panelRig()
    const b = new Probe()
    c.transaction(() => { root.b = b; b.set(1) })
    c.transaction(() => { root.b = null })
    expect(b.unsubCalls).toBe(1)
    expectOnlyHeldSubscribed([root.a])
  })

  it('an object replaced twice in one step is unsubscribed once and never leaks', () => {
    const { c, root } = panelRig()
    const old: Probe = root.a
    const x = new Probe()
    const y = new Probe()
    c.transaction(() => { root.a = x; x.set(2); root.a = y; y.set(3) })
    expect(old.unsubCalls).toBe(1)
    expect(x.listeners.size).toBe(0)
    expect(y.listeners.size).toBe(1)
    expectOnlyHeldSubscribed([y])
  })

  it('no leak after many replacements: one live subscription, every replaced object unsubscribed exactly once', () => {
    const { c, root } = panelRig()
    const seen: Probe[] = [root.a]
    for (let i = 0; i < 60; i++) {
      const p = new Probe()
      seen.push(p)
      c.transaction(() => { root.a = p; p.set(100 + i) })
    }
    expect(root.a).toBe(seen[seen.length - 1])
    for (const p of seen.slice(0, -1)) expect(p.unsubCalls).toBe(1)
    expectOnlyHeldSubscribed([root.a])
  })

  it('when the instance dies at commit: its custom object is unsubscribed once', () => {
    const c: any = createContainer(Table, { input: { rows: [{ p: stateOf(1) }, { p: stateOf(2) }] } as any })
    const gone: Probe = c.root.rows.at(0).p
    const kept: Probe = c.root.rows.at(1).p
    c.transaction(() => { c.root.rows.shift() })
    expect(gone.unsubCalls).toBe(1)
    expect(gone.listeners.size).toBe(0)
    expectOnlyHeldSubscribed([kept])
  })

  it('when a whole subtree dies: the same', () => {
    const Doc = model('Doc', { table: nullable(Table) })
    const c: any = createContainer(Doc, { input: { table: { rows: [{ p: stateOf(1) }, { p: stateOf(2) }] } } as any })
    const [x, y]: Probe[] = Probe.all.slice()
    c.transaction(() => { c.root.table = null })
    expect(x.unsubCalls).toBe(1)
    expect(y.unsubCalls).toBe(1)
    expectOnlyHeldSubscribed([])
  })

  it('a created instance that was never attached does not keep a subscription after the commit', () => {
    const c: any = createContainer(Table, { input: { rows: [] } as any })
    c.transaction(() => { c.create(Row, { p: stateOf(3) }) })
    expectOnlyHeldSubscribed([])
  })
})

describe('rollback', () => {
  it('a refused step that replaced the object: the new one is unsubscribed, the previous one is subscribed again', () => {
    const { c, root, batches } = panelRig()
    const original: Probe = root.a
    const fresh = new Probe()
    expect(() => c.transaction(() => { root.a = fresh; fresh.set(9); throw new Error('refused') })).toThrow('refused')
    expect(root.a).toBe(original)
    expect(fresh.listeners.size).toBe(0)
    expect(original.listeners.size).toBe(1)
    expectOnlyHeldSubscribed([original])
    expect(batches).toHaveLength(0)
    // the restored object is live again, the abandoned one is deaf
    c.transaction(() => { original.set(7) })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/a', value: stateOf(7) }])
    fresh.set(50)
    expect(batches).toHaveLength(1)
    expect(c.getSnapshot().a).toEqual(stateOf(7))
  })

  it('a rollback of a step that replaced the object twice: only the original is subscribed', () => {
    const { c, root } = panelRig()
    const original: Probe = root.a
    const x = new Probe()
    const y = new Probe()
    expect(() => c.transaction(() => { root.a = x; root.a = y; throw new Error('refused') })).toThrow('refused')
    expect(root.a).toBe(original)
    expectOnlyHeldSubscribed([original])
  })

  it('a rollback of a step that attached an object to a nullable field leaves it unsubscribed', () => {
    const { c, root } = panelRig()
    const b = new Probe()
    expect(() => c.transaction(() => { root.b = b; b.set(1); throw new Error('refused') })).toThrow('refused')
    expect(root.b).toBeNull()
    expectOnlyHeldSubscribed([root.a])
  })

  it('repeated refused replacements do not accumulate subscriptions', () => {
    const { c, root } = panelRig()
    const original: Probe = root.a
    for (let i = 0; i < 25; i++) {
      const p = new Probe()
      expect(() => c.transaction(() => { root.a = p; p.set(i); throw new Error('refused') })).toThrow('refused')
    }
    expectOnlyHeldSubscribed([original])
  })

  it('an instance removed and brought back in a refused step keeps one subscription on its object', () => {
    const c: any = createContainer(Table, { input: { rows: [{ p: stateOf(1) }] } as any })
    const p: Probe = c.root.rows.at(0).p
    expect(() => c.transaction(() => { c.root.rows.shift(); throw new Error('refused') })).toThrow('refused')
    expect(c.root.rows.at(0).p).toBe(p)
    expectOnlyHeldSubscribed([p])
  })
})

describe('signals', () => {
  it('outside a step: an implicit root step with that one write', () => {
    const { c, root, batches } = panelRig()
    root.a.set(5)
    expect(c.batchId).toBe(1)
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/a', value: stateOf(5) }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/a', value: stateOf(1) }])
  })

  it('inside a step: a write of that step, in the same batch as the others', () => {
    const { c, root, batches } = panelRig()
    c.transaction(() => { root.title = 'u'; root.a.set(6) })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toHaveLength(2)
  })

  it('the signal carries the whole state: the last one of a step wins', () => {
    const { c, root, batches } = panelRig()
    c.transaction(() => { root.a.set(2); root.a.set(3) })
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/a', value: stateOf(3) }])
  })

  it('a signal that ends on the known state is net-empty: no batch', () => {
    const { c, root, batches } = panelRig()
    c.transaction(() => { root.a.set(2); root.a.set(1) })
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
  })

  it('the state is compared by deep JSON equality, not by identity', () => {
    class Deep {
      state = { xs: [1, { y: 2 }] }
      private ls = new Set<(s: any) => void>()
      hydrate(s: any): void { this.state = s }
      subscribe(l: (s: any) => void): () => void {
        this.ls.add(l)
        return () => { this.ls.delete(l) }
      }
      touch(): void { for (const l of [...this.ls]) l({ xs: [1, { y: 2 }] }) }
    }
    const M = model('M', { d: custom('Deep', Deep as any) })
    const c: any = createContainer(M, { input: { d: { $custom: 'Deep', state: { xs: [1, { y: 2 }] } } } as any })
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    c.root.d.touch()
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
  })

  it('the signal of a replaced object is ignored (same step and later): no write, no implicit step, no batch', () => {
    const { c, root, batches } = panelRig()
    const old: Probe = root.a
    const fresh = new Probe()
    c.transaction(() => { root.a = fresh; fresh.set(2); old.set(77) })
    expect(c.getSnapshot().a).toEqual(stateOf(2))
    expect(batches).toHaveLength(1)
    old.set(78)
    expect(batches).toHaveLength(1)
    expect(c.batchId).toBe(1)
    expect(c.getSnapshot().a).toEqual(stateOf(2))
  })

  it('the signal of an object of a dead instance is ignored', () => {
    const c: any = createContainer(Table, { input: { rows: [{ p: stateOf(1) }] } as any })
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    const p: Probe = c.root.rows.at(0).p
    c.transaction(() => { c.root.rows.shift() })
    const n = batches.length
    expect(() => p.set(9)).not.toThrow()
    expect(batches).toHaveLength(n)
  })
})

describe('hydrate by Crafter never signals back', () => {
  it('a rollback calls hydrate on the restored object: no signal, no batch, no implicit step', () => {
    Probe.echoOnHydrate = true
    const { c, root, batches } = panelRig()
    const original: Probe = root.a
    expect(c.batchId).toBe(0)
    expect(() => c.transaction(() => { original.set(5); throw new Error('refused') })).toThrow('refused')
    expect(original.n).toBe(1)
    expect(original.hydrateCalls.length).toBeGreaterThan(0)
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
  })

  it('building the container from an input calls hydrate: no signal, no batch', () => {
    Probe.echoOnHydrate = true
    const { c, batches } = panelRig()
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
  })

  it('a replica that receives a batch (hydrate on its objects) writes nothing and throws nothing', () => {
    const { c, root, batches } = panelRig()
    const replica = replicaOf(Panel, c)
    const got: any[] = []
    replica.subscribe((b: any) => got.push(b))
    Probe.echoOnHydrate = true
    c.transaction(() => { root.a.set(4) })
    expect(() => feed(replica, batches[0])).not.toThrow()
    expect(replica.root.a.n).toBe(4)
    expect(replica.batchId).toBe(1)
    expect(got).toHaveLength(1)
    expect(got[0].id).toBe(1)
  })

  it('a hydration (new container from a hydration) writes nothing', () => {
    const { c } = panelRig()
    Probe.echoOnHydrate = true
    const twin: any = createContainer(Panel, { hydration: copyOf(c.getHydration()), origin: 'b' })
    const batches: any[] = []
    twin.subscribe((b: any) => batches.push(b))
    expect(twin.batchId).toBe(0)
    expect(batches).toHaveLength(0)
  })
})

describe('one object, one field (provisional): CUSTOM_ALREADY_ATTACHED', () => {
  it('the object held by a is assigned to b: refused, the step is rolled back, nothing changes', () => {
    const { c, root, batches } = panelRig()
    const a: Probe = root.a
    expectCode(() => c.transaction(() => { root.b = a }), 'CUSTOM_ALREADY_ATTACHED')
    expect(root.b).toBeNull()
    expect(root.a).toBe(a)
    expect(batches).toHaveLength(0)
    expect(a.listeners.size).toBe(1)
    expectOnlyHeldSubscribed([a])
  })

  it('a fresh object assigned to both fields in one step: refused', () => {
    const { c, root, batches } = panelRig()
    const original: Probe = root.a
    const p = new Probe()
    expectCode(() => c.transaction(() => { root.a = p; root.b = p }), 'CUSTOM_ALREADY_ATTACHED')
    expect(root.a).toBe(original)
    expect(root.b).toBeNull()
    expect(batches).toHaveLength(0)
    expectOnlyHeldSubscribed([original])
  })

  it('the same object assigned again to the field that holds it is not an attachment: no error, no change', () => {
    const { c, root, batches } = panelRig()
    const a: Probe = root.a
    expect(() => c.transaction(() => { root.a = a })).not.toThrow()
    expect(batches).toHaveLength(0)
    expect(a.listeners.size).toBe(1)
    expectOnlyHeldSubscribed([a])
  })

  it('an object that left its field may be attached again to another one later', () => {
    const { c, root } = panelRig()
    const old: Probe = root.a
    c.transaction(() => { root.a = new Probe() })
    expect(old.listeners.size).toBe(0)
    expect(() => c.transaction(() => { root.b = old })).not.toThrow()
    expect(root.b).toBe(old)
    expect(old.listeners.size).toBe(1)
  })

  it('the object of one row put in another row: refused', () => {
    const c: any = createContainer(Table, { input: { rows: [{ p: stateOf(1) }, { p: stateOf(2) }] } as any })
    const p0: Probe = c.root.rows.at(0).p
    expectCode(() => c.transaction(() => { c.root.rows.at(1).p = p0 }), 'CUSTOM_ALREADY_ATTACHED')
    expect(c.root.rows.at(1).p).not.toBe(p0)
  })
})

describe('a third-party class goes through a wrapper', () => {
  /** stands for a class we cannot change: no `subscribe`, no `hydrate` */
  class Decimal {
    constructor(public amount = '0') {}
    add(other: string): void { this.amount = String(Number(this.amount) + Number(other)) }
  }

  class DecimalBox {
    inner = new Decimal()
    private ls = new Set<(s: { amount: string }) => void>()
    hydrate(s: { amount: string }): void { this.inner = new Decimal(s.amount) }
    subscribe(l: (s: { amount: string }) => void): () => void {
      this.ls.add(l)
      return () => { this.ls.delete(l) }
    }
    add(x: string): void {
      this.inner.add(x)
      for (const l of [...this.ls]) l({ amount: this.inner.amount })
    }
  }

  const Invoice = model('Invoice', { total: custom('Decimal', DecimalBox) })

  it('is built from its state, signals through the wrapper, and is a snapshot of the state', () => {
    const c: any = createContainer(Invoice, { input: { total: { $custom: 'Decimal', state: { amount: '10' } } } as any })
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    expect(c.root.total.inner).toBeInstanceOf(Decimal)
    expect(c.root.total.inner.amount).toBe('10')
    c.root.total.add('5')
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/total', value: { $custom: 'Decimal', state: { amount: '15' } } }])
    expect(c.getSnapshot().total).toEqual({ $custom: 'Decimal', state: { amount: '15' } })
  })

  it('a replica rebuilds the wrapper from the state', () => {
    const c: any = createContainer(Invoice, { input: { total: { $custom: 'Decimal', state: { amount: '1' } } } as any, inverse: true })
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    const replica = replicaOf(Invoice, c)
    c.root.total.add('2')
    feed(replica, batches[0])
    expect(replica.root.total.inner.amount).toBe('3')
  })
})

describe('the old contract is gone', () => {
  it('assigning an onChange property is not the way: an object that only has onChange is not a valid custom class', () => {
    class Legacy {
      n = 0
      onChange: ((s: State) => void) | undefined = undefined
      hydrate(s: State): void { this.n = s.n }
    }
    const L = model('L', { x: custom('Legacy', Legacy as any) })
    expectCode(() => createContainer(L, { input: { x: { $custom: 'Legacy', state: { n: 1 } } } as any }), 'SCHEMA_ERROR')
  })

  it('Crafter does not assign onChange on an object that has the new interface', () => {
    const { root } = panelRig()
    expect((root.a as any).onChange).toBeUndefined()
  })
})
