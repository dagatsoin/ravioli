/** The three non-observed types: frozen, opaque, custom (plan, "Three types for non-observed values"). */
import { createContainer, custom, frozen, model, nullable, num, opaque, str } from '../../src'
import { expectCode, rigOf } from './fixtures'

class Socket {
  constructor(public id = 0) {}
}

class CounterObj {
  n = 0
  private listeners = new Set<(s: { n: number }) => void>()
  hydrated: Array<{ n: number }> = []
  hydrate(s: { n: number }): void {
    this.hydrated.push(s)
    this.n = s.n
  }
  subscribe(listener: (s: { n: number }) => void): () => void {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }
  /** an internal change that signals the whole state */
  set(n: number): void {
    this.n = n
    for (const l of [...this.listeners]) l({ n })
  }
  /** an internal change that forgets to signal (the contract of the type: not seen) */
  setSilently(n: number): void {
    this.n = n
  }
}

class NeedsArg {
  constructor(public x: number) {}
  subscribe(_listener: (s: { x: number }) => void): () => void { return () => {} }
  hydrate(s: { x: number }): void { this.x = s.x }
}

const Doc = model('Doc', {
  title: str,
  cfg: frozen({ theme: 'light', sizes: [1, 2] }),
  loose: frozen({ k: 1 } as { k: number }, { compare: 'content' }),
  sock: opaque('Socket', () => new Socket()),
  maybeSock: nullable(opaque('Socket', () => new Socket(7))),
  counter: custom('Counter', CounterObj),
  maybeCounter: nullable(custom('Counter', CounterObj)),
})

const rig = (extra: any = {}): any => rigOf(Doc, { title: 't', counter: { $custom: 'Counter', state: { n: 3 } }, ...extra }, { inverse: true })

describe('frozen', () => {
  it('the initial value and an assigned value are frozen in depth: a write inside throws', () => {
    const { c, root } = rig()
    expect(Object.isFrozen(root.cfg)).toBe(true)
    expect(() => { root.cfg.theme = 'dark' }).toThrow()
    expect(() => root.cfg.sizes.push(3)).toThrow()
    const fresh = { theme: 'dark', sizes: [9] }
    c.transaction(() => { root.cfg = fresh })
    expect(Object.isFrozen(root.cfg)).toBe(true)
    expect(Object.isFrozen(root.cfg.sizes)).toBe(true)
    expect(() => { root.cfg.sizes[0] = 1 }).toThrow()
  })

  it('only the replacement is tracked: replace patch with the value, inverse with the previous one; snapshot shares the value', () => {
    const { c, root, batches } = rig()
    const old = root.cfg
    const next = { theme: 'dark', sizes: [3] }
    c.transaction(() => { root.cfg = next })
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/cfg', value: { theme: 'dark', sizes: [3] } }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/cfg', value: old }])
    expect(c.getSnapshot().cfg).toBe(root.cfg)
  })

  it('compare by reference (default): the same reference is no change, an equal copy is a change', () => {
    const { c, root, batches } = rig()
    c.transaction(() => { root.cfg = root.cfg })
    expect(batches).toHaveLength(0)
    c.transaction(() => { root.cfg = { theme: 'light', sizes: [1, 2] } })
    expect(batches).toHaveLength(1)
  })

  it('compare by content: an equal copy is no change, a different content is', () => {
    const { c, root, batches } = rig()
    c.transaction(() => { root.loose = { k: 1 } })
    expect(batches).toHaveLength(0)
    c.transaction(() => { root.loose = { k: 2 } })
    expect(batches).toHaveLength(1)
  })

  it('refuses what is not pure JSON with INVALID_VALUE', () => {
    const { c, root } = rig()
    const bad: any[] = [new Date(), new Socket(), () => 1, undefined, { a: undefined }, [undefined], NaN, Infinity, new Map(), Symbol('s')]
    for (const v of bad) expectCode(() => c.transaction(() => { root.cfg = v }), 'INVALID_VALUE')
    expect(root.cfg.theme).toBe('light')
  })

  it('an object holding a $opaque key in a frozen field is plain data: no key is reserved in data', () => {
    const { c, root, batches } = rig()
    const odd = { $opaque: 'Socket', $custom: 'X', $ref: 'r1', $id: 'zz', state: { n: 1 } }
    c.transaction(() => { root.cfg = odd })
    expect(c.getSnapshot().cfg).toEqual(odd)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/cfg', value: odd }])
    const replica: any = createContainer(Doc, { hydration: JSON.parse(JSON.stringify(c.getHydration())), origin: 'r' })
    expect(replica.root.cfg).toEqual(odd)
  })

  it('a refused step gives the previous reference back', () => {
    const { c, root } = rig()
    const old = root.cfg
    expect(() => c.transaction(() => { root.cfg = { theme: 'x', sizes: [] }; throw new Error('no') })).toThrow()
    expect(root.cfg).toBe(old)
  })
})

