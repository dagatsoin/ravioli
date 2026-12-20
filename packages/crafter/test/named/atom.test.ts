/**
 * `container.createAtom(name)`, `reportObserved()`, `reportChanged()` (spec/API.md section 3, "Net change of the open
 * transaction, and atoms", rules AT1 to AT9; choice 66, lot C66b; names decided by Daniel, 2026-12-20). Public API only.
 * Written before the code: red until `createAtom` exists (every case fails with "c.createAtom is not a function").
 * The numbers are those of the list of tests of choice 66. Not in this lot: an atom of an `observable()` container, a
 * module-level `createAtom`, an atom with a value; AT9 (no leak) has no test in the list.
 */
import { createContainer, CrafterError, idOf, isAlive, pathOf, refuse } from '../../src'
import { Board, boardRig, copyOf, expectCode, feed, Pair, replicaOf, rigOf, Todo, todo } from './fixtures'

const todoType = (_r: any): any => Todo

const boom = new Error('boom')

const pairRig = (): any => rigOf(Pair, { a: todo('a'), b: todo('b') } as any)

// ---- 0 to 3 -------------------------------------------------------------------------------------------------------

describe('the atom itself', () => {
  it('0. createAtom(name) keeps its name; a bad name throws INVALID_VALUE; two atoms may share a name; the name is in WRITE_OUTSIDE_STEP', () => {
    const { c } = boardRig()
    const a = c.createAtom('clock')
    expect(a.name).toBe('clock')
    expectCode(() => c.createAtom(), 'INVALID_VALUE')
    expectCode(() => c.createAtom(''), 'INVALID_VALUE')
    expectCode(() => c.createAtom(5), 'INVALID_VALUE')
    expectCode(() => c.createAtom(null), 'INVALID_VALUE')
    expectCode(() => c.createAtom({}), 'INVALID_VALUE')
    const twin = c.createAtom('clock')
    expect(twin.name).toBe('clock')
    expect(twin).not.toBe(a)
    let thrown: any
    try { a.reportChanged() } catch (e) { thrown = e }
    expect(thrown).toBeInstanceOf(CrafterError)
    expect(thrown.code).toBe('WRITE_OUTSIDE_STEP')
    expect(thrown.message).toContain('clock')
  })

  it('1. createAtom() returns a new atom at each call and writes nothing, anywhere', () => {
    const { c, root, batches } = boardRig()
    const seen = new Set<any>()
    const keep = (a: any): void => { seen.add(a) }
    // outside a transaction
    keep(c.createAtom('o'))
    keep(c.createAtom('o'))
    // inside one
    c.transaction(() => { keep(c.createAtom('in')) })
    // while observers wake
    let armed = false
    c.autorun(() => {
      void root.name
      if (armed) keep(c.createAtom('wake'))
    })
    armed = true
    c.transaction(() => { root.name = 'x' })
    armed = false
    expect(batches).toHaveLength(1)
    // from a computed (outside, then inside a transaction)
    const comp = c.computed(() => { keep(c.createAtom('comp')); return root.name })
    comp.get()
    c.transaction(() => { root.name = 'y'; comp.get() })
    expect(batches).toHaveLength(2)
    expect(seen.size).toBe(6)
    // creating atoms alone writes nothing
    const before = c.batchId
    c.createAtom('alone')
    expect(c.batchId).toBe(before)
    expect(c.lastBatch).toBeUndefined()
    // the ids of a transaction that creates atoms between two creates are those of the same one without them
    const withAtoms = boardRig()
    const without = boardRig()
    const ids = (r: any, atoms: boolean): string[] => {
      const out: string[] = []
      r.c.transaction(() => {
        const x = r.c.create(todoType(r), todo('x'))
        if (atoms) r.c.createAtom('between')
        const y = r.c.create(todoType(r), todo('y'))
        if (atoms) r.c.createAtom('between')
        r.root.todos.push(x)
        r.root.todos.push(y)
        out.push(idOf(x), idOf(y))
      })
      return out
    }
    expect(ids(withAtoms, true)).toEqual(ids(without, false))
    expect(withAtoms.c.getHydration()).toEqual(without.c.getHydration())
  })

  it('2. an atom is not a node: idOf and pathOf throw INVALID_VALUE, isAlive is false', () => {
    const { c } = boardRig()
    const a = c.createAtom('a')
    expectCode(() => idOf(a), 'INVALID_VALUE')
    expectCode(() => pathOf(a), 'INVALID_VALUE')
    expect(isAlive(a)).toBe(false)
    c.transaction(() => {
      expectCode(() => idOf(a), 'INVALID_VALUE')
      expect(isAlive(a)).toBe(false)
    })
  })

  it('3. reportObserved() outside an observer and inside untracked does nothing; reportChanged() outside a transaction, or in one of another container only, throws WRITE_OUTSIDE_STEP and wakes nobody', () => {
    const { c, root } = boardRig()
    const other = boardRig()
    const a = c.createAtom('a')
    expect(() => a.reportObserved()).not.toThrow()
    let runs = 0
    c.autorun(() => {
      void root.name
      runs++
      c.untracked(() => a.reportObserved())
    })
    let plain = 0
    c.autorun(() => { plain++; a.reportObserved() })
    expect(runs).toBe(1)
    expect(plain).toBe(1)
    expectCode(() => a.reportChanged(), 'WRITE_OUTSIDE_STEP')
    expectCode(() => other.c.transaction(() => { a.reportChanged() }), 'WRITE_OUTSIDE_STEP')
    expect(runs).toBe(1)
    expect(plain).toBe(1)
    // inside untracked: the autorun that only untracked-observed is not woken by a real change
    c.transaction(() => { a.reportChanged() })
    expect(runs).toBe(1)
    expect(plain).toBe(2)
  })
})

