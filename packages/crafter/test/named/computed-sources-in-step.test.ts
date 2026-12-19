/**
 * A computed that is read inside a step and changes its sources there (spec/API.md section 5, "Computed" and the
 * wake-up rule at commit: a reader of a computed is woken if the value of the computed changed, net, over the step).
 *
 * The defect these tests prove (found by the arbitration of the atomic zones, section 9.1, on the unmodified core):
 *   state: `gold = 90`, `price = 60`; `worth = computed(() => root.gold >= 50 ? root.price : 0)` (so 60);
 *   an autorun reads `worth.get()` and records it (so it saw 60 and is registered on `worth`, which is registered
 *   on `gold` and `price` while the autorun lives).
 *   One step, in this order:
 *     1. `gold = 40`
 *     2. `worth.get()`        -> 0. The computed runs again, no longer reads `price`, and so is unregistered from it.
 *     3. `gold = 90`          -> `gold` is back to its old value, net unchanged
 *     4. `price = 70`         -> `price` changes; nobody is registered on it any more
 *   Expected by the contract: at the commit `worth` would now be 70, not 60, so the autorun, a reader of `worth`
 *   whose value changed over the step, must be woken and must see 70. Today the commit finds `price` changed, finds
 *   nobody on it, and `gold` unchanged: the autorun is not woken, it still shows 60 while `worth.get()` gives 70.
 *
 * Every test below compares the autorun with what a fresh read gives, after the commit. The tests named "(defect)"
 * are the ones that fail on that core; the others are controls that must pass on every core (a source that still
 * reaches the autorun through a registered channel, a net-zero change, a branch read again after the change).
 */
import { createContainer, list, model, num } from '../../src'

const Shop = model('Shop', { gold: num, price: num, fallback: num, other: num, k: num, x: num, y: num, z: num })

function shop(): { c: any; root: any } {
  const c: any = createContainer(Shop, {
    input: { gold: 90, price: 60, fallback: 5, other: 0, k: 0, x: 10, y: 20, z: 30 } as any,
  })
  return { c, root: c.root }
}

/** `worth` of the scenario, with an autorun that records what it sees and how many times it ran. */
function worthRig(): { c: any; root: any; worth: { get(): number }; seen: number[]; runs: () => number } {
  const { c, root } = shop()
  const worth = c.computed(() => (root.gold >= 50 ? root.price : 0))
  const seen: number[] = []
  c.autorun(() => { seen.push(worth.get()) })
  return { c, root, worth, seen, runs: () => seen.length }
}

describe('computed sources in a step: the minimal scenario', () => {
  it('(defect) read after the sources changed, then the old source changes: the autorun is woken and sees the new value', () => {
    const { c, root, worth, seen } = worthRig()
    expect(seen).toEqual([60])
    c.step(() => {
      root.gold = 40
      expect(worth.get()).toBe(0)
      root.gold = 90
      root.price = 70
    })
    expect(worth.get()).toBe(70)
    expect(seen).toEqual([60, 70])
  })

  it('(defect) the autorun never stays behind: it shows what a fresh read gives', () => {
    const { c, root, worth, seen } = worthRig()
    c.step(() => { root.gold = 40; worth.get(); root.gold = 90; root.price = 70 })
    expect(seen[seen.length - 1]).toBe(worth.get())
  })

  it('(defect) the old source changes before the computed is read at the end of its detour', () => {
    const { c, root, worth, seen } = worthRig()
    c.step(() => {
      root.gold = 40
      root.price = 70
      expect(worth.get()).toBe(0) // gold is 40: price is not read
      root.gold = 90
    })
    expect(worth.get()).toBe(70)
    expect(seen).toEqual([60, 70])
  })
})