describe('opaque', () => {
  it('starts with the factory value; the snapshot and the hydration carry the marker only', () => {
    const { c, root } = rig()
    expect(root.sock).toBeInstanceOf(Socket)
    expect(root.maybeSock).toBeNull()
    expect(c.getSnapshot().sock).toEqual({ $opaque: 'Socket' })
    expect(c.getSnapshot().maybeSock).toBeNull()
    expect(c.getHydration().state.sock).toEqual({ $opaque: 'Socket' })
    expect(JSON.stringify(c.getSnapshot())).not.toContain('"id"')
  })

  it('reassigning emits replace with the marker (inverse too); assigning the same object emits nothing', () => {
    const { c, root, batches } = rig()
    const same = root.sock
    c.transaction(() => { root.sock = same })
    expect(batches).toHaveLength(0)
    c.transaction(() => { root.sock = new Socket(5) })
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/sock', value: { $opaque: 'Socket' } }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/sock', value: { $opaque: 'Socket' } }])
    expect(root.sock.id).toBe(5)
  })

  it('a nullable opaque: null is written as null, a value as the marker', () => {
    const { c, root, batches } = rig()
    c.transaction(() => { root.maybeSock = new Socket(1) })
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/maybeSock', value: { $opaque: 'Socket' } }])
    c.transaction(() => { root.maybeSock = null })
    expect(batches[1].patches).toEqual([{ op: 'replace', path: '/maybeSock', value: null }])
  })

  it('an internal write is neither seen nor undone: no batch, no wake-up, survives a refused step', () => {
    const { c, root, batches } = rig()
    let runs = 0
    c.autorun(() => { runs++; void root.sock })
    root.sock.id = 41
    expect(batches).toHaveLength(0)
    expect(() => c.transaction(() => { root.sock.id = 42; throw new Error('no') })).toThrow()
    expect(root.sock.id).toBe(42)
    expect(runs).toBe(1)
  })

  it('a refused step gives back the previous reference', () => {
    const { c, root } = rig()
    const old = root.sock
    expect(() => c.transaction(() => { root.sock = new Socket(9); throw new Error('no') })).toThrow()
    expect(root.sock).toBe(old)
  })

  it('the replacement wakes its readers after a commit', () => {
    const { c, root } = rig()
    let runs = 0
    c.autorun(() => { runs++; void root.sock })
    c.transaction(() => { root.sock = new Socket(2) })
    expect(runs).toBe(2)
  })

  it('a replica never receives the value: a marker makes it call its own factory', () => {
    const { c, root, batches } = rig()
    const replica: any = createContainer(Doc, { hydration: JSON.parse(JSON.stringify(c.getHydration())), origin: 'r' })
    const first = replica.root.sock
    expect(first).toBeInstanceOf(Socket)
    expect(first).not.toBe(root.sock)
    c.transaction(() => { root.sock = new Socket(77) })
    replica.applyBatch(JSON.parse(JSON.stringify(batches[0])))
    expect(replica.root.sock).toBeInstanceOf(Socket)
    expect(replica.root.sock).not.toBe(root.sock)
    expect(replica.root.sock.id).toBe(0) // built by create(), not copied
  })
})

