/**
 * Hardening findings of the Opus reviews (CRAFTER-PLAN.md), proved through the public API only:
 *
 * 1. a computed that reads itself (review of f827fdb);
 * 2. a forged shape `{ kind: 'model' }` (review of a080aeb);
 * 3. a Proxy that cannot answer `getPrototypeOf` (throws, or revoked) given as `fields` / `props` (same review);
 * 4. a `custom` whose unsubscribe function throws during a refused attachment (review of b4d6bd8);
 * 5. a `subscribe` that signals a state without JSON text AND returns no function.
 *
 * Readings of the contract (spec/API.md), to be read with the tests:
 * - 1: the spec says nothing about a computed that reads itself ("Computed" of section 5 has no cycle rule; only
 *   "Writing from inside `fn` is not specified"). So the tests ask for the least any contract needs: the step
 *   ends (accepted, or refused with a `CrafterError`; never a `RangeError` or any other exception), and the container
 *   is usable at the next step (a commit, a batch, a computed that reads again).
 * - 2 and 3: section 6 ("SCHEMA_ERROR", the seal; `shape()` / `model()` check that their argument is a plain
 *   object): a schema fault is a `CrafterError` `SCHEMA_ERROR`, whatever the shape of the fault.
 * - 4: section 5 "Custom": "at any time at most one subscription of Crafter lives per `custom` field" and choice 48
 *   ("never a second subscription"), choice 53 (a state with no JSON text is INVALID_VALUE in a signal or an input).
 * - 5: the spec has no sentence for a `subscribe` that returns no function: section 5 only says `subscribe` "returns
 *   the unsubscribe function" and that a class lacking either method is `SCHEMA_ERROR`. What it does say: a state
 *   without JSON text signalled during `subscribe` is `INVALID_VALUE` (choice 53, "a state signalled during
 *   `subscribe` alike"), and a refused attachment leaves nothing behind. The tests freeze the code of the core
 *   (INVALID_VALUE: the state fault is met first, and the attachment is refused with no write).
 */
import { bool, createContainer, CrafterError, custom, model, num, shape, str } from '../../src'
import { expectCode } from './fixtures'

/** Runs `fn`; returns what it threw (or undefined). */
function thrownBy(fn: () => unknown): unknown {
  try {
    fn()
  } catch (e) {
    return e
  }
  return undefined
}

describe('1. a computed that reads itself', () => {
  const Flags = model('Flags', { flag: bool, y: num })

  function rig(flag: boolean): { c: any; root: any; batches: any[]; comp: { get(): number } } {
    const c: any = createContainer(Flags, { input: { flag, y: 1 } as any })
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    const root = c.root
    const comp: { get(): number } = c.computed(() => (root.flag ? comp.get() : root.y))
    return { c, root, batches, comp }
  }

  it('read in a step with the flag on: the step ends, with no exception that is not a CrafterError', () => {
    const { c, root, batches, comp } = rig(false)
    expect(comp.get()).toBe(1)
    let value: unknown
    const e = thrownBy(() => c.transaction(() => {
      root.flag = true
      value = comp.get()
    }))
    if (e !== undefined) {
      expect(e).toBeInstanceOf(CrafterError)
      // a refused step: nothing written, nothing emitted
      expect(root.flag).toBe(false)
      expect(batches).toHaveLength(0)
    } else {
      // an accepted step: the write is committed, one batch
      expect(root.flag).toBe(true)
      expect(batches).toHaveLength(1)
      expect(value === undefined || typeof value === 'number').toBe(true)
    }
  })

  it('the container stays usable at the next step: a commit, a batch, the computed reads again', () => {
    const { c, root, batches, comp } = rig(false)
    thrownBy(() => c.transaction(() => {
      root.flag = true
      comp.get()
    }))
    const before = batches.length
    c.transaction(() => {
      root.flag = false
      root.y = 7
    })
    expect(batches).toHaveLength(before + 1)
    expect(root.flag).toBe(false)
    expect(root.y).toBe(7)
    expect(c.getSnapshot()).toEqual({ flag: false, y: 7 })
    expect(comp.get()).toBe(7)
    // and once more, to be sure that no step is still open
    c.transaction(() => { root.y = 8 })
    expect(comp.get()).toBe(8)
    expect(batches).toHaveLength(before + 2)
  })

  it('read outside any step with the flag on: no exception that is not a CrafterError, the container stays usable', () => {
    const { c, root, batches, comp } = rig(true)
    const e = thrownBy(() => comp.get())
    if (e !== undefined) expect(e).toBeInstanceOf(CrafterError)
    c.transaction(() => {
      root.flag = false
      root.y = 3
    })
    expect(batches).toHaveLength(1)
    expect(comp.get()).toBe(3)
  })

  it('two computeds that read each other: same contract', () => {
    const c: any = createContainer(Flags, { input: { flag: true, y: 1 } as any })
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    const root = c.root
    const a: { get(): number } = c.computed(() => (root.flag ? b.get() : root.y))
    const b: { get(): number } = c.computed(() => a.get())
    const e = thrownBy(() => c.transaction(() => { root.y = 2; a.get() }))
    if (e !== undefined) expect(e).toBeInstanceOf(CrafterError)
    const before = batches.length
    c.transaction(() => {
      root.flag = false
      root.y = 5
    })
    expect(batches).toHaveLength(before + 1)
    expect(a.get()).toBe(5)
    expect(b.get()).toBe(5)
  })
})