// ---- 4 to 6 -------------------------------------------------------------------------------------------------------

describe('waking', () => {
  it('4. an autorun that called reportObserved() runs once after the commit of a transaction that called reportChanged()', () => {
    const { c } = boardRig()
    const a = c.createAtom('a')
    const b = c.createAtom('b')
    let runs = 0
    c.autorun(() => { runs++; a.reportObserved() })
    expect(runs).toBe(1)
    c.transaction(() => {
      a.reportChanged()
      expect(runs).toBe(1) // not before the commit
    })
    expect(runs).toBe(2)
    c.transaction(() => { b.reportChanged() }) // not for another atom
    expect(runs).toBe(2)
    c.transaction(() => { a.reportChanged(); a.reportChanged(); a.reportChanged() }) // once for several
    expect(runs).toBe(3)
    c.transaction(() => { a.reportChanged(); c.transaction(() => { a.reportChanged() }) })
    expect(runs).toBe(4)
  })

  it('5. one wake phase: one run for a field and an atom, creation order, the new variable and the new field for everyone', () => {
    const { c, root } = boardRig()
    const a = c.createAtom('a')
    const log: string[] = []
    let v = 0
    const both = { runs: 0, seen: [] as any[] }
    c.autorun(() => { log.push('atom1'); a.reportObserved() })
    c.autorun(() => { log.push('field'); void root.name })
    c.autorun(() => { log.push('atom2'); a.reportObserved() })
    c.autorun(() => { both.runs++; both.seen.push([v, root.name]); a.reportObserved() })
    log.length = 0
    both.seen.length = 0
    both.runs = 0
    const subscriberSaw: any[] = []
    c.subscribe(() => { log.push('subscriber'); subscriberSaw.push([v, root.name]) })
    c.transaction(() => {
      v = 1
      root.name = 'x'
      a.reportChanged()
    })
    expect(both.runs).toBe(1)
    expect(log).toEqual(['subscriber', 'atom1', 'field', 'atom2'])
    expect(subscriberSaw).toEqual([[1, 'x']])
    expect(both.seen).toEqual([[1, 'x']])
    // the same, with only the atom changed
    log.length = 0
    c.transaction(() => { v = 2; a.reportChanged() })
    expect(log).toEqual(['atom1', 'atom2'])
    expect(both.seen[1]).toEqual([2, 'x'])
  })

  it('6. an atom is not the model: no batch, no number, no subscriber, state equal; with a field, the batch of the same transaction without the atoms', () => {
    const c: any = createContainer(Board, { input: { name: 'b', todos: [todo('t0')], archive: [], tags: ['x'] } as any, alwaysEmit: true })
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    const a = c.createAtom('a')
    let runs = 0
    c.autorun(() => { runs++; a.reportObserved() })
    c.transaction(() => { c.root.name = 'seed' })
    const snapshot = copyOf(c.getSnapshot())
    const hydration = copyOf(c.getHydration())
    const id = c.batchId
    const last = c.lastBatch
    batches.length = 0
    c.transaction(() => { a.reportChanged() })
    expect(runs).toBe(2)
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(id)
    expect(c.lastBatch).toBe(last)
    expect(c.getSnapshot()).toEqual(snapshot)
    expect(c.getHydration()).toEqual(hydration)
    expect(c.hasNetChange()).toBe(false)

    // with a field too
    const make = (): any => {
      const k: any = createContainer(Board, { input: { name: 'b', todos: [todo('t0')], archive: [], tags: ['x'] } as any, inverse: true })
      const got: any[] = []
      k.subscribe((b: any) => got.push(b))
      return { k, got }
    }
    const withAtom = make()
    const without = make()
    const at = withAtom.k.createAtom('a')
    withAtom.k.transaction((r: any) => { r.name = 'n'; at.reportChanged(); r.todos.push(withAtom.k.create(todoType(0), todo('new'))) })
    without.k.transaction((r: any) => { r.name = 'n'; r.todos.push(without.k.create(todoType(0), todo('new'))) })
    expect(withAtom.got).toHaveLength(1)
    expect(withAtom.got).toEqual(without.got)
    expect(withAtom.k.batchId).toBe(without.k.batchId)
    expect(withAtom.k.getHydration()).toEqual(without.k.getHydration())
  })
})

