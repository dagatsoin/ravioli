/**
 * MobX names on the shared container (Daniel, Q2, Q3, Q4 of 2026-12-19): `update` (named `action` until Daniel's
 * decision of 2026-12-20: no term shared with Ravioli), `autorun`, `reaction`, `computed`, `untracked`, built on `step`. One container is shared by every observable(), so one update can touch several objects.
 * A write outside an update throws (WRITE_OUTSIDE_STEP) and leaves the state unchanged.
 * Public API assumed (see observable-rig.ts). Written before the code: red until observable() exists.
 */
import {
  update, autorun, computed, createContainer, createObservableContainer, CrafterError, destroy, getSnapshot, idOf, isAlive,
  keys, model, nullable, num, observable, reaction, resetShared, sharedContainer, tracker, untracked,
} from '../../src'
import * as api from '../../src'
// refuse and isRefusal come with the `transaction` lot: read through the namespace so that this file compiles (and its
// other tests run) before they are exported; the tests that use them are red until then.
const { refuse, isRefusal } = api as unknown as { refuse: (reason?: unknown) => unknown; isRefusal: (v: unknown) => boolean }
import { expectCode } from './fixtures'
import { freshShared } from './observable-rig'

let rig: ReturnType<typeof freshShared>
beforeEach(() => { rig = freshShared() })

describe('update: one root update is one step', () => {
  it('returns a function that runs its body in one step and returns its result and takes arguments', () => {
    const o: any = observable({ n: 1 })
    const add = update((k: number) => { o.n += k; return o.n })
    expect(add(2)).toBe(3)
    expect(o.n).toBe(3)
  })

  it('two writes in one update make one batch, numbered after the creation', () => {
    const o: any = observable({ a: 1, b: 1 })
    update(() => { o.a = 2; o.b = 2 })()
    expect(rig.batches).toHaveLength(2) // the creation, then the update
    expect(rig.batches[1].id).toBe(2)
    expect(rig.c.batchId).toBe(2)
  })

  it('updates nested in an update run inline in the same step: one batch', () => {
    const o: any = observable({ a: 1, b: 1 })
    const inner = update(() => { o.b = 5 })
    const outer = update(() => { o.a = 5; inner(); inner() })
    outer()
    expect(rig.batches).toHaveLength(2)
    expect(getSnapshot(o)).toEqual({ a: 5, b: 5 })
  })

  it('an update that changes nothing makes no batch', () => {
    const o: any = observable({ a: 1 })
    update(() => { o.a = 1 })()
    expect(rig.batches).toHaveLength(1) // the creation only
    expect(rig.c.batchId).toBe(1)
  })

  it('two observables touched in one update make ONE batch (the shared container) and one wake-up of a reader of both', () => {
    const a: any = observable({ v: 1 })
    const b: any = observable({ w: 1 })
    const seen: number[] = []
    autorun(() => { seen.push(a.v + b.w) })
    update(() => { a.v = 10; b.w = 20 })()
    expect(rig.batches).toHaveLength(3) // two creations, one update
    expect(seen).toEqual([2, 30])
  })

  it('an error rolls every object back, is rethrown as is, and makes no batch', () => {
    const a: any = observable({ v: 1 })
    const b: any = observable({ w: 1 })
    const boom = new Error('boom')
    expect(() => update(() => { a.v = 10; b.w = 20; throw boom })()).toThrow(boom)
    expect([a.v, b.w]).toEqual([1, 1])
    expect(rig.batches).toHaveLength(2) // the two creations
    expect(rig.c.batchId).toBe(2)
  })

  it('an invalid write in the middle refuses the whole update, earlier writes included', () => {
    const a: any = observable({ v: 1 })
    const b: any = observable({ w: 1 })
    expectCode(() => update(() => { a.v = 10; b.w = 'x' })(), 'INVALID_VALUE')
    expect([a.v, b.w]).toEqual([1, 1])
    expect(rig.batches).toHaveLength(2)
  })

  it('an inner update that fails is undone alone when the outer function catches the error', () => {
    const a: any = observable({ v: 1 })
    const inner = update(() => { a.v = 2; throw new Error('inner') })
    expect(() => update(() => { a.v = 5; try { inner() } catch { /* caught: the outer update goes on */ } })()).not.toThrow()
    expect(a.v).toBe(5)
    expect(rig.batches).toHaveLength(2) // the creation, the update
  })

  it('an observable assigned into another is moved, not refused', () => {
    const c: any = observable({ x: 1 })
    const b: any = observable({ child: { x: 2 } })
    const id = idOf(c)
    update(() => { b.child = c })()
    expect(b.child).toBe(c)
    expect(idOf(b.child)).toBe(id)
    expect(b.child.x).toBe(1)
    expect(sharedContainer().root.toArray()).toEqual([b])
  })
})