describe('computed sources in a step: before or after the change of sources (controls)', () => {
  it('read once at the start of the step, with the same sources still in place', () => {
    const { c, root, worth, seen } = worthRig()
    c.step(() => {
      expect(worth.get()).toBe(60)
      root.gold = 40
      root.gold = 90
      root.price = 70
    })
    expect(seen).toEqual([60, 70])
  })

  it('read after the writes, with the branch back on price: the autorun is woken', () => {
    const { c, root, worth, seen } = worthRig()
    c.step(() => {
      root.gold = 40
      root.gold = 90
      root.price = 70
      expect(worth.get()).toBe(70)
    })
    expect(seen).toEqual([60, 70])
  })

  it('read once on the detour and once again after the way back: price is a source again', () => {
    const { c, root, worth, seen } = worthRig()
    c.step(() => {
      root.gold = 40
      expect(worth.get()).toBe(0)
      root.gold = 90
      expect(worth.get()).toBe(60)
      root.price = 70
    })
    expect(seen).toEqual([60, 70])
  })

  it('the detour stays: gold is net changed, which wakes the autorun whatever happened to price', () => {
    const { c, root, worth, seen } = worthRig()
    c.step(() => {
      root.gold = 40
      expect(worth.get()).toBe(0)
      root.price = 70
    })
    expect(seen).toEqual([60, 0])
    expect(worth.get()).toBe(0)
  })

  it('no read in the step at all: the plain wake-up rule', () => {
    const { c, root, worth, seen } = worthRig()
    c.step(() => { root.gold = 40; root.gold = 90; root.price = 70 })
    expect(seen).toEqual([60, 70])
    expect(worth.get()).toBe(70)
  })
})

describe('computed sources in a step: several changes of sources in one step', () => {
  /** pick: k selects x, y or z (initial: k = 0, so x = 10). */
  function pickRig(): { c: any; root: any; pick: { get(): number }; seen: number[] } {
    const { c, root } = shop()
    const pick = c.computed(() => (root.k === 0 ? root.x : root.k === 1 ? root.y : root.z))
    const seen: number[] = []
    c.autorun(() => { seen.push(pick.get()) })
    return { c, root, pick, seen }
  }

  it('(defect) two detours, then back on x, then x changes: the autorun sees the new x', () => {
    const { c, root, pick, seen } = pickRig()
    expect(seen).toEqual([10])
    c.step(() => {
      root.k = 1
      expect(pick.get()).toBe(20)
      root.k = 2
      expect(pick.get()).toBe(30)
      root.k = 0
      root.x = 11
    })
    expect(pick.get()).toBe(11)
    expect(seen).toEqual([10, 11])
  })

  it('(defect) the old sources change between the detours', () => {
    const { c, root, pick, seen } = pickRig()
    c.step(() => {
      root.k = 1
      expect(pick.get()).toBe(20)
      root.x = 11 // x is no longer a source
      root.k = 2
      expect(pick.get()).toBe(30)
      root.y = 21 // neither is y
      root.k = 0
    })
    expect(pick.get()).toBe(11)
    expect(seen).toEqual([10, 11])
  })

  it('the way back is read: x is a source again, the autorun is woken (control)', () => {
    const { c, root, pick, seen } = pickRig()
    c.step(() => {
      root.k = 1
      pick.get()
      root.k = 2
      pick.get()
      root.k = 0
      expect(pick.get()).toBe(10)
      root.x = 11
    })
    expect(seen).toEqual([10, 11])
  })

  it('a detour that ends on another branch: k is net changed, which wakes the autorun (control)', () => {
    const { c, root, pick, seen } = pickRig()
    c.step(() => {
      root.k = 1
      pick.get()
      root.x = 11
      root.k = 2
    })
    expect(pick.get()).toBe(30)
    expect(seen).toEqual([10, 30])
  })
})