describe('custom', () => {
  it('built by new Class() then hydrate(state); the snapshot is the same shape as the patch', () => {
    const { c, root } = rig()
    expect(root.counter).toBeInstanceOf(CounterObj)
    expect(root.counter.n).toBe(3)
    expect(root.counter.hydrated).toEqual([{ n: 3 }])
    expect(c.getSnapshot().counter).toEqual({ $custom: 'Counter', state: { n: 3 } })
    expect(c.getSnapshot().maybeCounter).toBeNull()
  })

  it('a signal inside a step becomes replace {$custom, state} with the whole state; inverse carries the previous state', () => {
    const { c, root, batches } = rig()
    c.transaction(() => { root.counter.set(4) })
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/counter', value: { $custom: 'Counter', state: { n: 4 } } }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/counter', value: { $custom: 'Counter', state: { n: 3 } } }])
    expect(c.getSnapshot().counter.state.n).toBe(4)
  })

  it('a signal outside any step opens an implicit root step and emits its batch', () => {
    const { c, root, batches } = rig()
    root.counter.set(8)
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/counter', value: { $custom: 'Counter', state: { n: 8 } } }])
    expect(c.batchId).toBe(1)
  })

  it('a signal with an unchanged state, or several signals ending where they started, emit nothing', () => {
    const { c, root, batches } = rig()
    c.transaction(() => { root.counter.set(3) })
    c.transaction(() => { root.counter.set(5); root.counter.set(3) })
    expect(batches).toHaveLength(0)
  })

  it('a silent internal write is not seen: object and known state diverge until the next signal (contract of the type)', () => {
    const { c, root, batches } = rig()
    c.transaction(() => { root.counter.setSilently(10) })
    expect(batches).toHaveLength(0)
    expect(c.getSnapshot().counter.state.n).toBe(3)
    expect(root.counter.n).toBe(10)
    c.transaction(() => { root.counter.set(11) })
    expect(c.getSnapshot().counter.state.n).toBe(11)
  })

  it('reception: hydrate(state) on the existing object (same identity), and no signal comes back', () => {
    const { c, root, batches } = rig()
    const replica: any = createContainer(Doc, { hydration: JSON.parse(JSON.stringify(c.getHydration())), origin: 'r' })
    const mine = replica.root.counter
    const heard: any[] = []
    replica.subscribe((b: any) => heard.push(b))
    mine.hydrated.length = 0
    c.transaction(() => { root.counter.set(6) })
    replica.applyBatch(JSON.parse(JSON.stringify(batches[0])))
    expect(replica.root.counter).toBe(mine)
    expect(mine.n).toBe(6)
    expect(mine.hydrated).toEqual([{ n: 6 }])
    expect(heard).toHaveLength(1) // only the received batch, nothing re-emitted
    expect(replica.batchId).toBe(1)
    expect(replica.getSnapshot().counter.state.n).toBe(6)
  })

  it('a refused step restores the known state and calls hydrate(previous state) on the object', () => {
    const { c, root, batches } = rig()
    const obj = root.counter
    obj.hydrated.length = 0
    expect(() => c.transaction(() => { obj.set(50); throw new Error('no') })).toThrow()
    expect(batches).toHaveLength(0)
    expect(obj.n).toBe(3)
    expect(obj.hydrated).toEqual([{ n: 3 }])
    expect(c.getSnapshot().counter.state.n).toBe(3)
  })

  it('replacing the object: tracked like any replacement, the known state is what the new object signals', () => {
    const { c, root, batches } = rig()
    const old = root.counter
    const fresh = new CounterObj()
    c.transaction(() => {
      root.counter = fresh
      fresh.set(21)
    })
    expect(root.counter).toBe(fresh)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/counter', value: { $custom: 'Counter', state: { n: 21 } } }])
    expect(old).not.toBe(fresh)
    // the new object is wired: its signals reach the container
    fresh.set(22)
    expect(c.getSnapshot().counter.state.n).toBe(22)
  })

  it('a nullable custom is null by default; a replica builds an object when the field receives a state', () => {
    const { c, root, batches } = rig()
    expect(root.maybeCounter).toBeNull()
    const replica: any = createContainer(Doc, { hydration: JSON.parse(JSON.stringify(c.getHydration())), origin: 'r' })
    const o = new CounterObj()
    c.transaction(() => { root.maybeCounter = o; o.set(2) })
    replica.applyBatch(JSON.parse(JSON.stringify(batches[0])))
    expect(replica.root.maybeCounter).toBeInstanceOf(CounterObj)
    expect(replica.root.maybeCounter.n).toBe(2)
  })

  it('schema: a class that needs constructor arguments needs `create`, or must be nullable', () => {
    const bad = model('Bad', { x: custom('NeedsArg', NeedsArg) })
    expectCode(() => createContainer(bad, { input: { x: { $custom: 'NeedsArg', state: { x: 1 } } } as any }), 'SCHEMA_ERROR')
    const withCreate = model('WithCreate', { x: custom('NeedsArg', NeedsArg, { create: () => new NeedsArg(0) }) })
    const c: any = createContainer(withCreate, { input: { x: { $custom: 'NeedsArg', state: { x: 5 } } } as any })
    expect(c.root.x.x).toBe(5)
    const nullableOk = model('NullableOk', { x: nullable(custom('NeedsArg', NeedsArg)), n: num })
    const d: any = createContainer(nullableOk, { input: { n: 1 } as any })
    expect(d.root.x).toBeNull()
  })
})

