/** Observers (autorun): wake rules, creation inside a step, writes at wake-up (spec/API.md section 5 and plan "Observers"). */
import { createContainer, idOf, isAlive, list, model, num } from '../../src'
import { Board, boardRig, expectCode, feed, replicaOf, rigOf, Todo, todo } from './fixtures'

describe('autorun basics', () => {
  it('runs once at creation outside a step', () => {
    const { c, root } = boardRig()
    let runs = 0
    c.autorun(() => { runs++; void root.name })
    expect(runs).toBe(1)
  })

  it('runs once per commit even if the read slot is written many times', () => {
    const { c, root } = boardRig()
    const seen: string[] = []
    c.autorun(() => { seen.push(root.name) })
    c.transaction(() => { root.name = 'a'; root.name = 'b'; root.name = 'c' })
    expect(seen).toEqual(['b', 'c'])
  })

  it('does not run when the net value is unchanged (a to b to a, same value rewritten)', () => {
    const { c, root } = boardRig()
    let runs = 0
    c.autorun(() => { runs++; void root.name })
    c.transaction(() => { root.name = 'x'; root.name = 'b' })
    c.transaction(() => { root.name = 'b' })
    expect(runs).toBe(1)
  })

  it('does not run when something else is written', () => {
    const { c, root } = boardRig()
    let runs = 0
    c.autorun(() => { runs++; void root.name })
    c.transaction(() => { root.todos.at(0).title = 'zz'; root.tags.push('k') })
    expect(runs).toBe(1)
  })

  it('never runs during a step, only after the commit; a subscriber hears the batch before observers wake', () => {
    const { c, root } = boardRig()
    const order: string[] = []
    c.subscribe(() => order.push('batch'))
    c.autorun(() => { void root.name; order.push('run') })
    order.length = 0
    c.transaction(() => {
      root.name = 'later'
      order.push('in-step')
    })
    expect(order).toEqual(['in-step', 'batch', 'run'])
  })

  it('never runs on a refused step', () => {
    const { c, root } = boardRig()
    let runs = 0
    c.autorun(() => { runs++; void root.name })
    expect(() => c.transaction(() => { root.name = 'x'; throw new Error('no') })).toThrow()
    expect(runs).toBe(1)
  })

  it('the disposer stops the runs', () => {
    const { c, root } = boardRig()
    let runs = 0
    const stop = c.autorun(() => { runs++; void root.name })
    stop()
    c.transaction(() => { root.name = 'x' })
    expect(runs).toBe(1)
  })

  it('each of several autoruns runs once per commit', () => {
    const { c, root } = boardRig()
    const runs = [0, 0, 0]
    c.autorun(() => { runs[0]++; void root.name })
    c.autorun(() => { runs[1]++; void root.name; void root.tags.length })
    c.autorun(() => { runs[2]++; void root.tags.length })
    c.transaction(() => { root.name = 'n'; root.tags.push('t') })
    expect(runs).toEqual([2, 2, 2])
  })
})

describe('what a list read subscribes to', () => {
  it('length: woken by push/pop, not by a swap or a move', () => {
    const { c, root } = boardRig()
    let runs = 0
    c.autorun(() => { runs++; void root.todos.length })
    c.transaction(() => { root.todos.swap(0, 2) })
    c.transaction(() => { root.todos.move(0, 1) })
    expect(runs).toBe(1)
    c.transaction(() => { root.todos.pop() })
    expect(runs).toBe(2)
  })

  it('at(0): woken when the occupant of position 0 changes, not by a push at the end', () => {
    const { c, root } = boardRig()
    const seen: string[] = []
    c.autorun(() => { seen.push(root.todos.at(0).title) })
    c.transaction(() => { root.todos.push(c.create(Todo, todo('end'))) })
    expect(seen).toEqual(['t0'])
    c.transaction(() => { root.todos.swap(0, 1) })
    expect(seen).toEqual(['t0', 't1'])
    c.transaction(() => { root.todos.at(0).title = 'T1' })
    expect(seen).toEqual(['t0', 't1', 'T1'])
  })

  it('a swap of two elements equal in value still wakes a reader of the position (the occupant changed)', () => {
    const rig = rigOf(model('L', { items: list(model('I', { v: num })) }), { items: [{ v: 1 }, { v: 1 }] })
    let runs = 0
    rig.c.autorun(() => { runs++; void rig.root.items.at(0) })
    rig.c.transaction(() => { rig.root.items.swap(0, 1) })
    expect(runs).toBe(2)
  })
})

