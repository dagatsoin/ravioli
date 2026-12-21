/**
 * `tracker(onInvalidate)`: the observer a UI connector drives from outside (Daniel, Q7 of 2026-12-19; spec/API.md section
 * 5, "Observable objects without schema", `tracker`; choice 57). `track(fn)` runs `fn` at once and records what it reads;
 * `onInvalidate()` tells, once, that the result is out of date; `fn` is never run again by Crafter; `dispose()` releases.
 * Module-level `tracker` on observables, unless a test says otherwise.
 * Public API assumed (see observable-rig.ts). Written before the code: red until `tracker` exists.
 */
import {
  update, autorun, computed, createContainer, createObservableContainer, keys, model, num, observable, resetShared, tracker,
  untracked,
} from '../../src'
import { copyOf, expectCode, replicaOf, rigOf } from './fixtures'
import { freshShared } from './observable-rig'

let rig: ReturnType<typeof freshShared>
beforeEach(() => { rig = freshShared() })

const write = (fn: () => void): void => update(fn)()

describe('track and onInvalidate', () => {
  it('track runs fn at once and returns its result; nothing is told before a source changes', () => {
    const o: any = observable({ n: 1 })
    let told = 0
    const t = tracker(() => { told++ })
    expect(told).toBe(0)
    let runs = 0
    const result = t.track(() => { runs++; return o.n * 2 })
    expect(result).toBe(2)
    expect(runs).toBe(1)
    expect(told).toBe(0)
  })

  it('onInvalidate is called once after the commit that changes a source, after the batch is heard, and fn is not run again', () => {
    const o: any = observable({ n: 1 })
    const order: string[] = []
    rig.c.subscribe(() => order.push('batch'))
    let runs = 0
    const t = tracker(() => { order.push('invalidate') })
    t.track(() => { runs++; return o.n })
    write(() => { o.n = 2 })
    expect(order).toEqual(['batch', 'invalidate'])
    expect(runs).toBe(1)
  })

  it('at most once per track: further changes tell nothing until the next track, which arms it again', () => {
    const o: any = observable({ n: 1 })
    let told = 0
    const t = tracker(() => { told++ })
    t.track(() => o.n)
    write(() => { o.n = 2 })
    write(() => { o.n = 3 })
    write(() => { o.n = 4 })
    expect(told).toBe(1)
    t.track(() => o.n)
    write(() => { o.n = 5 })
    write(() => { o.n = 6 })
    expect(told).toBe(2)
  })

  it('the sources are those of the last track', () => {
    const o: any = observable({ useA: true, a: 1, b: 1 })
    let told = 0
    const t = tracker(() => { told++ })
    t.track(() => (o.useA ? o.a : o.b))
    write(() => { o.useA = false })
    expect(told).toBe(1)
    t.track(() => (o.useA ? o.a : o.b))
    write(() => { o.a = 5 }) // a branch no longer read
    expect(told).toBe(1)
    write(() => { o.b = 5 })
    expect(told).toBe(2)

    // a second track releases the sources of the first, without anything having told
    const p: any = observable({ a: 1, b: 1 })
    let toldP = 0
    const u = tracker(() => { toldP++ })
    u.track(() => p.a)
    u.track(() => p.b)
    write(() => { p.a = 2 })
    expect(toldP).toBe(0)
    write(() => { p.b = 2 })
    expect(toldP).toBe(1)
  })

  it('a refused update, a net-empty change and a write to what was not read tell nothing', () => {
    const o: any = observable({ n: 1, other: 1 })
    let told = 0
    const t = tracker(() => { told++ })
    t.track(() => o.n)
    expectCode(() => write(() => { o.n = 2; o.other = 'x' }), 'INVALID_VALUE')
    expect(told).toBe(0)
    write(() => { o.n = 2; o.n = 1 })
    write(() => { o.n = 1 })
    expect(told).toBe(0)
    write(() => { o.other = 9 })
    expect(told).toBe(0)
    write(() => { o.n = 3 })
    expect(told).toBe(1)
  })

  it('track rethrows the error of fn and keeps the sources read before it', () => {
    const o: any = observable({ n: 1 })
    let told = 0
    const t = tracker(() => { told++ })
    const boom = new Error('boom')
    expect(() => t.track(() => { void o.n; throw boom })).toThrow(boom)
    write(() => { o.n = 2 })
    expect(told).toBe(1)
  })
})

describe('dispose', () => {
  it('nothing is told afterwards; it is safe before the first track and twice; track on a disposed tracker runs fn and records nothing', () => {
    const o: any = observable({ n: 1 })
    let told = 0
    const never = tracker(() => { told++ })
    expect(() => { never.dispose(); never.dispose() }).not.toThrow()

    const t = tracker(() => { told++ })
    t.track(() => o.n)
    t.dispose()
    t.dispose()
    write(() => { o.n = 2 })
    expect(told).toBe(0)

    let runs = 0
    expect(t.track(() => { runs++; return o.n + 1 })).toBe(3)
    expect(runs).toBe(1)
    write(() => { o.n = 3 })
    expect(told).toBe(0)
    expect(never.track(() => o.n)).toBe(3)
    write(() => { o.n = 4 })
    expect(told).toBe(0)
  })

  it('a thousand trackers created, tracked and disposed: a later change calls none of them', () => {
    const o: any = observable({ n: 1 })
    let told = 0
    for (let i = 0; i < 1000; i++) {
      const t = tracker(() => { told++ })
      t.track(() => o.n)
      t.dispose()
    }
    write(() => { o.n = 2 })
    expect(told).toBe(0)
  })
})

