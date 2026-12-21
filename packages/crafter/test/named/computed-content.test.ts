/**
 * Computed values compare by content BY DEFAULT: `computed(fn)` is `computed(fn, { compare: 'content' })`; the
 * comparison by reference (`Object.is`) is the option `{ compare: 'reference' }` (spec/API.md section 5, "Compared
 * by content" and "Difference with MobX"; decided by Daniel, 2026-12-20, question 14, reversed the same day).
 * Three rules: the same reference stops at once (no walk), instances inside the result are compared by identity,
 * `-0` equals `0`.
 * Written before the code: the tests of the default (no option) are red until the default changes, on their
 * assertion, not on a syntax error. The tests that pass `CONTENT` explicitly and the controls of the option
 * `{ compare: 'reference' }` pass today and must keep passing.
 */
import { createContainer, createObservableContainer, list, model, num, observable, resetShared, str, update } from '../../src'
import * as api from '../../src'
// `refuse` comes with the `transaction` lot and the option with this one: read through the namespace so that the file
// compiles (and every test runs, red on its assertion) before they are exported or typed.
const { refuse } = api as unknown as { refuse: (reason?: unknown) => unknown }
const moduleComputed = api.computed as unknown as (fn: () => unknown, options?: unknown) => { get(): any }
import { expectCode } from './fixtures'

const Enemy = model('Enemy', { x: num, y: num })
const World = model('World', {
  tick: num,
  hero: num,
  name: str,
  enemies: list(Enemy),
  tags: list(str),
})

const CONTENT = { compare: 'content' } as const
const REFERENCE = { compare: 'reference' } as const

function worldRig(enemies = 4): { c: any; root: any } {
  const input = {
    tick: 0,
    hero: 0,
    name: 'w',
    enemies: Array.from({ length: enemies }, (_, i) => ({ x: i * 10, y: 0 })),
    tags: ['a', 'b'],
  }
  const c: any = createContainer(World, { input: input as any })
  return { c, root: c.root }
}

/** A computed (options given) over `tick` that returns `make(tick)`, with a run counter and an autorun reader. */
function watched(c: any, root: any, make: (tick: number) => unknown, options?: any) {
  let runs = 0
  const comp = c.computed(() => { runs++; return make(root.tick) }, options)
  const seen: unknown[] = []
  c.autorun(() => { seen.push(comp.get()) })
  return { comp, seen, runs: () => runs }
}

describe('computed content: the option', () => {
  it('an unknown value of compare, or options that are not an object, throws INVALID_VALUE at creation', () => {
    const { c } = worldRig()
    expectCode(() => c.computed(() => 1, { compare: 'deep' }), 'INVALID_VALUE')
    expectCode(() => c.computed(() => 1, 5), 'INVALID_VALUE')
    expectCode(() => c.computed(() => 1, null), 'INVALID_VALUE')
  })

  it('options {}, { compare: "reference" } and { compare: "content" } are accepted; undefined options too', () => {
    const { c } = worldRig()
    expect(c.computed(() => 1).get()).toBe(1)
    expect(c.computed(() => 2, {}).get()).toBe(2)
    expect(c.computed(() => 3, { compare: 'reference' }).get()).toBe(3)
    expect(c.computed(() => 4, { compare: 'content' }).get()).toBe(4)
  })
})

describe('computed content: the default is by content', () => {
  it('no option: an equal copy is no change; the reader is not woken and get() keeps the first object', () => {
    const { c, root } = worldRig()
    const { comp, seen } = watched(c, root, () => ({ k: 1, l: [1, 2] }))
    const first = comp.get()
    c.transaction(() => { root.tick = 1 })
    expect(seen).toHaveLength(1)
    expect(comp.get()).toBe(first)
  })

  it('options {} and { compare: undefined } are the default too', () => {
    const { c, root } = worldRig()
    const empty = watched(c, root, () => [1, 2], {})
    const undef = watched(c, root, () => [1, 2], { compare: undefined })
    c.transaction(() => { root.tick = 1 })
    expect(empty.seen).toHaveLength(1)
    expect(undef.seen).toHaveLength(1)
  })

  it('no option: another content wakes the reader once', () => {
    const { c, root } = worldRig()
    const { seen } = watched(c, root, t => ({ t }))
    c.transaction(() => { root.tick = 1 })
    expect(seen).toHaveLength(2)
    expect(seen[1]).toEqual({ t: 1 })
  })

  it('the module computed has the same default', () => {
    resetShared({ origin: 'd' })
    const o: any = observable({ n: 0 })
    const comp = moduleComputed(() => { o.n; return { k: [1, 2] } })
    const seen: unknown[] = []
    api.autorun(() => { seen.push(comp.get()) })
    update(() => { o.n = 1 })()
    expect(seen).toHaveLength(1)
  })
})