describe('a write outside an update: refused, throws, state unchanged, no batch', () => {
  it('a leaf write throws WRITE_OUTSIDE_STEP and the old value is read afterwards', () => {
    const o: any = observable({ n: 1 })
    expectCode(() => { o.n = 2 }, 'WRITE_OUTSIDE_STEP')
    expect(o.n).toBe(1)
    expect(rig.batches).toHaveLength(1)
    expect(rig.c.batchId).toBe(1)
  })

  it('nested object, list, Map and Set writes throw too', () => {
    const o: any = observable({ child: { x: 1 }, xs: [1], m: new Map([['a', 1]]), s: new Set(['x']) })
    expectCode(() => { o.child.x = 2 }, 'WRITE_OUTSIDE_STEP')
    expectCode(() => o.xs.push(2), 'WRITE_OUTSIDE_STEP')
    expectCode(() => o.m.set('b', 2), 'WRITE_OUTSIDE_STEP')
    expectCode(() => o.s.add('y'), 'WRITE_OUTSIDE_STEP')
    expect(getSnapshot(o)).toEqual({ child: { x: 1 }, xs: [1], m: { a: 1 }, s: ['x'] })
    expect(rig.batches).toHaveLength(1)
  })

  it('creating an observable outside an update is a step of its own', () => {
    expect(() => observable({ n: 1 })).not.toThrow()
    expect(rig.batches).toHaveLength(1)
    expect(rig.c.batchId).toBe(1)
  })

  it('a refused write wakes nobody', () => {
    const o: any = observable({ n: 1 })
    let runs = 0
    autorun(() => { runs++; void o.n })
    expectCode(() => { o.n = 2 }, 'WRITE_OUTSIDE_STEP')
    expect(runs).toBe(1)
  })

  it('an update that was refused leaves the next update working', () => {
    const o: any = observable({ n: 1 })
    expectCode(() => { o.n = 2 }, 'WRITE_OUTSIDE_STEP')
    update(() => { o.n = 3 })()
    expect(o.n).toBe(3)
    expect(rig.batches).toHaveLength(2)
  })
})

