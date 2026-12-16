/** The three non-observed types: frozen, opaque, custom (plan, "Trois types pour les valeurs non observées"). */
import { createContainer, custom, frozen, model, nullable, num, opaque, str } from '../../src'
import { expectCode, rigOf } from './fixtures'

class Socket {
  constructor(public id = 0) {}
}

class CounterObj {
  n = 0
  onChange: ((s: { n: number }) => void) | undefined = undefined
  hydrated: Array<{ n: number }> = []
  hydrate(s: { n: number }): void {
    this.hydrated.push(s)
    this.n = s.n
  }
  /** an internal change that signals the whole state */
  set(n: number): void {
    this.n = n
    if (this.onChange) this.onChange({ n })
  }
  /** an internal change that forgets to signal (the contract of the type: not seen) */
  setSilently(n: number): void {
    this.n = n
  }
}

class NeedsArg {
  constructor(public x: number) {}
  onChange: ((s: { x: number }) => void) | undefined = undefined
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

const rig = (extra: any = {}): any => rigOf(Doc, { title: 't', counter: { $custom: 'Counter', etat: { n: 3 } }, ...extra }, { inverse: true })

describe('frozen', () => {
  it('the initial value and an assigned value are frozen in depth: a write inside throws', () => {
    const { c, root } = rig()
    expect(Object.isFrozen(root.cfg)).toBe(true)
    expect(() => { root.cfg.theme = 'dark' }).toThrow()
    expect(() => root.cfg.sizes.push(3)).toThrow()
    const fresh = { theme: 'dark', sizes: [9] }
    c.step(() => { root.cfg = fresh })
    expect(Object.isFrozen(root.cfg)).toBe(true)
    expect(Object.isFrozen(root.cfg.sizes)).toBe(true)
    expect(() => { root.cfg.sizes[0] = 1 }).toThrow()
  })

  it('only the replacement is tracked: replace patch with the value, inverse with the previous one; snapshot shares the value', () => {
    const { c, root, batches } = rig()
    const old = root.cfg
    const next = { theme: 'dark', sizes: [3] }
    c.step(() => { root.cfg = next })
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/cfg', value: { theme: 'dark', sizes: [3] } }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/cfg', value: old }])
    expect(c.getSnapshot().cfg).toBe(root.cfg)
  })

  it('compare by reference (default): the same reference is no change, an equal copy is a change', () => {
    const { c, root, batches } = rig()
    c.step(() => { root.cfg = root.cfg })
    expect(batches).toHaveLength(0)
    c.step(() => { root.cfg = { theme: 'light', sizes: [1, 2] } })
    expect(batches).toHaveLength(1)
  })

  it('compare by content: an equal copy is no change, a different content is', () => {
    const { c, root, batches } = rig()
    c.step(() => { root.loose = { k: 1 } })
    expect(batches).toHaveLength(0)
    c.step(() => { root.loose = { k: 2 } })
    expect(batches).toHaveLength(1)
  })

  it('refuses what is not pure JSON with INVALID_VALUE', () => {
    const { c, root } = rig()
    const bad: any[] = [new Date(), new Socket(), () => 1, undefined, { a: undefined }, [undefined], NaN, Infinity, new Map(), Symbol('s')]
    for (const v of bad) expectCode(() => c.step(() => { root.cfg = v }), 'INVALID_VALUE')
    expect(root.cfg.theme).toBe('light')
  })

  it('an object holding a $opaque key in a frozen field is plain data: no key is reserved in data', () => {
    const { c, root, batches } = rig()
    const odd = { $opaque: 'Socket', $custom: 'X', $ref: 'r1', $id: 'zz', etat: { n: 1 } }
    c.step(() => { root.cfg = odd })
    expect(c.getSnapshot().cfg).toEqual(odd)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/cfg', value: odd }])
    const replica: any = createContainer(Doc, { hydration: JSON.parse(JSON.stringify(c.getHydration())), origin: 'r' })
    expect(replica.root.cfg).toEqual(odd)
  })

  it('a refused step gives the previous reference back', () => {
    const { c, root } = rig()
    const old = root.cfg
    expect(() => c.step(() => { root.cfg = { theme: 'x', sizes: [] }; throw new Error('no') })).toThrow()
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
    c.step(() => { root.sock = same })
    expect(batches).toHaveLength(0)
    c.step(() => { root.sock = new Socket(5) })
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/sock', value: { $opaque: 'Socket' } }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/sock', value: { $opaque: 'Socket' } }])
    expect(root.sock.id).toBe(5)
  })

  it('a nullable opaque: null is written as null, a value as the marker', () => {
    const { c, root, batches } = rig()
    c.step(() => { root.maybeSock = new Socket(1) })
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/maybeSock', value: { $opaque: 'Socket' } }])
    c.step(() => { root.maybeSock = null })
    expect(batches[1].patches).toEqual([{ op: 'replace', path: '/maybeSock', value: null }])
  })

  it('an internal write is neither seen nor undone: no batch, no wake-up, survives a refused step', () => {
    const { c, root, batches } = rig()
    let runs = 0
    c.autorun(() => { runs++; void root.sock })
    root.sock.id = 41
    expect(batches).toHaveLength(0)
    expect(() => c.step(() => { root.sock.id = 42; throw new Error('no') })).toThrow()
    expect(root.sock.id).toBe(42)
    expect(runs).toBe(1)
  })

  it('a refused step gives back the previous reference', () => {
    const { c, root } = rig()
    const old = root.sock
    expect(() => c.step(() => { root.sock = new Socket(9); throw new Error('no') })).toThrow()
    expect(root.sock).toBe(old)
  })

  it('the replacement wakes its readers after a commit', () => {
    const { c, root } = rig()
    let runs = 0
    c.autorun(() => { runs++; void root.sock })
    c.step(() => { root.sock = new Socket(2) })
    expect(runs).toBe(2)
  })

  it('a replica never receives the value: a marker makes it call its own factory', () => {
    const { c, root, batches } = rig()
    const replica: any = createContainer(Doc, { hydration: JSON.parse(JSON.stringify(c.getHydration())), origin: 'r' })
    const first = replica.root.sock
    expect(first).toBeInstanceOf(Socket)
    expect(first).not.toBe(root.sock)
    c.step(() => { root.sock = new Socket(77) })
    replica.applyBatch(JSON.parse(JSON.stringify(batches[0])))
    expect(replica.root.sock).toBeInstanceOf(Socket)
    expect(replica.root.sock).not.toBe(root.sock)
    expect(replica.root.sock.id).toBe(0) // built by create(), not copied
  })
})

