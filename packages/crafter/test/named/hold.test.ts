/**
 * A held step: `container.hold(fn, options?)`, `container.held`, `held.release()` (spec/API.md section 3, "A held step",
 * rules HS1 to HS11 and HS15 for `release`; choice 67, lot C67a; numbers 1 to 12 are those of the list of choice 67).
 * Public API only, through `any` so that the suite compiles before the members exist. Written before the code: every
 * case is red today because `container.hold` is not a function (the memory test, 12, also needs a collector).
 *
 * Rig: the `Board` of the transaction tests. Each case runs with no listener, with one, with `alwaysEmit` and with
 * `inverse: true` where a batch is read. The twin `p` of a container `h` commits the same transactions with
 * `transaction`: it is the oracle of HS5 and HS10.
 *
 * In C67a `undoable` is always `false` and `undo()` answers `false`, and changes nothing (choice 67). The tests of the
 * lot that makes `undo` real are the last describe of this file, marked [C67b]: expected red until that lot.
 */
import * as v8 from 'v8'
import * as vm from 'vm'
import { createContainer, CrafterError, custom, isAlive, isRefusal, model, refuse, str } from '../../src'
import { Board, copyOf, expectCode, replicaOf, Todo, todo } from './fixtures'

type Mode = 'none' | 'listener' | 'inverse' | 'always' | 'both'
const MODES: Mode[] = ['none', 'listener', 'inverse', 'always', 'both']
const LISTENING: Mode[] = ['listener', 'inverse', 'both']

interface R {
  c: any
  root: any
  /** batches received by the listener of the rig (empty without one) */
  got: any[]
  /** the snapshot (as text) at each run of the autorun on the whole snapshot */
  runs: string[]
  /** what `c.held` answered (its id) at each run of the autorun on `name` */
  heldSeen: Array<number | null>
  errors: unknown[]
}

const INPUT = (): any => ({ name: 'b', todos: [todo('t0'), todo('t1'), todo('t2')], archive: [todo('old')], tags: ['x', 'y'] })

function rig(mode: Mode, extra: any = {}): R {
  const errors: unknown[] = []
  const c: any = createContainer(Board, {
    input: INPUT(),
    origin: 'o',
    inverse: mode === 'inverse' || mode === 'both',
    alwaysEmit: mode === 'always' || mode === 'both',
    onError: (e: unknown) => { errors.push(e) },
    ...extra,
  } as any)
  const r: R = { c, root: c.root, got: [], runs: [], heldSeen: [], errors }
  if (LISTENING.includes(mode)) c.subscribe((b: any) => r.got.push(b))
  c.autorun(() => { r.runs.push(JSON.stringify(c.getSnapshot())) })
  c.autorun(() => { void c.root.name; r.heldSeen.push(c.held === undefined ? null : c.held.id) })
  return r
}

/** the steps of the sequences: a field, a death, a birth, lists, maps, sets, nullable, nothing */
const OPS: Array<(root: any, c: any) => void> = [
  root => { root.name = 'n1' },
  root => { root.todos.shift() },
  (root, c) => { root.todos.push(c.create(Todo, todo('new'))); root.tags.push('z') },
  root => { root.tags.reverse() },
  root => { root.scores.set('a', 2) },
  root => { root.pinned = { title: 'p', done: false } },
  root => { root.todos.at(0).done = true },
  root => { root.labels.add('l') },
  root => { root.archive.splice(0, 1) },
  root => { root.name = root.name }, // no net change
]

const nameOf = (v: any): string => (v instanceof CrafterError ? v.code : String(v))

/** What the twin must agree on at any moment, held or not (HS5). */
function same(h: R, p: R): void {
  expect(h.c.batchId).toBe(p.c.batchId)
  expect(h.c.getSnapshot()).toEqual(p.c.getSnapshot())
  expect(h.c.lastBatch).toEqual(p.c.lastBatch)
  expect(h.runs).toEqual(p.runs)
}

/** After a release: everything, the batches the listener received included (HS10). */
function sameAfterRelease(h: R, p: R): void {
  same(h, p)
  expect(h.c.held).toBeUndefined()
  expect(h.c.getHydration()).toEqual(p.c.getHydration())
  expect(h.got).toEqual(p.got)
}

function thrown(fn: () => unknown): any {
  try {
    fn()
  } catch (e) {
    return e
  }
  throw new Error('nothing was thrown')
}

