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