describe('2. a forged shape', () => {
  it('createContainer({ kind: "model" }) is SCHEMA_ERROR, never a TypeError', () => {
    expectCode(() => createContainer({ kind: 'model' } as any), 'SCHEMA_ERROR')
  })

  it('create of such an object inside a step is SCHEMA_ERROR, never a TypeError; the container stays usable', () => {
    const Doc = model('Doc', { title: str })
    const c: any = createContainer(Doc, { input: { title: 't' } as any })
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    expectCode(() => c.transaction(() => { c.create({ kind: 'model' } as any, {}) }), 'SCHEMA_ERROR')
    expect(batches).toHaveLength(0)
    c.transaction(() => { c.root.title = 'u' })
    expect(batches).toHaveLength(1)
    expect(c.getSnapshot().title).toBe('u')
  })
})

describe('3. a Proxy that cannot say what it is', () => {
  const throwing = (): any =>
    new Proxy({}, { getPrototypeOf: () => { throw new TypeError('no prototype for you') } })
  const revoked = (): any => {
    const r = Proxy.revocable({}, {})
    r.revoke()
    return r.proxy
  }

  it.each([
    ['getPrototypeOf throws', throwing],
    ['revoked', revoked],
  ])('shape(name, fields) with fields %s is SCHEMA_ERROR', (_label, make) => {
    expectCode(() => shape('P', make()), 'SCHEMA_ERROR')
  })

  it.each([
    ['getPrototypeOf throws', throwing],
    ['revoked', revoked],
  ])('model(name, props) with props %s is SCHEMA_ERROR', (_label, make) => {
    expectCode(() => model('P', make()), 'SCHEMA_ERROR')
  })

  it('the same refusals never leave a TypeError behind (checked by class, not only by code)', () => {
    for (const make of [throwing, revoked]) {
      for (const call of [() => shape('P', make()), () => model('P', make())]) {
        const e = thrownBy(call)
        expect(e).toBeInstanceOf(CrafterError)
        expect(e).not.toBeInstanceOf(TypeError)
      }
    }
  })
})