describe('computed content: the option { compare: "reference" } (the MobX default)', () => {
  it('an equal copy is a change: the reader is woken and holds the new object', () => {
    const { c, root } = worldRig()
    const { seen } = watched(c, root, () => ({ k: 1 }), REFERENCE)
    c.transaction(() => { root.tick = 1 })
    expect(seen).toHaveLength(2)
    expect(seen[1]).not.toBe(seen[0])
  })

  it('the same reference is no change (even mutated in place)', () => {
    const { c, root } = worldRig()
    const shared = [1, 2]
    const { seen } = watched(c, root, () => shared, REFERENCE)
    c.transaction(() => { root.tick = 1 })
    expect(seen).toHaveLength(1)
  })

  it('-0 differs from 0 (Object.is)', () => {
    const { c, root } = worldRig()
    const { seen } = watched(c, root, t => (t === 0 ? 0 : -0), REFERENCE)
    c.transaction(() => { root.tick = 1 })
    expect(seen).toHaveLength(2)
    expect(Object.is(seen[1], -0)).toBe(true)
  })

  it('a reader of a computed by reference is woken on an equal copy', () => {
    const { c, root } = worldRig()
    const b = c.computed(() => { root.tick; return { k: 1 } }, REFERENCE)
    const seen: unknown[] = []
    c.autorun(() => { seen.push(b.get()) })
    c.transaction(() => { root.tick = 1 })
    expect(seen).toHaveLength(2)
  })

  it('the module computed takes the option on the shared container', () => {
    resetShared({ origin: 'r' })
    const o: any = observable({ n: 0 })
    const comp = moduleComputed(() => { o.n; return { k: [1, 2] } }, REFERENCE)
    const seen: unknown[] = []
    api.autorun(() => { seen.push(comp.get()) })
    update(() => { o.n = 1 })()
    expect(seen).toHaveLength(2)
  })
})

describe('computed content: the three rules of the default', () => {
  it('the same reference stops at once: nothing of the value is walked (a getter counts the reads)', () => {
    const { c, root } = worldRig()
    let reads = 0
    const big = {
      get a() { reads++; return 1 },
      get b() { reads++; return [1, 2, 3] },
    }
    const comp = c.computed(() => { root.tick; return big })
    const seen: unknown[] = []
    c.autorun(() => { seen.push(comp.get()) })
    c.transaction(() => { root.tick = 1 })
    c.transaction(() => { root.tick = 2 })
    expect(seen).toHaveLength(1)
    expect(comp.get()).toBe(big)
    expect(reads).toBe(0)
  })

  it('a same object nested inside a new array is not walked either (the walk stops at the same reference at any depth)', () => {
    const { c, root } = worldRig()
    let reads = 0
    const inner = { get a() { reads++; return 1 } }
    const comp = c.computed(() => { root.tick; return [inner, { t: 1 }] })
    const seen: unknown[] = []
    c.autorun(() => { seen.push(comp.get()) })
    c.transaction(() => { root.tick = 1 })
    expect(seen).toHaveLength(1) // equal content
    expect(reads).toBe(0) // the same inner object stops the walk at once
  })

  it('instances inside the result are compared by identity, not by content', () => {
    const { c, root } = worldRig()
    const same = watched(c, root, () => [root.enemies.at(0), root.enemies.at(1)])
    const other = watched(c, root, t => [root.enemies.at(t)])
    c.transaction(() => { root.tick = 1 })
    expect(same.seen).toHaveLength(1) // the very same nodes
    expect(other.seen).toHaveLength(2) // another node: identity decides
  })

  it('two instances with equal fields are two contents (identity, never the fields)', () => {
    const { c, root } = worldRig()
    c.transaction(() => { root.enemies.at(0).x = 5; root.enemies.at(1).x = 5 }) // same x and y: equal fields
    const { seen } = watched(c, root, t => [root.enemies.at(t)])
    c.transaction(() => { root.tick = 1 })
    expect(seen).toHaveLength(2)
  })

  it('-0 equals 0 inside the result, at the top and in a nested value', () => {
    const { c, root } = worldRig()
    const top = watched(c, root, t => (t === 0 ? 0 : -0))
    const nested = watched(c, root, t => ({ a: [t === 0 ? 0 : -0] }))
    c.transaction(() => { root.tick = 1 })
    expect(top.seen).toHaveLength(1)
    expect(nested.seen).toHaveLength(1)
  })
})

