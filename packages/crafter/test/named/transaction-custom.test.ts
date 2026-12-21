/**
 * Transactions and `custom` objects (spec/API.md section 4, rule T21; choice 58, tests 44 to 48).
 * An abandon gives each field back the object and the state it held at the savepoint, by `hydrate`, once the
 * transaction is entirely undone and closed. A `hydrate` that throws there goes to `onError` and dooms the root. A date
 * field gets its previous CrafterDate object back, with no `hydrate`. Public API only. Red until `transaction` exists.
 */
import { CrafterDate, createContainer, custom, date, isRefusal, list, model, refuse, str } from '../../src'
import { copyOf, expectCode, rigOf } from './fixtures'

interface State { n: number }

class Gauge {
  static all: Gauge[] = []
  /** run inside `hydrate`, before it assigns (to read the model, to write it, or to throw once) */
  static onHydrate: ((g: Gauge, s: State) => void) | null = null
  /** run when an object is released (its unsubscribe function is called) */
  static onUnsubscribe: (() => void) | null = null
  n = 0
  listeners = new Set<(s: State) => void>()
  hydrateCalls: State[] = []
  constructor() {
    Gauge.all.push(this)
  }
  hydrate(s: State): void {
    this.hydrateCalls.push(s)
    if (Gauge.onHydrate !== null) Gauge.onHydrate(this, s)
    this.n = s.n
  }
  subscribe(listener: (s: State) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
      if (Gauge.onUnsubscribe !== null) Gauge.onUnsubscribe()
    }
  }
  set(n: number): void {
    this.n = n
    for (const l of [...this.listeners]) l({ n })
  }
}

const Panel = model('Panel', { title: str, a: custom('Gauge', Gauge) })
const stateOf = (n: number): any => ({ $custom: 'Gauge', state: { n } })

function panelRig(onError?: (e: unknown) => void): { c: any; root: any; batches: any[] } {
  const c: any = createContainer(Panel, { input: { title: 't0', a: stateOf(1) } as any, inverse: true, ...(onError ? { onError } : {}) })
  const batches: any[] = []
  c.subscribe((b: any) => batches.push(b))
  return { c, root: c.root, batches }
}

beforeEach(() => {
  Gauge.all = []
  Gauge.onHydrate = null
  Gauge.onUnsubscribe = null
})

describe('custom objects and abandoned transactions', () => {
  // 44
  it('44. a signal received in an abandoned transaction: the object is given its previous state by hydrate, after the transaction is undone', () => {
    const { c, root, batches } = panelRig()
    const g: Gauge = root.a
    const created = g.hydrateCalls.length // the creation of the container hydrates the object once
    const titleAtHydrate: string[] = []
    Gauge.onHydrate = () => { titleAtHydrate.push(root.title) }
    c.transaction(() => {
      c.transaction(() => {
        root.title = 'z'
        g.set(5)
        return refuse('no')
      })
      expect(g.n).toBe(1)
      root.title = 'final'
    })
    expect(g.hydrateCalls.slice(created)).toEqual([{ n: 1 }]) // once by the abandon, with the state of the savepoint
    expect(titleAtHydrate).toEqual(['t0']) // the other field the transaction wrote already read its value of before
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/title', value: 'final' }]) // no patch for the field
    expect(root.a).toBe(g)
  })

  // 45
  it('45. an object replaced in an abandoned transaction: the previous one is back and signals again, the new one is released', () => {
    const { c, root, batches } = panelRig()
    const prev: Gauge = root.a
    const fresh = new Gauge()
    c.transaction(() => {
      c.transaction(() => { root.a = fresh; return refuse('no') })
      expect(root.a).toBe(prev)
      root.title = 'x'
    })
    expect(prev.listeners.size).toBe(1) // subscribed again
    expect(fresh.listeners.size).toBe(0) // released
    batches.length = 0
    c.transaction(() => { prev.set(9) }) // a signal of the previous object afterwards is a write
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/a', value: stateOf(9) }])
    expect(() => c.transaction(() => { root.a = fresh })).not.toThrow() // no CUSTOM_ALREADY_ATTACHED
    expect(root.a).toBe(fresh)
    expect(fresh.listeners.size).toBe(1)
  })

  // 46
  it('46. hydrate throwing during an abandon goes to onError and dooms the root', () => {
    const errors: unknown[] = []
    const { c, root, batches } = panelRig(e => errors.push(e))
    const g: Gauge = root.a
    const before = copyOf(c.getHydration())
    const fault = new Error('hydrate fault')
    let failures = 1
    Gauge.onHydrate = () => { if (failures-- > 0) throw fault }
    expectCode(() => c.transaction(() => {
      root.title = 'x'
      c.transaction(() => { g.set(5); return refuse('no') })
    }), 'TRANSACTION_DOOMED')
    expect(errors).toEqual([fault]) // once
    expect(copyOf(c.getHydration())).toEqual(before) // the state of before the root
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
  })

  // 47
  it('47. what hydrate writes during an abandon is a write of the enclosing transaction', () => {
    const { c, root, batches } = panelRig()
    const g: Gauge = root.a
    Gauge.onHydrate = () => { root.title = 'from hydrate' }
    c.transaction(() => {
      c.transaction(() => { g.set(5); return refuse('no') })
      expect(root.title).toBe('from hydrate')
    })
    expect(root.title).toBe('from hydrate')
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/title', value: 'from hydrate' }])
  })
})