describe('the order channel: iterating a list subscribes to order and membership, not to the leaves of the elements', () => {
  const iterators: Array<[string, (list: any) => string[]]> = [
    ['toArray()', l => l.toArray().map((t: any) => idOf(t))],
    ['for...of', l => { const ids: string[] = []; for (const t of l) ids.push(idOf(t)); return ids }],
    ['spread', l => [...l].map((t: any) => idOf(t))],
  ]

  for (const [name, read] of iterators) {
    describe(name, () => {
      it('woken by a reordering (swap, move, set of a same-list instance), once per commit', () => {
        const { c, root } = boardRig()
        let runs = 0
        c.autorun(() => { runs++; read(root.todos) })
        c.transaction(() => { root.todos.swap(0, 2) })
        expect(runs).toBe(2)
        c.transaction(() => { root.todos.move(0, 1) })
        expect(runs).toBe(3)
        c.transaction(() => { root.todos.set(0, root.todos.at(1)) })
        expect(runs).toBe(4)
        c.transaction(() => { root.todos.move(0, 0); root.todos.swap(0, 1); root.todos.swap(0, 1) }) // net: unchanged
        expect(runs).toBe(4)
      })

      it('woken by an insertion and by a removal', () => {
        const { c, root } = boardRig()
        let runs = 0
        c.autorun(() => { runs++; read(root.todos) })
        c.transaction(() => { root.todos.push(c.create(Todo, todo('new'))) })
        expect(runs).toBe(2)
        c.transaction(() => { root.todos.shift() })
        expect(runs).toBe(3)
      })

      it('NOT woken by the write of a leaf of an element, nor by a leaf of an element that changed place elsewhere', () => {
        const { c, root } = boardRig()
        let runs = 0
        c.autorun(() => { runs++; read(root.todos) })
        c.transaction(() => { root.todos.at(0).title = 'renamed'; root.todos.at(1).done = true })
        c.transaction(() => { root.archive.at(0).title = 'elsewhere'; root.name = 'other' })
        expect(runs).toBe(1)
      })

      it('NOT woken when a moved element goes away and comes back to the same place', () => {
        const { c, root } = boardRig()
        let runs = 0
        c.autorun(() => { runs++; read(root.todos) })
        c.transaction(() => {
          const t = root.todos.at(1)
          root.todos.splice(1, 1)
          root.todos.insert(1, t)
        })
        expect(runs).toBe(1)
      })
    })
  }

  it('an autorun that reads the ids by iteration and the title by position is woken by both channels', () => {
    const { c, root } = boardRig()
    const seen: string[] = []
    c.autorun(() => { seen.push(`${root.todos.toArray().map((t: any) => idOf(t)).length}:${root.todos.at(0).title}`) })
    c.transaction(() => { root.todos.at(0).title = 'x' }) // the position channel
    c.transaction(() => { root.todos.at(2).title = 'z' }) // nobody reads it
    c.transaction(() => { root.todos.swap(0, 1) }) // order and position
    expect(seen).toEqual(['3:t0', '3:x', '3:t1'])
  })

  it('a list of primitives read by iteration is also woken by a value written in place', () => {
    const { c, root } = boardRig()
    let runs = 0
    c.autorun(() => { runs++; root.tags.toArray() })
    c.transaction(() => { root.tags.set(0, 'changed') })
    expect(runs).toBe(2)
    c.transaction(() => { root.tags.set(0, 'changed') }) // same value: no change
    expect(runs).toBe(2)
    c.transaction(() => { root.tags.swap(0, 1) })
    expect(runs).toBe(3)
  })

  it('on a replica: a batch that only reorders wakes the iterating autorun once, a batch that only writes a leaf does not', () => {
    const { c, root, batches } = boardRig()
    const replica = replicaOf(Board, c)
    let runs = 0
    replica.autorun(() => { runs++; replica.root.todos.toArray().map((t: any) => idOf(t)) })
    c.transaction(() => { root.todos.swap(0, 2) })
    feed(replica, batches[0])
    expect(runs).toBe(2)
    c.transaction(() => { root.todos.at(0).title = 'leaf only' })
    feed(replica, batches[1])
    expect(runs).toBe(2)
  })
})