describe('autorun', () => {
  it('runs at once, then once per commit that changes what it read, after the batch is heard', () => {
    const o: any = observable({ n: 1, other: 1 })
    const order: string[] = []
    rig.c.subscribe(() => order.push('batch'))
    autorun(() => { order.push('run:' + o.n) })
    update(() => { o.n = 2; o.n = 3 })()
    update(() => { o.other = 9 })()
    expect(order).toEqual(['run:1', 'batch', 'run:3', 'batch'])
  })

  it('never runs during the update: inside it the reader is not run, after it the final values are seen', () => {
    const o: any = observable({ a: 1, b: 1 })
    const seen: string[] = []
    autorun(() => { seen.push(`${o.a}/${o.b}`) })
    update(() => { o.a = 2; o.b = 2 })()
    expect(seen).toEqual(['1/1', '2/2'])
  })

  it('returns a disposer that stops it', () => {
    const o: any = observable({ n: 1 })
    let runs = 0
    const stop = autorun(() => { runs++; void o.n })
    stop()
    update(() => { o.n = 2 })()
    expect(runs).toBe(1)
  })

  it('an update called from an autorun is queued until the wake phase ends and has its own batch', () => {
    const o: any = observable({ n: 1, echo: 0 })
    const copy = update(() => { o.echo = o.n })
    autorun(() => { void o.n; copy() })
    update(() => { o.n = 5 })()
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
    update(() => { o.n = 2 })()
    update(() => { o.n = 3 })()
    expect(effects).toEqual([2, 3])
  })

  it('does not run the effect when the expression result is the same (the source changed, the result did not)', () => {
    const o: any = observable({ n: 1 })
    const effects: boolean[] = []
    reaction(() => o.n > 0, v => { effects.push(v) })
    update(() => { o.n = 2 })()
    update(() => { o.n = -1 })()
    expect(effects).toEqual([false])
  })

  it('the effect is untracked: what it reads does not wake the reaction', () => {
    const o: any = observable({ n: 1, other: 1 })
    let effects = 0
    reaction(() => o.n, () => { effects++; void o.other })
    update(() => { o.n = 2 })()
    update(() => { o.other = 2 })()
    expect(effects).toBe(1)
  })

  it('returns a disposer', () => {
    const o: any = observable({ n: 1 })
    let effects = 0
    const stop = reaction(() => o.n, () => { effects++ })
    stop()
    update(() => { o.n = 2 })()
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
    update(() => { o.b = 5 })()
    expect(c.get()).toBe(10)
    expect(runs).toBe(1)
    update(() => { o.a = 2 })()
    expect(c.get()).toBe(20)
    expect(runs).toBe(2)
  })

  it('reads several observables, and wakes an autorun only on a net change of its value', () => {
    const a: any = observable({ v: 1 })
    const b: any = observable({ w: 1 })
    const parity = computed(() => (a.v + b.w) % 2)
    const seen: number[] = []
    autorun(() => { seen.push(parity.get()) })
    update(() => { a.v = 2; b.w = 2 })()
    update(() => { a.v = 3 })()
    expect(seen).toEqual([0, 1])
  })

  it('a refused update gives the computed its cache back', () => {
    const o: any = observable({ a: 1 })
    let runs = 0
    const c = computed(() => { runs++; return o.a })
    expect(c.get()).toBe(1)
    expect(() => update(() => { o.a = 2; void c.get(); throw new Error('x') })()).toThrow('x')
    expect(c.get()).toBe(1)
    expect(runs).toBe(2) // the run inside the refused update only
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
    update(() => { o.hidden = 2 })()
    expect(runs).toBe(1)
    update(() => { o.shown = 2 })()
    expect(runs).toBe(2)
  })

  it('nesting: the outer untracked stays untracked after an inner one ends', () => {
    const o: any = observable({ a: 1, b: 1 })
    let runs = 0
    autorun(() => { runs++; untracked(() => { untracked(() => o.a); void o.b }) })
    update(() => { o.a = 2 })()
    update(() => { o.b = 2 })()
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
    update(() => { o.b = 2 })()
    expect(runs).toBe(2)
  })

  it('does not open a step: a write inside it, outside an update, is still refused', () => {
    const o: any = observable({ n: 1 })
    expectCode(() => untracked(() => { o.n = 2 }), 'WRITE_OUTSIDE_STEP')
    expect(o.n).toBe(1)
  })

  it('inside an update, it neither breaks the step nor the batch', () => {
    const o: any = observable({ n: 1 })
    update(() => { untracked(() => { o.n = 2 }); o.n += 1 })()
    expect(o.n).toBe(3)
    expect(rig.batches).toHaveLength(2)
  })
})

describe('isolation of the shared container', () => {
  it('sharedContainer() is the same object until it is reset, and a reset starts at batch 0', () => {
    expect(sharedContainer()).toBe(sharedContainer())
    const o: any = observable({ n: 1 })
    update(() => { o.n = 2 })()
    expect(sharedContainer().batchId).toBe(2) // the creation, the update
    const again = freshShared()
    expect(again.c.batchId).toBe(0)
  })
})

// ---- choice 57: creation, destroy, the root, isolation, reaction, update, untracked -----------------------------------

