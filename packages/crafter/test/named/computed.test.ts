/**
 * Computed values: `container.computed(fn)` returns `{ get() }` (spec/API.md section 5, "Computed").
 * Lazy, cached, revalidated by stamp, compared by Object.is, readable inside a step, rolled back with the step.
 * Every test counts the runs of the function it gives to `computed`.
 */
import { createContainer } from '../../src'
import { Board, boardRig, expectCode, feed, replicaOf, Todo, todo } from './fixtures'

/** A computed over `name` and the number of tags, with a run counter. */
function counted(c: any, root: any): { comp: { get(): string }; runs: () => number } {
  let runs = 0
  const comp = c.computed(() => {
    runs++
    return `${root.name}/${root.tags.length}`
  })
  return { comp, runs: () => runs }
}

describe('computed: lazy and cached', () => {
  it('is not run at creation; the first get runs it, the second get does not', () => {
    const { c, root } = boardRig()
    const { comp, runs } = counted(c, root)
    expect(runs()).toBe(0)
    expect(comp.get()).toBe('b/2')
    expect(runs()).toBe(1)
    expect(comp.get()).toBe('b/2')
    expect(comp.get()).toBe('b/2')
    expect(runs()).toBe(1)
  })

  it('a computed that nobody reads is never evaluated by a commit', () => {
    const { c, root } = boardRig()
    const { comp, runs } = counted(c, root)
    comp.get()
    c.transaction(() => { root.name = 'x' })
    c.transaction(() => { root.tags.push('t') })
    expect(runs()).toBe(1) // nobody read it since: nothing ran
    expect(comp.get()).toBe('x/3')
    expect(runs()).toBe(2) // one run for both writes
  })

  it('a computed created inside a step is fine, and sees the state of the step', () => {
    const { c, root } = boardRig()
    let seen = ''
    c.transaction(() => {
      root.name = 'in step'
      const comp = c.computed(() => root.name.toUpperCase())
      seen = comp.get()
    })
    expect(seen).toBe('IN STEP')
  })
})

describe('computed: revalidation by stamp', () => {
  it('a write elsewhere does not re-run it; a write to one of its sources re-runs it at the next read, once', () => {
    const { c, root } = boardRig()
    const { comp, runs } = counted(c, root)
    comp.get()
    c.transaction(() => { root.todos.at(0).title = 'elsewhere'; root.archive.push(c.create(Todo, todo('z'))); root.scores.set('k', 1) })
    expect(comp.get()).toBe('b/2')
    expect(runs()).toBe(1)
    c.transaction(() => { root.tags.push('t') }) // a source (the length of tags)
    expect(runs()).toBe(1) // nothing runs at the commit: nobody reads
    expect(comp.get()).toBe('b/3')
    expect(comp.get()).toBe('b/3')
    expect(runs()).toBe(2)
  })

  it('writing a source back to the value it had (net unchanged) never changes what get returns', () => {
    const { c, root } = boardRig()
    const { comp } = counted(c, root)
    comp.get()
    c.transaction(() => { root.name = 'tmp'; root.name = 'b' })
    c.transaction(() => { root.name = 'b' })
    expect(comp.get()).toBe('b/2')
  })

  it('the sources are the ones of the last run: a branch that stops reading a slot stops depending on it', () => {
    const { c, root } = boardRig()
    const t = root.todos.at(0)
    let runs = 0
    const comp = c.computed(() => { runs++; return t.done ? t.title : root.name })
    expect(comp.get()).toBe('b')
    c.transaction(() => { t.done = true })
    expect(comp.get()).toBe('t0') // now reads the title, no longer the name
    expect(runs).toBe(2)
    c.transaction(() => { root.name = 'unread now' })
    expect(comp.get()).toBe('t0')
    expect(runs).toBe(2) // the name is not a source any more
    c.transaction(() => { t.title = 'T0' })
    expect(comp.get()).toBe('T0')
    expect(runs).toBe(3)
  })

  it('reading a list by position, by length and by iteration are three different sources', () => {
    const { c, root } = boardRig()
    let runs = 0
    const byLength = c.computed(() => { runs++; return root.todos.length })
    const byPosition = c.computed(() => { runs++; return root.todos.at(0).title })
    const byIteration = c.computed(() => { runs++; return root.todos.toArray().map((t: any) => t.title).join(',') })
    byLength.get(); byPosition.get(); byIteration.get()
    expect(runs).toBe(3)
    c.transaction(() => { root.todos.swap(1, 2) }) // order only
    byLength.get()
    byPosition.get()
    expect(runs).toBe(3)
    expect(byIteration.get()).toBe('t0,t2,t1')
    expect(runs).toBe(4)
    c.transaction(() => { root.todos.at(0).title = 'T0' }) // a leaf of an element
    byLength.get()
    expect(runs).toBe(4)
    expect(byPosition.get()).toBe('T0')
    expect(byIteration.get()).toBe('T0,t2,t1')
    expect(runs).toBe(6)
  })
})

