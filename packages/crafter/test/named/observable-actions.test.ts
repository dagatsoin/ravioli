/**
 * MobX names on the shared container (Daniel, Q2, Q3, Q4 of 2026-12-19): `action`, `autorun`, `reaction`, `computed`,
 * `untracked`, built on `step`. One container is shared by every observable(), so one action can touch several objects.
 * A write outside an action throws (WRITE_OUTSIDE_STEP) and leaves the state unchanged.
 * Public API assumed (see observable-rig.ts). Written before the code: red until observable() exists.
 */
import { action, autorun, computed, getSnapshot, observable, reaction, sharedContainer, untracked } from '../../src'
import { expectCode } from './fixtures'
import { freshShared } from './observable-rig'

let rig: ReturnType<typeof freshShared>
beforeEach(() => { rig = freshShared() })

describe('action: one root action is one step', () => {
  it('returns a function that runs its body in one step and returns its result and takes arguments', () => {
    const o: any = observable({ n: 1 })
    const add = action((k: number) => { o.n += k; return o.n })
    expect(add(2)).toBe(3)
    expect(o.n).toBe(3)
  })

  it('two writes in one action make one batch, numbered 1', () => {
    const o: any = observable({ a: 1, b: 1 })
    action(() => { o.a = 2; o.b = 2 })()
    expect(rig.batches).toHaveLength(1)
    expect(rig.batches[0].id).toBe(1)
    expect(rig.c.batchId).toBe(1)
  })

  it('actions nested in an action run inline in the same step: one batch', () => {
    const o: any = observable({ a: 1, b: 1 })
    const inner = action(() => { o.b = 5 })
    const outer = action(() => { o.a = 5; inner(); inner() })
    outer()
    expect(rig.batches).toHaveLength(1)
    expect(getSnapshot(o)).toEqual({ a: 5, b: 5 })
  })

  it('an action that changes nothing makes no batch', () => {
    const o: any = observable({ a: 1 })
    action(() => { o.a = 1 })()
    expect(rig.batches).toHaveLength(0)
    expect(rig.c.batchId).toBe(0)
  })

  it('two observables touched in one action make ONE batch (the shared container) and one wake-up of a reader of both', () => {
    const a: any = observable({ v: 1 })
    const b: any = observable({ w: 1 })
    const seen: number[] = []
    autorun(() => { seen.push(a.v + b.w) })
    action(() => { a.v = 10; b.w = 20 })()
    expect(rig.batches).toHaveLength(1)
    expect(seen).toEqual([2, 30])
  })

  it('an error rolls every object back, is rethrown as is, and makes no batch', () => {
    const a: any = observable({ v: 1 })
    const b: any = observable({ w: 1 })
    const boom = new Error('boom')
    expect(() => action(() => { a.v = 10; b.w = 20; throw boom })()).toThrow(boom)
    expect([a.v, b.w]).toEqual([1, 1])
    expect(rig.batches).toHaveLength(0)
    expect(rig.c.batchId).toBe(0)
  })

  it('an invalid write in the middle refuses the whole action, earlier writes included', () => {
    const a: any = observable({ v: 1 })
    const b: any = observable({ w: 1 })
    expectCode(() => action(() => { a.v = 10; b.w = 'x' })(), 'INVALID_VALUE')
    expect([a.v, b.w]).toEqual([1, 1])
    expect(rig.batches).toHaveLength(0)
  })

  it('an inner action that fails dooms the root action even if the outer function catches the error', () => {
    const a: any = observable({ v: 1 })
    const inner = action(() => { a.v = 2; throw new Error('inner') })
    expectCode(() => action(() => { a.v = 5; try { inner() } catch { /* swallowed */ } })(), 'STEP_DOOMED')
    expect(a.v).toBe(1)
    expect(rig.batches).toHaveLength(0)
  })

  it('an observable assigned into another is moved, not refused', () => {
    const a: any = observable({ child: { x: 1 } })
    const b: any = observable({ child: { x: 2 } })
    action(() => { b.child = a.child })()
    expect(b.child.x).toBe(1)
  })
})