describe('nesting, untracked, computed, keys', () => {
  it('a track inside an autorun, and inside another track, records for its own tracker only', () => {
    const o: any = observable({ a: 1, b: 1, c: 1 })
    let outerTold = 0
    let innerTold = 0
    const inner = tracker(() => { innerTold++ })
    const outer = tracker(() => { outerTold++ })
    outer.track(() => { void o.a; inner.track(() => { void o.b }); void o.c })
    write(() => { o.b = 2 })
    expect([innerTold, outerTold]).toEqual([1, 0])
    write(() => { o.c = 2 })
    expect([innerTold, outerTold]).toEqual([1, 1])

    let runs = 0
    let toldInAutorun = 0
    const probe = tracker(() => { toldInAutorun++ })
    autorun(() => { runs++; void o.a; probe.track(() => { void o.b }) })
    write(() => { o.b = 3 })
    expect([runs, toldInAutorun]).toEqual([1, 1])
    write(() => { o.a = 2 })
    expect(runs).toBe(2)
  })

  it('untracked inside track records nothing; a computed read in track tells only when its value changes', () => {
    const o: any = observable({ hidden: 1, shown: 1, n: 1 })
    let told = 0
    const t = tracker(() => { told++ })
    t.track(() => { untracked(() => o.hidden); return o.shown })
    write(() => { o.hidden = 2 })
    expect(told).toBe(0)
    write(() => { o.shown = 2 })
    expect(told).toBe(1)

    const parity = computed(() => o.n % 2)
    let toldParity = 0
    const u = tracker(() => { toldParity++ })
    u.track(() => parity.get())
    write(() => { o.n = 3 }) // same parity
    expect(toldParity).toBe(0)
    write(() => { o.n = 4 })
    expect(toldParity).toBe(1)
  })

  it('an absent key and keys(obj) read in track: an added key tells', () => {
    const o: any = observable({ a: 1 })
    let told = 0
    const t = tracker(() => { told++ })
    t.track(() => o.k)
    write(() => { o.k = 'x' })
    expect(told).toBe(1)
    t.track(() => keys(o))
    write(() => { o.k = 'y' }) // a value write is not read by keys(obj)
    expect(told).toBe(1)
    write(() => { o.j = 1 })
    expect(told).toBe(2)
  })
})

describe('onInvalidate', () => {
  it('onInvalidate may track again at once; an update it calls is queued', () => {
    const o: any = observable({ n: 1, echo: 0 })
    const copy = update(() => { o.echo = o.n })
    const seen: number[] = []
    const echoDuring: number[] = []
    const t: any = tracker(() => {
      seen.push(t.track(() => o.n))
      copy()
      echoDuring.push(o.echo)
    })
    t.track(() => o.n)
    write(() => { o.n = 2 })
    expect(o.echo).toBe(2)
    write(() => { o.n = 3 })
    expect(o.echo).toBe(3)
    expect(seen).toEqual([2, 3])
    expect(echoDuring).toEqual([0, 2]) // queued: not yet written when onInvalidate goes on
  })

  it('an error of onInvalidate follows the rule of observers (onError, or rethrown after the others ran)', () => {
    const boom = new Error('boom')
    const errors: unknown[] = []
    resetShared({ origin: 'p', onError: (e: unknown) => { errors.push(e) } })
    const a: any = observable({ n: 1 })
    let after = 0
    const bad = tracker(() => { throw boom })
    const next = tracker(() => { after++ })
    bad.track(() => a.n)
    next.track(() => a.n)
    expect(() => write(() => { a.n = 2 })).not.toThrow()
    expect(errors).toEqual([boom])
    expect(after).toBe(1)

    resetShared({ origin: 'p' })
    const b: any = observable({ n: 1 })
    let afterRethrow = 0
    const bad2 = tracker(() => { throw boom })
    const next2 = tracker(() => { afterRethrow++ })
    bad2.track(() => b.n)
    next2.track(() => b.n)
    expect(() => write(() => { b.n = 2 })).toThrow(boom)
    expect(afterRethrow).toBe(1)
    expect(b.n).toBe(2) // the commit stands
  })
})

describe('container.tracker and container.untracked', () => {
  const Counter = model('Counter', { n: num, hidden: num, shown: num })
  const input = { n: 0, hidden: 0, shown: 0 }

  it('container.tracker on a container of createContainer; on a replica it is told after applyBatch; container.untracked on the same', () => {
    const r = rigOf(Counter, input)
    let told = 0
    const t = r.c.tracker(() => { told++ })
    t.track(() => r.root.n)
    r.c.transaction((root: any) => { root.n = 1 })
    expect(told).toBe(1)

    const source: any = createContainer(Counter, { input, origin: 's' })
    const batches: any[] = []
    source.subscribe((b: any) => batches.push(b))
    const replica = replicaOf(Counter, source)
    let toldReplica = 0
    const u = replica.tracker(() => { toldReplica++ })
    u.track(() => replica.root.n)
    source.transaction((root: any) => { root.n = 5 })
    expect(toldReplica).toBe(0)
    replica.applyBatch(copyOf(batches[0]))
    expect(toldReplica).toBe(1)
    expect(replica.root.n).toBe(5)

    // container.untracked on the same kind of container: a read through it does not register an autorun
    const q = rigOf(Counter, input)
    let runs = 0
    q.c.autorun(() => { runs++; q.c.untracked(() => q.root.hidden); void q.root.shown })
    q.c.transaction((root: any) => { root.hidden = 1 })
    expect(runs).toBe(1)
    q.c.transaction((root: any) => { root.shown = 1 })
    expect(runs).toBe(2)
    expect(q.c.untracked(() => 7)).toBe(7)
    const own = createObservableContainer({ origin: 'q' })
    expect(own.untracked(() => 8)).toBe(8)
  })
})
