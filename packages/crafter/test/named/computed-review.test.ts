/**
 * Tests added after the Opus review of `0283ffa` / `f17b3c8` (`COMPUTED-FIXES-REVIEW-OPUS.md`, "Tests missing"), with the
 * rulings of the arbiter (spec/API.md section 5: "Compared by content", "Autorun", and section 4 "Death").
 * Red on purpose (right reason, today): S1 (an observer that reads a computed twice in one run keeps the first value),
 * S2 (the content comparison runs the getters of the value, and a cyclic value overflows the stack), S3 (a channel marked
 * dead by a step that is then rolled back stays dead). Expected green already: the `bind` compaction, M3, M4.
 */
import { createContainer, custom, isAlive, list, model, num } from '../../src'

const Cells = model('RvCells', { a: num, b: num, k: num })

function rig(): { c: any; root: any } {
  const c: any = createContainer(Cells, { input: { a: 1, b: 10, k: 0 } as any })
  return { c, root: c.root }
}

const show = (fn: () => unknown): string => {
  try { return String(fn()) } catch (e: any) { return String(e.code ?? e.message) }
}

describe('a source read before and after the nested run of a computed that reads it (bind compaction)', () => {
  it('the autorun is woken once per change, by the source and by the computed, and lets go of what it stopped reading', () => {
    const { c, root } = rig()
    let useK = true
    let runs = 0
    const seen: string[] = []
    const K = c.computed(() => root.a + root.b)
    c.autorun(() => {
      runs++
      const before = root.a
      const mid = useK ? K.get() : -1
      const after = root.a
      seen.push(`${before}|${mid}|${after}`)
    })
    expect(seen).toEqual(['1|11|1'])
    c.transaction(() => { root.a = 2 })
    expect(runs).toBe(2)
    expect(seen[1]).toBe('2|12|2')
    c.transaction(() => { root.b = 20 })
    expect(runs).toBe(3)
    expect(seen[2]).toBe('2|22|2')
    c.transaction(() => { root.a = 3; root.b = 30 })
    expect(runs).toBe(4)
    expect(seen[3]).toBe('3|33|3')
    useK = false
    c.transaction(() => { root.a = 4 })
    expect(runs).toBe(5)
    expect(seen[4]).toBe('4|-1|4')
    c.transaction(() => { root.b = 31 })
    expect(runs).toBe(5)
    c.transaction(() => { root.a = 5 })
    expect(runs).toBe(6)
    expect(seen[5]).toBe('5|-1|5')
  })

  it('a computed that reads the source between two reads of the observer: the observer holds it once, a later run is exact', () => {
    const { c, root } = rig()
    const K = c.computed(() => root.a * 2)
    const log: string[] = []
    c.autorun(() => { log.push(`${root.a}/${K.get()}/${root.a}/${K.get()}`) })
    for (let i = 2; i <= 5; i++) c.transaction(() => { root.a = i })
    expect(log).toEqual(['1/2/1/2', '2/4/2/4', '3/6/3/6', '4/8/4/8', '5/10/5/10'])
  })
})

describe('S1: an observer that reads the same computed twice in one run keeps the last value', () => {
  it('a tracker whose fn commits a transaction between two reads: a later commit that gives the first value back tells', () => {
    const { c, root } = rig()
    const C = c.computed(() => root.k)
    let told = 0
    const t = c.tracker(() => { told++ })
    const out = t.track(() => {
      const first = C.get()
      c.transaction(() => { root.k = 1 })
      const second = C.get()
      return [first, second]
    })
    expect(out).toEqual([0, 1])
    told = 0
    c.transaction(() => { root.k = 0 })
    expect(told).toBe(1)
  })

  it('the second value is undefined: a later commit that gives the first value back tells', () => {
    const { c, root } = rig()
    const C = c.computed(() => (root.k === 1 ? undefined : root.k))
    let told = 0
    const t = c.tracker(() => { told++ })
    const out = t.track(() => {
      const first = C.get()
      c.transaction(() => { root.k = 1 })
      const second = C.get()
      return [first, second]
    })
    expect(out).toEqual([0, undefined])
    told = 0
    c.transaction(() => { root.k = 0 })
    expect(told).toBe(1)
  })

  it('the sources of the tracker are reset in the middle of the run (its run() is called inside fn): later invalidations are exact', () => {
    const { c, root } = rig()
    const C = c.computed(() => root.k)
    let told = 0
    const t = c.tracker(() => { told++ })
    t.track(() => { void root.a })
    t.track(() => {
      c.transaction(() => { root.a = 2 })
      C.get()
      C.get()
    })
    told = 0
    c.transaction(() => { root.a = 3 })
    expect(told).toBe(0)
    c.transaction(() => { root.k = 5 })
    expect(told).toBe(1)
  })

  it('control: a change to a third value tells as well', () => {
    const { c, root } = rig()
    const C = c.computed(() => root.k)
    let told = 0
    const t = c.tracker(() => { told++ })
    t.track(() => {
      C.get()
      c.transaction(() => { root.k = 1 })
      C.get()
    })
    told = 0
    c.transaction(() => { root.k = 7 })
    expect(told).toBe(1)
  })

  it('control: a write that changes nothing tells nothing', () => {
    const { c, root } = rig()
    const C = c.computed(() => root.k)
    let told = 0
    const t = c.tracker(() => { told++ })
    t.track(() => {
      C.get()
      c.transaction(() => { root.k = 1 })
      C.get()
    })
    told = 0
    c.transaction(() => { root.k = 1 })
    expect(told).toBe(0)
  })
})