describe('computed content: same content', () => {
  it('keeps the previous object: get() returns the same reference and the reader is not woken', () => {
    const { c, root } = worldRig()
    const { comp, seen, runs } = watched(c, root, () => ({ a: [1, 2], b: { c: 'x' } }), CONTENT)
    const first = comp.get()
    c.transaction(() => { root.tick = 1 })
    expect(runs()).toBe(2) // fn did run: the comparison happens after the run
    expect(comp.get()).toBe(first)
    expect(seen).toHaveLength(1)
  })

  it('a reader that kept the reference still holds the current value; the previous object is not mutated', () => {
    const { c, root } = worldRig()
    const { comp } = watched(c, root, () => [{ k: 1 }], CONTENT)
    const first = comp.get()
    c.transaction(() => { root.tick = 1 })
    expect(comp.get()).toBe(first)
    expect(first).toEqual([{ k: 1 }])
  })

  it('a computed that reads it does not re-run, a computed by reference over it neither', () => {
    const { c, root } = worldRig()
    const inner = c.computed(() => { root.tick; return [1, 2, 3] }, CONTENT)
    let outerRuns = 0
    const outer = c.computed(() => { outerRuns++; return inner.get().length })
    const seen: number[] = []
    c.autorun(() => { seen.push(outer.get()) })
    expect(outerRuns).toBe(1)
    c.transaction(() => { root.tick = 1 })
    c.transaction(() => { root.tick = 2 })
    expect(outerRuns).toBe(1)
    expect(seen).toEqual([3])
  })

  it('first run: nothing to compare with; the first read returns the value as built', () => {
    const { c, root } = worldRig()
    const made = { v: 1 }
    const comp = c.computed(() => { root.tick; return made }, CONTENT)
    expect(comp.get()).toBe(made)
  })

  it('a computed read inside a step, recomputed to the same content, returns the previous object and wakes nobody at the commit', () => {
    const { c, root } = worldRig()
    const { comp, seen } = watched(c, root, () => ({ k: 1 }), CONTENT)
    const first = comp.get()
    c.transaction(() => {
      root.tick = 5
      expect(comp.get()).toBe(first)
    })
    expect(comp.get()).toBe(first)
    expect(seen).toHaveLength(1)
  })
})

describe('computed content: another content', () => {
  it('keeps the new object and wakes the reader once', () => {
    const { c, root } = worldRig()
    const { comp, seen } = watched(c, root, t => ({ a: [1, t] }), CONTENT)
    const first = comp.get()
    c.transaction(() => { root.tick = 1 })
    expect(seen).toHaveLength(2)
    expect(seen[1]).toEqual({ a: [1, 1] })
    expect(comp.get()).toBe(seen[1])
    expect(comp.get()).not.toBe(first)
  })

  it('a different length, an element in another place, a missing or an extra key are changes', () => {
    const { c, root } = worldRig()
    const shapes: unknown[] = [[1, 2], [1, 2, 3], [2, 1], [2, 1, undefined], { a: 1 }, { a: 1, b: 2 }, { a: 1 }]
    const { seen } = watched(c, root, t => shapes[t], CONTENT)
    for (let t = 1; t < shapes.length; t++) c.transaction(() => { root.tick = t })
    expect(seen).toHaveLength(shapes.length)
  })

  it('an array and an object with the same entries, null and undefined, a number and its text are different', () => {
    const { c, root } = worldRig()
    const values: unknown[] = [[], {}, null, undefined, 0, '0', false, [0], { 0: 0 }]
    const { seen } = watched(c, root, t => values[t], CONTENT)
    for (let t = 1; t < values.length; t++) c.transaction(() => { root.tick = t })
    expect(seen).toHaveLength(values.length)
  })

  it('the key order counts, as for frozen and custom (choice 53)', () => {
    const { c, root } = worldRig()
    const { seen } = watched(c, root, t => (t === 0 ? { a: 1, b: 2 } : { b: 2, a: 1 }), CONTENT)
    c.transaction(() => { root.tick = 1 })
    expect(seen).toHaveLength(2)
  })

  it('a change deep inside is seen', () => {
    const { c, root } = worldRig()
    const { seen } = watched(c, root, t => ({ a: [{ b: [{ c: t }] }] }), CONTENT)
    c.transaction(() => { root.tick = 1 })
    expect(seen).toHaveLength(2)
  })
})