describe('creation is a write of the container (choice 57, point 1)', () => {
  it('creation outside an update is one batch: an add under the root, after the previous top-level object', () => {
    const a: any = observable({ v: 1 })
    const b: any = observable({ v: 2 })
    expect(rig.batches[0].patches).toEqual([{ op: 'add', path: '/' + idOf(a), value: { $id: idOf(a), v: 1 }, after: null }])
    expect(rig.batches[0].inverse).toEqual([{ op: 'remove', path: '/' + idOf(a) }])
    expect(rig.batches[1].patches).toEqual([{ op: 'add', path: '/' + idOf(b), value: { $id: idOf(b), v: 2 }, after: idOf(a) }])
    expect(rig.c.batchId).toBe(2)
  })

  it('created inside an update, an observable is part of that batch; in a refused update nothing is created', () => {
    let a: any
    let b: any
    update(() => { a = observable({ n: 1 }); b = observable({ n: 2 }); a.n = 5 })()
    expect(rig.batches).toHaveLength(1)
    expect(rig.batches[0].patches.filter((p: any) => p.op === 'add')).toHaveLength(2)
    expect(rig.batches[0].patches).toHaveLength(2)
    expect(getSnapshot(a)).toEqual({ n: 5 })
    expect(sharedContainer().root.toArray()).toEqual([a, b])

    let ghost: any
    const length = sharedContainer().root.length
    expect(() => update(() => { ghost = observable({ n: 9 }); throw new Error('x') })()).toThrow('x')
    expect(sharedContainer().root.length).toBe(length)
    expect(rig.batches).toHaveLength(1)
    expect(rig.c.batchId).toBe(1)
    expect(isAlive(ghost)).toBe(false)
  })

  it('the root lists the top-level objects in creation order, and its readers wake on a creation and on a destroy', () => {
    const a: any = observable({ n: 1 })
    const b: any = observable({ n: 2 })
    const root = sharedContainer().root
    expect(root.toArray()).toEqual([a, b])
    expect(root.at(0)).toBe(a)
    expect(root.indexOf(b)).toBe(1)
    expect([...root]).toEqual([a, b])
    const seen: number[] = []
    autorun(() => { seen.push(sharedContainer().root.length) })
    const c: any = observable({ n: 3 })
    update(() => { destroy(c) })()
    expect(seen).toEqual([2, 3, 2])
  })
})

describe('destroy', () => {
  it('a remove at the root, the object dead after the commit; refused outside an update, on a nested object, on a non-observable', () => {
    const a: any = observable({ n: 0 })
    const o: any = observable({ n: 1, child: { x: 1 } })
    const id = idOf(o)
    update(() => { destroy(o) })()
    expect(rig.batches).toHaveLength(3)
    expect(rig.batches[2].patches).toEqual([{ op: 'remove', path: '/' + id }])
    expect(rig.batches[2].inverse).toHaveLength(1)
    expect(rig.batches[2].inverse[0]).toMatchObject({ op: 'add', path: '/' + id, after: idOf(a) })
    expect(rig.batches[2].inverse[0].value.$id).toBe(id)
    expect(isAlive(o)).toBe(false)
    expectCode(() => o.n, 'DEAD_INSTANCE')
    expect(sharedContainer().root.toArray()).toEqual([a])

    const live: any = observable({ n: 1, child: { x: 1 } })
    expectCode(() => destroy(live), 'WRITE_OUTSIDE_STEP')
    expect(isAlive(live)).toBe(true)
    expectCode(() => update(() => { destroy(live.child) })(), 'INVALID_VALUE')
    expectCode(() => update(() => { destroy({} as any) })(), 'INVALID_VALUE')
    expect(isAlive(live)).toBe(true)
  })

  it('created and destroyed in one update: no batch, no batch number', () => {
    update(() => { const t: any = observable({ n: 1 }); destroy(t) })()
    expect(rig.batches).toHaveLength(0)
    expect(rig.c.batchId).toBe(0)
    expect(sharedContainer().root.length).toBe(0)
  })
})

describe('a nested object moved out of its field', () => {
  it('a nested object moved out of a field created with a value refuses the update: REQUIRED_SLOT_VACATED', () => {
    const a: any = observable({ child: { x: 1 } })
    const b: any = observable({ child: { x: 2 } })
    expectCode(() => update(() => { b.child = a.child })(), 'REQUIRED_SLOT_VACATED')
    expect(a.child.x).toBe(1)
    expect(b.child.x).toBe(2)
    expect(rig.batches).toHaveLength(2) // the two creations
  })

  it('a field created as null is left null by such a move', () => {
    const a: any = observable({ child: null })
    update(() => { a.child = { x: 1 } })()
    const b: any = observable({ child: { x: 2 } })
    update(() => { b.child = a.child })()
    expect(a.child).toBeNull()
    expect(b.child.x).toBe(1)
  })
})