describe('custom: the signal is a write that wakes the readers of the field', () => {
  it('a signal that changes the state wakes an autorun that reads the field, once per commit', () => {
    const { c, root } = rig()
    const seen: number[] = []
    c.autorun(() => { seen.push(root.counter.n) })
    c.transaction(() => { root.counter.set(4); root.counter.set(5) })
    expect(seen).toEqual([3, 5])
  })

  it('a signal outside any step: the implicit root step commits and wakes the readers too', () => {
    const { c, root } = rig()
    const seen: number[] = []
    c.autorun(() => { seen.push(root.counter.n) })
    root.counter.set(6)
    expect(seen).toEqual([3, 6])
  })

  it('a signal that ends on the same state wakes nobody', () => {
    const { c, root } = rig()
    let runs = 0
    c.autorun(() => { runs++; void root.counter })
    c.transaction(() => { root.counter.set(3) })
    c.transaction(() => { root.counter.set(8); root.counter.set(3) })
    expect(runs).toBe(1)
  })

  it('a silent internal write wakes nobody (nothing was signalled)', () => {
    const { c, root } = rig()
    let runs = 0
    c.autorun(() => { runs++; void root.counter })
    c.transaction(() => { root.counter.setSilently(9) })
    expect(runs).toBe(1)
  })

  it('a reader of another field is not woken by the signal', () => {
    const { c, root } = rig()
    let runs = 0
    c.autorun(() => { runs++; void root.title })
    c.transaction(() => { root.counter.set(7) })
    expect(runs).toBe(1)
  })

  it('a replacement by an object that signals the same state emits nothing and wakes nobody', () => {
    const { c, root, batches } = rig()
    let runs = 0
    c.autorun(() => { runs++; void root.counter })
    const twin = new CounterObj()
    c.transaction(() => {
      root.counter = twin
      twin.set(3)
    })
    expect(root.counter).toBe(twin)
    expect(batches).toHaveLength(0)
    expect(runs).toBe(1)
  })

  it('a replica wakes its readers after the batch that carries the signal', () => {
    const { c, root, batches } = rig()
    const replica: any = createContainer(Doc, { hydration: JSON.parse(JSON.stringify(c.getHydration())), origin: 'r' })
    let runs = 0
    replica.autorun(() => { runs++; void replica.root.counter })
    c.transaction(() => { root.counter.set(12) })
    replica.applyBatch(JSON.parse(JSON.stringify(batches[0])))
    expect(runs).toBe(2)
    expect(replica.root.counter.n).toBe(12)
  })
})