describe('T20, T21: a custom object of an instance born in an abandoned level', () => {
  const Shelf = model('Shelf', { panels: list(Panel) })

  function shelfRig(): { c: any; root: any } {
    const c: any = createContainer(Shelf, { input: { panels: [] } as any, inverse: true })
    return { c, root: c.root }
  }

  /** after the root commits: O is released (it reaches nothing), and may be attached again to a live field */
  function expectReleased(c: any, root: any, o: Gauge, batches: any[]): void {
    expect(o.listeners.size).toBe(0)
    batches.length = 0
    o.set(7) // a later signal reaches nothing
    expect(batches).toHaveLength(0)
    expect(root.panels).toHaveLength(0)
    c.transaction(() => { root.panels.push(c.create(Panel, { title: 'live', a: stateOf(0) })) })
    expect(() => c.transaction(() => { root.panels.at(0).a = o })).not.toThrow() // no CUSTOM_ALREADY_ATTACHED
    expect(root.panels.at(0).a).toBe(o)
    expect(o.listeners.size).toBe(1)
  }

  // T20, T21 (B1 of the review): born, signalled, then refused by return
  it('T21. born in a level, signalled there, the level returns refuse(): after the root commits, O is released and can be attached again', () => {
    const { c, root } = shelfRig()
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    let o!: Gauge
    c.transaction(() => {
      c.transaction(() => {
        const born = c.create(Panel, { title: 'born', a: stateOf(1) })
        root.panels.push(born)
        o = born.a
        o.set(3)
        return refuse('no')
      })
      expect(root.panels).toHaveLength(0) // the level is undone: nothing born is left
    })
    expectReleased(c, root, o, batches)
  })

  // T20, T21: born, signalled, then undone by an exception caught by the enclosing transaction
  it('T20. born in a level, signalled there, the level throws and the enclosing transaction catches it: O is released and can be attached again', () => {
    const { c, root } = shelfRig()
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    let o!: Gauge
    const boom = new Error('boom')
    c.transaction(() => {
      try {
        c.transaction(() => {
          const born = c.create(Panel, { title: 'born', a: stateOf(1) })
          root.panels.push(born)
          o = born.a
          o.set(3)
          throw boom
        })
      } catch (e) {
        expect(e).toBe(boom)
      }
    })
    expectReleased(c, root, o, batches)
  })
})