describe('observable() while observers are waking', () => {
  it('observable() while observers are waking is CREATE_WHILE_WAKING', () => {
    const length = sharedContainer().root.length
    expectCode(() => autorun(() => { observable({ n: 1 }) }), 'CREATE_WHILE_WAKING')
    expect(sharedContainer().root.length).toBe(length)
    const t = tracker(() => {})
    let made: any
    t.track(() => { made = observable({ n: 1 }) })
    expect(sharedContainer().root.length).toBe(length + 1)
    expect(sharedContainer().root.at(length)).toBe(made)
  })
})

describe('isolation from other containers', () => {
  const Leaf = model('Leaf', { x: num })
  const Holder = model('Holder', { n: num, child: nullable(Leaf) })

  it('isolation from other containers', () => {
    const plain: any = createContainer(Holder, { input: { n: 1 } as any })
    expectCode(() => update(() => { plain.root.n = 2 })(), 'WRITE_OUTSIDE_STEP')
    const o: any = observable({ x: 1 })
    expectCode(() => plain.transaction(() => { plain.root.child = o }), 'CROSS_CONTAINER_MOVE')

    const c: any = createObservableContainer({ origin: 'q' })
    const mine: any = c.observable({ n: 1 })
    const seen: number[] = []
    c.autorun(() => { seen.push(mine.n) })
    c.update(() => { mine.n = 2 })()
    expect(seen).toEqual([1, 2])
    expect(c.root.toArray()).toEqual([mine])
    expect(sharedContainer().root.toArray()).toEqual([o])
    expectCode(() => update(() => { mine.n = 3 })(), 'WRITE_OUTSIDE_STEP')
    expect(mine.n).toBe(2)
  })

  it('after resetShared the objects of the old container are readable and no longer written by update()', () => {
    const o: any = observable({ n: 1 })
    resetShared({ origin: 'p' })
    expect(o.n).toBe(1)
    expectCode(() => update(() => { o.n = 2 })(), 'WRITE_OUTSIDE_STEP')
    expectCode(() => observable({ child: o }), 'CROSS_CONTAINER_MOVE')
  })
})

describe('reaction: previous value, queued updates, creation inside an update', () => {
  it('the effect receives the previous value; an update it calls is queued and has its own batch', () => {
    const o: any = observable({ n: 1, echo: 0 })
    const setEcho = update((v: number) => { o.echo = v })
    const values: Array<[number, number]> = []
    const echoDuring: number[] = []
    reaction(() => o.n, (v: number, previous: number) => { values.push([v, previous]); setEcho(v); echoDuring.push(o.echo) })
    update(() => { o.n = 2 })()
    expect(o.echo).toBe(2)
    update(() => { o.n = 3 })()
    expect(o.echo).toBe(3)
    expect(values).toEqual([[2, 1], [3, 2]])
    expect(echoDuring).toEqual([0, 2]) // queued: not yet written when the effect goes on
    expect(rig.batches).toHaveLength(5) // creation, then (n, echo) twice
  })

  it('a reaction created inside an update first evaluates after the commit; in a refused update it never runs, and its disposer is harmless', () => {
    const o: any = observable({ n: 1 })
    let runs = 0
    let stop: () => void = () => {}
    update(() => {
      stop = reaction(() => { runs++; return o.n }, () => {})
      expect(runs).toBe(0)
    })()
    expect(runs).toBe(1)
    stop()

    let refusedRuns = 0
    let stopRefused: () => void = () => {}
    expect(() => update(() => {
      stopRefused = reaction(() => { refusedRuns++; return o.n }, () => {})
      throw new Error('x')
    })()).toThrow('x')
    expect(refusedRuns).toBe(0)
    expect(() => stopRefused()).not.toThrow()
    update(() => { o.n = 5 })()
    expect(refusedRuns).toBe(0)
  })
})

