/**
 * An owned container (spec/API.md, choice 74, rules OW1 to OW13; `createContainer(type, { owned: true })`): it opens no root
 * transaction by itself, so the signal of a `custom` object while no transaction is open is refused with `WRITE_OUTSIDE_STEP`,
 * the object is given the known state back by `hydrate`, and nothing of the container moves. Public API only, through `any`
 * so that the suite compiles before the option exists. Written before the code: the tests that need the option are red until it
 * exists; test 1 guards the default (green today).
 *
 * Rig (the contract's): a `Gauge` (`n`, `tag`; `set(n)` sets and signals; `hydrate` records its calls), a `Panel` with `title`,
 * `hits`, a `gauge` field, a nullable `spare` field of the same class and a nullable `child` node that holds a third one.
 * Containers are created with `owned: true` unless the title says otherwise, with one batch listener, `inverse: true` and
 * `alwaysEmit` (to read `lastBatch`). "Unchanged" reads the snapshot, the hydration, `batchId`, `lastBatch`, `held`, the batches
 * received and the run counts of an autorun and of a computed that read the field.
 *
 * Numbers are those of the list of choice 74.
 */
import { createContainer, CrafterError, custom, model, nullable, num, str } from '../../src'
import { copyOf, expectCode } from './fixtures'

interface GState { n: number; tag: string }

class Gauge {
  /** what every object signals from `subscribe` (a state signalled during `subscribe`) */
  static subscribeSignal: any = undefined
  /** what every object signals from `hydrate` unless it has its own `echo` */
  static echoAll: any = undefined
  n = 0
  tag = ''
  listeners = new Set<(s: any) => void>()
  hydrateCalls: GState[] = []
  /** 'ignore': `hydrate` records the call and does nothing (an object that cannot obey) */
  mode: 'obey' | 'ignore' = 'obey'
  hydrateThrows: unknown = undefined
  /** a state that this object signals from inside `hydrate` */
  echo: any = undefined
  onHydrate: ((s: GState) => void) | undefined
  /** its own channel towards its owner (OW12), never the listener of `subscribe` */
  onOwnChange: ((s: GState) => void) | undefined
  lastSignalled: any = undefined
  hydrate(s: GState): void {
    this.hydrateCalls.push(s)
    if (this.onHydrate !== undefined) this.onHydrate(s)
    if (this.mode === 'obey') { this.n = s.n; this.tag = s.tag }
    const echo = this.echo !== undefined ? this.echo : Gauge.echoAll
    if (echo !== undefined) this.signal(echo)
    if (this.hydrateThrows !== undefined) throw this.hydrateThrows
  }
  subscribe(listener: (s: any) => void): () => void {
    this.listeners.add(listener)
    if (Gauge.subscribeSignal !== undefined) listener(Gauge.subscribeSignal)
    return () => { this.listeners.delete(listener) }
  }
  /** the listener calls of the object, with any state */
  signal(state: any): void {
    this.lastSignalled = state
    for (const l of [...this.listeners]) l(state)
  }
  /** the mutating method: sets, then signals the whole state */
  set(n: number): void {
    this.n = n
    this.signal({ n, tag: this.tag })
  }
  /** a change by itself, told to the owner by the object's own channel */
  selfChange(n: number): void {
    this.n = n
    if (this.onOwnChange !== undefined) this.onOwnChange({ n, tag: this.tag })
  }
}

const Child = model('Child', { gauge: custom('Gauge', Gauge) })
const Panel = model('Panel', {
  title: str,
  hits: num,
  gauge: custom('Gauge', Gauge),
  spare: nullable(custom('Gauge', Gauge)),
  child: nullable(Child),
})

const stateOf = (n: number, tag: string): any => ({ $custom: 'Gauge', state: { n, tag } })
const KNOWN = { n: 1, tag: 'x' }
const input = (): any => ({
  title: 't', hits: 0, gauge: stateOf(1, 'x'), spare: stateOf(2, 's'), child: { gauge: stateOf(3, 'c') },
})

const plainOptions = (): any => ({ input: input(), inverse: true, alwaysEmit: true })
const ownedOptions = (extra: any = {}): any => ({ ...plainOptions(), owned: true, ...extra })

interface Rig {
  c: any
  root: any
  batches: any[]
  errors: unknown[]
  gauge: Gauge
  spare: Gauge
  inner: Gauge
  runs: { auto: number; comp: number }
}