describe('custom: replaced objects and the wake phase', () => {
  it('a refused step that replaced the object gives the previous one back and calls hydrate(previous state) on it', () => {
    const { c, root, batches } = rig()
    const old = root.counter
    old.hydrated.length = 0
    const fresh = new CounterObj()
    expect(() => c.transaction(() => {
      root.counter = fresh
      fresh.set(40)
      throw new Error('no')
    })).toThrow()
    expect(root.counter).toBe(old)
    expect(batches).toHaveLength(0)
    expect(old.hydrated).toEqual([{ n: 3 }])
    expect(old.n).toBe(3)
    expect(c.getSnapshot().counter).toEqual({ $custom: 'Counter', state: { n: 3 } })
    // the restored object is wired again: its signal reaches the container
    old.set(4)
    expect(c.getSnapshot().counter.state.n).toBe(4)
    expect(batches).toHaveLength(1)
  })

  it('a refused step that signalled and replaced: the replaced one is hydrated back with the state of before the step', () => {
    const { c, root } = rig()
    const old = root.counter
    const fresh = new CounterObj()
    expect(() => c.transaction(() => {
      old.set(11)
      root.counter = fresh
      fresh.set(12)
      throw new Error('no')
    })).toThrow()
    expect(root.counter).toBe(old)
    expect(old.n).toBe(3)
    expect(c.getSnapshot().counter.state.n).toBe(3)
  })

  it('a signal from the previous object after its replacement is ignored: no write, no step, no batch, nobody woken', () => {
    const { c, root, batches } = rig()
    const old = root.counter
    const fresh = new CounterObj()
    c.transaction(() => {
      root.counter = fresh
      fresh.set(21)
    })
    expect(batches).toHaveLength(1)
    let runs = 0
    c.autorun(() => { runs++; void root.counter })
    old.set(99) // outside a step: would open an implicit step if it were still wired
    expect(batches).toHaveLength(1)
    expect(c.batchId).toBe(1)
    expect(c.getSnapshot().counter.state.n).toBe(21)
    expect(runs).toBe(1)
  })

  it('a signal from the previous object inside the same step as its replacement is ignored too', () => {
    const { c, root, batches } = rig()
    const old = root.counter
    const fresh = new CounterObj()
    c.transaction(() => {
      root.counter = fresh
      fresh.set(30)
      old.set(31)
    })
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/counter', value: { $custom: 'Counter', state: { n: 30 } } }])
    expect(c.getSnapshot().counter.state.n).toBe(30)
  })

  it('a signal from the object that a rollback removed from the field is ignored: no write, no implicit step, no batch', () => {
    const { c, root, batches } = rig()
    const old = root.counter
    const fresh = new CounterObj()
    expect(() => c.transaction(() => {
      root.counter = fresh
      fresh.set(21)
      throw new Error('refused')
    })).toThrow()
    expect(root.counter).toBe(old) // the previous object is back
    expect(batches).toHaveLength(0)
    let runs = 0
    c.autorun(() => { runs++; void root.counter.n })
    fresh.set(77) // outside a step: it would open an implicit step if it were still wired
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    expect(c.getSnapshot().counter.state.n).toBe(3)
    expect(root.counter.n).toBe(3)
    expect(runs).toBe(1)
    // and the same inside a later step: ignored too
    c.transaction(() => { fresh.set(78); root.title = 'later' })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/title', value: 'later' }])
    expect(c.getSnapshot().counter.state.n).toBe(3)
  })

  it('a signal emitted while observers wake is queued: it runs after the wake phase as a new root step with its own batch', () => {
    const { c, root, batches } = rig()
    const seenInside: number[] = []
    const obj = root.counter // taken outside: the autorun reads the title only, so the queued write does not wake it
    c.autorun(() => {
      if (root.title === 'go') {
        obj.set(9)
        seenInside.push(c.batchId) // the implicit step has not run yet: still the batch of the title
      }
    })
    c.transaction(() => { root.title = 'go' })
    expect(seenInside).toEqual([1])
    expect(c.getSnapshot().counter.state.n).toBe(9)
    expect(root.counter.n).toBe(9)
    expect(batches.map((b: any) => b.id)).toEqual([1, 2])
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/title', value: 'go' }])
    expect(batches[1].patches).toEqual([{ op: 'replace', path: '/counter', value: { $custom: 'Counter', state: { n: 9 } } }])
  })

  it('a queued signal that fails goes to onError and leaves the container usable', () => {
    const errors: any[] = []
    const c: any = createContainer(Doc, {
      input: { title: 't', counter: { $custom: 'Counter', state: { n: 3 } } } as any,
      onError: (e: unknown) => errors.push(e),
    })
    c.autorun(() => {
      if (c.root.title === 'go') {
        c.transaction(() => { c.root.counter.set(5); throw new Error('queued failure') })
      }
    })
    c.transaction(() => { c.root.title = 'go' })
    expect(errors).toHaveLength(1)
    expect(c.getSnapshot().counter.state.n).toBe(3)
    expect(c.root.counter.n).toBe(3)
    c.root.counter.set(6)
    expect(c.getSnapshot().counter.state.n).toBe(6)
  })
})