describe('computed: the value is what counts', () => {
  it('a computed whose value did not change does not wake its readers nor re-run its dependents', () => {
    const { c, root } = boardRig()
    let longRuns = 0
    let labelRuns = 0
    const isLong = c.computed(() => { longRuns++; return root.name.length > 3 })
    const label = c.computed(() => { labelRuns++; return isLong.get() ? 'long' : 'short' })
    const seen: string[] = []
    c.autorun(() => { seen.push(label.get()) })
    expect(seen).toEqual(['short'])
    c.transaction(() => { root.name = 'abcd' }) // short to long: everything follows
    expect(seen).toEqual(['short', 'long'])
    expect([longRuns, labelRuns]).toEqual([2, 2])
    c.transaction(() => { root.name = 'abcde' }) // still long: isLong runs, its value is the same
    expect(longRuns).toBe(3)
    expect(labelRuns).toBe(2) // the dependent did not re-run
    expect(seen).toEqual(['short', 'long']) // the autorun did not run
  })

  it('an autorun that reads a computed runs once per commit that changes its value', () => {
    const { c, root } = boardRig()
    const { comp } = counted(c, root)
    const seen: string[] = []
    c.autorun(() => { seen.push(comp.get()) })
    c.transaction(() => { root.name = 'a'; root.name = 'b'; root.name = 'c'; root.tags.push('t') })
    expect(seen).toEqual(['b/2', 'c/3'])
    c.transaction(() => { root.todos.at(0).title = 'nothing to do with it' })
    expect(seen).toHaveLength(2)
  })

  it('by default the value is compared by content: an equal new object wakes nobody (decision of 2026-12-20)', () => {
    const { c, root } = boardRig()
    const comp = c.computed(() => ({ n: root.name.length }))
    let runs = 0
    c.autorun(() => { runs++; comp.get() })
    c.transaction(() => { root.name = 'x' }) // length 1 ('b' before): same content, a new object each run
    c.transaction(() => { root.name = 'y' })
    expect(runs).toBe(1)
  })

  it('with { compare: "reference" } the value is compared with Object.is: a computed that builds a new object each time wakes its readers each time', () => {
    const { c, root } = boardRig()
    const comp = c.computed(() => ({ n: root.name }), { compare: 'reference' })
    let runs = 0
    c.autorun(() => { runs++; comp.get() })
    c.transaction(() => { root.name = 'x' })
    c.transaction(() => { root.name = 'x' }) // not a change of the source: nothing recomputed, nobody woken
    expect(runs).toBe(2)
    c.transaction(() => { root.name = 'y' })
    expect(runs).toBe(3)
  })

  it('a computed that returns the very same object again does not wake its readers', () => {
    const { c, root } = boardRig()
    const shared = { fixed: true }
    const comp = c.computed(() => { void root.name; return shared })
    let runs = 0
    c.autorun(() => { runs++; comp.get() })
    c.transaction(() => { root.name = 'x' })
    expect(runs).toBe(1)
  })
})