const boom = new Error('boom')

describe.each(MODES)('[%s] hold is a root transaction (HS1, HS4)', mode => {
  // 1
  it('1. hold returns what the function returns, a refusal included; a refused, a failed, a doomed and an unchanged one hold nothing and are transaction', () => {
    const h = rig(mode)
    const p = rig(mode)
    expect(h.c.hold((root: any) => root.todos.length)).toBe(3)
    expect(h.c.held).toBeUndefined()
    const value = { the: 'very object' }
    expect(h.c.hold(() => value)).toBe(value)
    expect(h.c.held).toBeUndefined()

    // refused: the very refusal comes back, nothing was written, nothing is held, no number
    let made: any
    const refused = h.c.hold((root: any) => { root.name = 'x'; root.todos.shift(); made = refuse('no'); return made })
    expect(refused).toBe(made)
    expect(isRefusal(refused)).toBe(true)
    expect(h.root.name).toBe('b')
    expect(h.root.todos.length).toBe(3)
    expect(h.c.held).toBeUndefined()
    expect(h.c.batchId).toBe(0)

    // failed: that very error, nothing is held
    expect(thrown(() => h.c.hold((root: any) => { root.name = 'x'; throw boom }))).toBe(boom)
    expect(h.root.name).toBe('b')
    expect(h.c.held).toBeUndefined()
    expect(h.c.batchId).toBe(0)

    // doomed: an invalid write caught inside dooms the root (T14), as for transaction
    const doomedFn = (root: any): void => {
      try { root.name = 5 } catch { /* caught on purpose */ }
      root.tags.push('t')
    }
    const viaHold = nameOf(thrown(() => h.c.hold(doomedFn)))
    const viaTx = nameOf(thrown(() => p.c.transaction(doomedFn)))
    expect(viaHold).toBe(viaTx)
    expect(h.root.tags.toArray()).toEqual(['x', 'y'])
    expect(h.c.held).toBeUndefined()
    expect(h.c.batchId).toBe(0)

    // unchanged: no batch, no number, nothing held
    h.c.hold((root: any) => { root.name = root.name })
    expect(h.c.held).toBeUndefined()
    expect(h.c.batchId).toBe(0)
    expect(h.got).toHaveLength(0)

    // nothing differs from the twin that ran the same transactions
    expect(thrown(() => p.c.transaction((root: any) => { root.name = 'x'; throw boom }))).toBe(boom)
    p.c.transaction((root: any) => { root.name = root.name })
    p.c.transaction(() => refuse('no'))
    same(h, p)
    expect(h.got).toEqual(p.got)
  })

  it('1b. the nested transactions opened inside hold are those of transaction: kept and abandoned ones, one step held', () => {
    const h = rig(mode)
    const p = rig(mode)
    const fn = (c: any) => (root: any): void => {
      root.name = 'outer'
      c.transaction(() => { root.tags.push('kept') })
      c.transaction(() => { root.tags.push('gone'); return refuse('no') })
      try { c.transaction(() => { root.todos.shift(); throw boom }) } catch { /* caught on purpose */ }
    }
    h.c.hold(fn(h.c))
    p.c.transaction(fn(p.c))
    expect(h.c.held).toBeDefined()
    expect(h.c.batchId).toBe(1)
    same(h, p)
    h.c.held.release()
    sameAfterRelease(h, p)
  })

  // 2
  it('2. a net change is held: held.id is batchId, state, snapshot, lastBatch, observers (woken once, seeing held), deaths: as the twin that used transaction', () => {
    const h = rig(mode)
    const p = rig(mode)
    const goneH = h.root.todos.at(0)
    const goneP = p.root.todos.at(0)
    h.runs.length = 0
    p.runs.length = 0
    h.heldSeen.length = 0
    const fn = (root: any, c: any): number => {
      root.name = 'H'
      root.todos.shift()
      root.tags.push('t')
      root.todos.push(c.create(Todo, todo('born')))
      return 7
    }
    const result = h.c.hold((root: any) => fn(root, h.c))
    expect(result).toBe(7)
    p.c.transaction((root: any) => fn(root, p.c))
    const handle = h.c.held
    expect(handle).toBeDefined()
    expect(handle.id).toBe(1)
    expect(handle.id).toBe(h.c.batchId)
    expect(h.c.held).toBe(handle) // the same handle at each read
    expect(h.root.name).toBe('H')
    expect(h.runs).toHaveLength(1) // the observers woke once, at the commit
    expect(h.heldSeen).toEqual([1]) // an observer woken by the commit reads the handle (HS4)
    expect(isAlive(goneH)).toBe(false)
    expect(isAlive(goneP)).toBe(false)
    expectCode(() => goneH.title, 'DEAD_INSTANCE')
    same(h, p)
    expect(h.got).toHaveLength(0) // nothing left
    if (mode === 'always' || mode === 'both') {
      expect(h.c.lastBatch.id).toBe(1)
      expect(h.c.lastBatch.patches.length).toBeGreaterThan(0)
    }
    handle.release()
    sameAfterRelease(h, p)
    expect(h.runs).toHaveLength(1) // no observer wakes at the release: they woke at the commit
    expect(h.heldSeen).toEqual([1])
  })

  // 4
  it('4. the oracle of a release: a sequence of held and plain steps gives, after each release, the container of plain steps (state, ids, batchId, lastBatch, batches, runs)', () => {
    const h = rig(mode)
    const p = rig(mode)
    OPS.forEach((op, i) => {
      p.c.transaction((root: any) => op(root, p.c))
      if (i % 3 === 1) {
        h.c.transaction((root: any) => op(root, h.c))
        same(h, p)
        return
      }
      h.c.hold((root: any) => op(root, h.c))
      same(h, p)
      if (h.c.held !== undefined) {
        expect(h.c.held.id).toBe(h.c.batchId)
        h.c.held.release()
      }
      sameAfterRelease(h, p)
    })
    expect(h.c.batchId).toBeGreaterThan(5)
  })
})