describe('update: this, arguments, await', () => {
  it('update passes this and the arguments; a write after an await is WRITE_OUTSIDE_STEP', async () => {
    const o: any = observable({ n: 1 })
    const holder = { base: 10, bump: update(function (this: { base: number }, k: number, l: number) { o.n = this.base + k + l; return o.n }) }
    expect(holder.bump(2, 3)).toBe(15)
    expect(o.n).toBe(15)

    const late = update(async () => { o.n = 20; await Promise.resolve(); o.n = 99 })
    let error: any
    try { await late() } catch (e) { error = e }
    expect(error).toBeInstanceOf(CrafterError)
    expect(error.code).toBe('WRITE_OUTSIDE_STEP')
    expect(o.n).toBe(20)
  })
})

// ---- Daniel, 2026-12-20: an update may refuse (T28), and cannot start from a computed (T27); red until the core -------
describe('an update may return refuse(reason): it is undone', () => {
  it('a root update that returns refuse(reason) is undone and returns the refusal: no batch, nothing thrown', () => {
    const o: any = observable({ n: 1 })
    const buy = update((): unknown => { o.n = 2; return refuse('no') })
    let result: unknown
    expect(() => { result = buy() }).not.toThrow()
    expect(isRefusal(result)).toBe(true)
    expect(o.n).toBe(1)
    expect(rig.batches).toHaveLength(1) // the creation only
  })

  it('a nested update that returns refuse(reason) undoes only its own writes: the outer update goes on and commits', () => {
    const o: any = observable({ a: 1, b: 1 })
    const inner = update((): unknown => { o.b = 9; return refuse('inner') })
    let seen: unknown
    update(() => { o.a = 5; seen = inner(); o.a += 1 })()
    expect(isRefusal(seen)).toBe(true)
    expect(getSnapshot(o)).toEqual({ a: 6, b: 1 })
    expect(rig.batches).toHaveLength(2) // the creation, the outer update
  })

  it('a refusal returned by the inner update and returned again by the outer one refuses the outer one too', () => {
    const o: any = observable({ a: 1, b: 1 })
    const inner = update((): unknown => { o.b = 9; return refuse('deep') })
    const outer = update((): unknown => { o.a = 5; return inner() })
    expect(isRefusal(outer())).toBe(true)
    expect(getSnapshot(o)).toEqual({ a: 1, b: 1 })
    expect(rig.batches).toHaveLength(1)
  })
})

describe('an update cannot start from the function of a computed (T27)', () => {
  it('an update called from a computed outside any transaction throws TRANSACTION_IN_COMPUTED and writes nothing', () => {
    const o: any = observable({ n: 1 })
    const bump = update(() => { o.n = 2 })
    const c = computed(() => { bump(); return o.n })
    expectCode(() => c.get(), 'TRANSACTION_IN_COMPUTED')
    expect(o.n).toBe(1)
    expect(rig.batches).toHaveLength(1) // the creation only
  })
})

describe('observable(value) from a computed (T27 with T28, choice 61, point 3)', () => {
  // 66
  it('66. observable(value) from a computed read outside any transaction: TRANSACTION_IN_COMPUTED, nothing created', () => {
    const o: any = observable({ n: 1 })
    const sw: any = observable({ v: 0 })
    const c = computed(() => (sw.v === 0 ? observable({ made: true }) : observable(o)))
    const length = rig.c.root.length
    const batchId = rig.c.batchId
    const batches = rig.batches.length
    expectCode(() => c.get(), 'TRANSACTION_IN_COMPUTED')
    expect(rig.c.root.length).toBe(length) // nothing created
    expect(rig.c.batchId).toBe(batchId)
    expect(rig.batches).toHaveLength(batches)
    // an observable object given to observable() is returned as it is, from the same computed
    update(() => { sw.v = 1 })()
    expect(c.get()).toBe(o)
    expect(rig.c.root.length).toBe(length)
  })

  it('TRANSACTION_IN_COMPUTED through untracked and through tracker.track inside the function of a computed', () => {
    const o: any = observable({ n: 1 })
    const bump = update(() => { o.n = 2 })
    const viaUntracked = computed(() => untracked(() => { bump(); return 1 }))
    const t = tracker(() => undefined)
    const viaTrack = computed(() => t.track(() => { bump(); return 1 }))
    expectCode(() => viaUntracked.get(), 'TRANSACTION_IN_COMPUTED')
    expectCode(() => viaTrack.get(), 'TRANSACTION_IN_COMPUTED')
    expect(o.n).toBe(1)
    expect(rig.batches).toHaveLength(1) // the creation only
    // inside an open transaction too: the enclosing transaction is not doomed
    update(() => {
      o.n = 3
      expectCode(() => viaUntracked.get(), 'TRANSACTION_IN_COMPUTED')
    })()
    expect(o.n).toBe(3)
  })
})