// ---- 7, 8 ---------------------------------------------------------------------------------------------------------

describe('undone with the transaction', () => {
  it('7. refused, thrown, doomed, a missed commit check: nobody wakes; the next committed change wakes', () => {
    const { c, root } = pairRig()
    const a = c.createAtom('a')
    let atomRuns = 0
    let fieldRuns = 0
    let compRuns = 0
    c.autorun(() => { atomRuns++; a.reportObserved() })
    c.autorun(() => { fieldRuns++; void root.a.title })
    const comp = c.computed(() => { compRuns++; a.reportObserved(); return 1 })
    comp.get()
    const settled = (): number[] => [atomRuns, fieldRuns, compRuns]
    const start = settled()
    expect(start).toEqual([1, 1, 1])

    // refused
    const r = c.transaction(() => { a.reportChanged(); return refuse('no') })
    expect(r.reason).toBe('no')
    // thrown
    expect(() => c.transaction(() => { a.reportChanged(); throw boom })).toThrow(boom)
    // doomed
    expectCode(() => c.transaction(() => {
      a.reportChanged()
      try { root.a.title = 5 } catch (e) { /* caught */ }
    }), 'TRANSACTION_DOOMED')
    // a missed commit check
    expectCode(() => c.transaction(() => { a.reportChanged(); root.a = root.b }), 'REQUIRED_SLOT_VACATED')
    expect(settled()).toEqual(start)
    comp.get()
    expect(compRuns).toBe(1) // still valid, not recomputed

    // nothing pending, nothing lost: a committed field change wakes the field reader only, then the atom
    c.transaction(() => { root.a.title = 'z' })
    expect(settled()).toEqual([1, 2, 1])
    c.transaction(() => { a.reportChanged() })
    expect(settled()).toEqual([2, 2, 1])
    comp.get()
    expect(compRuns).toBe(2)
  })

  it('8. nested: abandoned levels wake nobody at the root commit, kept ones wake at the root commit and never at their own close', () => {
    const { c, root } = boardRig()
    const a = c.createAtom('a')
    let runs = 0
    c.autorun(() => { runs++; a.reportObserved() })
    const settled = runs

    // abandoned: refused, thrown (caught), doomed (caught)
    c.transaction(() => { c.transaction(() => { a.reportChanged(); return refuse('no') }) })
    c.transaction(() => {
      try { c.transaction(() => { a.reportChanged(); throw boom }) } catch (e) { /* caught */ }
    })
    c.transaction(() => {
      try {
        c.transaction(() => {
          a.reportChanged()
          try { root.name = 5 } catch (e) { /* caught */ }
        })
      } catch (e) { expect((e as any).code).toBe('TRANSACTION_DOOMED') }
    })
    // three levels deep
    c.transaction(() => {
      c.transaction(() => {
        c.transaction(() => { a.reportChanged(); return refuse('deep') })
      })
    })
    // a kept one inside an abandoned one
    c.transaction(() => {
      c.transaction(() => {
        c.transaction(() => { a.reportChanged() })
        return refuse('outer')
      })
    })
    expect(runs).toBe(settled)

    // kept: wakes at the root commit, never at the close of the nested transaction
    c.transaction(() => {
      c.transaction(() => { a.reportChanged() })
      expect(runs).toBe(settled)
      c.transaction(() => { c.transaction(() => { a.reportChanged() }) })
      expect(runs).toBe(settled)
    })
    expect(runs).toBe(settled + 1)

    // a kept change next to an abandoned one: the root wakes once
    c.transaction(() => {
      c.transaction(() => { a.reportChanged() })
      c.transaction(() => { a.reportChanged(); return refuse('no') })
    })
    expect(runs).toBe(settled + 2)
  })
})