describe('computed: the diamond', () => {
  it('A to B and C, B and C to D: one commit runs each of B, C, D once and the autorun on D once', () => {
    const { c, root } = boardRig()
    const evals = { b: 0, c: 0, d: 0 }
    const b = c.computed(() => { evals.b++; return `${root.name}-b` })
    const cc = c.computed(() => { evals.c++; return `${root.name}-c` })
    const d = c.computed(() => { evals.d++; return `${b.get()}+${cc.get()}` })
    const seen: string[] = []
    c.autorun(() => { seen.push(d.get()) })
    expect(seen).toEqual(['b-b+b-c'])
    expect(evals).toEqual({ b: 1, c: 1, d: 1 })
    c.transaction(() => { root.name = 'x'; root.name = 'y' })
    expect(seen).toEqual(['b-b+b-c', 'y-b+y-c'])
    expect(evals).toEqual({ b: 2, c: 2, d: 2 })
  })

  it('a diamond whose two branches change in opposite ways but whose join value is the same wakes nobody', () => {
    const { c, root } = boardRig()
    const left = c.computed(() => root.tags.length)
    const right = c.computed(() => root.scores.size)
    const sum = c.computed(() => left.get() + right.get())
    let runs = 0
    c.autorun(() => { runs++; sum.get() })
    c.transaction(() => { root.tags.push('t'); root.scores.set('k', 1) }) // 2 + 0 becomes 3 + 1
    expect(runs).toBe(2)
    c.transaction(() => { root.tags.push('u'); root.scores.delete('k') }) // left 3 to 4, right 1 to 0: the sum stays 4
    expect(runs).toBe(2)
  })
})

describe('computed: reading inside a step', () => {
  it('sees the state of the step, as often as needed; the last value stays valid after the commit', () => {
    const { c, root } = boardRig()
    const { comp, runs } = counted(c, root)
    comp.get()
    c.transaction(() => {
      root.name = 'zz'
      expect(comp.get()).toBe('zz/2')
      root.tags.push('t')
      expect(comp.get()).toBe('zz/3')
      expect(comp.get()).toBe('zz/3')
      root.name = 'yy'
      expect(comp.get()).toBe('yy/3')
    })
    expect(runs()).toBe(4) // the first read plus one run per read that came after a write
    expect(comp.get()).toBe('yy/3')
    expect(runs()).toBe(4) // the cache of the last in-step read is still valid
  })

  it('an autorun that reads it is not run inside the step, only after the commit, with the final value', () => {
    const { c, root } = boardRig()
    const { comp } = counted(c, root)
    const seen: string[] = []
    c.autorun(() => { seen.push(comp.get()) })
    c.transaction(() => {
      root.name = 'one'
      comp.get()
      root.name = 'two'
      expect(seen).toEqual(['b/2'])
    })
    expect(seen).toEqual(['b/2', 'two/2'])
  })
})