describe('computed content: what is a leaf', () => {
  // Changed by decision D8 final (choice 60, 2026-12-20): 0 and -0 are the same value.
  it('NaN equals NaN, 0 and -0 are equal (Object.is, but no difference between 0 and -0)', () => {
    const { c, root } = worldRig()
    const nan = watched(c, root, () => [NaN], CONTENT)
    c.transaction(() => { root.tick = 1 })
    expect(nan.seen).toHaveLength(1)

    const { c: c2, root: root2 } = worldRig()
    const zero = watched(c2, root2, t => [t === 0 ? 0 : -0], CONTENT)
    c2.transaction(() => { root2.tick = 1 })
    expect(zero.seen).toHaveLength(1)
  })

  it('model nodes inside the result are compared by identity: the same nodes are the same content', () => {
    const { c, root } = worldRig()
    const { comp, seen } = watched(c, root, () => ({ first: root.enemies.at(0), all: root.enemies.toArray() }), CONTENT)
    const first = comp.get()
    c.transaction(() => { root.tick = 1 })
    expect(comp.get() === first).toBe(true) // not toBe: a failure would print whole nodes
    expect(seen.length).toBe(1)
  })

  it('another node with equal fields is another content', () => {
    const { c, root } = worldRig()
    const { seen } = watched(c, root, t => [root.enemies.at(t)], CONTENT) // enemies 0 and 1 are not the same node
    c.transaction(() => { root.tick = 1 })
    expect(seen.length).toBe(2)
  })

  it('a Date, a Map, a Set, a class instance and a function are compared by reference', () => {
    class P { v = 1 }
    const makers: Array<() => unknown> = [() => new Date(0), () => new Map(), () => new Set(), () => new P(), () => () => 1]
    for (const make of makers) {
      const { c, root } = worldRig()
      const { seen } = watched(c, root, () => [make()], CONTENT)
      c.transaction(() => { root.tick = 1 })
      expect(seen).toHaveLength(2)
    }
    // and the very same one is the same content
    const shared = new Date(0)
    const { c, root } = worldRig()
    const { seen } = watched(c, root, () => [shared], CONTENT)
    c.transaction(() => { root.tick = 1 })
    expect(seen).toHaveLength(1)
  })

  it('a primitive result behaves as Object.is', () => {
    const { c, root } = worldRig()
    const { seen } = watched(c, root, t => (t < 2 ? 'same' : 'other'), CONTENT)
    c.transaction(() => { root.tick = 1 })
    expect(seen).toEqual(['same'])
    c.transaction(() => { root.tick = 2 })
    expect(seen).toEqual(['same', 'other'])
  })
})

describe('computed content: diamonds, per computed', () => {
  it('a content computed in the middle stops the wake-up below it; another content wakes the bottom once', () => {
    const { c, root } = worldRig()
    let bRuns = 0
    let dRuns = 0
    const a = c.computed(() => root.tick)
    const b = c.computed(() => { bRuns++; return { parity: a.get() % 2 } }, CONTENT)
    const cc = c.computed(() => a.get() * 10)
    const d = c.computed(() => { dRuns++; return `${b.get().parity}/${cc.get()}` })
    const seen: string[] = []
    c.autorun(() => { seen.push(d.get()) })
    expect([bRuns, dRuns, seen.length]).toEqual([1, 1, 1])
    c.transaction(() => { root.tick = 2 }) // parity 0 -> 0: b is the same content, but cc changed
    expect(seen).toEqual(['0/0', '0/20'])
    expect(bRuns).toBe(2)
    expect(dRuns).toBe(2)
    c.transaction(() => { root.tick = 3 }) // parity changes: d once
    expect(seen).toEqual(['0/0', '0/20', '1/30'])
    expect(dRuns).toBe(3)
  })

  it('the option belongs to one computed: a reader by reference compares by reference what it returns', () => {
    const { c, root } = worldRig()
    const inner = c.computed(() => { root.tick; return { k: 1 } }, CONTENT)
    const { seen } = watched(c, root, () => ({ wrapped: inner.get() }), REFERENCE)
    c.transaction(() => { root.tick = 1 })
    expect(seen).toHaveLength(2) // the wrapper is a new object each run, by reference
    expect(seen[1]).toEqual({ wrapped: { k: 1 } })
  })
})