describe.each(['listener', 'inverse', 'both'] as Mode[])('[%s] nothing leaves until release (HS6, HS7, HS9)', mode => {
  // 3
  it('3. no listener is called before release(); at the release each receives the batch once, the object lastBatch holds; a listener added while held receives it, a removed one does not', () => {
    const r = rig(mode)
    const early: any[] = []
    const late: any[] = []
    const removed: any[] = []
    r.c.subscribe((b: any) => early.push(b))
    const handle0 = r.c.hold((root: any) => { root.name = 'H'; root.todos.shift() })
    expect(handle0).toBeUndefined() // hold returns what the function returns
    const handle = r.c.held
    expect(r.got).toHaveLength(0)
    expect(early).toHaveLength(0)
    r.c.subscribe((b: any) => late.push(b)) // HS7: subscribe works while held
    const off = r.c.subscribe((b: any) => removed.push(b))
    off()
    expect(late).toHaveLength(0)
    handle.release()
    expect(r.got).toHaveLength(1)
    expect(early).toHaveLength(1)
    expect(late).toHaveLength(1)
    expect(removed).toHaveLength(0)
    expect(r.got[0].id).toBe(1)
    expect(r.got[0].patches.some((q: any) => q.path === '/name')).toBe(true)
    expect(early[0]).toBe(r.got[0]) // the one object that was built
    expect(late[0]).toBe(r.got[0])
    if (mode === 'both') expect(r.c.lastBatch).toBe(r.got[0])
    expect(r.c.held).toBeUndefined()
    // and a later step gives the next number, delivered at once
    r.c.transaction((root: any) => { root.name = 'next' })
    expect(r.got.map((b: any) => b.id)).toEqual([1, 2])
  })
})