describe('untracked and computed', () => {
  it('untracked: a computed read inside keeps its own sources', () => {
    const o: any = observable({ a: 1 })
    const c = computed(() => o.a * 10)
    const seen: number[] = []
    autorun(() => { seen.push(untracked(() => c.get())) })
    update(() => { o.a = 2 })()
    expect(seen).toEqual([10])
    expect(c.get()).toBe(20)
  })
})

describe('an observable object replaced in a field by another (spec/API.md section 5, "Assigning an instance", H5 to H7; choice 62, test 37)', () => {
  const fresh = (extra?: number): any => {
    const o: any = observable({ weapon: { damage: 1, name: 'a' } })
    if (extra !== undefined) update(() => { o.weapon.extra = extra })()
    return o
  }
  const readers = (o: any): Array<{ runs: number }> => {
    const make = (read: () => unknown): { runs: number } => { const w = { runs: 0 }; autorun(() => { w.runs++; read() }); return w }
    return [
      make(() => o.weapon.damage), make(() => o.weapon.extra), make(() => o.weapon.other), make(() => keys(o.weapon)), make(() => o.weapon),
    ]
  }
  const replaceBy = (o: any, damage: number, extra?: number): void => {
    update(() => {
      const n: any = observable({ damage, name: 'a' })
      if (extra !== undefined) n.extra = extra
      o.weapon = n
    })()
  }

  // holders of the object (decision B): a variable that a parent autorun, created first, refreshes from the place
  const holders = (o: any): Array<{ runs: number }> => {
    let held: any
    autorun(() => { held = o.weapon })
    const make = (read: () => unknown): { runs: number } => { const w = { runs: 0 }; autorun(() => { w.runs++; read() }); return w }
    return [make(() => held.damage), make(() => held.extra), make(() => held.other), make(() => keys(held))]
  }

  it('the readers of o.weapon wake at every replacement, whatever it read through it and even with equal values (decision B)', () => {
    for (const [extraBefore, damage, extraAfter] of [[5, 1, undefined], [5, 1, 5], [5, 2, 6], [undefined, 1, 7]] as const) {
      const o = fresh(extraBefore)
      const r = readers(o)
      replaceBy(o, damage, extraAfter)
      expect(r.map(w => w.runs)).toEqual([2, 2, 2, 2, 2])
    }
  })

  it('a holder of the object: damage wakes only if it differs; a read of an added key (present, absent) and keys(obj) are compared by key', () => {
    const absent = fresh(5) // the old object has the key `extra`, the new one has not
    const a = holders(absent)
    replaceBy(absent, 1)
    expect(a.map(w => w.runs)).toEqual([1, 2, 1, 2]) // damage equal; extra gone; other absent both times; keys differ

    const both = fresh(5)
    const b = holders(both)
    replaceBy(both, 1, 5)
    expect(b.map(w => w.runs)).toEqual([1, 1, 1, 1]) // the same value, the same sequence of keys

    const value = fresh(5)
    const v = holders(value)
    replaceBy(value, 2, 6)
    expect(v.map(w => w.runs)).toEqual([2, 2, 1, 1]) // damage and extra differ, the keys do not

    const added = fresh()
    const d = holders(added)
    replaceBy(added, 1, 7) // the key is absent before and present after
    expect(d.map(w => w.runs)).toEqual([1, 2, 1, 2])
  })

  it('after a replacement and a write, each reader ran once more for what it reads; the holders not woken are readers of the new object', () => {
    const o = fresh(5)
    const r = readers(o)
    const h = holders(o)
    replaceBy(o, 1, 5)
    update(() => { o.weapon.damage = 9; o.weapon.extra = 8 })()
    expect(r.map(w => w.runs)).toEqual([3, 3, 2, 2, 2])
    expect(h.map(w => w.runs)).toEqual([2, 2, 1, 1])
  })
})