describe('a write outside an action: refused, throws, state unchanged, no batch', () => {
  it('a leaf write throws WRITE_OUTSIDE_STEP and the old value is read afterwards', () => {
    const o: any = observable({ n: 1 })
    expectCode(() => { o.n = 2 }, 'WRITE_OUTSIDE_STEP')
    expect(o.n).toBe(1)
    expect(rig.batches).toHaveLength(0)
    expect(rig.c.batchId).toBe(0)
  })

  it('nested object, list, Map and Set writes throw too', () => {
    const o: any = observable({ child: { x: 1 }, xs: [1], m: new Map([['a', 1]]), s: new Set(['x']) })
    expectCode(() => { o.child.x = 2 }, 'WRITE_OUTSIDE_STEP')
    expectCode(() => o.xs.push(2), 'WRITE_OUTSIDE_STEP')
    expectCode(() => o.m.set('b', 2), 'WRITE_OUTSIDE_STEP')
    expectCode(() => o.s.add('y'), 'WRITE_OUTSIDE_STEP')
    expect(getSnapshot(o)).toEqual({ child: { x: 1 }, xs: [1], m: { a: 1 }, s: ['x'] })
    expect(rig.batches).toHaveLength(0)
  })

  it('creating an observable is not a write of the shared state that needs an action', () => {
    expect(() => observable({ n: 1 })).not.toThrow()
  })

  it('a refused write wakes nobody', () => {
    const o: any = observable({ n: 1 })
    let runs = 0
    autorun(() => { runs++; void o.n })
    expectCode(() => { o.n = 2 }, 'WRITE_OUTSIDE_STEP')
    expect(runs).toBe(1)
  })

  it('an action that was refused leaves the next action working', () => {
    const o: any = observable({ n: 1 })
    expectCode(() => { o.n = 2 }, 'WRITE_OUTSIDE_STEP')
    action(() => { o.n = 3 })()
    expect(o.n).toBe(3)
    expect(rig.batches).toHaveLength(1)
  })
})

describe('autorun', () => {
  it('runs at once, then once per commit that changes what it read, after the batch is heard', () => {
    const o: any = observable({ n: 1, other: 1 })
    const order: string[] = []
    rig.c.subscribe(() => order.push('batch'))
    autorun(() => { order.push('run:' + o.n) })
    action(() => { o.n = 2; o.n = 3 })()
    action(() => { o.other = 9 })()
    expect(order).toEqual(['run:1', 'batch', 'run:3', 'batch'])
  })

  it('never runs during the action: inside it the reader is not run, after it the final values are seen', () => {
    const o: any = observable({ a: 1, b: 1 })
    const seen: string[] = []
    autorun(() => { seen.push(`${o.a}/${o.b}`) })
    action(() => { o.a = 2; o.b = 2 })()
    expect(seen).toEqual(['1/1', '2/2'])
  })

  it('returns a disposer that stops it', () => {
    const o: any = observable({ n: 1 })
    let runs = 0
    const stop = autorun(() => { runs++; void o.n })
    stop()
    action(() => { o.n = 2 })()
    expect(runs).toBe(1)
  })

  it('an action called from an autorun is queued until the wake phase ends and has its own batch', () => {
    const o: any = observable({ n: 1, echo: 0 })
    const copy = action(() => { o.echo = o.n })
    autorun(() => { void o.n; copy() })
    action(() => { o.n = 5 })()
    expect(o.echo).toBe(5)
    expect(rig.batches.length).toBeGreaterThanOrEqual(2)
  })
})

describe('reaction(expression, effect)', () => {
  it('does not run the effect at creation, runs it when the expression result changes, with the value', () => {
    const o: any = observable({ n: 1 })
    const effects: number[] = []
    reaction(() => o.n, v => { effects.push(v) })
    expect(effects).toEqual([])
    action(() => { o.n = 2 })()
    action(() => { o.n = 3 })()
    expect(effects).toEqual([2, 3])
  })

  it('does not run the effect when the expression result is the same (the source changed, the result did not)', () => {
    const o: any = observable({ n: 1 })
    const effects: boolean[] = []
    reaction(() => o.n > 0, v => { effects.push(v) })
    action(() => { o.n = 2 })()
    action(() => { o.n = -1 })()
    expect(effects).toEqual([false])
  })

  it('the effect is untracked: what it reads does not wake the reaction', () => {
    const o: any = observable({ n: 1, other: 1 })
    let effects = 0
    reaction(() => o.n, () => { effects++; void o.other })
    action(() => { o.n = 2 })()
    action(() => { o.other = 2 })()
    expect(effects).toBe(1)
  })

  it('returns a disposer', () => {
    const o: any = observable({ n: 1 })
    let effects = 0
    const stop = reaction(() => o.n, () => { effects++ })
    stop()
    action(() => { o.n = 2 })()
    expect(effects).toBe(0)
  })
})