describe.each(MODES)('[%s] getHydration, one step at a time, at rest (HS2, HS3, HS6)', mode => {
  // 5
  it('5. getHydration() throws STEP_HELD while a step is held and answers after; getSnapshot and the readers are not concerned', () => {
    const h = rig(mode)
    const p = rig(mode)
    h.c.hold((root: any) => { root.name = 'H' })
    p.c.transaction((root: any) => { root.name = 'H' })
    expectCode(() => h.c.getHydration(), 'STEP_HELD')
    expectCode(() => h.c.getHydration(), 'STEP_HELD') // and again: it changed nothing
    expect(h.c.held).toBeDefined()
    expect(h.c.getSnapshot()).toEqual(p.c.getSnapshot())
    expect(h.root.name).toBe('H')
    h.c.held.release()
    expect(h.c.getHydration()).toEqual(p.c.getHydration())
  })

  // 6
  it('6. a second hold throws STEP_HELD before its function runs and changes nothing; a queued one goes to onError', () => {
    const h = rig(mode)
    h.c.hold((root: any) => { root.tags.push('a') })
    const first = h.c.held
    const before = JSON.stringify(h.c.getSnapshot())
    let ran = false
    expectCode(() => h.c.hold(() => { ran = true }), 'STEP_HELD')
    expect(ran).toBe(false)
    expect(h.c.held).toBe(first)
    expect(h.c.batchId).toBe(1)
    expect(JSON.stringify(h.c.getSnapshot())).toBe(before)

    // queued: an observer woken by a plain transaction calls hold; it fails when its turn comes
    let armed = false
    let queued: any = 'unset'
    let queuedRan = false
    h.c.autorun(() => {
      void h.root.name
      if (!armed) return
      queued = h.c.hold((root: any) => { queuedRan = true; root.tags.push('q') })
    })
    armed = true
    h.c.transaction((root: any) => { root.name = 'z' })
    expect(queued).toBeUndefined()
    expect(queuedRan).toBe(false)
    expect(h.errors).toHaveLength(1)
    expect(h.errors[0]).toBeInstanceOf(CrafterError)
    expect((h.errors[0] as any).code).toBe('STEP_HELD')
    expect(h.c.held).toBe(first)
    expect(h.root.tags.toArray()).toEqual(['x', 'y', 'a'])
    expect(h.root.name).toBe('z')
    first.release()
    h.c.hold((root: any) => { root.tags.push('b') }) // hold may be called again after a release
    expect(h.c.held).toBeDefined()
  })

  // 7
  it('7. hold inside a transaction throws HOLD_NOT_AT_REST and the transaction goes on and commits; from a computed: TRANSACTION_IN_COMPUTED; while observers wake it is queued and holds when it runs', () => {
    const h = rig(mode)
    let ran = false
    let caught: any
    h.c.transaction((root: any) => {
      root.name = 'x'
      try { h.c.hold(() => { ran = true }) } catch (e) { caught = e }
      root.tags.push('t')
    })
    expect(caught).toBeInstanceOf(CrafterError)
    expect(caught.code).toBe('HOLD_NOT_AT_REST')
    expect(ran).toBe(false)
    expect(h.root.name).toBe('x')
    expect(h.root.tags.toArray()).toEqual(['x', 'y', 't'])
    expect(h.c.batchId).toBe(1) // the transaction committed, one step
    expect(h.c.held).toBeUndefined() // and a transaction is not held

    // nested one level down, inside hold itself
    h.c.hold(() => { expectCode(() => h.c.hold(() => 1), 'HOLD_NOT_AT_REST') })
    expect(h.c.held).toBeUndefined() // nothing was written
    h.c.hold((root: any) => { root.name = 'y'; expectCode(() => h.c.hold(() => 1), 'HOLD_NOT_AT_REST') })
    expect(h.c.held.id).toBe(2)
    h.c.held.release()

    // from the function of a computed
    const comp = h.c.computed(() => h.c.hold(() => 1))
    expectCode(() => comp.get(), 'TRANSACTION_IN_COMPUTED')
    expect(h.c.held).toBeUndefined()

    // while observers wake: queued, returns undefined, holds when it runs
    let armed = false
    let queued: any = 'unset'
    h.c.autorun(() => {
      void h.root.name
      if (!armed) return
      queued = h.c.hold((root: any) => { root.tags.push('q') })
    })
    armed = true
    h.c.transaction((root: any) => { root.name = 'z' })
    expect(queued).toBeUndefined()
    expect(h.root.tags.toArray()).toEqual(['x', 'y', 't', 'q'])
    expect(h.c.held).toBeDefined()
    expect(h.c.held.id).toBe(h.c.batchId)
    expect(h.errors).toHaveLength(0)
  })
})