function rig(options: any = ownedOptions(), withOnError = false): Rig {
  const errors: unknown[] = []
  const c: any = createContainer(Panel, withOnError ? { ...options, onError: (e: unknown) => { errors.push(e) } } : options)
  const batches: any[] = []
  c.subscribe((b: any) => { batches.push(b) })
  const root = c.root
  const runs = { auto: 0, comp: 0 }
  c.autorun(() => { runs.auto++; void root.gauge })
  const comp = c.computed(() => { runs.comp++; return root.gauge })
  comp.get()
  return { c, root, batches, errors, gauge: root.gauge, spare: root.spare, inner: root.child.gauge, runs }
}

const mark = (r: Rig): any => ({
  snapshot: copyOf(r.c.getSnapshot()),
  hydration: r.c.held === undefined ? copyOf(r.c.getHydration()) : null, // a hydration is refused while a step is held (STEP_HELD)
  batchId: r.c.batchId,
  lastBatch: r.c.lastBatch,
  held: r.c.held,
  undoable: r.c.held === undefined ? undefined : r.c.held.undoable,
  received: r.batches.length,
  auto: r.runs.auto,
  comp: r.runs.comp,
})

/** Everything the container owns is as `before` read it. */
function expectUnchanged(r: Rig, before: any): void {
  const now = mark(r)
  expect(now.lastBatch).toBe(before.lastBatch)
  expect(now.held).toBe(before.held)
  expect(now.snapshot).toEqual(before.snapshot)
  expect(now.hydration).toEqual(before.hydration)
  expect(now.batchId).toBe(before.batchId)
  expect(now.undoable).toBe(before.undoable)
  expect(now.received).toBe(before.received)
  expect(now.auto).toBe(before.auto)
  expect(now.comp).toBe(before.comp)
}

function thrownBy(fn: () => unknown): any {
  try { fn() } catch (e) { return e }
  return undefined
}

const refusal = (e: any): void => {
  expect(e).toBeInstanceOf(CrafterError)
  expect(e.code).toBe('WRITE_OUTSIDE_STEP')
}

const boom = new Error('boom')

beforeEach(() => {
  Gauge.subscribeSignal = undefined
  Gauge.echoAll = undefined
})