describe('computed sources in a step: the old and the new source', () => {
  it('both change: the autorun is woken once and sees the final value', () => {
    const { c, root } = shop()
    const alt = c.computed(() => (root.gold >= 50 ? root.price : root.fallback))
    const seen: number[] = []
    c.autorun(() => { seen.push(alt.get()) })
    c.step(() => {
      root.gold = 40
      expect(alt.get()).toBe(5)
      root.price = 70 // the old source
      root.fallback = 7 // the new source
      root.gold = 90
    })
    expect(alt.get()).toBe(70)
    expect(seen).toEqual([60, 70])
  })

  it('both change and the net value of the computed is the old one: nobody is woken', () => {
    const { c, root } = shop()
    const alt = c.computed(() => (root.gold >= 50 ? root.price : root.fallback))
    const seen: number[] = []
    c.autorun(() => { seen.push(alt.get()) })
    c.step(() => {
      root.gold = 40
      alt.get()
      root.fallback = 7
      root.gold = 90
    })
    expect(alt.get()).toBe(60)
    expect(seen).toEqual([60])
  })

  it('only the new source changes: it is registered, the autorun is woken by the net value (control)', () => {
    const { c, root } = shop()
    const alt = c.computed(() => (root.gold >= 50 ? root.price : root.fallback))
    const seen: number[] = []
    c.autorun(() => { seen.push(alt.get()) })
    c.step(() => {
      root.gold = 40
      alt.get()
      root.fallback = 7
    })
    expect(seen).toEqual([60, 7])
  })
})

describe('computed sources in a step: a source that changes and comes back (net nothing)', () => {
  it('the old source changes and comes back after the detour: no wake-up', () => {
    const { c, root, worth, seen } = worthRig()
    c.step(() => {
      root.gold = 40
      worth.get()
      root.price = 70
      root.price = 60
      root.gold = 90
    })
    expect(worth.get()).toBe(60)
    expect(seen).toEqual([60])
  })

  it('the way and back, with no write to the old source: no wake-up', () => {
    const { c, root, worth, seen } = worthRig()
    c.step(() => { root.gold = 40; worth.get(); root.gold = 90 })
    expect(worth.get()).toBe(60)
    expect(seen).toEqual([60])
  })

  it('(defect) a change that comes back, then a real change in a later step: woken exactly once, in the later step (the computed kept the sources of its detour after the commit)', () => {
    const { c, root, worth, seen } = worthRig()
    c.step(() => { root.gold = 40; worth.get(); root.price = 70; root.price = 60; root.gold = 90 })
    expect(seen).toEqual([60])
    c.step(() => { root.price = 80 })
    expect(seen).toEqual([60, 80])
  })
})

describe('computed sources in a step: a computed of a computed', () => {
  function chainRig(): { c: any; root: any; inner: { get(): number }; outer: { get(): number }; seen: number[] } {
    const { c, root } = shop()
    const inner = c.computed(() => (root.gold >= 50 ? root.price : 0))
    const outer = c.computed(() => inner.get() + 1)
    const seen: number[] = []
    c.autorun(() => { seen.push(outer.get()) })
    return { c, root, inner, outer, seen }
  }

  it('(defect) the outer is read on the detour: the autorun on the outer is woken when the old source changes', () => {
    const { c, root, outer, seen } = chainRig()
    expect(seen).toEqual([61])
    c.step(() => {
      root.gold = 40
      expect(outer.get()).toBe(1)
      root.gold = 90
      root.price = 70
    })
    expect(outer.get()).toBe(71)
    expect(seen).toEqual([61, 71])
  })

  it('(defect) only the inner is read on the detour', () => {
    const { c, root, inner, outer, seen } = chainRig()
    c.step(() => {
      root.gold = 40
      expect(inner.get()).toBe(0)
      root.gold = 90
      root.price = 70
    })
    expect(outer.get()).toBe(71)
    expect(seen).toEqual([61, 71])
  })

  it('the outer is read after the way back: woken (control)', () => {
    const { c, root, outer, seen } = chainRig()
    c.step(() => {
      root.gold = 40
      outer.get()
      root.gold = 90
      expect(outer.get()).toBe(61)
      root.price = 70
    })
    expect(seen).toEqual([61, 71])
  })

  it('an outer whose value does not change although the inner does: nobody is woken', () => {
    const { c, root } = shop()
    const inner = c.computed(() => (root.gold >= 50 ? root.price : 0))
    const outer = c.computed(() => inner.get() > 10)
    const seen: boolean[] = []
    c.autorun(() => { seen.push(outer.get()) })
    c.step(() => {
      root.gold = 40
      outer.get()
      root.gold = 90
      root.price = 70
    })
    expect(seen).toEqual([true])
  })
})