describe('S2: the content comparison runs no user code', () => {
  it('an object with a getter is a leaf: the getter is never called by the comparison, and a fresh object is a change', () => {
    const { c, root } = rig()
    let calls = 0
    const K = c.computed(() => { void root.a; return { get v() { calls++; return 1 } } })
    let woke = 0
    c.autorun(() => { woke++; void K.get() })
    const first = K.get()
    c.transaction(() => { root.a = 2 })
    expect(calls).toBe(0)
    expect(woke).toBe(2)
    expect(K.get()).not.toBe(first)
  })

  it('a getter that opens a transaction does not make the recompute throw TRANSACTION_IN_COMPUTED', () => {
    const { c, root } = rig()
    const K = c.computed(() => { void root.a; return { get v() { c.transaction(() => {}); return 1 } } })
    const first = K.get()
    c.transaction(() => { root.a = 2 })
    expect(show(() => (K.get() === first ? 'same' : 'fresh'))).toBe('fresh')
  })

  it('what a getter would read does not become a source of the computed', () => {
    const { c, root } = rig()
    let runs = 0
    const K = c.computed(() => { runs++; void root.a; return { get v() { return root.b } } })
    K.get()
    c.transaction(() => { root.a = 2 })
    K.get()
    expect(runs).toBe(2)
    c.transaction(() => { root.b = 11 })
    K.get()
    expect(runs).toBe(2)
  })

  it('a getter inside an array element, and a setter-only accessor, are leaves too', () => {
    const { c, root } = rig()
    let calls = 0
    const inArray = c.computed(() => { void root.a; return [{ get v() { calls++; return 1 } }] })
    const setterOnly = c.computed(() => { void root.a; return { set v(_x: number) { calls++ } } })
    const a1 = inArray.get()
    const s1 = setterOnly.get()
    c.transaction(() => { root.a = 2 })
    expect(inArray.get()).not.toBe(a1)
    expect(setterOnly.get()).not.toBe(s1)
    expect(calls).toBe(0)
  })

  it('an accessor that throws is never called by the comparison: no error', () => {
    const { c, root } = rig()
    const K = c.computed(() => { void root.a; return { get v(): number { throw new Error('getter') } } })
    K.get()
    c.transaction(() => { root.a = 2 })
    expect(() => K.get()).not.toThrow()
  })

  it('control: a plain value of the same content keeps the previous object, a different one is a change', () => {
    const { c, root } = rig()
    const K = c.computed(() => { void root.a; return { n: root.a > 5 ? 1 : 0, tags: ['x'] } })
    const first = K.get()
    c.transaction(() => { root.a = 2 })
    expect(K.get()).toBe(first)
    c.transaction(() => { root.a = 9 })
    expect(K.get()).not.toBe(first)
  })

  it('a fresh cyclic object: no RangeError, a revisit counts as different, the readers are woken, get() returns the new object', () => {
    const { c, root } = rig()
    const K = c.computed(() => {
      void root.a
      const o: any = { n: 1 }
      o.self = o
      return o
    })
    let woke = 0
    c.autorun(() => { woke++; void K.get() })
    const first = K.get()
    expect(() => c.transaction(() => { root.a = 2 })).not.toThrow()
    expect(woke).toBe(2)
    const second = K.get()
    expect(second).not.toBe(first)
    expect(second.self).toBe(second)
  })

  it('a fresh cyclic array, and a cycle through two objects', () => {
    const { c, root } = rig()
    const arr = c.computed(() => { void root.a; const x: any[] = [1]; x.push(x); return x })
    const pair = c.computed(() => {
      void root.a
      const p: any = { name: 'p' }
      const q: any = { name: 'q', back: p }
      p.next = q
      return p
    })
    const a1 = arr.get()
    const p1 = pair.get()
    expect(() => c.transaction(() => { root.a = 2 })).not.toThrow()
    expect(show(() => arr.get() === a1)).toBe('false')
    expect(show(() => pair.get() === p1)).toBe('false')
  })
})