describe('an owned container: a signal while no transaction is open', () => {
  // 1
  it('1. without the option: a signal outside a transaction opens a root transaction, one batch, batchId + 1; in an autorun it is queued and has its own batch (OW2)', () => {
    const r = rig(plainOptions())
    r.gauge.set(42)
    expect(r.batches).toHaveLength(1)
    expect(r.c.batchId).toBe(1)
    expect(r.batches[0].patches).toEqual([{ op: 'replace', path: '/gauge', value: stateOf(42, 'x') }])
    let armed = false
    r.c.autorun(() => { void r.root.hits; if (armed) r.gauge.set(43) })
    armed = true
    r.c.transaction(() => { r.root.hits++ })
    expect(r.batches.map((b: any) => b.id)).toEqual([1, 2, 3])
    expect(r.batches[1].patches).toEqual([{ op: 'replace', path: '/hits', value: 1 }])
    expect(r.batches[2].patches).toEqual([{ op: 'replace', path: '/gauge', value: stateOf(43, 'x') }])
    expect(r.c.batchId).toBe(3)
  })

  // 2
  it('2. owned, at rest: gauge.set(42) throws WRITE_OUTSIDE_STEP and the message names the field; everything is unchanged; hydrate was called once on that object with the known state, gauge.n is back, and the objects of the two other fields received nothing (OW3, OW4)', () => {
    const r = rig()
    const before = mark(r)
    const base = { gauge: r.gauge.hydrateCalls.length, spare: r.spare.hydrateCalls.length, inner: r.inner.hydrateCalls.length }
    const error = thrownBy(() => r.gauge.set(42))
    refusal(error)
    expect(error.message).toContain('gauge')
    expectUnchanged(r, before)
    expect(r.gauge.hydrateCalls).toHaveLength(base.gauge + 1)
    expect(r.gauge.hydrateCalls[base.gauge]).toEqual(KNOWN)
    expect(r.gauge.n).toBe(1)
    expect(r.spare.hydrateCalls).toHaveLength(base.spare)
    expect(r.inner.hydrateCalls).toHaveLength(base.inner)
    expect(r.root.gauge).toBe(r.gauge)
  })

  // 3
  it('3. the state given to hydrate at a refusal is a copy: not the signalled object, not the frozen published state, not frozen; writing in it reaches nothing (OW4)', () => {
    const r = rig()
    const published = r.c.getSnapshot().gauge.state
    const base = r.gauge.hydrateCalls.length
    refusal(thrownBy(() => r.gauge.set(42)))
    const given: any = r.gauge.hydrateCalls[base]
    expect(given).not.toBe(r.gauge.lastSignalled)
    expect(given).not.toBe(published)
    expect(Object.isFrozen(given)).toBe(false)
    given.n = 777
    given.tag = 'changed'
    expect(r.c.getSnapshot().gauge).toEqual(stateOf(1, 'x'))
    expect(r.c.getHydration().state.gauge).toEqual(stateOf(1, 'x'))
    refusal(thrownBy(() => r.gauge.set(43)))
    expect(r.gauge.hydrateCalls[base + 1]).toEqual(KNOWN)
  })

  // 4
  it('4. a signal of the known state outside a transaction: nothing is thrown, hydrate is not called, everything is unchanged; the same members in another key order are another state: refused (OW5)', () => {
    const r = rig()
    const before = mark(r)
    const base = r.gauge.hydrateCalls.length
    expect(() => r.gauge.signal({ n: 1, tag: 'x' })).not.toThrow()
    expect(() => r.gauge.set(1)).not.toThrow()
    expect(r.gauge.hydrateCalls).toHaveLength(base)
    expectUnchanged(r, before)
    refusal(thrownBy(() => r.gauge.signal({ tag: 'x', n: 1 })))
    expect(r.gauge.hydrateCalls).toHaveLength(base + 1)
    expectUnchanged(r, before)
  })

  // 5
  it('5. a state with no JSON text (undefined, a function, a cycle, a BigInt) signalled outside a transaction: WRITE_OUTSIDE_STEP, one hydrate, unchanged (OW6)', () => {
    const noText: Array<[string, () => any]> = [
      ['undefined', () => undefined],
      ['a function', () => () => ({ n: 1 })],
      ['a cycle', () => { const s: any = { n: 1 }; s.self = s; return s }],
      ['a BigInt', () => ({ n: BigInt(1), tag: 'x' })],
    ]
    for (const [name, make] of noText) {
      const r = rig()
      const before = mark(r)
      const base = r.gauge.hydrateCalls.length
      const error = thrownBy(() => r.gauge.signal(make()))
      expect([name, error instanceof CrafterError ? error.code : error]).toEqual([name, 'WRITE_OUTSIDE_STEP'])
      expect([name, r.gauge.hydrateCalls.length]).toEqual([name, base + 1])
      expectUnchanged(r, before)
    }
  })

  // 6
  it('6. inside a transaction, in a nested one and in the function of hold, gauge.set is a write of it: one replace in its batch; a transaction refused afterwards gives the state back; batches and hydrate calls are those of a twin created without the option (OW10)', () => {
    const act = (r: Rig): void => {
      r.c.transaction(() => { r.gauge.set(7) })
      r.c.transaction(() => { r.c.transaction(() => { r.gauge.set(8) }) })
      r.c.hold(() => { r.gauge.set(9) })
      r.c.held.release()
      expect(() => r.c.transaction(() => { r.gauge.set(10); throw boom })).toThrow(boom)
    }
    const owned = rig()
    const twin = rig(plainOptions())
    act(owned)
    act(twin)
    expect(owned.batches).toHaveLength(3)
    expect(owned.batches.map((b: any) => b.patches)).toEqual([
      [{ op: 'replace', path: '/gauge', value: stateOf(7, 'x') }],
      [{ op: 'replace', path: '/gauge', value: stateOf(8, 'x') }],
      [{ op: 'replace', path: '/gauge', value: stateOf(9, 'x') }],
    ])
    expect(owned.gauge.n).toBe(9)
    expect(owned.c.getSnapshot().gauge).toEqual(stateOf(9, 'x'))
    expect(copyOf(owned.batches)).toEqual(copyOf(twin.batches))
    expect(owned.gauge.hydrateCalls).toEqual(twin.gauge.hydrateCalls)
    expect(owned.c.batchId).toBe(twin.c.batchId)
    expect(copyOf(owned.c.getHydration())).toEqual(copyOf(twin.c.getHydration()))
    expect([owned.runs.auto, owned.runs.comp]).toEqual([twin.runs.auto, twin.runs.comp])
  })

  // 7
  it('7. in a wake phase (an autorun woken by a step, a batch listener, the onInvalidate of a tracker): the call throws inside the observer; onError receives WRITE_OUTSIDE_STEP once, and without onError the caller of the transaction does; in the first run of an autorun, autorun() throws it to its caller, with onError as without, and onError receives nothing; nothing is queued: batchId is that of the step, and no batch comes after the wake (OW11)', () => {
    const kinds = ['an autorun woken by a step', 'the first run of an autorun', 'a batch listener', 'the onInvalidate of a tracker']
    kinds.forEach((kind, which) => {
      for (const withOnError of [true, false]) {
        const label = `${kind}${withOnError ? ' with onError' : ' without onError'}`
        const r = rig(ownedOptions(), withOnError)
        const before = mark(r)
        const base = r.gauge.hydrateCalls.length
        const steps = which === 1 ? 0 : 1
        const call = (): void => {
          if (which === 0) {
            let armed = false
            r.c.autorun(() => { void r.root.hits; if (armed) r.gauge.set(5) })
            armed = true
            r.c.transaction(() => { r.root.hits++ })
          } else if (which === 1) {
            r.c.autorun(() => { r.gauge.set(5) })
          } else if (which === 2) {
            r.c.subscribe(() => { r.gauge.set(5) })
            r.c.transaction(() => { r.root.hits++ })
          } else {
            const t = r.c.tracker(() => { r.gauge.set(5) })
            t.track(() => r.root.hits)
            r.c.transaction(() => { r.root.hits++ })
          }
        }
        const error = thrownBy(call)
        if (withOnError && which !== 1) {
          expect([label, error]).toEqual([label, undefined])
          expect([label, r.errors.length]).toEqual([label, 1])
          expect([label, (r.errors[0] as any).code]).toEqual([label, 'WRITE_OUTSIDE_STEP'])
          expect(r.errors[0]).toBeInstanceOf(CrafterError)
        } else {
          expect([label, r.errors.length]).toEqual([label, 0])
          refusal(error)
        }
        expect([label, r.c.batchId]).toEqual([label, before.batchId + steps])
        expect([label, r.batches.length]).toEqual([label, before.received + steps])
        if (steps === 1) expect(r.batches[r.batches.length - 1].patches).toEqual([{ op: 'replace', path: '/hits', value: 1 }])
        expect(r.c.getSnapshot().gauge).toEqual(stateOf(1, 'x'))
        expect([label, r.gauge.hydrateCalls.length]).toEqual([label, base + 1])
        expect([label, r.gauge.n]).toEqual([label, 1])
      }
    })
  })

  // 8
  it('8. from the function of a computed read at rest: get() throws WRITE_OUTSIDE_STEP, unchanged (OW11)', () => {
    const r = rig()
    const before = mark(r)
    const comp = r.c.computed(() => { r.gauge.set(5); return 1 })
    expectCode(() => comp.get(), 'WRITE_OUTSIDE_STEP')
    expectUnchanged(r, before)
    expect(r.gauge.n).toBe(1)
  })

  // 9
  it('9. while a step is held, at rest: refused; held.undoable stays true; undo() returns true and the state is that of before the held step; in a second run, release() gives the batch of the held step and no other (OW11; HS8, HS12)', () => {
    const first = rig()
    first.c.hold(() => { first.root.hits++ })
    const held = first.c.held
    expect(held.undoable).toBe(true)
    const before = mark(first)
    const error = thrownBy(() => first.gauge.set(5))
    refusal(error)
    expect(first.c.held).toBe(held)
    expect(held.undoable).toBe(true)
    expectUnchanged(first, before)
    expect(held.undo()).toBe(true)
    expect(first.c.getSnapshot().hits).toBe(0)
    expect(first.c.getSnapshot().gauge).toEqual(stateOf(1, 'x'))
    expect(first.c.batchId).toBe(0)
    expect(first.batches).toHaveLength(0)

    const second = rig()
    second.c.hold(() => { second.root.hits++ })
    refusal(thrownBy(() => second.gauge.set(5)))
    expect(second.batches).toHaveLength(0)
    second.c.held.release()
    expect(second.batches).toHaveLength(1)
    expect(second.batches[0].id).toBe(1)
    expect(second.batches[0].patches).toEqual([{ op: 'replace', path: '/hits', value: 1 }])
    expect(second.c.batchId).toBe(1)
  })

  // 10
  it('10. the hydrate calls of Crafter stay silent: an object that signals from inside hydrate, during a rollback, an abandon, a batch received, a reconcile, an undo and the hydrate of a refusal: nothing is thrown, nothing is written; a state signalled during subscribe is the known state of the record (OW3)', () => {
    const echo = { n: 999, tag: 'z' }
    // a rollback
    const a = rig()
    a.gauge.echo = echo
    expect(() => a.c.transaction(() => { a.gauge.set(5); throw boom })).toThrow(boom)
    expect(a.c.batchId).toBe(0)
    expect(a.batches).toHaveLength(0)
    expect(a.c.getSnapshot().gauge).toEqual(stateOf(1, 'x'))
    expect(a.gauge.n).toBe(1)
    // an abandon
    const b = rig()
    b.gauge.echo = echo
    expect(() => b.c.transaction(() => {
      try { b.c.transaction(() => { b.gauge.set(5); throw boom }) } catch (e) { if (e !== boom) throw e }
    })).not.toThrow()
    expect(b.c.batchId).toBe(0)
    expect(b.batches).toHaveLength(0)
    expect(b.c.getSnapshot().gauge).toEqual(stateOf(1, 'x'))
    // a batch received, by a replica of an owned container
    const source = rig()
    const replica: any = createContainer(Panel, { hydration: copyOf(source.c.getHydration()), origin: 'r', owned: true } as any)
    replica.root.gauge.echo = echo
    source.c.transaction(() => { source.gauge.set(6) })
    expect(() => replica.applyBatch(copyOf(source.batches[0]))).not.toThrow()
    expect(replica.getSnapshot().gauge).toEqual(stateOf(6, 'x'))
    expect(replica.batchId).toBe(1)
    // a reconcile
    const d = rig()
    d.gauge.echo = echo
    expect(() => d.c.transaction(() => { d.c.reconcile({ ...copyOf(d.c.getSnapshot()), gauge: stateOf(6, 'x') }) })).not.toThrow()
    expect(d.c.getSnapshot().gauge).toEqual(stateOf(6, 'x'))
    expect(d.c.batchId).toBe(1)
    expect(d.batches).toHaveLength(1)
    // an undo
    const e = rig()
    e.gauge.echo = echo
    e.c.hold(() => { e.gauge.set(5) })
    expect(e.c.held.undo()).toBe(true)
    expect(e.c.getSnapshot().gauge).toEqual(stateOf(1, 'x'))
    expect(e.c.batchId).toBe(0)
    // the hydrate of a refusal
    const f = rig()
    f.gauge.echo = echo
    const base = f.gauge.hydrateCalls.length
    refusal(thrownBy(() => f.gauge.set(7)))
    expect(f.gauge.hydrateCalls).toHaveLength(base + 1)
    expect(f.c.batchId).toBe(0)
    expect(f.batches).toHaveLength(0)
    expect(f.c.getSnapshot().gauge).toEqual(stateOf(1, 'x'))
    // a state signalled during subscribe, at an attachment inside a transaction: the known state of the new record
    const g = rig()
    const fresh = new Gauge()
    Gauge.subscribeSignal = { n: 50, tag: 'x' }
    try {
      expect(() => g.c.transaction(() => { g.root.spare = fresh })).not.toThrow()
    } finally {
      Gauge.subscribeSignal = undefined
    }
    expect(g.c.getSnapshot().spare).toEqual(stateOf(50, 'x'))
    expect(g.batches).toHaveLength(1)
    // at construction and at the reception of a hydration (an attachment outside any transaction)
    Gauge.subscribeSignal = { n: 60, tag: 'x' }
    try {
      expect(() => createContainer(Panel, ownedOptions())).not.toThrow()
      expect(() => createContainer(Panel, { hydration: copyOf(source.c.getHydration()), origin: 'h', owned: true } as any)).not.toThrow()
    } finally {
      Gauge.subscribeSignal = undefined
    }
  })

  // 11
  it('11. an object that left its field (replaced by another, the nullable field set to null, its node removed) and signals outside a transaction: nothing is thrown, hydrate is not called, unchanged (OW3)', () => {
    // replaced by another object
    const a = rig()
    const old = a.gauge
    const other = new Gauge()
    a.c.transaction(() => { a.root.gauge = other; other.set(10) })
    expect(a.root.gauge).toBe(other)
    let before = mark(a)
    let base = old.hydrateCalls.length
    expect(() => old.set(77)).not.toThrow()
    expect(old.hydrateCalls).toHaveLength(base)
    expectUnchanged(a, before)
    // the nullable field set to null
    const b = rig()
    const spare = b.spare
    b.c.transaction(() => { b.root.spare = null })
    before = mark(b)
    base = spare.hydrateCalls.length
    expect(() => spare.set(78)).not.toThrow()
    expect(spare.hydrateCalls).toHaveLength(base)
    expectUnchanged(b, before)
    // its node removed
    const c = rig()
    const inner = c.inner
    c.c.transaction(() => { c.root.child = null })
    before = mark(c)
    base = inner.hydrateCalls.length
    expect(() => inner.set(79)).not.toThrow()
    expect(inner.hydrateCalls).toHaveLength(base)
    expectUnchanged(c, before)
  })

  // 12
  it('12. hydrate throws at the refusal: onError receives what it threw, once; WRITE_OUTSIDE_STEP is thrown all the same; unchanged; the next transaction commits (OW7)', () => {
    const r = rig(ownedOptions(), true)
    const down = new Error('hydrate is down')
    r.gauge.hydrateThrows = down
    const before = mark(r)
    const base = r.gauge.hydrateCalls.length
    const error = thrownBy(() => r.gauge.set(42))
    refusal(error)
    expect(r.errors).toHaveLength(1)
    expect(r.errors[0]).toBe(down)
    expect(r.gauge.hydrateCalls).toHaveLength(base + 1)
    expectUnchanged(r, before)
    r.gauge.hydrateThrows = undefined
    r.c.transaction(() => { r.root.hits++ })
    expect(r.batches).toHaveLength(1)
    expect(r.batches[0].id).toBe(1)
    expect(r.batches[0].patches).toEqual([{ op: 'replace', path: '/hits', value: 1 }])
  })

  // 13
  it('13. an object that changes by itself: 100 signals of 100 states, each caught: 100 refusals, 100 hydrate calls, batchId as before; a transaction called next runs at once and its batch is batchId + 1 with its own patch only (OW8)', () => {
    const r = rig()
    const before = mark(r)
    const base = r.gauge.hydrateCalls.length
    let refused = 0
    for (let i = 0; i < 100; i++) {
      try { r.gauge.set(100 + i) } catch (e: any) { if (e instanceof CrafterError && e.code === 'WRITE_OUTSIDE_STEP') refused++ }
    }
    expect(refused).toBe(100)
    expect(r.gauge.hydrateCalls).toHaveLength(base + 100)
    expect(r.gauge.n).toBe(1)
    expectUnchanged(r, before)
    r.c.transaction(() => { r.root.hits++ })
    expect(r.c.batchId).toBe(before.batchId + 1)
    expect(r.batches).toHaveLength(1)
    expect(r.batches[0].id).toBe(before.batchId + 1)
    expect(r.batches[0].patches).toEqual([{ op: 'replace', path: '/hits', value: 1 }])
  })

  // 14
  it('14. an object whose hydrate does nothing stays ahead: the read of the field gives the object with its own value, the snapshot gives the known state; the same state signalled again outside is refused again; signalled inside a transaction it is a write, one replace (OW9)', () => {
    const r = rig()
    r.gauge.mode = 'ignore'
    refusal(thrownBy(() => r.gauge.set(42)))
    expect(r.root.gauge).toBe(r.gauge)
    expect(r.root.gauge.n).toBe(42)
    expect(r.c.getSnapshot().gauge).toEqual(stateOf(1, 'x'))
    const before = mark(r)
    const base = r.gauge.hydrateCalls.length
    refusal(thrownBy(() => r.gauge.signal({ n: 42, tag: 'x' })))
    expect(r.gauge.hydrateCalls).toHaveLength(base + 1)
    expectUnchanged(r, before)
    r.c.transaction(() => { r.gauge.signal({ n: 42, tag: 'x' }) })
    expect(r.batches).toHaveLength(1)
    expect(r.batches[0].patches).toEqual([{ op: 'replace', path: '/gauge', value: stateOf(42, 'x') }])
    expect(r.c.getSnapshot().gauge).toEqual(stateOf(42, 'x'))
  })

  // 15
  it('15. the path of OW12: the object changes by itself and calls its own callback, not the listener: nothing is thrown and the container is unchanged; a transaction that calls gauge.set(state) with that state: one replace, hydrate not called; the same value set again outside a transaction is nothing (OW5, OW12)', () => {
    const r = rig()
    const told: GState[] = []
    r.gauge.onOwnChange = s => { told.push(s) }
    const before = mark(r)
    const base = r.gauge.hydrateCalls.length
    expect(() => r.gauge.selfChange(5)).not.toThrow()
    expect(told).toEqual([{ n: 5, tag: 'x' }])
    expectUnchanged(r, before)
    expect(r.gauge.hydrateCalls).toHaveLength(base)
    r.c.transaction(() => { r.gauge.set(told[0].n) })
    expect(r.batches).toHaveLength(1)
    expect(r.batches[0].patches).toEqual([{ op: 'replace', path: '/gauge', value: stateOf(5, 'x') }])
    expect(r.gauge.hydrateCalls).toHaveLength(base)
    const after = mark(r)
    expect(() => r.gauge.set(5)).not.toThrow()
    expect(r.gauge.hydrateCalls).toHaveLength(base)
    expectUnchanged(r, after)
  })

  // 16
  it('16. a replica: an owned container made from a hydration applies the batches of its source (hydrate, no signal back, nothing thrown); a signal of its object outside a transaction is refused, and the next batch of the source is applied with no BATCH_GAP (OW1, OW13)', () => {
    const source = rig()
    const replica: any = createContainer(Panel, { hydration: copyOf(source.c.getHydration()), origin: 'r', owned: true } as any)
    const got: any[] = []
    replica.subscribe((b: any) => { got.push(b) })
    const mirror: Gauge = replica.root.gauge
    const base = mirror.hydrateCalls.length
    source.c.transaction(() => { source.gauge.set(5) })
    expect(() => replica.applyBatch(copyOf(source.batches[0]))).not.toThrow()
    expect(mirror.hydrateCalls).toHaveLength(base + 1)
    expect(mirror.n).toBe(5)
    expect(replica.getSnapshot().gauge).toEqual(stateOf(5, 'x'))
    expect(replica.batchId).toBe(1)
    expect(got).toHaveLength(1)
    const error = thrownBy(() => mirror.set(99))
    refusal(error)
    expect(mirror.n).toBe(5)
    expect(replica.getSnapshot().gauge).toEqual(stateOf(5, 'x'))
    expect(replica.batchId).toBe(1)
    expect(got).toHaveLength(1)
    source.c.transaction(() => { source.gauge.set(6) })
    expect(() => replica.applyBatch(copyOf(source.batches[1]))).not.toThrow()
    expect(replica.batchId).toBe(2)
    expect(replica.getSnapshot().gauge).toEqual(stateOf(6, 'x'))
    expect(mirror.n).toBe(6)
  })

  // 17
  it('17. the option is true or nothing: owned given as false, undefined, 1 and \'yes\' (through any) is the container of test 1 (OW1)', () => {
    for (const given of [false, undefined, 1, 'yes'] as any[]) {
      const r = rig(ownedOptions({ owned: given }))
      expect(() => r.gauge.set(42)).not.toThrow()
      expect([given, r.batches.length]).toEqual([given, 1])
      expect([given, r.c.batchId]).toEqual([given, 1])
      expect(r.batches[0].patches).toEqual([{ op: 'replace', path: '/gauge', value: stateOf(42, 'x') }])
    }
  })

  // 18
  it('18. the doors of the owner are untouched: a scripted run of transaction, hold with release and with undo, applyBatch, reconcile, create and a transaction queued in a wake gives, on an owned container and on its twin, the same batches, ids, snapshots and run counts (OW1, OW13)', () => {
    const script = (options: any): any => {
      const r = rig(options)
      const log: any[] = []
      const note = (what: string): void => { log.push([what, r.c.batchId, copyOf(r.c.getSnapshot()), r.runs.auto, r.runs.comp]) }
      let queued = false
      r.c.autorun(() => { const h = r.root.hits; if (queued && h > 0) r.c.transaction(() => { r.root.title = `q${h}` }) })
      r.c.transaction(() => { r.root.hits++ }); note('transaction')
      r.c.hold(() => { r.root.title = 'h' }); r.c.held.release(); note('hold + release')
      r.c.hold(() => { r.root.hits += 5 }); const undone = r.c.held.undo(); log.push(['undo', undone]); note('hold + undo')
      r.c.transaction(() => { r.c.reconcile({ ...copyOf(r.c.getSnapshot()), title: 'rec', hits: 9 }) }); note('reconcile')
      r.c.transaction(() => { r.c.create(Child, { gauge: stateOf(4, 'n') }) }); note('create')
      const src: any = createContainer(Panel, { hydration: copyOf(r.c.getHydration()), origin: 'src', inverse: true, ...(options.owned === true ? { owned: true } : {}) } as any)
      let applied: any
      src.subscribe((b: any) => { applied = b })
      src.transaction(() => { src.root.hits = 11; src.root.gauge.set(12) })
      r.c.applyBatch(copyOf(applied)); note('applyBatch')
      queued = true
      r.c.transaction(() => { r.root.hits++ }); note('a transaction queued in a wake')
      log.push(['batches', copyOf(r.batches)])
      log.push(['gauge hydrate calls', r.gauge.hydrateCalls.length])
      return log
    }
    const owned = script(ownedOptions())
    const twin = script(plainOptions())
    expect(owned.length).toBe(twin.length)
    owned.forEach((entry: any, i: number) => { expect([i, entry]).toEqual([i, twin[i]]) })
  })

  // 19
  it('19. activity read inside the hydrate of a refusal: \'rest\' at rest, \'waking\' in an autorun (OW13)', () => {
    const r = rig(ownedOptions(), true)
    const seen: string[] = []
    r.gauge.onHydrate = () => { seen.push(r.c.activity) }
    refusal(thrownBy(() => r.gauge.set(5)))
    expect(seen).toEqual(['rest'])
    seen.length = 0
    let armed = false
    r.c.autorun(() => { void r.root.hits; if (armed) r.gauge.set(6) })
    armed = true
    r.c.transaction(() => { r.root.hits++ })
    expect(seen).toEqual(['waking'])
    expect(r.errors).toHaveLength(1)
  })

  // 20
  it('20. the bench sequence (i from 0 to 19999 once, then 0 to 9999 ten times; gauge.set(i), known state { n: 1, tag: \'x\' }): every call with i !== 1 throws WRITE_OUTSIDE_STEP, every call with i === 1 (11 of them) is the known state and is nothing; for all calls batchId, lastBatch, the batches received and the snapshot never move and gauge.n is 1 after the call (OW5)', () => {
    const r = rig()
    const seq: number[] = []
    for (let i = 0; i < 20000; i++) seq.push(i)
    for (let k = 0; k < 10; k++) for (let i = 0; i < 10000; i++) seq.push(i)
    expect(seq).toHaveLength(120000)
    const snap0 = JSON.stringify(r.c.getSnapshot())
    const batchId0 = r.c.batchId
    const last0 = r.c.lastBatch
    const received0 = r.batches.length
    const records: Array<{ sent: number; known: any; threw: string | undefined; moved: boolean }> = []
    for (const i of seq) {
      const known = (r.c.getSnapshot() as any).gauge.state
      const e = thrownBy(() => r.gauge.set(i))
      const moved = r.c.batchId !== batchId0 || r.c.lastBatch !== last0 || r.batches.length !== received0
        || JSON.stringify(r.c.getSnapshot()) !== snap0 || r.gauge.n !== 1
      records.push({ sent: i, known: { n: known.n, tag: known.tag }, threw: e === undefined ? undefined : e.code, moved })
    }
    const notRefused = records.filter((x) => x.threw === undefined)
    // the 11 calls that were not refused: the value is 1 and the known state is { n: 1, tag: 'x' }
    expect(notRefused.map((x) => [x.sent, x.known])).toEqual(Array.from({ length: 11 }, () => [1, KNOWN]))
    expect(notRefused).toHaveLength(seq.filter((v) => v === 1).length)
    expect(records.filter((x) => x.sent !== 1).every((x) => x.threw === 'WRITE_OUTSIDE_STEP')).toBe(true)
    expect(records.filter((x) => x.sent === 1).every((x) => x.threw === undefined)).toBe(true)
    expect(records.filter((x) => x.moved)).toEqual([])
    expect(records.every((x) => x.known.n === 1 && x.known.tag === 'x')).toBe(true)
    expect(records.length - notRefused.length).toBe(119989)
    expect(r.c.batchId).toBe(batchId0)
    expect(r.batches).toHaveLength(received0)
  })
})
