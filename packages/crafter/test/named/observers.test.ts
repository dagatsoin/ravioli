/** Observers (autorun): wake rules, creation inside a step, writes at wake-up (spec/API.md section 5 and plan "Observers"). */
import { createContainer, isAlive, list, model, num } from '../../src'
import { Board, boardRig, rigOf, Todo, todo } from './fixtures'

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
    c.step(() => { root.name = 'a'; root.name = 'b'; root.name = 'c' })
    expect(seen).toEqual(['b', 'c'])
  })

  it('does not run when the net value is unchanged (a to b to a, same value rewritten)', () => {
    const { c, root } = boardRig()
    let runs = 0
    c.autorun(() => { runs++; void root.name })
    c.step(() => { root.name = 'x'; root.name = 'b' })
    c.step(() => { root.name = 'b' })
    expect(runs).toBe(1)
  })

  it('does not run when something else is written', () => {
    const { c, root } = boardRig()
    let runs = 0
    c.autorun(() => { runs++; void root.name })
    c.step(() => { root.todos.at(0).title = 'zz'; root.tags.push('k') })
    expect(runs).toBe(1)
  })

  it('never runs during a step, only after the commit; a subscriber hears the batch before observers wake', () => {
    const { c, root } = boardRig()
    const order: string[] = []
    c.subscribe(() => order.push('batch'))
    c.autorun(() => { void root.name; order.push('run') })
    order.length = 0
    c.step(() => {
      root.name = 'later'
      order.push('in-step')
    })
    expect(order).toEqual(['in-step', 'batch', 'run'])
  })

  it('never runs on a refused step', () => {
    const { c, root } = boardRig()
    let runs = 0
    c.autorun(() => { runs++; void root.name })
    expect(() => c.step(() => { root.name = 'x'; throw new Error('no') })).toThrow()
    expect(runs).toBe(1)
  })

  it('the disposer stops the runs', () => {
    const { c, root } = boardRig()
    let runs = 0
    const stop = c.autorun(() => { runs++; void root.name })
    stop()
    c.step(() => { root.name = 'x' })
    expect(runs).toBe(1)
  })

  it('each of several autoruns runs once per commit', () => {
    const { c, root } = boardRig()
    const runs = [0, 0, 0]
    c.autorun(() => { runs[0]++; void root.name })
    c.autorun(() => { runs[1]++; void root.name; void root.tags.length })
    c.autorun(() => { runs[2]++; void root.tags.length })
    c.step(() => { root.name = 'n'; root.tags.push('t') })
    expect(runs).toEqual([2, 2, 2])
  })
})

describe('what a list read subscribes to', () => {
  it('length: woken by push/pop, not by a swap or a move', () => {
    const { c, root } = boardRig()
    let runs = 0
    c.autorun(() => { runs++; void root.todos.length })
    c.step(() => { root.todos.swap(0, 2) })
    c.step(() => { root.todos.move(0, 1) })
    expect(runs).toBe(1)
    c.step(() => { root.todos.pop() })
    expect(runs).toBe(2)
  })

  it('at(0): woken when the occupant of position 0 changes, not by a push at the end', () => {
    const { c, root } = boardRig()
    const seen: string[] = []
    c.autorun(() => { seen.push(root.todos.at(0).title) })
    c.step(() => { root.todos.push(c.create(Todo, todo('end'))) })
    expect(seen).toEqual(['t0'])
    c.step(() => { root.todos.swap(0, 1) })
    expect(seen).toEqual(['t0', 't1'])
    c.step(() => { root.todos.at(0).title = 'T1' })
    expect(seen).toEqual(['t0', 't1', 'T1'])
  })

  it('a swap of two elements equal in value still wakes a reader of the position (the occupant changed)', () => {
    const rig = rigOf(model('L', { items: list(model('I', { v: num })) }), { items: [{ v: 1 }, { v: 1 }] })
    let runs = 0
    rig.c.autorun(() => { runs++; void rig.root.items.at(0) })
    rig.c.step(() => { rig.root.items.swap(0, 1) })
    expect(runs).toBe(2)
  })
})

describe('observers created during a step', () => {
  it('its first run is deferred until after the commit', () => {
    const { c, root } = boardRig()
    const seen: string[] = []
    c.step(() => {
      c.autorun(() => { seen.push(root.name) })
      expect(seen).toEqual([])
      root.name = 'in step'
    })
    expect(seen).toEqual(['in step'])
  })

  it('created in a step that is refused: it never runs', () => {
    const { c, root } = boardRig()
    let runs = 0
    expect(() => c.step(() => {
      c.autorun(() => { runs++; void root.name })
      root.name = 'x'
      throw new Error('refused')
    })).toThrow()
    c.step(() => { root.name = 'y' })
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
        const returned = c.step(() => { root.mirror = n })
        log.push(`queued:${returned === undefined}`)
      }
    })
    c.step(() => { root.n = 5 })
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
      if (c.root.n === 1) c.step(() => { c.root.n = 99; throw new Error('queued failure') })
    })
    c.step(() => { c.root.n = 1 })
    expect(errors).toHaveLength(1)
    expect(c.root.n).toBe(1)
    c.step(() => { c.root.n = 2 })
    expect(c.root.n).toBe(2)
  })
})

describe('dead instances and replicas', () => {
  it('an autorun that read a removed element is not run for the removal and nothing throws', () => {
    const { c, root } = boardRig()
    const t = root.todos.at(1)
    let runs = 0
    c.autorun(() => { runs++; void t.title })
    c.step(() => { root.todos.splice(1, 1) })
    expect(isAlive(t)).toBe(false)
    expect(runs).toBe(1)
  })

  it('an autorun on a replica wakes once after applyBatch', () => {
    const { c, root, batches } = boardRig()
    const replica: any = createContainer(Board, { hydration: JSON.parse(JSON.stringify(c.getHydration())), origin: 'r' })
    let runs = 0
    replica.autorun(() => { runs++; void replica.root.name })
    c.step(() => { root.name = 'z'; root.name = 'zz' })
    replica.applyBatch(JSON.parse(JSON.stringify(batches[0])))
    expect(runs).toBe(2)
    expect(replica.root.name).toBe('zz')
  })

  it('a refused step on the replica side (bad batch) wakes nobody', () => {
    const { c } = boardRig()
    const replica: any = createContainer(Board, { hydration: JSON.parse(JSON.stringify(c.getHydration())), origin: 'r' })
    let runs = 0
    replica.autorun(() => { runs++; void replica.root.name })
    expect(() => replica.applyBatch({ id: 1, origin: 'p', patches: [{ op: 'replace', path: '/name', value: 'q' }, { op: 'remove', path: '/todos/none' }] })).toThrow()
    expect(runs).toBe(1)
    expect(replica.root.name).toBe('b')
  })
})