describe('guards of the review: hydrate and unsubscribe during an abandon, depth', () => {
  // 2 of section 5
  it('hydrate throwing during an abandon at depth 2, with kept levels between: onError once, TRANSACTION_DOOMED, the state of before the root', () => {
    const errors: unknown[] = []
    const { c, root, batches } = panelRig(e => errors.push(e))
    const g: Gauge = root.a
    const before = copyOf(c.getHydration())
    const fault = new Error('hydrate fault')
    let failures = 1
    Gauge.onHydrate = () => { if (failures-- > 0) throw fault }
    expectCode(() => c.transaction(() => {
      root.title = 'x'
      c.transaction(() => {
        c.transaction(() => { root.title = 'kept low' }) // kept, between the root and the abandoned level
        c.transaction(() => {
          c.transaction(() => { g.set(5) }) // kept, inside the abandoned level
          g.set(6)
          return refuse('no')
        })
        root.title = 'kept mid'
      })
    }), 'TRANSACTION_DOOMED')
    expect(errors).toEqual([fault])
    expect(copyOf(c.getHydration())).toEqual(before)
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
  })

  // 3 of section 5
  it('a transaction opened from hydrate during an abandon is a nested transaction of the enclosing level: kept, its writes are in the batch; refused, it is undone alone', () => {
    for (const kept of [true, false]) {
      const { c, root, batches } = panelRig()
      const g: Gauge = root.a
      let seen: any
      Gauge.onHydrate = () => {
        seen = c.transaction(() => { root.title = 'from hydrate'; return kept ? undefined : refuse('no') })
      }
      c.transaction(() => {
        root.title = 'outer'
        c.transaction(() => { g.set(5); return refuse('abandoned') })
        expect(root.title).toBe(kept ? 'from hydrate' : 'outer')
      })
      expect(isRefusal(seen)).toBe(!kept)
      expect(root.title).toBe(kept ? 'from hydrate' : 'outer')
      expect(batches).toHaveLength(1)
      expect(batches[0].patches).toEqual([{ op: 'replace', path: '/title', value: kept ? 'from hydrate' : 'outer' }])
    }
  })

  it('a transaction opened from the unsubscribe of a released object during an abandon is a nested transaction of the enclosing level: kept, in the batch; refused, undone alone', () => {
    const Shelf = model('Shelf', { title: str, panels: list(Panel) })
    for (const kept of [true, false]) {
      const c: any = createContainer(Shelf, { input: { title: 't', panels: [] } as any, inverse: true })
      const root = c.root
      const batches: any[] = []
      c.subscribe((b: any) => batches.push(b))
      let seen: any
      Gauge.onUnsubscribe = () => {
        Gauge.onUnsubscribe = null
        seen = c.transaction(() => { root.title = 'from unsubscribe'; return kept ? undefined : refuse('no') })
      }
      c.transaction(() => {
        root.title = 'outer'
        c.transaction(() => { root.panels.push(c.create(Panel, { title: 'born', a: stateOf(1) })); return refuse('abandoned') })
        expect(root.title).toBe(kept ? 'from unsubscribe' : 'outer')
      })
      expect(isRefusal(seen)).toBe(!kept)
      expect(root.title).toBe(kept ? 'from unsubscribe' : 'outer')
      expect(root.panels).toHaveLength(0)
      expect(batches).toHaveLength(1)
      expect(batches[0].patches).toEqual([{ op: 'replace', path: '/title', value: kept ? 'from unsubscribe' : 'outer' }])
    }
  })

  // B1 variants
  it('B1. born in a kept inner level, signalled there, the outer level refused: O is released', () => {
    const Shelf = model('Shelf', { panels: list(Panel) })
    const c: any = createContainer(Shelf, { input: { panels: [] } as any, inverse: true })
    let o!: Gauge
    c.transaction(() => {
      c.transaction(() => {
        c.transaction(() => {
          const born = c.create(Panel, { title: 'born', a: stateOf(1) })
          c.root.panels.push(born)
          o = born.a
          o.set(3)
        }) // kept
        return refuse('outer')
      })
    })
    expect(o.listeners.size).toBe(0)
    c.transaction(() => { c.root.panels.push(c.create(Panel, { title: 'live', a: stateOf(0) })) })
    expect(() => c.transaction(() => { c.root.panels.at(0).a = o })).not.toThrow()
    expect(o.listeners.size).toBe(1)
  })

  it('B1. born in a level, attached to the tree before the signal, then refused: O is released and signals nothing', () => {
    const Shelf = model('Shelf', { panels: list(Panel) })
    const c: any = createContainer(Shelf, { input: { panels: [] } as any, inverse: true })
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    let o!: Gauge
    c.transaction(() => {
      c.transaction(() => {
        const born = c.create(Panel, { title: 'born', a: stateOf(1) })
        o = born.a
        c.root.panels.push(born) // attached first
        o.set(2) // the signal comes after
        o.set(3)
        return refuse('no')
      })
    })
    expect(o.listeners.size).toBe(0)
    o.set(9)
    expect(batches).toHaveLength(0)
  })
})

