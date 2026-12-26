/**
 * `activity` on `FreeContainer` (spec/API.md section 3, "Where the container is", AC1 to AC4; asked by DV25 of
 * packages/ravioli-next/spec/VIEWS.md, ruling I8): the read `Container` has, answered from the free container's own kernel.
 * Each situation is run on a model `Container` (which has the read: the oracle) and on a free container, with one
 * expected value for both. Through `any` so that the suite compiles before the member exists.
 */
import { createContainer, createFreeContainer, model, num } from '../src'

type Activity = 'rest' | 'computed' | 'waking' | 'transaction'

const Pair = model('FreeActivityPair', { a: num, b: num })

interface Subject {
  /** what is read: the container */
  view: any
  /** one root step that sets `a`; `inside` runs within it, before the write */
  write(a: number, inside?: () => void): void
  apply(batch: any): void
  /** a second container of the same kind, made from the hydration of this one */
  replica(): Subject
}

interface Options {
  hydration?: any
  onError?: (e: unknown) => void
}

const modelSubject = (options: Options = {}): Subject => {
  const c: any = createContainer(Pair, {
    ...(options.hydration === undefined ? { input: { a: 0, b: 0 } } : { hydration: options.hydration }),
    origin: options.hydration === undefined ? 'src' : 'replica',
    onError: options.onError,
  } as any)
  return {
    view: c,
    write: (a, inside) => {
      c.transaction(() => {
        inside?.()
        c.root.a = a
      })
    },
    apply: batch => { c.applyBatch(batch) },
    replica: () => modelSubject({ hydration: c.getHydration() }),
  }
}

const freeSubject = (options: Options = {}): Subject => {
  const owner: any = createFreeContainer<any>({
    ...(options.hydration === undefined ? { input: { a: 0, b: 0 } } : { hydration: options.hydration }),
    origin: options.hydration === undefined ? 'src' : 'replica',
    onError: options.onError,
  })
  return {
    view: owner.container,
    write: (a, inside) => {
      owner.writeStep([], () => {
        inside?.()
        return { a, b: 0 }
      })
    },
    apply: batch => { owner.applyBatch(batch) },
    replica: () => freeSubject({ hydration: owner.container.getHydration() }),
  }
}

const SUBJECTS: Array<[string, (options?: Options) => Subject]> = [
  ['model Container', modelSubject],
  ['FreeContainer', freeSubject],
]

