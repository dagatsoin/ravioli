/**
 * Transactions and `custom` objects (spec/API.md section 4, rule T21; choice 58, tests 44 to 48).
 * An abandon gives each field back the object and the state it held at the savepoint, by `hydrate`, once the
 * transaction is entirely undone and closed. A `hydrate` that throws there goes to `onError` and dooms the root. A date
 * field gets its previous CrafterDate object back, with no `hydrate`. Public API only. Red until `transaction` exists.
 */
import { CrafterDate, createContainer, custom, date, model, refuse, str } from '../../src'
import { copyOf, expectCode, rigOf } from './fixtures'

interface State { n: number }

class Gauge {
  static all: Gauge[] = []
  /** run inside `hydrate`, before it assigns (to read the model, to write it, or to throw once) */
  static onHydrate: ((g: Gauge, s: State) => void) | null = null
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
    return () => { this.listeners.delete(listener) }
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