describe('autoruns on a replica', () => {
  it('wake once per batch, only for what the batch changed, never for a refused batch', () => {
    const { c, root, batches } = boardRig()
    const replica = replicaOf(Board, c)
    const log: string[] = []
    replica.autorun(() => { log.push(`name:${replica.root.name}`) })
    replica.autorun(() => { log.push(`todo0:${replica.root.todos.at(0).title}`) })
    replica.autorun(() => { log.push(`len:${replica.root.tags.length}`) })
    c.transaction(() => { root.name = 'n1'; root.name = 'n2'; root.tags.push('t') })
    feed(replica, batches[0])
    expect(log.slice(0, 3)).toEqual(['name:b', 'todo0:t0', 'len:2'])
    expect(log.slice(3).sort()).toEqual(['len:3', 'name:n2']) // the wake order between autoruns is not specified
    expect(log).toHaveLength(5)
    c.transaction(() => { root.todos.at(0).title = 'T0' })
    feed(replica, batches[1])
    expect(log.slice(5)).toEqual(['todo0:T0'])
    expectCode(() => replica.applyBatch({ id: 3, origin: 'p', patches: [{ op: 'replace', path: '/name', value: 'x' }, { op: 'remove', path: '/todos/none' }] }), 'BAD_PATCH')
    expect(log.slice(6)).toEqual([])
  })

  it('an autorun on the replica sees the whole batch, never a half-applied state', () => {
    const { c, root, batches } = boardRig()
    const replica = replicaOf(Board, c)
    const seen: string[] = []
    replica.autorun(() => { seen.push(`${replica.root.name}/${replica.root.todos.length}/${replica.root.archive.length}`) })
    c.transaction(() => { root.name = 'z'; root.archive.push(root.todos.pop()) })
    feed(replica, batches[0])
    expect(seen).toEqual(['b/3/1', 'z/2/2'])
  })
})

describe('observers created during a step', () => {
  it('its first run is deferred until after the commit', () => {
    const { c, root } = boardRig()
    const seen: string[] = []
    c.transaction(() => {
      c.autorun(() => { seen.push(root.name) })
      expect(seen).toEqual([])
      root.name = 'in step'
    })
    expect(seen).toEqual(['in step'])
  })

  it('created in a step that is refused: it never runs', () => {
    const { c, root } = boardRig()
    let runs = 0
    expect(() => c.transaction(() => {
      c.autorun(() => { runs++; void root.name })
      root.name = 'x'
      throw new Error('refused')
    })).toThrow()
    c.transaction(() => { root.name = 'y' })
    expect(runs).toBe(0)
  })

  it('the rule, written: an autorun created in a refused step never runs, whatever commits later, and its disposer is harmless', () => {
    const { c, root } = boardRig()
    let runs = 0
    let stop: () => void = () => undefined
    expect(() => c.transaction(() => {
      stop = c.autorun(() => { runs++; void root.name; void root.tags.length })
      root.name = 'x'
      root.tags.push('t')
      throw new Error('refused')
    })).toThrow()
    expect(runs).toBe(0)
    c.transaction(() => { root.name = 'y'; root.tags.push('u') })
    c.transaction(() => { root.name = 'z' })
    expect(runs).toBe(0)
    expect(() => stop()).not.toThrow()
    c.transaction(() => { root.name = 'w' })
    expect(runs).toBe(0)
  })

  it('created in a nested transaction that fails and is caught: it never runs, although the root is accepted', () => {
    const { c, root } = boardRig()
    let runs = 0
    expect(() => c.transaction(() => {
      try {
        c.transaction(() => { c.autorun(() => { runs++; void root.name }); throw new Error('inner') })
      } catch (e) { /* caught: the root transaction goes on */ }
    })).not.toThrow()
    c.transaction(() => { root.name = 'y' })
    expect(runs).toBe(0)
  })

  it('created in an accepted step and disposed in the same step: it never runs', () => {
    const { c, root } = boardRig()
    let runs = 0
    c.transaction(() => {
      const stop = c.autorun(() => { runs++; void root.name })
      stop()
      root.name = 'x'
    })
    c.transaction(() => { root.name = 'y' })
    expect(runs).toBe(0)
  })
})