describe('custom', () => {
  it('built by new Class() then hydrate(etat); the snapshot is the same shape as the patch', () => {
    const { c, root } = rig()
    expect(root.counter).toBeInstanceOf(CounterObj)
    expect(root.counter.n).toBe(3)
    expect(root.counter.hydrated).toEqual([{ n: 3 }])
    expect(c.getSnapshot().counter).toEqual({ $custom: 'Counter', etat: { n: 3 } })
    expect(c.getSnapshot().maybeCounter).toBeNull()
  })

  it('a signal inside a step becomes replace {$custom, etat} with the whole state; inverse carries the previous state', () => {
    const { c, root, batches } = rig()
    c.step(() => { root.counter.set(4) })
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/counter', value: { $custom: 'Counter', etat: { n: 4 } } }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/counter', value: { $custom: 'Counter', etat: { n: 3 } } }])
    expect(c.getSnapshot().counter.etat.n).toBe(4)
  })

  it('a signal outside any step opens an implicit root step and emits its batch', () => {
    const { c, root, batches } = rig()
    root.counter.set(8)
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/counter', value: { $custom: 'Counter', etat: { n: 8 } } }])
    expect(c.batchId).toBe(1)
  })

  it('a signal with an unchanged state, or several signals ending where they started, emit nothing', () => {
    const { c, root, batches } = rig()
    c.step(() => { root.counter.set(3) })
    c.step(() => { root.counter.set(5); root.counter.set(3) })
    expect(batches).toHaveLength(0)
  })

  it('a silent internal write is not seen: object and known state diverge until the next signal (contract of the type)', () => {
    const { c, root, batches } = rig()
    c.step(() => { root.counter.setSilently(10) })
    expect(batches).toHaveLength(0)
    expect(c.getSnapshot().counter.etat.n).toBe(3)
    expect(root.counter.n).toBe(10)
    c.step(() => { root.counter.set(11) })
    expect(c.getSnapshot().counter.etat.n).toBe(11)
  })

  it('reception: hydrate(etat) on the existing object (same identity), and no signal comes back', () => {
    const { c, root, batches } = rig()
    const replica: any = createContainer(Doc, { hydration: JSON.parse(JSON.stringify(c.getHydration())), origin: 'r' })
    const mine = replica.root.counter
    const heard: any[] = []
    replica.subscribe((b: any) => heard.push(b))
    mine.hydrated.length = 0
    c.step(() => { root.counter.set(6) })
    replica.applyBatch(JSON.parse(JSON.stringify(batches[0])))
    expect(replica.root.counter).toBe(mine)
    expect(mine.n).toBe(6)
    expect(mine.hydrated).toEqual([{ n: 6 }])
    expect(heard).toHaveLength(1) // only the received batch, nothing re-emitted
    expect(replica.batchId).toBe(1)
    expect(replica.getSnapshot().counter.etat.n).toBe(6)
  })

  it('a refused step restores the known state and calls hydrate(previous state) on the object', () => {
    const { c, root, batches } = rig()
    const obj = root.counter
    obj.hydrated.length = 0
    expect(() => c.step(() => { obj.set(50); throw new Error('no') })).toThrow()
    expect(batches).toHaveLength(0)
    expect(obj.n).toBe(3)
    expect(obj.hydrated).toEqual([{ n: 3 }])
    expect(c.getSnapshot().counter.etat.n).toBe(3)
  })

  it('replacing the object: tracked like any replacement, the known state is what the new object signals', () => {
    const { c, root, batches } = rig()
    const old = root.counter
    const fresh = new CounterObj()
    c.step(() => {
      root.counter = fresh
      fresh.set(21)
    })
    expect(root.counter).toBe(fresh)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/counter', value: { $custom: 'Counter', etat: { n: 21 } } }])
    expect(old).not.toBe(fresh)
    // the new object is wired: its signals reach the container
    fresh.set(22)
    expect(c.getSnapshot().counter.etat.n).toBe(22)
  })

  it('a nullable custom is null by default; a replica builds an object when the field receives a state', () => {
    const { c, root, batches } = rig()
    expect(root.maybeCounter).toBeNull()
    const replica: any = createContainer(Doc, { hydration: JSON.parse(JSON.stringify(c.getHydration())), origin: 'r' })
    const o = new CounterObj()
    c.step(() => { root.maybeCounter = o; o.set(2) })
    replica.applyBatch(JSON.parse(JSON.stringify(batches[0])))
    expect(replica.root.maybeCounter).toBeInstanceOf(CounterObj)
    expect(replica.root.maybeCounter.n).toBe(2)
  })

  it('schema: a class that needs constructor arguments needs `create`, or must be nullable', () => {
    const bad = model('Bad', { x: custom('NeedsArg', NeedsArg) })
    expectCode(() => createContainer(bad, { input: { x: { $custom: 'NeedsArg', etat: { x: 1 } } } as any }), 'SCHEMA_ERROR')
    const withCreate = model('WithCreate', { x: custom('NeedsArg', NeedsArg, { create: () => new NeedsArg(0) }) })
    const c: any = createContainer(withCreate, { input: { x: { $custom: 'NeedsArg', etat: { x: 5 } } } as any })
    expect(c.root.x.x).toBe(5)
    const nullableOk = model('NullableOk', { x: nullable(custom('NeedsArg', NeedsArg)), n: num })
    const d: any = createContainer(nullableOk, { input: { n: 1 } as any })
    expect(d.root.x).toBeNull()
  })
})
