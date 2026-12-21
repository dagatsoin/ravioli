/**
 * `container.activity`: where the container is, i.e. what `container.transaction(fn)` would do if called at that
 * point (spec/API.md section 3, "Where the container is", AC1 to AC5; choice 70, lot C67c; numbers 1 to 9 are those of
 * the list of choice 70, the type test is test/types/activity.ts).
 * Public API only, through `any` so that the suite compiles before the member exists. Written before the code: every
 * case is red today because `container.activity` is `undefined`.
 *
 * Judged in the order of `transaction`: 'computed' (T27), else 'waking' (T26), else 'transaction' (nested), else
 * 'rest' (root, at once).
 */
import { createContainer, CrafterError, custom, idOf, model, refuse, str } from '../../src'
import { Board, copyOf, expectCode, feed, Todo, todo } from './fixtures'

type Activity = 'rest' | 'computed' | 'waking' | 'transaction'

interface R {
  c: any
  root: any
  batches: any[]
  errors: unknown[]
}

const INPUT = (): any => ({ name: 'b', todos: [todo('t0'), todo('t1')], archive: [], tags: ['x'] })

function rig(extra: any = {}): R {
  const errors: unknown[] = []
  const c: any = createContainer(Board, {
    input: INPUT(),
    origin: 'o',
    onError: (e: unknown) => { errors.push(e) },
    ...extra,
  } as any)
  const batches: any[] = []
  return { c, root: c.root, batches, errors }
}