describe('writes at wake-up are queued', () => {
  it('a step called by an autorun runs after the current wake phase as a new root step with its own batch', () => {
    const M = model('Mirror', { n: num, mirror: num })
    const { c, root, batches } = rigOf(M, { n: 0, mirror: 0 })
    const log: string[] = []
    c.autorun(() => {
      const n = root.n
      log.push(`run:${n}`)
      if (n > 0 && root.mirror !== n) {
        const returned = c.transaction(() => { root.mirror = n })
        log.push(`queued:${returned === undefined}`)
      }
    })
    c.transaction(() => { root.n = 5 })
    expect(root.mirror).toBe(5)
    expect(batches.map((b: any) => b.patches)).toEqual([
      [{ op: 'replace', path: '/n', value: 5 }],
      [{ op: 'replace', path: '/mirror', value: 5 }],
    ])
    expect(batches.map((b: any) => b.id)).toEqual([1, 2])
    // the write did not happen inside the wake-up: the autorun saw n=5 with mirror still 0, then finished
    expect(log.slice(0, 2)).toEqual(['run:0', 'run:5'])
    expect(log[2]).toBe('queued:true')
  })

  it('a queued step that fails is rolled back and reported to onError, the container stays usable', () => {
    const errors: any[] = []
    const M = model('Q', { n: num })
    const c: any = createContainer(M, { input: { n: 0 }, onError: (e: unknown) => errors.push(e) })
    c.autorun(() => {
      if (c.root.n === 1) c.transaction(() => { c.root.n = 99; throw new Error('queued failure') })
    })
    c.transaction(() => { c.root.n = 1 })
    expect(errors).toHaveLength(1)
    expect(c.root.n).toBe(1)
    c.transaction(() => { c.root.n = 2 })
    expect(c.root.n).toBe(2)
  })
})

describe('dead instances and replicas', () => {
  it('an autorun that read a removed element is not run for the removal and nothing throws', () => {
    const { c, root } = boardRig()
    const t = root.todos.at(1)
    let runs = 0
    c.autorun(() => { runs++; void t.title })
    c.transaction(() => { root.todos.splice(1, 1) })
    expect(isAlive(t)).toBe(false)
    expect(runs).toBe(1)
  })

  it('an autorun on a replica wakes once after applyBatch', () => {
    const { c, root, batches } = boardRig()
    const replica: any = createContainer(Board, { hydration: JSON.parse(JSON.stringify(c.getHydration())), origin: 'r' })
    let runs = 0
    replica.autorun(() => { runs++; void replica.root.name })
    c.transaction(() => { root.name = 'z'; root.name = 'zz' })
    replica.applyBatch(JSON.parse(JSON.stringify(batches[0])))
    expect(runs).toBe(2)
    expect(replica.root.name).toBe('zz')
  })

  it('a refused step on the replica side (bad batch) wakes nobody', () => {
    const { c } = boardRig()
    const replica: any = createContainer(Board, { hydration: JSON.parse(JSON.stringify(c.getHydration())), origin: 'r' })
    let runs = 0
    replica.autorun(() => { runs++; void replica.root.name })
    expectCode(() => replica.applyBatch({ id: 1, origin: 'p', patches: [{ op: 'replace', path: '/name', value: 'q' }, { op: 'remove', path: '/todos/none' }] }), 'BAD_PATCH')
    expect(runs).toBe(1)
    expect(replica.root.name).toBe('b')
  })
})

/**
 * Sources of an observer across runs (pins, written before the perf fix that keeps the source arrays of an autorun when the
 * sources are identical): after each write, exactly who wakes. Public API only. Rule (section 5): an observer is woken by a
 * commit that changes, net, a place it read in its last run (a failed run: the places read before the error).
 */