describe('computed content: errors, rollback, transactions', () => {
  it('after an error of fn there is no previous value: the next good value is returned as built and wakes the reader', () => {
    const { c, root } = worldRig()
    let mode: 'ok' | 'boom' = 'ok'
    const comp = c.computed(() => { root.tick; if (mode === 'boom') throw new Error('boom'); return { k: 1 } }, CONTENT)
    const before = comp.get()
    mode = 'boom'
    c.transaction(() => { root.tick = 1 })
    expect(() => comp.get()).toThrow('boom')
    mode = 'ok'
    c.transaction(() => { root.tick = 2 })
    const after = comp.get()
    expect(after).toEqual({ k: 1 })
    expect(after).not.toBe(before)
  })

  it('B1: a content computed recomputed to another content in an abandoned transaction gives the previous object back', () => {
    const { c, root } = worldRig()
    const { comp, seen } = watched(c, root, t => ({ t }), CONTENT)
    const first = comp.get()
    c.transaction(() => {
      c.transaction(() => {
        root.tick = 7
        expect(comp.get()).toEqual({ t: 7 })
        return refuse('no')
      })
      expect(comp.get()).toBe(first)
    })
    expect(comp.get()).toBe(first)
    expect(seen).toHaveLength(1)
  })

  it('B1: a content computed recomputed to the same content in an abandoned transaction keeps the same object', () => {
    const { c, root } = worldRig()
    const { comp, seen } = watched(c, root, () => ({ k: 1 }), CONTENT)
    const first = comp.get()
    c.transaction(() => {
      root.tick = 3
      expect(comp.get()).toBe(first)
      return refuse('no')
    })
    expect(comp.get()).toBe(first)
    expect(seen).toHaveLength(1)
  })

  it('a refused step wakes nobody and leaves the previous object', () => {
    const { c, root } = worldRig()
    const { comp, seen } = watched(c, root, t => ({ t }), CONTENT)
    const first = comp.get()
    expect(() => c.transaction(() => { root.tick = 9; comp.get(); throw new Error('no') })).toThrow('no')
    expect(comp.get()).toBe(first)
    expect(seen).toHaveLength(1)
  })

  it('a transaction opened from the function of a content computed is still TRANSACTION_IN_COMPUTED', () => {
    const { c, root } = worldRig()
    const comp = c.computed(() => c.transaction(() => root.name), CONTENT)
    expectCode(() => comp.get(), 'TRANSACTION_IN_COMPUTED')
  })

  it('the comparison runs when fn has run, not at every commit: a write elsewhere runs nothing', () => {
    const { c, root } = worldRig()
    const { runs } = watched(c, root, t => ({ t: t * 0 }), CONTENT)
    c.transaction(() => { root.name = 'elsewhere' })
    expect(runs()).toBe(1)
  })
})

describe('computed content: observable() and its computed', () => {
  it('the module computed takes the option on the shared container', () => {
    resetShared({ origin: 'p' })
    const o: any = observable({ n: 0 })
    const comp = moduleComputed(() => { o.n; return { k: [1, 2] } }, CONTENT)
    const seen: unknown[] = []
    api.autorun(() => { seen.push(comp.get()) })
    const first = comp.get()
    update(() => { o.n = 1 })()
    expect(comp.get()).toBe(first)
    expect(seen).toHaveLength(1)
    // by reference (the option) wakes on an equal copy
    const byRef = moduleComputed(() => { o.n; return { k: [1, 2] } }, REFERENCE)
    const seen2: unknown[] = []
    api.autorun(() => { seen2.push(byRef.get()) })
    update(() => { o.n = 2 })()
    expect(seen2).toHaveLength(2)
    expect(seen).toHaveLength(1)
  })

  it('createObservableContainer(...).computed takes it too', () => {
    const oc: any = createObservableContainer({ origin: 'q' })
    const comp = oc.computed(() => [1], CONTENT)
    expect(comp.get()).toEqual([1])
  })
})