describe.each(['listener', 'both'] as Mode[])('[%s] other transactions while a step is held (HS8)', mode => {
  const srcFor = (h: R): any => {
    // a producer whose first step is the held one and whose second is applied on h while it holds (h has batchId 1)
    const src: any = createContainer(Board, { hydration: copyOf(h.c.getHydration()), origin: 'src', inverse: mode === 'both' } as any)
    const out: any[] = []
    src.subscribe((b: any) => out.push(b))
    src.transaction((root: any) => { root.todos.at(0).title = 'H' })
    src.transaction((root: any) => { root.scores.set('s', 9) })
    return out
  }

  // 8
  it('8. a transaction and an applyBatch while held: applied, observers woken, numbers consecutive, batches given after the held one at the release, in order; undoable is false', () => {
    const h = rig(mode)
    const p = rig(mode)
    const wire = srcFor(h)
    const heldFn = (root: any): void => { root.todos.at(0).title = 'H' }
    h.c.hold(heldFn)
    p.c.transaction(heldFn)
    const handle = h.c.held
    expect(handle.undoable).toBe(false)
    const runsBefore = h.runs.length

    h.c.applyBatch(copyOf(wire[1]))
    p.c.applyBatch(copyOf(wire[1]))
    expect(h.c.batchId).toBe(2)
    expect(h.root.scores.get('s')).toBe(9)
    expect(h.runs).toHaveLength(runsBefore + 1)
    expect(h.got).toHaveLength(0)
    expect(handle.undoable).toBe(false)

    h.c.transaction((root: any) => { root.name = 'T' })
    p.c.transaction((root: any) => { root.name = 'T' })
    expect(h.c.batchId).toBe(3)
    expect(h.runs).toHaveLength(runsBefore + 2)
    expect(h.got).toHaveLength(0)
    expect(h.c.held).toBe(handle)

    // a refused and an unchanged root transaction: no number, still held
    h.c.transaction(() => refuse('no'))
    h.c.transaction((root: any) => { root.name = root.name })
    p.c.transaction(() => refuse('no'))
    p.c.transaction((root: any) => { root.name = root.name })
    expect(h.c.batchId).toBe(3)
    expect(h.c.held).toBe(handle)
    expect(handle.undoable).toBe(false)

    same(h, p)
    handle.release()
    expect(h.got.map((b: any) => b.id)).toEqual([1, 2, 3])
    sameAfterRelease(h, p)
  })

  it('8b. a batch refused with BATCH_GAP while held changes nothing and leaves the step held', () => {
    const h = rig(mode)
    const wire = srcFor(h)
    h.c.hold((root: any) => { root.todos.at(0).title = 'H' })
    const handle = h.c.held
    const gap = copyOf(wire[1])
    gap.id = 5
    expectCode(() => h.c.applyBatch(gap), 'BATCH_GAP')
    expect(h.c.batchId).toBe(1)
    expect(h.c.held).toBe(handle)
    expect(h.got).toHaveLength(0)
    handle.release()
    expect(h.got.map((b: any) => b.id)).toEqual([1])
  })

  it('8c. a replica fed by the listener receives the held batch at the release, then the others, with no gap', () => {
    const h = rig(mode)
    const replica = replicaOf(Board, h.c)
    h.c.subscribe((b: any) => replica.applyBatch(copyOf(b)))
    h.c.hold((root: any) => { root.name = 'H' })
    h.c.transaction((root: any) => { root.tags.push('t') })
    expect(replica.batchId).toBe(0) // it sees nothing of a hold
    h.c.held.release()
    expect(replica.batchId).toBe(2)
    expect(replica.getSnapshot()).toEqual(h.c.getSnapshot())
  })
})

describe('[listener] a custom signal while held (HS8)', () => {
  class Gauge {
    static all: Gauge[] = []
    n = 0
    listeners = new Set<(s: any) => void>()
    constructor() { Gauge.all.push(this) }
    hydrate(s: any): void { this.n = s.n }
    subscribe(listener: (s: any) => void): () => void {
      this.listeners.add(listener)
      return () => { this.listeners.delete(listener) }
    }
    set(n: number): void {
      this.n = n
      for (const l of [...this.listeners]) l({ n })
    }
  }
  const Panel = model('Panel', { title: str, a: custom('Gauge', Gauge) })
  const make = (): any => {
    Gauge.all = []
    const c: any = createContainer(Panel, { input: { title: 't0', a: { $custom: 'Gauge', state: { n: 1 } } } as any, inverse: true } as any)
    const got: any[] = []
    c.subscribe((b: any) => got.push(b))
    return { c, got, gauge: Gauge.all[0] }
  }

  it('8d. the signal is a root transaction: state, number, the batch given after the held one at the release', () => {
    const h = make()
    const p = make()
    h.c.hold((root: any) => { root.title = 'H' })
    p.c.transaction((root: any) => { root.title = 'H' })
    h.gauge.set(5)
    p.gauge.set(5)
    expect(h.c.batchId).toBe(2)
    expect(h.c.getSnapshot()).toEqual(p.c.getSnapshot())
    expect(h.got).toHaveLength(0)
    expect(h.c.held.undoable).toBe(false)
    h.c.held.release()
    expect(h.got.map((b: any) => b.id)).toEqual([1, 2])
    expect(h.got).toEqual(p.got)
    expect(h.c.getHydration()).toEqual(p.c.getHydration())
  })
})