class RvProbe {
  static failNext = false
  n = 0
  listeners = new Set<(s: { n: number }) => void>()
  hydrate(s: { n: number }): void { this.n = s.n }
  subscribe(listener: (s: { n: number }) => void): () => void {
    this.listeners.add(listener)
    return () => {
      if (RvProbe.failNext) { RvProbe.failNext = false; throw new Error('boom') }
      this.listeners.delete(listener)
    }
  }
}
const RvRow = model('RvRow', { x: num, p: custom('RvProbe', RvProbe) })
const RvRows = model('RvRows', { items: list(RvRow) })

describe('S3: a channel marked dead by a step that is then rolled back is live again', () => {
  it('an onError that rethrows during the kill loop refuses the step; the row is back and its readers wake', () => {
    const c: any = createContainer(RvRows, {
      input: { items: [{ x: 1, p: { $custom: 'RvProbe', state: { n: 1 } } }] } as any,
      onError: (e: unknown) => { throw e },
    })
    const root = c.root
    const row = root.items.at(0)
    const seen: number[] = []
    c.autorun(() => { seen.push(row.x) })
    const K = c.computed(() => row.x)
    expect(K.get()).toBe(1)
    RvProbe.failNext = true
    expect(() => c.transaction(() => { root.items.shift() })).toThrow('boom')
    expect(RvProbe.failNext).toBe(false)
    expect(root.items.length).toBe(1)
    expect(root.items.at(0)).toBe(row)
    // the node itself is alive again (today `kill` has set `$live = false` before the throw and the rollback does not give it back)
    expect(isAlive(row)).toBe(true)
    c.transaction(() => { row.x = 9 })
    expect(seen).toEqual([1, 9])
    expect(K.get()).toBe(9)
  })

  it('control: the same removal that is not refused kills the row and wakes nothing more', () => {
    const c: any = createContainer(RvRows, {
      input: { items: [{ x: 1, p: { $custom: 'RvProbe', state: { n: 1 } } }] } as any,
    })
    const root = c.root
    const row = root.items.at(0)
    const seen: number[] = []
    c.autorun(() => { seen.push(row.x) })
    c.transaction(() => { root.items.shift() })
    expect(root.items.length).toBe(0)
    expect(seen.length).toBe(1)
  })
})

class RvSig {
  static subs = 0
  static failNext = false
  n = 0
  private listeners = new Set<(s: { n: number }) => void>()
  hydrate(s: { n: number }): void { this.n = s.n }
  subscribe(listener: (s: { n: number }) => void): () => void {
    RvSig.subs++
    this.listeners.add(listener)
    return () => {
      if (RvSig.failNext) { RvSig.failNext = false; throw new Error('boom') }
      this.listeners.delete(listener)
    }
  }
  set(n: number): void {
    this.n = n
    for (const l of [...this.listeners]) l({ n })
  }
}
const RvSigRow = model('RvSigRow', { x: num, g: custom('RvSig', RvSig) })
const RvSigRows = model('RvSigRows', { items: list(RvSigRow) })