describe('container.activity (choice 70)', () => {
  // 1
  it("1. at rest: 'rest' on a new container, after a transaction kept, refused, and one that threw, after a wake phase, and while a step is held", () => {
    const { c, root } = rig()
    expect(c.activity).toBe('rest')

    c.transaction(() => { root.name = 'kept' })
    expect(c.activity).toBe('rest')

    c.transaction(() => { root.name = 'refused'; return refuse('no') })
    expect(c.activity).toBe('rest')

    expect(() => c.transaction(() => { root.name = 'threw'; throw new Error('boom') })).toThrow('boom')
    expect(c.activity).toBe('rest')

    let woke = 0
    c.autorun(() => { void root.name; woke++ })
    const before = woke
    c.transaction(() => { root.name = 'wake' })
    expect(woke).toBe(before + 1)
    expect(c.activity).toBe('rest')

    c.hold(() => { root.name = 'held' })
    expect(c.held).toBeDefined()
    expect(c.activity).toBe('rest')
    c.held.release()
    expect(c.activity).toBe('rest')
  })

  // 2
  it("2. inside a transaction: 'transaction' in a root one, in a nested one, after a nested one is abandoned, in hold, in a queued transaction when it runs, in a doomed one; 'rest' once the root has returned", () => {
    const { c, root } = rig()
    const seen: Record<string, Activity> = {}

    c.transaction(() => {
      seen.root = c.activity
      c.transaction(() => { seen.nested = c.activity })
      c.transaction(() => { root.name = 'gone'; return refuse('no') })
      seen.afterAbandoned = c.activity
    })
    expect(seen).toEqual({ root: 'transaction', nested: 'transaction', afterAbandoned: 'transaction' })
    expect(c.activity).toBe('rest')

    c.hold(() => { seen.hold = c.activity; root.name = 'held' })
    expect(seen.hold).toBe('transaction')
    expect(c.activity).toBe('rest')
    c.held.release()

    // a queued transaction, when it runs
    let armed = false
    let queuedRet: unknown = 'unset'
    c.autorun(() => {
      void root.name
      if (armed) queuedRet = c.transaction(() => { seen.queued = c.activity })
    })
    armed = true
    c.transaction(() => { root.name = 'q' })
    armed = false
    expect(queuedRet).toBeUndefined()
    expect(seen.queued).toBe('transaction')
    expect(c.activity).toBe('rest')

    // a doomed one: an invalid write caught inside
    expectCode(() => c.transaction(() => {
      try { root.name = 5 } catch { /* caught: the transaction is doomed */ }
      seen.doomed = c.activity
    }), 'TRANSACTION_DOOMED')
    expect(seen.doomed).toBe('transaction')
    expect(c.activity).toBe('rest')
  })

  // 3
  it("3. while observers wake: 'waking' in an autorun woken by a step, in the first run of an autorun, in a batch listener, in the onInvalidate of a tracker; 'rest' once the call that woke them has returned", () => {
    const { c, root } = rig()
    const seen: Record<string, Activity[]> = { first: [], autorun: [], listener: [], tracker: [] }
    let armed = false

    c.autorun(() => {
      void root.name
      seen[armed ? 'autorun' : 'first'].push(c.activity)
    })
    expect(seen.first).toEqual(['waking']) // the first run
    expect(c.activity).toBe('rest')

    c.subscribe(() => { seen.listener.push(c.activity) })
    const t = c.tracker(() => { seen.tracker.push(c.activity) })
    t.track(() => root.name)
    armed = true

    c.transaction(() => { root.name = 'w' })
    expect(c.activity).toBe('rest')
    expect(seen.autorun).toEqual(['waking'])
    expect(seen.listener).toEqual(['waking'])
    expect(seen.tracker).toEqual(['waking'])
  })

  // 4
  it("4. from the function of a computed: 'computed' when it is read at rest, inside a transaction and by an autorun that wakes; the answer of the caller is back once get() returns, also when the function threw", () => {
    const { c, root } = rig()
    const inside: Activity[] = []
    const mk = (): any => c.computed(() => { inside.push(c.activity); return root.name.length })

    // at rest
    const a = mk()
    a.get()
    expect(inside).toEqual(['computed'])
    expect(c.activity).toBe('rest')

    // inside a transaction
    inside.length = 0
    const b = mk()
    const after: Activity[] = []
    c.transaction(() => { b.get(); after.push(c.activity) })
    expect(inside).toEqual(['computed'])
    expect(after).toEqual(['transaction'])

    // by an autorun that wakes (first run and a woken run)
    inside.length = 0
    after.length = 0
    const d = mk()
    c.autorun(() => { d.get(); after.push(c.activity) })
    c.transaction(() => { root.name = 'longer' })
    expect(inside).toEqual(['computed', 'computed'])
    expect(after).toEqual(['waking', 'waking'])
    expect(c.activity).toBe('rest')

    // the function threw: the caller's answer is back
    inside.length = 0
    const boom = (): any => c.computed(() => { inside.push(c.activity); throw new Error('boom') })
    expect(() => boom().get()).toThrow('boom')
    expect(inside).toEqual(['computed'])
    expect(c.activity).toBe('rest')
    const seenAfter: Activity[] = []
    c.transaction(() => {
      expect(() => boom().get()).toThrow('boom')
      seenAfter.push(c.activity)
    })
    expect(seenAfter).toEqual(['transaction'])
    let wakeAfter: Activity | undefined
    let armed = false
    c.autorun(() => {
      void root.name
      if (armed) {
        try { boom().get() } catch { /* caught */ }
        wakeAfter = c.activity
      }
    })
    armed = true
    c.transaction(() => { root.name = 'again' })
    armed = false
    expect(wakeAfter).toBe('waking')
  })

  // 5
  it('5. it tells what transaction would do: transaction(fn) called next runs at once as a root, is undone with the transaction around it, returns undefined and runs after the wake, throws TRANSACTION_IN_COMPUTED', () => {
    // 'rest': a root transaction, run at once
    {
      const { c, root } = rig()
      expect(c.activity).toBe('rest')
      let ran = false
      c.transaction(() => { root.name = 'now'; ran = true })
      expect(ran).toBe(true)
      expect(c.batchId).toBe(1)
      expect(root.name).toBe('now')
    }

    // 'transaction': a nested one, undone with the transaction around it
    {
      const { c, root } = rig()
      c.transaction(() => {
        expect(c.activity).toBe('transaction')
        c.transaction(() => { root.name = 'nested' })
        expect(root.name).toBe('nested')
        return refuse('around')
      })
      expect(root.name).toBe('b')
      expect(c.batchId).toBe(0)
    }

    // 'waking': queued, returns undefined, runs after the wake phase
    {
      const { c, root } = rig()
      let armed = false
      let ret: unknown = 'unset'
      let ranDuring: boolean | undefined
      let ran = false
      c.autorun(() => {
        void root.tags.length
        if (armed) {
          expect(c.activity).toBe('waking')
          ret = c.transaction(() => { root.name = 'queued'; ran = true })
          ranDuring = ran
        }
      })
      armed = true
      c.transaction(() => { root.tags.push('t') })
      armed = false
      expect(ret).toBeUndefined()
      expect(ranDuring).toBe(false)
      expect(ran).toBe(true)
      expect(root.name).toBe('queued')
    }

    // 'computed': throws TRANSACTION_IN_COMPUTED
    {
      const { c, root } = rig()
      const comp = c.computed(() => {
        expect(c.activity).toBe('computed')
        return c.transaction(() => { root.name = 'no' })
      })
      expectCode(() => comp.get(), 'TRANSACTION_IN_COMPUTED')
      expect(root.name).toBe('b')
    }
  })

  // 6
  it('6. a read without effect: read in an autorun and in a computed it adds no source; a transaction that reads it at every point gives the batch, the ids and the wake counts of the same one without it', () => {
    // no source: an autorun and a computed that read only `activity` never run again
    {
      const { c, root } = rig()
      expect(c.activity).toBe('rest')
      let runs = 0
      c.autorun(() => { void c.activity; runs++ })
      let computes = 0
      const comp = c.computed(() => { void c.activity; computes++; return 1 })
      comp.get()
      let obsRuns = 0
      c.autorun(() => { comp.get(); obsRuns++ })
      const r0 = runs
      const c0 = computes
      const o0 = obsRuns
      c.transaction(() => { root.name = 'x'; root.todos.push(c.create(Todo, todo('n'))) })
      c.transaction(() => { root.tags.push('y') })
      expect(runs).toBe(r0)
      expect(computes).toBe(c0)
      expect(obsRuns).toBe(o0)
    }

    // the twin: same script, one reads activity at every point
    const script = (probe: (c: any) => void): any => {
      const { c, root, batches } = rig()
      const wakes = { a: 0, comp: 0, listener: 0, tracker: 0 }
      const ids: string[] = []
      probe(c)
      c.subscribe((b: any) => { probe(c); wakes.listener++; batches.push(copyOf(b)) })
      c.autorun(() => { probe(c); void root.name; wakes.a++ })
      const comp = c.computed(() => { probe(c); return root.tags.length })
      c.autorun(() => { wakes.comp += comp.get() })
      const t = c.tracker(() => { probe(c); wakes.tracker++ })
      t.track(() => root.name)
      c.transaction(() => {
        probe(c)
        root.name = 'n1'
        probe(c)
        const made = c.create(Todo, todo('made'))
        root.todos.push(made)
        ids.push(idOf(made))
        c.transaction(() => { probe(c); root.tags.push('z'); probe(c) })
        c.transaction(() => { probe(c); root.tags.push('dropped'); return refuse('no') })
        probe(c)
      })
      probe(c)
      c.hold(() => { probe(c); root.name = 'n2' })
      probe(c)
      c.held.release()
      return { batchId: c.batchId, batches, ids, wakes, snapshot: c.getSnapshot() }
    }
    const without = script(() => undefined)
    const withRead = script(c => { void c.activity })
    expect(withRead.batchId).toBe(without.batchId)
    expect(withRead.batches).toEqual(without.batches)
    expect(withRead.ids).toEqual(without.ids)
    expect(withRead.wakes).toEqual(without.wakes)
    expect(withRead.snapshot).toEqual(without.snapshot)
    expect(without.batches.length).toBeGreaterThan(0)
  })

  // 7
  it("7. of this container only: inside a transaction of one container, in an observer of it and in a computed of it, another container answers 'rest'", () => {
    const a = rig()
    const b = rig()
    const seenB: Activity[] = []
    const seenA: Activity[] = []

    a.c.transaction(() => { seenB.push(b.c.activity); seenA.push(a.c.activity) })
    expect(seenB).toEqual(['rest'])
    expect(seenA).toEqual(['transaction'])

    let armed = false
    a.c.autorun(() => {
      void a.root.name
      if (armed) { seenB.push(b.c.activity); seenA.push(a.c.activity) }
    })
    armed = true
    a.c.transaction(() => { a.root.name = 'w' })
    armed = false
    expect(seenB).toEqual(['rest', 'rest'])
    expect(seenA).toEqual(['transaction', 'waking'])

    const comp = a.c.computed(() => { seenB.push(b.c.activity); seenA.push(a.c.activity); return 1 })
    comp.get()
    expect(seenB).toEqual(['rest', 'rest', 'rest'])
    expect(seenA).toEqual(['transaction', 'waking', 'computed'])

    // and the other way round: b is busy, a is at rest
    const seenA2: Activity[] = []
    b.c.transaction(() => { seenA2.push(a.c.activity) })
    const compB = b.c.computed(() => { seenA2.push(a.c.activity); return 1 })
    compB.get()
    expect(seenA2).toEqual(['rest', 'rest'])
  })

  // 8
  it("8. applyBatch: 'transaction' in a hydrate that it calls, 'waking' in a listener given the received batch", () => {
    class Gauge {
      static onHydrate: ((s: { n: number }) => void) | null = null
      n = 0
      listeners = new Set<(s: { n: number }) => void>()
      hydrate(s: { n: number }): void {
        if (Gauge.onHydrate !== null) Gauge.onHydrate(s)
        this.n = s.n
      }
      subscribe(l: (s: { n: number }) => void): () => void {
        this.listeners.add(l)
        return () => { this.listeners.delete(l) }
      }
      set(n: number): void {
        this.n = n
        for (const l of [...this.listeners]) l({ n })
      }
    }
    const Panel = model('ActivityPanel', { title: str, a: custom('ActivityGauge', Gauge) })
    const source: any = createContainer(Panel, {
      input: { title: 't', a: { $custom: 'ActivityGauge', state: { n: 1 } } } as any,
      origin: 's',
    } as any)
    const batches: any[] = []
    source.subscribe((b: any) => batches.push(b))
    const replica: any = createContainer(Panel, { hydration: copyOf(source.getHydration()), origin: 'r' } as any)

    const inHydrate: Activity[] = []
    const inListener: Activity[] = []
    replica.subscribe(() => { inListener.push(replica.activity) })
    source.root.a.set(7)
    expect(batches).toHaveLength(1)

    Gauge.onHydrate = () => { inHydrate.push(replica.activity) }
    try {
      feed(replica, batches[0])
    } finally {
      Gauge.onHydrate = null
    }
    expect(replica.root.a.n).toBe(7)
    expect(inHydrate.length).toBeGreaterThan(0)
    expect(inHydrate.every(x => x === 'transaction')).toBe(true)
    expect(inListener).toEqual(['waking'])
    expect(replica.activity).toBe('rest')
  })

  // 9
  describe('9. release() and undo() of a held step throw HOLD_NOT_AT_REST at the three points where the answer is not rest, and not where it is rest (AC2)', () => {
    for (const method of ['release', 'undo'] as const) {
      it(`${method}(): inside a transaction, in the wake phase of the commit, from a computed`, () => {
        // inside a transaction
        {
          const { c, root } = rig()
          c.hold(() => { root.name = 'H' })
          const handle = c.held
          c.transaction(() => {
            expect(c.activity).toBe('transaction')
            expectCode(() => handle[method](), 'HOLD_NOT_AT_REST')
          })
          expect(c.held).toBe(handle)
        }

        // in the wake phase of the commit of the held step: the error of the observer goes to onError
        {
          const { c, root, errors } = rig()
          const answers: Activity[] = []
          let armed = false
          c.autorun(() => {
            void root.name
            if (armed && c.held !== undefined) {
              answers.push(c.activity)
              c.held[method]()
            }
          })
          armed = true
          c.hold(() => { root.name = 'H' })
          armed = false
          expect(answers).toEqual(['waking'])
          expect(errors).toHaveLength(1)
          expect(errors[0]).toBeInstanceOf(CrafterError)
          expect((errors[0] as any).code).toBe('HOLD_NOT_AT_REST')
          expect(c.held).toBeDefined()
        }

        // from the function of a computed
        {
          const { c, root } = rig()
          c.hold(() => { root.name = 'H' })
          const handle = c.held
          const comp = c.computed(() => {
            expect(c.activity).toBe('computed')
            return handle[method]()
          })
          expectCode(() => comp.get(), 'HOLD_NOT_AT_REST')
          expect(c.held).toBe(handle)
        }
      })
    }

    it('at rest the answer is rest and neither undo() nor release() throws', () => {
      const { c, root } = rig()
      c.hold(() => { root.name = 'H' })
      expect(c.activity).toBe('rest')
      expect(c.held.undo()).toBe(true)
      expect(root.name).toBe('b')
      expect(c.held).toBeUndefined()

      c.hold(() => { root.name = 'H2' })
      expect(c.activity).toBe('rest')
      expect(() => c.held.release()).not.toThrow()
      expect(c.held).toBeUndefined()
    })
  })
})