describe.each(['none', 'listener', 'both'] as Mode[])('[%s] release (HS9, HS11, HS15)', mode => {
  // 9
  it('9. release() twice, and on a spent handle: nothing; inside a transaction, in a wake phase, from a computed: HOLD_NOT_AT_REST', () => {
    const h = rig(mode)
    h.c.hold((root: any) => { root.name = 'H' })
    const handle = h.c.held

    // inside a transaction: refused, the transaction is not doomed, the step stays held
    h.c.transaction((root: any) => {
      expectCode(() => handle.release(), 'HOLD_NOT_AT_REST')
      root.tags.push('t')
    })
    expect(h.c.held).toBe(handle)
    expect(h.root.tags.toArray()).toEqual(['x', 'y', 't'])
    expect(h.got).toHaveLength(0)

    // from a computed
    const comp = h.c.computed(() => handle.release())
    expectCode(() => comp.get(), 'HOLD_NOT_AT_REST')
    expect(h.c.held).toBe(handle)

    // in a wake phase: the error of the observer goes to onError
    let armed = false
    h.c.autorun(() => {
      void h.root.name
      if (armed) handle.release()
    })
    armed = true
    h.c.transaction((root: any) => { root.name = 'W' })
    expect(h.errors).toHaveLength(1)
    expect((h.errors[0] as any).code).toBe('HOLD_NOT_AT_REST')
    expect(h.c.held).toBe(handle)
    expect(h.got).toHaveLength(0)
    armed = false

    // at rest: it leaves; the batches that waited are given in order
    handle.release()
    expect(h.c.held).toBeUndefined()
    if (LISTENING.includes(mode)) expect(h.got.map((b: any) => b.id)).toEqual([1, 2, 3])
    const calls = h.got.length
    const id = handle.id

    // twice, and a spent handle: nothing
    expect(() => handle.release()).not.toThrow()
    expect(h.got).toHaveLength(calls)
    expect(handle.undoable).toBe(false)
    expect(handle.undo()).toBe(false)
    expect(handle.id).toBe(id)
    expect(h.c.held).toBeUndefined()
    // a spent handle is not the next one, and is not harmful to it
    h.c.hold((root: any) => { root.name = 'next' })
    const next = h.c.held
    expect(next).not.toBe(handle)
    handle.release()
    expect(h.c.held).toBe(next)
    expect(h.got).toHaveLength(calls)
    next.release()
    expect(h.c.held).toBeUndefined()
  })

  it('9b. in C67a undo() answers false, changes nothing and leaves the step held; undoable is false', () => {
    const h = rig(mode)
    h.c.hold((root: any) => { root.name = 'H'; root.todos.shift() })
    const handle = h.c.held
    const before = JSON.stringify(h.c.getSnapshot())
    expect(handle.undoable).toBe(false)
    expect(handle.undo()).toBe(false)
    expect(h.c.held).toBe(handle)
    expect(h.c.batchId).toBe(1)
    expect(JSON.stringify(h.c.getSnapshot())).toBe(before)
    expect(h.got).toHaveLength(0)
    handle.release()
    expect(h.c.held).toBeUndefined()
    if (LISTENING.includes(mode)) expect(h.got.map((b: any) => b.id)).toEqual([1])
  })
})