describe('computed sources in a step: an autorun that reads the computed and a direct source', () => {
  it('(defect) the direct source is unchanged: the autorun is woken by the computed alone', () => {
    const { c, root } = shop()
    const worth = c.computed(() => (root.gold >= 50 ? root.price : 0))
    const seen: string[] = []
    c.autorun(() => { seen.push(`${worth.get()}|${root.other}`) })
    c.step(() => { root.gold = 40; worth.get(); root.gold = 90; root.price = 70 })
    expect(seen).toEqual(['60|0', '70|0'])
  })

  it('the direct source changes too: the autorun is woken and sees the fresh computed (control)', () => {
    const { c, root } = shop()
    const worth = c.computed(() => (root.gold >= 50 ? root.price : 0))
    const seen: string[] = []
    c.autorun(() => { seen.push(`${worth.get()}|${root.other}`) })
    c.step(() => { root.gold = 40; worth.get(); root.gold = 90; root.price = 70; root.other = 1 })
    expect(seen).toEqual(['60|0', '70|1'])
  })

  it('the autorun reads the old source directly as well: it is registered on it, so it is woken (control)', () => {
    const { c, root } = shop()
    const worth = c.computed(() => (root.gold >= 50 ? root.price : 0))
    const seen: string[] = []
    c.autorun(() => { seen.push(`${worth.get()}|${root.price}`) })
    c.step(() => { root.gold = 40; worth.get(); root.gold = 90; root.price = 70 })
    expect(seen).toEqual(['60|60', '70|70'])
  })

  it('two autoruns on the same computed: both are woken (defect for both)', () => {
    const { c, root } = shop()
    const worth = c.computed(() => (root.gold >= 50 ? root.price : 0))
    const one: number[] = []
    const two: number[] = []
    c.autorun(() => { one.push(worth.get()) })
    c.autorun(() => { two.push(worth.get() * 2) })
    c.step(() => { root.gold = 40; worth.get(); root.gold = 90; root.price = 70 })
    expect(one).toEqual([60, 70])
    expect(two).toEqual([120, 140])
  })
})

describe('computed sources in a step: the sources change in a nested step', () => {
  it('(defect) the computed is read in a nested step, the old source changes in the outer step', () => {
    const { c, root, worth, seen } = worthRig()
    c.step(() => {
      root.gold = 40
      c.step(() => { expect(worth.get()).toBe(0) })
      root.gold = 90
      root.price = 70
    })
    expect(worth.get()).toBe(70)
    expect(seen).toEqual([60, 70])
  })

  it('(defect) the whole detour is inside a nested step, the old source changes in the outer step', () => {
    const { c, root, worth, seen } = worthRig()
    c.step(() => {
      c.step(() => {
        root.gold = 40
        expect(worth.get()).toBe(0)
        root.gold = 90
      })
      root.price = 70
    })
    expect(worth.get()).toBe(70)
    expect(seen).toEqual([60, 70])
  })

  it('(defect) the old source changes in a nested step after the detour', () => {
    const { c, root, worth, seen } = worthRig()
    c.step(() => {
      root.gold = 40
      expect(worth.get()).toBe(0)
      c.step(() => {
        root.gold = 90
        root.price = 70
      })
    })
    expect(worth.get()).toBe(70)
    expect(seen).toEqual([60, 70])
  })

  it('the nested step reads the computed after the way back: woken (control)', () => {
    const { c, root, worth, seen } = worthRig()
    c.step(() => {
      root.gold = 40
      worth.get()
      root.gold = 90
      c.step(() => { expect(worth.get()).toBe(60); root.price = 70 })
    })
    expect(seen).toEqual([60, 70])
  })

  it('a refused step takes its writes with it: no wake-up, the cache of before comes back (control)', () => {
    const { c, root, worth, seen } = worthRig()
    expect(() => c.step(() => {
      root.gold = 40
      worth.get()
      root.gold = 90
      root.price = 70
      throw new Error('refused')
    })).toThrow('refused')
    expect(worth.get()).toBe(60)
    expect(seen).toEqual([60])
  })
})