describe('computed', () => {
  it('is lazy, cached, and recomputed only when a source was written', () => {
    const o: any = observable({ a: 1, b: 1 })
    let runs = 0
    const c = computed(() => { runs++; return o.a * 10 })
    expect(runs).toBe(0)
    expect(c.get()).toBe(10)
    expect(c.get()).toBe(10)
    expect(runs).toBe(1)
    action(() => { o.b = 5 })()
    expect(c.get()).toBe(10)
    expect(runs).toBe(1)
    action(() => { o.a = 2 })()
    expect(c.get()).toBe(20)
    expect(runs).toBe(2)
  })

  it('reads several observables, and wakes an autorun only on a net change of its value', () => {
    const a: any = observable({ v: 1 })
    const b: any = observable({ w: 1 })
    const parity = computed(() => (a.v + b.w) % 2)
    const seen: number[] = []
    autorun(() => { seen.push(parity.get()) })
    action(() => { a.v = 2; b.w = 2 })()
    action(() => { a.v = 3 })()
    expect(seen).toEqual([0, 1])
  })

  it('a refused action gives the computed its cache back', () => {
    const o: any = observable({ a: 1 })
    let runs = 0
    const c = computed(() => { runs++; return o.a })
    expect(c.get()).toBe(1)
    expect(() => action(() => { o.a = 2; void c.get(); throw new Error('x') })()).toThrow('x')
    expect(c.get()).toBe(1)
    expect(runs).toBe(2) // the run inside the refused action only
  })
})

describe('untracked', () => {
  it('returns the result of its function', () => {
    const o: any = observable({ n: 4 })
    expect(untracked(() => o.n * 2)).toBe(8)
  })

  it('a read through untracked does not register the autorun; a tracked read still does', () => {
    const o: any = observable({ hidden: 1, shown: 1 })
    let runs = 0
    autorun(() => { runs++; untracked(() => o.hidden); void o.shown })
    action(() => { o.hidden = 2 })()
    expect(runs).toBe(1)
    action(() => { o.shown = 2 })()
    expect(runs).toBe(2)
  })

  it('nesting: the outer untracked stays untracked after an inner one ends', () => {
    const o: any = observable({ a: 1, b: 1 })
    let runs = 0
    autorun(() => { runs++; untracked(() => { untracked(() => o.a); void o.b }) })
    action(() => { o.a = 2 })()
    action(() => { o.b = 2 })()
    expect(runs).toBe(1)
  })

  it('an error inside restores tracking', () => {
    const o: any = observable({ a: 1, b: 1 })
    let runs = 0
    autorun(() => {
      runs++
      try { untracked(() => { throw new Error('x') }) } catch { /* swallowed */ }
      void o.b
    })
    action(() => { o.b = 2 })()
    expect(runs).toBe(2)
  })

  it('does not open a step: a write inside it, outside an action, is still refused', () => {
    const o: any = observable({ n: 1 })
    expectCode(() => untracked(() => { o.n = 2 }), 'WRITE_OUTSIDE_STEP')
    expect(o.n).toBe(1)
  })

  it('inside an action, it neither breaks the step nor the batch', () => {
    const o: any = observable({ n: 1 })
    action(() => { untracked(() => { o.n = 2 }); o.n += 1 })()
    expect(o.n).toBe(3)
    expect(rig.batches).toHaveLength(1)
  })
})

describe('isolation of the shared container', () => {
  it('sharedContainer() is the same object until it is reset, and a reset starts at batch 0', () => {
    expect(sharedContainer()).toBe(sharedContainer())
    const o: any = observable({ n: 1 })
    action(() => { o.n = 2 })()
    expect(sharedContainer().batchId).toBe(1)
    const again = freshShared()
    expect(again.c.batchId).toBe(0)
  })
})