describe('[listener] a listener that throws at the release (HS9)', () => {
  // 10
  it('10. onError receives it and every listener is called; without onError it is rethrown after every listener ran; a transaction called by a listener runs after', () => {
    // with onError
    const a = rig('listener')
    const later: any[] = []
    a.c.subscribe(() => { throw boom })
    a.c.subscribe((b: any) => later.push(b))
    a.c.hold((root: any) => { root.name = 'H' })
    expect(() => a.c.held.release()).not.toThrow()
    expect(a.errors).toEqual([boom])
    expect(a.got).toHaveLength(1)
    expect(later).toHaveLength(1) // called although the one before threw
    expect(a.c.held).toBeUndefined()
    expect(a.root.name).toBe('H')

    // without onError: rethrown to the caller of release, once every listener was called
    const b = createContainer(Board, { input: INPUT(), origin: 'o' } as any) as any
    const seen: any[] = []
    b.subscribe((x: any) => seen.push(['first', x.id]))
    b.subscribe(() => { throw boom })
    b.subscribe((x: any) => seen.push(['third', x.id]))
    b.hold((root: any) => { root.name = 'H' })
    const handle = b.held
    expect(thrown(() => handle.release())).toBe(boom)
    expect(seen).toEqual([['first', 1], ['third', 1]])
    expect(b.held).toBeUndefined()
    expect(b.root.name).toBe('H')

    // a transaction called by a listener is queued and runs after the release
    const d = rig('listener')
    const later2: any[] = []
    let queued: any = 'unset'
    let nameInListener: string | undefined
    d.c.subscribe((x: any) => {
      if (x.id !== 1) return
      queued = d.c.transaction((root: any) => { root.name = 'L' })
      nameInListener = d.root.name
    })
    d.c.subscribe((x: any) => later2.push(x.id))
    d.c.hold((root: any) => { root.name = 'H' })
    d.c.held.release()
    expect(queued).toBeUndefined()
    expect(nameInListener).toBe('H')
    expect(d.root.name).toBe('L')
    expect(d.c.batchId).toBe(2)
    expect(later2).toEqual([1, 2])
    expect(d.errors).toHaveLength(0)
  })
})

describe('[none] a batch that was not built is not built later (HS6)', () => {
  // 11
  it('11. nothing is built when nobody listens and alwaysEmit is off: the release calls nobody, a listener added while held receives nothing for that step', () => {
    const h = rig('none')
    const p = rig('none')
    h.c.hold((root: any) => { root.name = 'H'; root.todos.shift() })
    p.c.transaction((root: any) => { root.name = 'H'; root.todos.shift() })
    const late: any[] = []
    h.c.subscribe((b: any) => late.push(b))
    expect(h.c.batchId).toBe(1) // the number advances all the same
    h.c.held.release()
    expect(late).toHaveLength(0)
    // the next step is delivered, with the next number
    h.c.transaction((root: any) => { root.name = 'next' })
    p.c.transaction((root: any) => { root.name = 'next' })
    expect(late.map((b: any) => b.id)).toEqual([2])
    expect(h.c.getHydration()).toEqual(p.c.getHydration())
    same(h, p)
  })

  it('11b. with alwaysEmit the batch of the held step is built at its commit, and lastBatch is it at once', () => {
    const h = rig('always')
    h.c.hold((root: any) => { root.name = 'H' })
    expect(h.c.lastBatch.id).toBe(1)
    const late: any[] = []
    h.c.subscribe((b: any) => late.push(b)) // subscribed while held: receives the built batch at the release
    h.c.held.release()
    expect(late).toHaveLength(1)
    expect(late[0]).toBe(h.c.lastBatch)
  })
})

describe('memory after a release (HS9, HS17)', () => {
  // 12
  it('12. after the release an instance the step removed is collectable', async () => {
    v8.setFlagsFromString('--expose-gc')
    const gc: () => void = vm.runInNewContext('gc')
    expect(typeof gc).toBe('function')
    const WeakRefCtor = (globalThis as any).WeakRef
    expect(typeof WeakRefCtor).toBe('function')
    const c: any = createContainer(Board, { input: INPUT(), origin: 'o' } as any)
    c.subscribe(() => undefined)
    const refs: any[] = []
    const run = (): void => {
      refs.push(new WeakRefCtor(c.root.todos.at(0)))
      refs.push(new WeakRefCtor(c.root.archive.at(0)))
      c.hold((root: any) => { root.todos.shift(); root.archive.splice(0, 1) })
    }
    run()
    const handle = c.held
    handle.release()
    for (let i = 0; i < 5; i++) {
      await new Promise(resolve => setImmediate(resolve))
      gc()
    }
    expect(refs.map(r => r.deref())).toEqual([undefined, undefined])
    // the container is alive and well
    c.transaction((root: any) => { root.name = 'after' })
    expect(c.root.name).toBe('after')
  })
})