describe('sources of an observer across runs (pins)', () => {
  const Cells = model('Cells', { a: num, b: num, c: num, d: num, f: num })
  const rig = (onError?: (e: unknown) => void): { c: any; r: any } => {
    const c: any = createContainer(Cells, { input: { a: 0, b: 0, c: 0, d: 0, f: 0 } as any, ...(onError ? { onError } : {}) } as any)
    return { c, r: c.root }
  }
  const bump = (c: any, r: any, k: string): void => { c.transaction(() => { r[k] = r[k] + 1 }) }
  /** Writes each place in turn and tells which woke the observer (a name per wake, in order). */
  const who = (c: any, r: any, runs: () => number, keys: string[]): string[] => {
    const out: string[] = []
    for (const k of keys) {
      const before = runs()
      bump(c, r, k)
      const n = runs() - before
      for (let i = 0; i < n; i++) out.push(k)
    }
    return out
  }

  it('sources added by a run: the new place wakes from then on', () => {
    const { c, r } = rig()
    let runs = 0
    c.autorun(() => { runs++; void r.a; if (r.f > 0) void r.b })
    expect(who(c, r, () => runs, ['b', 'c', 'a'])).toEqual(['a'])
    bump(c, r, 'f') // run: now reads a, f, b
    expect(who(c, r, () => runs, ['b', 'c', 'd', 'a', 'f'])).toEqual(['b', 'a', 'f'])
  })

  it('sources removed by a run: the place no longer wakes', () => {
    const { c, r } = rig()
    let runs = 0
    c.autorun(() => { runs++; void r.a; if (r.f === 0) void r.b })
    expect(who(c, r, () => runs, ['a', 'b'])).toEqual(['a', 'b'])
    bump(c, r, 'f') // run: reads a, f only
    expect(who(c, r, () => runs, ['b', 'c', 'a', 'f'])).toEqual(['a', 'f'])
  })

  it('sources reordered, one dropped and one added in the same run: each write wakes once', () => {
    const { c, r } = rig()
    let runs = 0
    c.autorun(() => {
      runs++
      if (r.f === 0) { void r.a; void r.b; void r.c } else { void r.d; void r.c; void r.a }
    })
    expect(who(c, r, () => runs, ['a', 'b', 'c', 'd'])).toEqual(['a', 'b', 'c'])
    bump(c, r, 'f')
    expect(who(c, r, () => runs, ['a', 'b', 'c', 'd', 'f'])).toEqual(['a', 'c', 'd', 'f'])
  })

  it('the same set of sources in another order: no source lost, each write wakes once', () => {
    const { c, r } = rig()
    let runs = 0
    c.autorun(() => {
      runs++
      if (r.f % 2 === 0) { void r.a; void r.b; void r.c } else { void r.c; void r.b; void r.a }
    })
    // f itself is read in both orders and wakes too
    for (let round = 0; round < 3; round++) {
      expect(who(c, r, () => runs, ['a', 'b', 'c', 'd'])).toEqual(['a', 'b', 'c'])
      bump(c, r, 'f')
    }
  })

  it('a source read twice (also across a run that reads it once): it wakes once per commit', () => {
    const { c, r } = rig()
    let runs = 0
    c.autorun(() => { runs++; void r.a; void r.b; void r.a; if (r.f > 0) void r.a })
    expect(who(c, r, () => runs, ['a', 'b', 'c'])).toEqual(['a', 'b'])
    const before = runs
    c.transaction(() => { r.a = 10; r.b = 10 })
    expect(runs).toBe(before + 1)
    bump(c, r, 'f')
    expect(who(c, r, () => runs, ['a', 'b', 'c', 'f'])).toEqual(['a', 'b', 'f'])
  })

  it('a conditional branch that flips back and forth: only the branch of the last run wakes', () => {
    const { c, r } = rig()
    let runs = 0
    c.autorun(() => { runs++; void (r.f % 2 === 0 ? r.a : r.b) })
    const expectBranch = (woken: string): void => {
      const other = woken === 'a' ? 'b' : 'a'
      expect(who(c, r, () => runs, [other, woken, other])).toEqual([woken])
    }
    expectBranch('a')
    bump(c, r, 'f')
    expectBranch('b')
    bump(c, r, 'f')
    expectBranch('a')
  })

  it('a run that reads exactly the same sources again keeps listening to all of them', () => {
    const { c, r } = rig()
    const seen: number[] = []
    c.autorun(() => { seen.push(r.a + r.b + r.c) })
    for (let i = 1; i <= 3; i++) { bump(c, r, 'a'); bump(c, r, 'b'); bump(c, r, 'c') }
    expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
  })

  it('a computed read inside an autorun: the autorun follows the computed, which follows its own changing sources', () => {
    const { c, r } = rig()
    const comp = c.computed(() => (r.f % 2 === 0 ? r.a : r.b))
    let runs = 0
    c.autorun(() => { runs++; void comp.get(); void r.c })
    expect(who(c, r, () => runs, ['b', 'd', 'a', 'c'])).toEqual(['a', 'c'])
    bump(c, r, 'f') // comp now reads b (value 0 -> 0 or changed: the autorun runs or not, pinned by the next lines)
    expect(who(c, r, () => runs, ['a', 'd', 'b', 'c'])).toEqual(['b', 'c'])
    bump(c, r, 'f') // comp reads a again
    expect(who(c, r, () => runs, ['b', 'a'])).toEqual(['a'])
  })

  it('a nested computed whose value does not change when its source does: the autorun is not woken, its own source still is', () => {
    const { c, r } = rig()
    const positive = c.computed(() => r.a > 0)
    let runs = 0
    c.autorun(() => { runs++; void positive.get(); void r.b })
    expect(who(c, r, () => runs, ['a'])).toEqual(['a']) // false -> true
    expect(who(c, r, () => runs, ['a', 'a', 'b'])).toEqual(['b'])
  })

  it('a computed read by two observers: both wake once per change; one disposed, the other keeps listening', () => {
    const { c, r } = rig()
    const comp = c.computed(() => (r.f === 0 ? r.a : r.b))
    let x = 0
    let y = 0
    const stopX = c.autorun(() => { x++; void comp.get() })
    c.autorun(() => { y++; void comp.get() })
    bump(c, r, 'b') // not read by comp yet
    expect([x, y]).toEqual([1, 1])
    bump(c, r, 'a')
    expect([x, y]).toEqual([2, 2])
    bump(c, r, 'f') // comp now reads b: its value changes (a = 1, b = 1: same value 1, so nobody wakes)
    const [x1, y1] = [x, y]
    bump(c, r, 'a') // no longer read by comp
    expect([x, y]).toEqual([x1, y1])
    bump(c, r, 'b')
    expect([x, y]).toEqual([x1 + 1, y1 + 1])
    stopX()
    bump(c, r, 'b')
    expect([x, y]).toEqual([x1 + 1, y1 + 2])
    bump(c, r, 'a')
    expect([x, y]).toEqual([x1 + 1, y1 + 2])
  })

  it('an exception in the middle of a run: the sources of the failed run replace the previous ones', () => {
    const { c, r } = rig(() => {})
    let runs = 0
    c.autorun(() => {
      runs++
      void r.a
      if (r.f === 1) throw new Error('boom')
      void r.b
      void r.c
    })
    expect(who(c, r, () => runs, ['a', 'b', 'c', 'd'])).toEqual(['a', 'b', 'c'])
    try { bump(c, r, 'f') } catch { /* the error surfaces here or at onError */ }
    // the failed run read a, f before the error: b and c are released
    expect(who(c, r, () => runs, ['b', 'c', 'd'])).toEqual([])
    expect(who(c, r, () => runs, ['a'])).toEqual(['a'])
  })

  it('an exception in a run that read more than the previous one: the places read before the error wake it', () => {
    const { c, r } = rig(() => {})
    let runs = 0
    c.autorun(() => {
      runs++
      if (r.f === 0) { void r.a; return }
      void r.a; void r.b
      throw new Error('boom')
    })
    try { bump(c, r, 'f') } catch { /* the error surfaces here or at onError */ }
    expect(who(c, r, () => runs, ['c', 'd', 'b'])).toEqual(['b'])
    expect(who(c, r, () => runs, ['a', 'f'])).toEqual(['a', 'f'])
  })

  it('dispose during its own run: nothing it read, before or after, wakes it again', () => {
    const { c, r } = rig()
    let runs = 0
    let stop: (() => void) | undefined
    stop = c.autorun(() => {
      runs++
      void r.a
      if (r.f > 0 && stop) { stop(); void r.b }
      void r.c
    })
    bump(c, r, 'a')
    expect(runs).toBe(2)
    bump(c, r, 'f') // the run that disposes itself
    expect(runs).toBe(3)
    expect(who(c, r, () => runs, ['a', 'b', 'c', 'f'])).toEqual([])
  })

  it('dispose of another autorun during a run of the first: the disposed one does not wake, the first keeps its sources', () => {
    const { c, r } = rig()
    let first = 0
    let second = 0
    let stopSecond: (() => void) | undefined
    c.autorun(() => { first++; void r.a; if (r.f > 0 && stopSecond) { stopSecond(); stopSecond = undefined } })
    stopSecond = c.autorun(() => { second++; void r.a; void r.b })
    bump(c, r, 'a')
    expect([first, second]).toEqual([2, 2])
    bump(c, r, 'f')
    expect(first).toBe(3)
    const s = second
    bump(c, r, 'b')
    bump(c, r, 'a')
    expect([first, second]).toEqual([4, s])
  })
})