describe('T20, T21, choice 53: a live field gives O to a node born in the abandoned level', () => {
  const Shelf = model('Shelf', { panels: list(Panel) })

  function liveRig(errors: unknown[]): { c: any; root: any; l: any; o: Gauge; x: Gauge; batches: any[] } {
    const c: any = createContainer(Shelf, { input: { panels: [] } as any, inverse: true, onError: (e: unknown) => { errors.push(e) } })
    const root = c.root
    c.transaction(() => { root.panels.push(c.create(Panel, { title: 'live', a: stateOf(1) })) })
    const l = root.panels.at(0)
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    return { c, root, l, o: l.a, x: new Gauge(), batches }
  }

  /** after the root commits: L.a holds O again, O is subscribed to L, X is released, nothing reached onError */
  function expectBack(c: any, root: any, l: any, o: Gauge, x: Gauge, batches: any[], errors: unknown[]): void {
    expect(errors).toEqual([]) // no CUSTOM_ALREADY_ATTACHED
    expect(l.a).toBe(o)
    expect(o.listeners.size).toBe(1)
    expect(x.listeners.size).toBe(0)
    expect(root.panels).toHaveLength(1)
    batches.length = 0
    c.transaction(() => { o.set(9) }) // a later signal of O is a write of L.a
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toHaveLength(1)
    expect(batches[0].patches[0]).toMatchObject({ op: 'replace', value: stateOf(9) })
    expect(batches[0].patches[0].path).toMatch(/^\/panels\/.+\/a$/)
    expect(l.a.n).toBe(9)
    expect(errors).toEqual([])
  }

  it('T21 / 53. nested: L.a = X, then a node born with a: O, the level returns refuse(): after the root commits, L.a holds O, subscribed', () => {
    const errors: unknown[] = []
    const { c, root, l, o, x, batches } = liveRig(errors)
    c.transaction(() => {
      c.transaction(() => {
        l.a = x
        const d = c.create(Panel, { title: 'd', a: stateOf(2) })
        root.panels.push(d)
        d.a = o // the node born in the level takes O, which L.a held
        o.set(3) // O signals while D holds it
        return refuse('no')
      })
      expect(l.a).toBe(o)
      root.title = 'kept'
    })
    expectBack(c, root, l, o, x, batches, errors)
  })

  it('T21 / 53. root: L.a = X, then a node born with a: O, the root transaction returns refuse() (rollback): L.a holds O, subscribed', () => {
    const errors: unknown[] = []
    const { c, root, l, o, x, batches } = liveRig(errors)
    try {
      c.transaction(() => {
        l.a = x
        const d = c.create(Panel, { title: 'd', a: stateOf(2) })
        root.panels.push(d)
        d.a = o // the node born in the level takes O, which L.a held
        return refuse('no')
      })
    } catch (e) {
      // a refused root may report by throwing; the state after it is what counts
    }
    expectBack(c, root, l, o, x, batches, errors)
  })
})

describe('dates and abandoned transactions', () => {
  const T0 = 1766102400000
  const T1 = T0 + 1000
  const Ev = model('Ev', { name: str, due: date })

  // 48
  it('48. a date written in an abandoned transaction: the field holds its previous CrafterDate object, and no hydrate is called', () => {
    const { c, root, batches } = rigOf(Ev, { name: 'e', due: new Date(T0) } as any, { inverse: true })
    const prev: CrafterDate = root.due
    const spy = jest.spyOn(CrafterDate.prototype, 'hydrate') // a held date is frozen: spy on the class
    c.transaction(() => {
      c.transaction(() => { root.due = new Date(T1); return refuse('no') })
      expect(root.due).toBe(prev)
      expect(root.due.getTime()).toBe(T0)
    })
    expect(root.due).toBe(prev)
    expect(spy.mock.instances).not.toContain(prev) // hydrate was never called on the held date
    spy.mockRestore()
    expect(batches).toHaveLength(0)
  })
})