// ---- 9 to 11 ------------------------------------------------------------------------------------------------------

describe('computed values, trackers, disposers', () => {
  it('9. a computed that called reportObserved(): recomputed at its next read; its reader wakes only when its value differs', () => {
    const { c } = boardRig()
    const a = c.createAtom('a')
    let ext = 1
    let runs = 0
    const comp = c.computed(() => { runs++; a.reportObserved(); return ext })
    expect(comp.get()).toBe(1)
    expect(runs).toBe(1)
    expect(comp.get()).toBe(1)
    expect(runs).toBe(1)

    // after a committed change
    ext = 2
    c.transaction(() => { a.reportChanged() })
    expect(comp.get()).toBe(2)
    expect(runs).toBe(2)

    // inside the transaction after reportChanged()
    ext = 3
    c.transaction(() => {
      a.reportChanged()
      expect(comp.get()).toBe(3)
      expect(runs).toBe(3)
    })
    expect(comp.get()).toBe(3)

    // not recomputed after an undone transaction
    const base = runs
    ext = 4
    c.transaction(() => { a.reportChanged(); return refuse('no') })
    expect(comp.get()).toBe(3)
    expect(runs).toBe(base)

    // its reader wakes only when the value differs
    const seen: number[] = []
    c.autorun(() => { seen.push(comp.get()) })
    expect(seen).toEqual([3]) // the computed is still valid after the undone transaction (AT7): the cached 3
    c.transaction(() => { a.reportChanged() }) // ext is 4 now: the computed recomputes to 4, which differs
    expect(seen).toEqual([3, 4])
    c.transaction(() => { a.reportChanged() }) // ext unchanged: recomputes to 4, same value, the reader sleeps
    expect(seen).toEqual([3, 4])
    ext = 5
    c.transaction(() => { a.reportChanged() })
    expect(seen).toEqual([3, 4, 5])
  })

  it('10. a tracker whose tracked function called reportObserved() is invalidated once by a committed change', () => {
    const { c } = boardRig()
    const a = c.createAtom('a')
    let told = 0
    const t = c.tracker(() => { told++ })
    t.track(() => { a.reportObserved(); return 1 })
    expect(told).toBe(0)
    c.transaction(() => { a.reportChanged(); a.reportChanged() })
    expect(told).toBe(1)
    c.transaction(() => { a.reportChanged() }) // it is not re-armed: fn is never run again by Crafter
    expect(told).toBe(1)
    // an undone change tells nothing
    const t2 = c.tracker(() => { told++ })
    t2.track(() => { a.reportObserved() })
    c.transaction(() => { a.reportChanged(); return refuse('no') })
    expect(told).toBe(1)
    c.transaction(() => { a.reportChanged() })
    expect(told).toBe(2)
    t.dispose()
    t2.dispose()
  })

  it('11. an observer that stopped calling reportObserved(), and a disposed one, are not woken', () => {
    const { c, root } = boardRig()
    const a = c.createAtom('a')
    let watching = true
    let runs = 0
    c.autorun(() => {
      runs++
      void root.name
      if (watching) a.reportObserved()
    })
    let gone = 0
    const dispose = c.autorun(() => { gone++; a.reportObserved() })
    c.transaction(() => { a.reportChanged() })
    expect(runs).toBe(2)
    expect(gone).toBe(2)
    watching = false
    c.transaction(() => { root.name = 'x' }) // it re-runs and no longer observes the atom
    expect(runs).toBe(3)
    c.transaction(() => { a.reportChanged() })
    expect(runs).toBe(3)
    expect(gone).toBe(3)
    dispose()
    c.transaction(() => { a.reportChanged() })
    expect(gone).toBe(3)
  })
})