describe('4. a custom whose unsubscribe throws during a refused attachment', () => {
  interface State { n: number }

  class Flaky {
    /** while true, `subscribe` signals a state with no JSON text (the attachment is refused) */
    static bad = false
    n = 0
    listeners = new Set<(s: State) => void>()
    subscribes = 0
    unsubCalls = 0
    hydrate(s: State): void {
      this.n = s.n
    }
    subscribe(listener: (s: State) => void): () => void {
      this.subscribes++
      this.listeners.add(listener)
      if (Flaky.bad) {
        const s: any = { n: 1 }
        s.self = s
        listener(s)
      }
      return () => {
        this.unsubCalls++
        this.listeners.delete(listener)
        // the unsubscribe function itself fails, after having done its job
        if (Flaky.bad) throw new Error('un() failed')
      }
    }
    set(n: number): void {
      this.n = n
      for (const l of [...this.listeners]) l({ n })
    }
  }

  const Doc = model('FlakyDoc', { title: str, c: custom('Flaky', Flaky) })
  const stateOf = (n: number): any => ({ $custom: 'Flaky', state: { n } })

  beforeEach(() => {
    Flaky.bad = false
  })

  function rig(): { c: any; batches: any[]; errors: unknown[] } {
    const errors: unknown[] = []
    const c: any = createContainer(Doc, { input: { title: 't', c: stateOf(0) } as any, onError: (e: unknown) => errors.push(e) } as any)
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    return { c, batches, errors }
  }

  it('the refused attachment is INVALID_VALUE, the object keeps no listener; assigned again once it behaves, it has exactly one', () => {
    const { c, batches } = rig()
    const fresh = new Flaky()
    Flaky.bad = true
    expectCode(() => c.transaction(() => { c.root.c = fresh }), 'INVALID_VALUE')
    expect(batches).toHaveLength(0)
    expect(fresh.listeners.size).toBe(0)
    Flaky.bad = false
    c.transaction(() => { c.root.c = fresh })
    expect(fresh.listeners.size).toBe(1)
  })

  it('a signal after the second assignment is handled once: one listener call, one batch, one patch', () => {
    const { c, batches } = rig()
    const fresh = new Flaky()
    Flaky.bad = true
    expectCode(() => c.transaction(() => { c.root.c = fresh }), 'INVALID_VALUE')
    Flaky.bad = false
    c.transaction(() => { c.root.c = fresh })
    const before = batches.length
    fresh.set(5)
    expect(batches).toHaveLength(before + 1)
    const patches = batches[batches.length - 1].patches
    expect(patches).toHaveLength(1)
    expect(patches[0].value).toEqual(stateOf(5))
    expect(c.getSnapshot().c).toEqual(stateOf(5))
  })

  it('the same holds when the refusal is repeated several times before the object behaves', () => {
    const { c, batches } = rig()
    const fresh = new Flaky()
    Flaky.bad = true
    for (let i = 0; i < 3; i++) {
      expectCode(() => c.transaction(() => { c.root.c = fresh }), 'INVALID_VALUE')
      expect(fresh.listeners.size).toBe(0)
    }
    Flaky.bad = false
    c.transaction(() => { c.root.c = fresh })
    expect(fresh.listeners.size).toBe(1)
    const before = batches.length
    fresh.set(2)
    expect(batches).toHaveLength(before + 1)
  })

  it('then replacing it by another object releases it: no listener of Crafter is left on either', () => {
    const { c } = rig()
    const fresh = new Flaky()
    const other = new Flaky()
    Flaky.bad = true
    expectCode(() => c.transaction(() => { c.root.c = fresh }), 'INVALID_VALUE')
    Flaky.bad = false
    c.transaction(() => { c.root.c = fresh })
    c.transaction(() => { c.root.c = other })
    expect(fresh.listeners.size).toBe(0)
    expect(other.listeners.size).toBe(1)
  })
})

describe('5. a subscribe that signals a state with no text and returns no function', () => {
  class NoUn {
    static bad = false
    n = 0
    listeners = new Set<(s: any) => void>()
    hydrate(s: { n: number }): void {
      this.n = s.n
    }
    subscribe(listener: (s: any) => void): any {
      this.listeners.add(listener)
      if (NoUn.bad) {
        const s: any = { n: 1 }
        s.self = s
        listener(s)
      }
      // it returns no function only while it misbehaves (so that the container can be built with a good one)
      return NoUn.bad ? undefined : () => { this.listeners.delete(listener) }
    }
    set(n: number): void {
      this.n = n
      for (const l of [...this.listeners]) l({ n })
    }
  }

  const Doc = model('NoUnDoc', { title: str, c: custom('NoUn', NoUn) })
  const stateOf = (n: number): any => ({ $custom: 'NoUn', state: { n } })

  beforeEach(() => {
    NoUn.bad = false
  })

  /** A container whose field holds an object that behaves (the class is told not to misbehave while it is built). */
  function rig(): { c: any; batches: any[] } {
    const c: any = createContainer(Doc, {
      input: { title: 't', c: stateOf(0) } as any,
      alwaysEmit: true,
    } as any)
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    return { c, batches }
  }

  // The spec has no sentence for "subscribe returns no function" (section 5 only says it returns the unsubscribe
  // function). It does say that a state without JSON text signalled during subscribe is INVALID_VALUE (choice 53),
  // so this is the code that is frozen: the state fault is met first, the attachment is refused, nothing is written.
  it('assigning it is a CrafterError (INVALID_VALUE), never a TypeError; the step is refused with no write', () => {
    const { c, batches } = rig()
    const fresh = new NoUn()
    NoUn.bad = true
    const e: any = thrownBy(() => c.transaction(() => { c.root.c = fresh }))
    expect(e).toBeInstanceOf(CrafterError)
    expect(e.code).toBe('INVALID_VALUE')
    expect(batches).toHaveLength(0)
    expect(c.getSnapshot().c).toEqual(stateOf(0))
  })

  it('the container stays usable, and a later signal of the orphan changes nothing', () => {
    const { c, batches } = rig()
    const fresh = new NoUn()
    NoUn.bad = true
    thrownBy(() => c.transaction(() => { c.root.c = fresh }))
    NoUn.bad = false
    c.transaction(() => { c.root.title = 'u' })
    expect(batches).toHaveLength(1)
    // the orphan signals a valid state outside any step, then inside an unrelated step: nothing moves
    fresh.set(9)
    c.transaction(() => { c.root.title = 'v' })
    expect(batches).toHaveLength(2)
    expect(c.getSnapshot()).toEqual({ title: 'v', c: stateOf(0) })
  })
})