describe('computed: a refused step', () => {
  it('gives the cache back: no re-run at the next read, the value is the one of before', () => {
    const { c, root } = boardRig()
    const { comp, runs } = counted(c, root)
    expect(comp.get()).toBe('b/2')
    expect(() => c.transaction(() => {
      root.name = 'q'
      expect(comp.get()).toBe('q/2')
      throw new Error('refused')
    })).toThrow()
    expect(runs()).toBe(2) // the in-step read ran it
    expect(comp.get()).toBe('b/2')
    expect(runs()).toBe(2) // the cache of before the step came back: no run
  })

  it('gives the old sources back even when a branch changed its dependencies inside the step', () => {
    const { c, root } = boardRig()
    const t = root.todos.at(0)
    let runs = 0
    const comp = c.computed(() => { runs++; return t.done ? t.title : root.name })
    expect(comp.get()).toBe('b')
    expect(runs).toBe(1)
    expect(() => c.transaction(() => {
      t.done = true
      expect(comp.get()).toBe('t0') // now depends on done and title
      throw new Error('refused')
    })).toThrow()
    expect(runs).toBe(2)
    expect(comp.get()).toBe('b')
    expect(runs).toBe(2) // no re-run
    c.transaction(() => { t.title = 'T0' }) // not a source of the restored dependencies
    expect(comp.get()).toBe('b')
    expect(runs).toBe(2)
    c.transaction(() => { root.name = 'changed' }) // a source again
    expect(comp.get()).toBe('changed')
    expect(runs).toBe(3)
  })

  it('runs no reader and evaluates no computed on its own', () => {
    const { c, root } = boardRig()
    const { comp, runs } = counted(c, root)
    const seen: string[] = []
    c.autorun(() => { seen.push(comp.get()) })
    expect(runs()).toBe(1)
    expect(() => c.transaction(() => { root.name = 'x'; root.tags.push('t'); throw new Error('refused') })).toThrow()
    expect(seen).toEqual(['b/2'])
    expect(runs()).toBe(1) // not evaluated by the rollback
    c.transaction(() => { root.name = 'y' })
    expect(seen).toEqual(['b/2', 'y/2'])
  })

  it('a computed read in a nested transaction that fails and is caught: the value of the restored state', () => {
    const { c, root } = boardRig()
    const { comp, runs } = counted(c, root)
    comp.get()
    expect(() => c.transaction(() => {
      try {
        c.transaction(() => { root.name = 'inner'; comp.get(); throw new Error('inner') })
      } catch (e) { /* caught: the root transaction goes on */ }
    })).not.toThrow()
    expect(runs()).toBe(2)
    expect(comp.get()).toBe('b/2')
    // T17: `get()` may run `fn` once more than without the nested transaction, never once less
    expect([2, 3]).toContain(runs())
  })
})

describe('computed: on a replica', () => {
  it('follows the batches: re-run after applyBatch at the next read, readers woken once', () => {
    const { c, root, batches } = boardRig()
    const replica = replicaOf(Board, c)
    let runs = 0
    const comp = replica.computed(() => { runs++; return `${replica.root.name}/${replica.root.tags.length}` })
    const seen: string[] = []
    replica.autorun(() => { seen.push(comp.get()) })
    c.transaction(() => { root.name = 'n'; root.tags.push('t') })
    feed(replica, batches[0])
    expect(seen).toEqual(['b/2', 'n/3'])
    expect(runs).toBe(2)
    c.transaction(() => { root.todos.at(0).title = 'elsewhere' })
    feed(replica, batches[1])
    expect(seen).toHaveLength(2)
    expect(runs).toBe(2)
  })

  it('a refused batch gives the cache back', () => {
    const { c } = boardRig()
    const replica = replicaOf(Board, c)
    let runs = 0
    const comp = replica.computed(() => { runs++; return replica.root.name })
    comp.get()
    expectCode(() => replica.applyBatch({ id: 1, origin: 'p', patches: [{ op: 'replace', path: '/name', value: 'half' }, { op: 'remove', path: '/todos/none' }] }), 'BAD_PATCH')
    expect(comp.get()).toBe('b')
    expect(runs).toBe(1)
  })
})