describe('[C67b] undoable and undo() (HS12, HS13 in the part that C67a leaves out): expected red until lot C67b', () => {
  const heldRig = (mode: Mode = 'listener'): { r: R; handle: any; before: string } => {
    const r = rig(mode)
    const before = JSON.stringify(r.c.getSnapshot())
    r.c.hold((root: any) => { root.name = 'H'; root.todos.shift(); root.tags.push('t') })
    return { r, handle: r.c.held, before }
  }

  it('C67b-1. undoable is true while held and no root transaction ran since the commit', () => {
    const { handle } = heldRig()
    expect(handle.undoable).toBe(true)
  })

  it('C67b-2. any root transaction since closes the undo for good: committed, refused, unchanged, failed; undo() then returns false and nothing moves', () => {
    const kinds: Array<(r: R) => void> = [
      r => { r.c.transaction((root: any) => { root.tags.push('later') }) },
      r => { r.c.transaction(() => refuse('no')) },
      r => { r.c.transaction((root: any) => { root.name = root.name }) },
      r => { r.c.transaction(() => { throw boom }) },
    ]
    for (const kind of kinds) {
      const { r, handle } = heldRig()
      try { kind(r) } catch { /* the failing kind throws */ }
      expect(handle.undoable).toBe(false)
      const snap = JSON.stringify(r.c.getSnapshot())
      const id = r.c.batchId
      expect(handle.undo()).toBe(false)
      expect(JSON.stringify(r.c.getSnapshot())).toBe(snap)
      expect(r.c.batchId).toBe(id)
      expect(r.c.held).toBe(handle) // still held, and released as usual
      handle.release()
      expect(r.c.held).toBeUndefined()
    }
  })

  it('C67b-3. a BATCH_GAP refused with the step held leaves undoable true', () => {
    const src: any = createContainer(Board, { hydration: copyOf(rig('listener').c.getHydration()), origin: 'src' } as any)
    const out: any[] = []
    src.subscribe((b: any) => out.push(b))
    for (let i = 0; i < 3; i++) src.transaction((root: any) => { root.tags.push(`s${i}`) })
    const { r, handle } = heldRig()
    expectCode(() => r.c.applyBatch(copyOf(out[2])), 'BATCH_GAP') // id 3 while the container is at 1
    expect(handle.undoable).toBe(true)
  })

  it('C67b-4. undo() returns true and gives the container the state of before: snapshot, hydration, batchId, held; no listener received the batch; the handle is spent', () => {
    const { r, handle, before } = heldRig('both')
    const twin = rig('both')
    const goneBefore = r.root.todos.at(0)
    expect(handle.undo()).toBe(true)
    expect(JSON.stringify(r.c.getSnapshot())).toBe(before)
    expect(r.c.getHydration()).toEqual(twin.c.getHydration())
    expect(r.c.batchId).toBe(0)
    expect(r.c.held).toBeUndefined()
    expect(r.got).toHaveLength(0)
    expect(isAlive(goneBefore)).toBe(true)
    expect(handle.undoable).toBe(false)
    expect(handle.undo()).toBe(false)
    expect(() => handle.release()).not.toThrow()
    // the next step has the number of the undone one
    r.c.transaction((root: any) => { root.name = 'next' })
    twin.c.transaction((root: any) => { root.name = 'next' })
    expect(r.got).toEqual(twin.got)
    expect(r.got.map((b: any) => b.id)).toEqual([1])
  })

  it('C67b-5. undo() in the wake phase of the commit of the held step, or from a computed: HOLD_NOT_AT_REST, the step stays undoable', () => {
    const r = rig('listener')
    let caught: any
    r.c.autorun(() => {
      void r.root.name
      if (r.c.held !== undefined) {
        try { r.c.held.undo() } catch (e) { caught = e }
      }
    })
    r.c.hold((root: any) => { root.name = 'H' })
    expect(caught).toBeInstanceOf(CrafterError)
    expect(caught.code).toBe('HOLD_NOT_AT_REST')
    const h2 = r.c.held
    expect(h2.undoable).toBe(true)
    const comp = r.c.computed(() => h2.undo())
    expectCode(() => comp.get(), 'HOLD_NOT_AT_REST')
    expect(r.c.held).toBe(h2)
    expect(h2.undo()).toBe(true)
  })
})