describe('computed sources in a step: random walk against a full recomputation (fixed seeds)', () => {
  type State = Record<string, number>
  const FIELDS = ['a', 'b', 'c', 'd', 'e', 'f']
  // two computeds, the second reads the first; each changes its sources with the values
  const P = (s: State): number => (s.a % 2 === 0 ? s.b : s.c)
  const Q = (s: State, p: number): number => (p > 3 ? s.d : s.e)
  /** The value read by each of the five autorun, from the plain state: the oracle. */
  const oracle = (s: State): string[] => {
    const p = P(s)
    const q = Q(s, p)
    return [`${p}`, `${q}`, `${q}|${s.f}`, `${s.a}|${p}`, `${s.e}`]
  }

  const Cells = model('Cells', { a: num, b: num, c: num, d: num, e: num, f: num })

  /** A small deterministic generator (mulberry32). */
  function rng(seed: number): () => number {
    let t = seed >>> 0
    return () => {
      t = (t + 0x6d2b79f5) >>> 0
      let r = Math.imul(t ^ (t >>> 15), 1 | t)
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296
    }
  }

  function walk(seed: number): void {
    const rnd = rng(seed)
    const int = (n: number): number => Math.floor(rnd() * n)
    const c: any = createContainer(Cells, { input: { a: 0, b: 0, c: 0, d: 0, e: 0, f: 0 } as any })
    const root = c.root
    const ref: State = { a: 0, b: 0, c: 0, d: 0, e: 0, f: 0 }
    const p = c.computed(() => P(root))
    const q = c.computed(() => Q(root, p.get()))
    const last: string[] = ['', '', '', '', '']
    const runs = [0, 0, 0, 0, 0]
    const record = (i: number, v: string): void => { last[i] = v; runs[i]++ }
    c.autorun(() => record(0, `${p.get()}`))
    c.autorun(() => record(1, `${q.get()}`))
    c.autorun(() => record(2, `${q.get()}|${root.f}`))
    c.autorun(() => record(3, `${root.a}|${p.get()}`))
    c.autorun(() => record(4, `${root.e}`))
    expect({ seed, last: [...last] }).toEqual({ seed, last: oracle(ref) })

    const op = (depth: number): void => {
      const r = rnd()
      if (r < 0.55) {
        const f = FIELDS[int(FIELDS.length)]
        const v = int(6)
        root[f] = v
        ref[f] = v
      } else if (r < 0.7) {
        expect(p.get()).toBe(P(ref))
      } else if (r < 0.85) {
        expect(q.get()).toBe(Q(ref, P(ref)))
      } else if (depth === 0) {
        c.step(() => { for (let i = 1 + int(3); i > 0; i--) op(1) })
      }
    }

    for (let n = 0; n < 300; n++) {
      const before = oracle(ref)
      const runsBefore = [...runs]
      c.step(() => { for (let i = 1 + int(6); i > 0; i--) op(0) })
      const after = oracle(ref)
      // every autorun whose read value differs after the commit was woken, exactly once, and shows the fresh value;
      // one whose value is the same was not woken
      expect({
        seed,
        n,
        last: [...last],
        woken: runs.map((r, i) => r - runsBefore[i]),
      }).toEqual({
        seed,
        n,
        last: after,
        woken: after.map((v, i) => (v !== before[i] ? 1 : 0)),
      })
    }
  }

  it.each([1, 2, 3, 4, 5, 6, 7, 8])('(defect) seed %i: after each commit every autorun that reads a different value was woken', (seed) => {
    walk(seed)
  })
})