describe('computed content: visibleEnemies, 2 000 enemies (the use case of question 14)', () => {
  function battlefield() {
    const { c, root } = worldRig(2000) // enemy i stands at x = 10 i; the hero sees what is within 50 of him
    let visibleRuns = 0
    let namesRuns = 0
    const visibleEnemies = c.computed(() => {
      visibleRuns++
      return root.enemies.toArray().filter((e: any) => Math.abs(e.x - root.hero) <= 50)
    }, CONTENT)
    const xs = c.computed(() => { namesRuns++; return visibleEnemies.get().map((e: any) => e.x) })
    // only counts and plain numbers are kept: a failing matcher must never print 2 000 nodes
    const nap = { wakes: 0, xs: [] as number[] }
    c.autorun(() => { nap.wakes++; nap.xs = visibleEnemies.get().map((e: any) => e.x) })
    const display: unknown[] = []
    c.autorun(() => { display.push(xs.get()) })
    return { c, root, visibleEnemies, nap, display, visibleRuns: () => visibleRuns, namesRuns: () => namesRuns }
  }

  it('starts with the 6 enemies within 50 of the hero, each reader ran once', () => {
    const b = battlefield()
    expect(b.nap.wakes).toBe(1)
    expect(b.nap.xs).toEqual([0, 10, 20, 30, 40, 50])
    expect(b.display).toEqual([[0, 10, 20, 30, 40, 50]])
    expect(b.namesRuns()).toBe(1)
  })

  it('a step that moves an invisible enemy wakes nobody: the filter runs, the content is the same', () => {
    const b = battlefield()
    const first = b.visibleEnemies.get()
    const filterRuns = b.visibleRuns()
    b.c.transaction(() => { b.root.enemies.at(1500).y = 3 }) // not read by the filter...
    b.c.transaction(() => { b.root.enemies.at(1500).x = 15001 }) // ...this one is: it is still far
    expect(b.visibleRuns()).toBeGreaterThan(filterRuns)
    expect(b.visibleEnemies.get() === first).toBe(true)
    expect(b.nap.wakes).toBe(1)
    expect(b.display).toHaveLength(1)
    expect(b.namesRuns()).toBe(1)
  })

  it('a step that makes one enemy visible wakes each reader once', () => {
    const b = battlefield()
    b.c.transaction(() => { b.root.enemies.at(1500).x = 25 })
    expect(b.nap.wakes).toBe(2)
    expect(b.nap.xs).toEqual([0, 10, 20, 30, 40, 50, 25]) // list order, enemy 1500 last
    expect(b.display).toHaveLength(2)
    expect(b.namesRuns()).toBe(2)
  })

  it('then the same step again (the enemy stays visible) wakes nobody', () => {
    const b = battlefield()
    // a reader that depends ONLY on what the computed gives (the list itself, not the enemies' x)
    const sleeper = { wakes: 0 }
    b.c.autorun(() => { sleeper.wakes++; b.visibleEnemies.get() })
    expect(sleeper.wakes).toBe(1)
    b.c.transaction(() => { b.root.enemies.at(1500).x = 25 })
    expect(sleeper.wakes).toBe(2) // the enemy became visible: the content changed
    const listNow = b.visibleEnemies.get()
    b.c.transaction(() => { b.root.enemies.at(1500).x = 26 })
    b.c.transaction(() => { b.root.tick = 1 })
    expect(b.visibleEnemies.get() === listNow).toBe(true) // same content: the old object is kept
    expect(sleeper.wakes).toBe(2) // ...and the reader that depends only on the computed is not woken
    // nap and xs read e.x themselves: they depend on the moved enemy's x and legitimately wake (25 -> 26)
    expect(b.nap.wakes).toBe(3)
    expect(b.nap.xs).toEqual([0, 10, 20, 30, 40, 50, 26])
    expect(b.display).toHaveLength(3)
  })
})