describe('computed: a function that throws (choice 34)', () => {
  /** A computed that throws while `root.name` is 'bad', with a run counter. */
  function fragile(c: any, root: any): { comp: { get(): string }; runs: () => number } {
    let runs = 0
    const comp = c.computed(() => {
      runs++
      if (root.name === 'bad') throw new Error('cannot compute')
      return `ok:${root.name}`
    })
    return { comp, runs: () => runs }
  }

  it('get rethrows the error of the function, and every get re-runs it while the cause stays', () => {
    const { c, root } = boardRig()
    const { comp, runs } = fragile(c, root)
    expect(comp.get()).toBe('ok:b')
    c.transaction(() => { root.name = 'bad' })
    expect(() => comp.get()).toThrow('cannot compute')
    expect(runs()).toBe(2)
    expect(() => comp.get()).toThrow('cannot compute') // no value kept: nothing cached to return
    expect(runs()).toBe(3)
  })

  it('it keeps no value: the previous good value is not returned after a failure', () => {
    const { c, root } = boardRig()
    const { comp } = fragile(c, root)
    comp.get()
    c.transaction(() => { root.name = 'bad' })
    let got: unknown = 'untouched'
    try { got = comp.get() } catch (e) { /* expected */ }
    expect(got).toBe('untouched')
  })

  it('once the cause is fixed, the next get recomputes and returns the right value', () => {
    const { c, root } = boardRig()
    const { comp, runs } = fragile(c, root)
    c.transaction(() => { root.name = 'bad' })
    expect(() => comp.get()).toThrow()
    c.transaction(() => { root.name = 'fixed' })
    expect(comp.get()).toBe('ok:fixed')
    expect(comp.get()).toBe('ok:fixed')
    expect(runs()).toBe(2) // the failed first read, then one good run, cached
  })

  it('a failure on the very first get leaves it usable', () => {
    const { c, root } = boardRig()
    c.transaction(() => { root.name = 'bad' })
    const { comp } = fragile(c, root)
    expect(() => comp.get()).toThrow('cannot compute')
    c.transaction(() => { root.name = 'good' })
    expect(comp.get()).toBe('ok:good')
  })

  it('a computed that reads a failing computed fails the same way, and recovers with it', () => {
    const { c, root } = boardRig()
    const { comp } = fragile(c, root)
    const outer = c.computed(() => comp.get().toUpperCase())
    expect(outer.get()).toBe('OK:B')
    c.transaction(() => { root.name = 'bad' })
    expect(() => outer.get()).toThrow('cannot compute')
    c.transaction(() => { root.name = 'z' })
    expect(outer.get()).toBe('OK:Z')
  })

  it('an autorun that reads it and throws does not break the other observers, and the commit stands', () => {
    const errors: unknown[] = []
    const { c: c0 } = boardRig()
    const c: any = c0
    const root = c.root
    const { comp } = fragile(c, root)
    const healthy: string[] = []
    const failing: string[] = []
    c.autorun(() => { failing.push(comp.get()) })
    c.autorun(() => { healthy.push(root.name) })
    // decision of 2026-12-17 (choice 34 completed): with no onError, the error of an observer is rethrown to the
    // caller of the step once every observer has run; the commit stands.
    try {
      c.transaction(() => { root.name = 'bad' })
    } catch (e) {
      errors.push(e)
    }
    expect(errors).toHaveLength(1)
    expect((errors[0] as Error).message).toBe('cannot compute')
    expect(root.name).toBe('bad') // the commit is not undone by an observer
    expect(healthy).toEqual(['b', 'bad']) // the other observer woke normally
    c.transaction(() => { root.name = 'back' })
    expect(healthy).toEqual(['b', 'bad', 'back'])
    expect(failing).toEqual(['ok:b', 'ok:back']) // the failing autorun is woken again once it can succeed
  })

  it('the failure of an autorun is reported to onError when one is given', () => {
    const errors: unknown[] = []
    const c2: any = createContainer(Board, { input: { name: 'b', todos: [], archive: [], tags: [] } as any, onError: (e: unknown) => errors.push(e) })
    const { comp } = fragile(c2, c2.root)
    c2.autorun(() => { comp.get() })
    c2.transaction(() => { c2.root.name = 'bad' })
    expect(errors).toHaveLength(1)
    expect((errors[0] as Error).message).toBe('cannot compute')
    expect(c2.root.name).toBe('bad')
  })

  it('a refused step that made the computed throw inside gives the cache back', () => {
    const { c, root } = boardRig()
    const { comp, runs } = fragile(c, root)
    comp.get()
    expect(() => c.transaction(() => {
      root.name = 'bad'
      try { comp.get() } catch (e) { /* the error is the computed's */ }
      throw new Error('refused')
    })).toThrow('refused')
    expect(runs()).toBe(2)
    expect(comp.get()).toBe('ok:b')
    expect(runs()).toBe(2)
  })
})

describe('computed: independent containers', () => {
  it('a computed belongs to its container: another container does not feed it', () => {
    const one = boardRig()
    const two = boardRig()
    let runs = 0
    const comp = one.c.computed(() => { runs++; return one.root.name })
    comp.get()
    two.c.transaction(() => { two.root.name = 'other' })
    expect(comp.get()).toBe('b')
    expect(runs).toBe(1)
  })
})