describe('a refused removal (onError rethrows in the kill loop, root rollback)', () => {
  function sigRig(): { c: any; root: any; row: any } {
    RvSig.subs = 0
    RvSig.failNext = false
    const c: any = createContainer(RvSigRows, {
      input: { items: [{ x: 1, g: { $custom: 'RvSig', state: { n: 1 } } }] } as any,
      onError: (e: unknown) => { throw e },
    })
    return { c, root: c.root, row: c.root.items.at(0) }
  }

  it('the custom object is subscribed once more only: a signal updates the field and wakes the readers', () => {
    const { c, root, row } = sigRig()
    const seen: number[] = []
    c.autorun(() => { seen.push(row.g.n) })
    expect(RvSig.subs).toBe(1)
    RvSig.failNext = true
    expect(() => c.transaction(() => { root.items.shift() })).toThrow('boom')
    expect(root.items.at(0)).toBe(row)
    expect(RvSig.subs).toBe(2)
    row.g.set(7)
    expect(row.g.n).toBe(7)
    expect(seen[seen.length - 1]).toBe(7)
    const woken = seen.length
    row.g.set(8)
    expect(seen.length).toBe(woken + 1)
    expect(RvSig.subs).toBe(2)
  })

  it('the next step does not mark dead the channels of the nodes brought back', () => {
    const { c, root, row } = sigRig()
    const seen: number[] = []
    c.autorun(() => { seen.push(row.x) })
    const K = c.computed(() => row.x)
    expect(K.get()).toBe(1)
    RvSig.failNext = true
    expect(() => c.transaction(() => { root.items.shift() })).toThrow('boom')
    // an unrelated step, then a change of the row
    c.transaction(() => { root.items.push({ x: 5, g: { $custom: 'RvSig', state: { n: 0 } } } as any) })
    expect(isAlive(row)).toBe(true)
    c.transaction(() => { row.x = 9 })
    expect(seen[seen.length - 1]).toBe(9)
    expect(K.get()).toBe(9)
    c.transaction(() => { row.x = 10 })
    expect(seen[seen.length - 1]).toBe(10)
    expect(K.get()).toBe(10)
  })
})

class RvGauge {
  n = 0
  /** set by the test: called by `hydrate` before the state is taken */
  static onHydrate: (() => void) | null = null
  private listeners = new Set<(s: { n: number }) => void>()
  hydrate(s: { n: number }): void {
    RvGauge.onHydrate?.()
    this.n = s.n
  }
  subscribe(listener: (s: { n: number }) => void): () => void {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }
  set(n: number): void {
    this.n = n
    for (const l of [...this.listeners]) l({ n })
  }
}
const RvPanel = model('RvPanel', { g: custom('RvGauge', RvGauge) })

describe('M3: a hydrate that reads a computed during an abandon', () => {
  afterEach(() => { RvGauge.onHydrate = null })

  function panel(): { c: any; root: any; K: { get(): number } } {
    const c: any = createContainer(RvPanel, { input: { g: { $custom: 'RvGauge', state: { n: 1 } } } as any })
    const root = c.root
    const K = c.computed(() => root.g.n)
    return { c, root, K }
  }

  it('a refused root step: the computed read by hydrate does not keep a half-restored state', () => {
    const { c, root, K } = panel()
    expect(K.get()).toBe(1)
    RvGauge.onHydrate = () => { void K.get() }
    expect(() => c.transaction(() => { root.g.set(5); expect(K.get()).toBe(5); throw new Error('no') })).toThrow('no')
    RvGauge.onHydrate = null
    expect(root.g.n).toBe(1)
    expect(K.get()).toBe(1)
  })

  it('an abandoned nested transaction: same', () => {
    const { c, root, K } = panel()
    expect(K.get()).toBe(1)
    c.transaction(() => {
      try {
        c.transaction(() => {
          root.g.set(5)
          expect(K.get()).toBe(5)
          RvGauge.onHydrate = () => { void K.get() }
          throw new Error('no')
        })
      } catch { /* the level is abandoned */ }
      RvGauge.onHydrate = null
      expect(root.g.n).toBe(1)
      expect(K.get()).toBe(1)
    })
    expect(K.get()).toBe(1)
  })
})

describe('M4: an autorun that disposes itself inside its own run', () => {
  it('what it reads after the disposal registers nothing: later changes do not run it', () => {
    const { c, root } = rig()
    let stop = false
    let runs = 0
    const dispose: () => void = c.autorun(() => {
      runs++
      void root.a
      if (stop) dispose()
      void root.b
    })
    expect(runs).toBe(1)
    stop = true
    c.transaction(() => { root.a = 2 })
    expect(runs).toBe(2)
    c.transaction(() => { root.b = 11 })
    c.transaction(() => { root.a = 3 })
    c.transaction(() => { root.b = 12 })
    expect(runs).toBe(2)
  })
})