// ---- 12 to 14 -----------------------------------------------------------------------------------------------------

describe('two containers, errors, queued transactions', () => {
  it('12. an observer of one container never depends on an atom of the other; applyBatch on a replica changes no atom and wakes no observer of one', () => {
    const one = boardRig()
    const two = boardRig()
    const a1 = one.c.createAtom('one')
    let runsTwo = 0
    two.c.autorun(() => { runsTwo++; a1.reportObserved() })
    let runsOne = 0
    one.c.autorun(() => { runsOne++; a1.reportObserved() })
    one.c.transaction(() => { a1.reportChanged() })
    expect(runsOne).toBe(2)
    expect(runsTwo).toBe(1)
    two.c.transaction(() => { two.root.name = 'x' })
    expect(runsTwo).toBe(1)

    // a replica: the batch of the source changes the model, not the atom
    const source = boardRig()
    const replica = replicaOf(Board, source.c)
    const ar = replica.createAtom('r')
    let atomOnly = 0
    let field = 0
    replica.autorun(() => { atomOnly++; ar.reportObserved() })
    replica.autorun(() => { field++; void replica.root.name })
    source.c.transaction(() => { source.root.name = 'changed' })
    feed(replica, source.batches[0])
    expect(replica.root.name).toBe('changed')
    expect(field).toBe(2)
    expect(atomOnly).toBe(1)
    // an atom of the source does not travel
    const as = source.c.createAtom('s')
    source.c.transaction(() => { as.reportChanged(); source.root.name = 'again' })
    expect(source.batches).toHaveLength(2)
    feed(replica, source.batches[1])
    expect(atomOnly).toBe(1)
  })

  it('13. an observer woken by an atom that throws: rethrown to the caller after the phase, or given to onError', () => {
    const { c, root } = boardRig()
    const a = c.createAtom('a')
    let arm = false
    let other = 0
    c.autorun(() => { a.reportObserved(); if (arm) throw boom })
    c.autorun(() => { a.reportObserved(); other++ })
    arm = true
    expect(() => c.transaction(() => { root.name = 'x'; a.reportChanged() })).toThrow(boom)
    expect(other).toBe(2) // every observer ran, the commit stands
    expect(root.name).toBe('x')
    expect(c.batchId).toBe(1)

    const errors: unknown[] = []
    const k: any = createContainer(Board, { input: { name: 'b', todos: [], archive: [], tags: [] } as any, onError: (e: unknown) => { errors.push(e) } })
    const ka = k.createAtom('k')
    let karm = false
    k.autorun(() => { ka.reportObserved(); if (karm) throw boom })
    karm = true
    expect(() => k.transaction(() => { ka.reportChanged() })).not.toThrow()
    expect(errors).toEqual([boom])
  })

  it('14. a transaction queued while observers wake: its reportChanged() wakes in its own phase', () => {
    const { c, root } = boardRig()
    const a = c.createAtom('a')
    const log: string[] = []
    let armed = false
    c.autorun(() => {
      void root.name
      if (!armed) return
      armed = false
      log.push('queue')
      const r = c.transaction(() => { a.reportChanged(); log.push('queued ran') })
      expect(r).toBeUndefined()
      log.push('after queue call')
    })
    c.autorun(() => { a.reportObserved(); log.push('atom observer') })
    log.length = 0
    armed = true
    c.transaction(() => { root.name = 'x' })
    expect(log).toEqual(['queue', 'after queue call', 'queued ran', 'atom observer'])
    expect(c.batchId).toBe(1) // the queued transaction changed an atom only: no number
  })
})