describe.each(SUBJECTS)('activity of a %s', (_name, make) => {
  const act = (s: Subject): Activity => s.view.activity

  it("'rest' on a new container, on one made from a hydration, after a step, and after a step that threw", () => {
    const s = make()
    expect(act(s)).toBe('rest')
    expect(act(s.replica())).toBe('rest')
    s.write(1)
    expect(act(s)).toBe('rest')
    expect(() => s.write(2, () => { throw new Error('boom') })).toThrow('boom')
    expect(act(s)).toBe('rest')
    expect(s.view.root.a).toBe(1)
  })

  it("'transaction' inside a step; 'computed' in a computed read there, then 'transaction' again", () => {
    const s = make()
    const seen: Activity[] = []
    const comp = s.view.computed(() => { seen.push(act(s)); return s.view.root.a })
    s.write(1, () => {
      seen.push(act(s))
      comp.get()
      seen.push(act(s))
    })
    expect(seen).toEqual(['transaction', 'computed', 'transaction'])
  })

  it("'computed' in a computed read at rest; the answer is back once get() returns, also when the function threw", () => {
    const s = make()
    const seen: Activity[] = []
    s.view.computed(() => { seen.push(act(s)); return 1 }).get()
    expect(act(s)).toBe('rest')
    const boom = s.view.computed(() => { seen.push(act(s)); throw new Error('boom') })
    expect(() => boom.get()).toThrow('boom')
    expect(act(s)).toBe('rest')
    expect(seen).toEqual(['computed', 'computed'])
  })

  it("'waking' during the first run of an autorun; 'computed' in a computed read there", () => {
    const s = make()
    const seen: Activity[] = []
    const comp = s.view.computed(() => { seen.push(act(s)); return 1 })
    s.view.autorun(() => {
      seen.push(act(s))
      comp.get()
      seen.push(act(s))
    })
    expect(seen).toEqual(['waking', 'computed', 'waking'])
    expect(act(s)).toBe('rest')
  })

  it("'waking' in a listener, an autorun and the onInvalidate of a tracker woken by a landing", () => {
    const s = make()
    const seen: Record<string, Activity[]> = { listener: [], autorun: [], tracker: [] }
    let armed = false
    s.view.subscribe(() => { seen.listener.push(act(s)) })
    s.view.autorun(() => {
      void s.view.root.a
      if (armed) seen.autorun.push(act(s))
    })
    s.view.tracker(() => { seen.tracker.push(act(s)) }).track(() => s.view.root.a)
    armed = true
    s.write(1)
    expect(seen).toEqual({ listener: ['waking'], autorun: ['waking'], tracker: ['waking'] })
    expect(act(s)).toBe('rest')
  })

  it("a landing queued during a wake: 'waking' where it is asked, 'transaction' in its step, 'waking' in the readers it wakes from Crafter's queue, 'rest' after", () => {
    const s = make()
    const seen: Record<string, Activity[]> = { asked: [], step: [], listener: [], autorun: [], tracker: [] }
    let armed = false
    s.view.subscribe(() => { seen.listener.push(act(s)) })
    s.view.autorun(() => {
      void s.view.root.a
      if (armed) seen.autorun.push(act(s))
    })
    s.view.tracker(() => { seen.tracker.push(act(s)) }).track(() => s.view.root.a)
    armed = true
    let done = false
    s.view.autorun(() => {
      if (done) return
      done = true
      seen.asked.push(act(s))
      s.write(1, () => { seen.step.push(act(s)) })
      seen.asked.push(act(s))
    })
    expect(seen).toEqual({
      asked: ['waking', 'waking'],
      step: ['transaction'],
      listener: ['waking'],
      autorun: ['waking'],
      tracker: ['waking'],
    })
    expect(act(s)).toBe('rest')
  })

  it("'rest' in the onError of a queued step refused while another is still queued: a step asked there runs at once", () => {
    const boom = new Error('refused')
    const seen: unknown[] = []
    let secondRan = false
    const s: Subject = make({
      onError: e => {
        seen.push(['onError', e, act(s), secondRan])
        s.write(3, () => { seen.push(['asked from onError', act(s)]) })
        seen.push(['after', act(s), s.view.root.a, secondRan])
      },
    })
    let done = false
    s.view.autorun(() => {
      if (done) return
      done = true
      s.write(1, () => { throw boom })
      s.write(2, () => { secondRan = true })
    })
    expect(seen).toEqual([
      ['onError', boom, 'rest', false],
      ['asked from onError', 'transaction'],
      ['after', 'rest', 3, false],
    ])
    expect(secondRan).toBe(true)
    expect(s.view.root.a).toBe(2)
    expect(act(s)).toBe('rest')
  })

  it("'waking' in the onError that a throwing reader reaches; 'rest' after the call", () => {
    const seen: Activity[] = []
    const s: Subject = make({ onError: () => { seen.push(act(s)) } })
    s.view.subscribe(() => { throw new Error('reader') })
    s.write(1)
    expect(seen).toEqual(['waking'])
    expect(act(s)).toBe('rest')
  })

  it("applyBatch: 'waking' in a listener given the received batch", () => {
    const source = make()
    const replica = source.replica()
    const batches: any[] = []
    source.view.subscribe((b: any) => { batches.push(b) })
    source.write(1)
    const seen: Activity[] = []
    replica.view.subscribe(() => { seen.push(act(replica)) })
    replica.apply(batches[0])
    expect(seen).toEqual(['waking'])
    expect(replica.view.root.a).toBe(1)
    expect(act(replica)).toBe('rest')
  })

  it('a read is not tracked and moves no number', () => {
    const s = make()
    let runs = 0
    s.view.autorun(() => { void s.view.activity; runs++ })
    const number = s.view.batchId
    expect(act(s)).toBe('rest')
    expect(s.view.batchId).toBe(number)
    s.write(1)
    expect(runs).toBe(1)
  })
})

describe('activity of a FreeContainer: its own kernel', () => {
  it("'transaction' while reconcile reads its entry", () => {
    const owner: any = createFreeContainer<any>({ input: { a: 0 } })
    const seen: Activity[] = []
    owner.reconcile({ get a() { seen.push(owner.container.activity); return 1 } })
    expect(seen.length).toBeGreaterThan(0)
    expect(seen.every(x => x === 'transaction')).toBe(true)
    expect(owner.container.activity).toBe('rest')
  })

  it('two free containers and a model Container do not show in each other (AC4)', () => {
    const subjects = [freeSubject(), freeSubject(), modelSubject()]
    const all = (): Activity[] => subjects.map(s => s.view.activity)
    const [one, two, third] = subjects

    const inStep: Activity[][] = []
    one.write(1, () => { inStep.push(all()) })
    two.write(1, () => { inStep.push(all()) })
    third.write(1, () => { inStep.push(all()) })
    expect(inStep).toEqual([
      ['transaction', 'rest', 'rest'],
      ['rest', 'transaction', 'rest'],
      ['rest', 'rest', 'transaction'],
    ])

    let inWake: Activity[] = []
    one.view.autorun(() => { inWake = all() })
    expect(inWake).toEqual(['waking', 'rest', 'rest'])

    let inComputed: Activity[] = []
    two.view.computed(() => { inComputed = all(); return 1 }).get()
    expect(inComputed).toEqual(['rest', 'computed', 'rest'])
  })

  it("the model's step shows nothing of the representation's wake, and the reverse (DV25, case 2)", () => {
    const repr = freeSubject()
    const source = modelSubject()
    const seen: Activity[][] = []
    let done = false
    repr.view.autorun(() => {
      if (done) return
      done = true
      seen.push([repr.view.activity, source.view.activity])
      source.write(1, () => { seen.push([repr.view.activity, source.view.activity]) })
    })
    expect(seen).toEqual([['waking', 'rest'], ['waking', 'transaction']])
  })
})