/**
 * Decision W2: the wake-up does not depend on the reads made inside the step. A computed whose sources were released
 * (the node it reads from was removed in the step) is skipped at the wake-up: nobody is woken and nothing is thrown,
 * whether or not the step read the computed before the node was removed. The tests named "(defect)" read the computed
 * inside the step; they are red on a core where that read changes the outcome (autorun woken, DEAD_INSTANCE rethrown).
 */
describe('computed sources in a step: a computed over a node removed in the step (W2)', () => {
  const Item = model('W2Item', { x: num })
  const Holder = model('W2Holder', { items: list(Item), pick: num, other: num })

  type Rig = {
    c: any
    root: any
    a: any
    b: any
    seen: string[]
    errors: unknown[]
  }

  function w2Rig(withOnError = false): Rig {
    const errors: unknown[] = []
    const c: any = createContainer(Holder, {
      input: { items: [{ x: 1 }, { x: 2 }], pick: 0, other: 0 } as any,
      ...(withOnError ? { onError: (e: unknown) => { errors.push(e) } } : {}),
    })
    const root = c.root
    return { c, root, a: root.items.at(0), b: root.items.at(1), seen: [], errors }
  }

  const show = (fn: () => unknown): string => {
    try { return String(fn()) } catch (e: any) { return String(e.code) }
  }

  /** The step of the scenario: write to the node, read `reads` times, remove the node. Returns what the step returns. */
  function runStep(r: Rig, read: () => unknown, reads: number): string {
    return r.c.step(() => {
      r.a.x = 2
      for (let i = 0; i < reads; i++) read()
      r.root.items.shift()
      return 'value of the step'
    })
  }

  for (const reads of [0, 1, 3]) {
    const tag = reads === 0 ? '' : '(defect) '
    const how = reads === 0 ? 'no read in the step' : reads === 1 ? 'one read in the step' : 'three reads in the step'

    it(`${tag}${how}: nobody is woken, nothing is thrown, the value of the step is returned`, () => {
      const r = w2Rig()
      const k = r.c.computed(() => r.a.x)
      r.c.autorun(() => { r.seen.push(show(() => k.get())) })
      expect(r.seen).toEqual(['1'])
      let result: string | undefined
      expect(() => { result = runStep(r, () => k.get(), reads) }).not.toThrow()
      expect(result).toBe('value of the step')
      expect(r.seen).toEqual(['1'])
    })

    it(`${tag}${how}, with an onError: no error is reported and nobody is woken`, () => {
      const r = w2Rig(true)
      const k = r.c.computed(() => r.a.x)
      r.c.autorun(() => { r.seen.push(show(() => k.get())) })
      const result = runStep(r, () => k.get(), reads)
      expect(result).toBe('value of the step')
      expect(r.seen).toEqual(['1'])
      expect(r.errors).toEqual([])
    })

    it(`${tag}${how}, an autorun that does not catch: no error, no wake-up`, () => {
      const r = w2Rig()
      const k = r.c.computed(() => r.a.x)
      let runs = 0
      r.c.autorun(() => { runs++; k.get() })
      expect(() => runStep(r, () => k.get(), reads)).not.toThrow()
      expect(runs).toBe(1)
    })

    it(`${tag}${how}, a computed of a computed: nobody is woken, nothing is thrown`, () => {
      const r = w2Rig()
      const inner = r.c.computed(() => r.a.x)
      const outer = r.c.computed(() => inner.get() + 1)
      r.c.autorun(() => { r.seen.push(show(() => outer.get())) })
      expect(r.seen).toEqual(['2'])
      expect(() => runStep(r, () => outer.get(), reads)).not.toThrow()
      expect(r.seen).toEqual(['2'])
    })

    it(`${tag}${how}, a computed of a computed read at the inner level only`, () => {
      const r = w2Rig()
      const inner = r.c.computed(() => r.a.x)
      const outer = r.c.computed(() => inner.get() + 1)
      r.c.autorun(() => { r.seen.push(show(() => outer.get())) })
      expect(() => runStep(r, () => inner.get(), reads)).not.toThrow()
      expect(r.seen).toEqual(['2'])
    })

    it(`${how}, the autorun also reads a live source that changes: it is woken, once (control)`, () => {
      const r = w2Rig()
      const k = r.c.computed(() => r.a.x)
      r.c.autorun(() => { r.seen.push(`${r.root.other}|${show(() => k.get())}`) })
      expect(r.seen).toEqual(['0|1'])
      r.c.step(() => {
        r.a.x = 2
        for (let i = 0; i < reads; i++) k.get()
        r.root.items.shift()
        r.root.other = 1
      })
      expect(r.seen).toHaveLength(2)
      expect(r.seen[1].startsWith('1|')).toBe(true)
    })

    it(`${tag}${how}, the autorun also reads a live source that does not change: nobody is woken`, () => {
      const r = w2Rig()
      const k = r.c.computed(() => r.a.x)
      let runs = 0
      r.c.autorun(() => { runs++; void r.root.other; show(() => k.get()) })
      expect(() => runStep(r, () => k.get(), reads)).not.toThrow()
      expect(runs).toBe(1)
    })
  }

  it('the outcome does not depend on the history: the same autorun record with and without reads', () => {
    const outcome = (reads: number): { seen: string[]; thrown: boolean; result: string | undefined } => {
      const r = w2Rig()
      const k = r.c.computed(() => r.a.x)
      r.c.autorun(() => { r.seen.push(show(() => k.get())) })
      let thrown = false
      let result: string | undefined
      try { result = runStep(r, () => k.get(), reads) } catch { thrown = true }
      return { seen: r.seen, thrown, result }
    }
    const base = outcome(0)
    expect(outcome(1)).toEqual(base)
    expect(outcome(3)).toEqual(base)
  })

  it('a node removed, then another live node read by the computed: the autorun is woken normally (control)', () => {
    const r = w2Rig()
    const k = r.c.computed(() => (r.root.pick === 0 ? r.a.x : r.b.x))
    r.c.autorun(() => { r.seen.push(show(() => k.get())) })
    expect(r.seen).toEqual(['1'])
    r.c.step(() => {
      r.a.x = 5
      r.root.pick = 1
      r.root.items.shift() // a is removed, k now reads b
      r.b.x = 7
    })
    expect(r.seen).toEqual(['1', '7'])
    expect(k.get()).toBe(7)
  })

  it('the same, with a read of the computed inside the step before the node is removed (control)', () => {
    const r = w2Rig()
    const k = r.c.computed(() => (r.root.pick === 0 ? r.a.x : r.b.x))
    r.c.autorun(() => { r.seen.push(show(() => k.get())) })
    r.c.step(() => {
      r.a.x = 5
      expect(k.get()).toBe(5)
      r.root.pick = 1
      expect(k.get()).toBe(2)
      r.root.items.shift()
      r.b.x = 7
    })
    expect(r.seen).toEqual(['1', '7'])
    expect(k.get()).toBe(7)
  })

  it('a live node only: the node is not removed, a read in the step changes nothing (control)', () => {
    const r = w2Rig()
    const k = r.c.computed(() => r.b.x)
    r.c.autorun(() => { r.seen.push(show(() => k.get())) })
    r.c.step(() => { r.b.x = 3; k.get(); r.b.x = 4; k.get() })
    expect(r.seen).toEqual(['2', '4'])
  })
})
