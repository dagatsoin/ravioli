/**
 * The readers at an undo (spec/API.md section 3, "A held step", HS13 f to i, HS15; choice 67, lot C67b; numbers 23 to 30
 * are those of the list of choice 67). Public API only, through `any`. Written before the code: red today because
 * `undo()` answers `false` and changes nothing (C67a). Rig: hold-undo-rig.ts.
 *
 * A reader of the tests is an `autorun` that logs a line at each run: `name|what it read|held|batchId`, the last two read
 * untracked, to see that `container.held` is `undefined` and `batchId` is `id - 1` when the observers wake (HS13 i).
 */
import * as v8 from 'v8'
import * as vm from 'vm'
import { isAlive } from '../../src'
import { Todo, todo } from './fixtures'
import { boom, Gauge, R, rig, thrown } from './hold-undo-rig'

interface Log { lines: string[]; runs: Record<string, number> }

function logger(): Log {
  return { lines: [], runs: {} }
}

/** An autorun that logs `name|value|held|batch` at each run. */
function reader(r: R, log: Log, name: string, read: () => unknown): () => void {
  return r.c.autorun(() => {
    const value = read()
    log.runs[name] = (log.runs[name] ?? 0) + 1
    log.lines.push(`${name}|${String(value)}|${r.c.untracked(() => r.c.held === undefined ? 'free' : 'held')}|${r.c.untracked(() => r.c.batchId)}`)
  })
}

const names = (log: Log): string[] => log.lines.map(l => l.split('|')[0])

describe('23. the readers of what differs wake once, in one phase, in the order of creation (HS13 f, i)', () => {
  it('23. with the state of before and held === undefined; a slot written and written back, and something else, wake nobody', () => {
    const r = rig('listener')
    const log = logger()
    reader(r, log, 'tags', () => r.root.tags.length)
    reader(r, log, 'todos', () => r.root.todos.length)
    reader(r, log, 'name', () => r.root.name)
    reader(r, log, 'both', () => `${r.root.name}/${r.root.todos.length}`)
    reader(r, log, 'back', () => r.root.scores.get('a')) // written and written back by the step
    reader(r, log, 'other', () => r.root.labels.size) // not touched
    reader(r, log, 'archive', () => r.root.archive.at(0).title) // not touched
    log.lines.length = 0
    r.c.hold((root: any) => {
      root.name = 'H'
      root.todos.push(r.c.create(Todo, todo('born')))
      root.tags.push('t')
      root.scores.set('a', 9)
      root.scores.set('a', 1)
    })
    expect(names(log).sort()).toEqual(['both', 'name', 'tags', 'todos']) // the commit: those that differ, once
    log.lines.length = 0
    expect(r.c.held.undo()).toBe(true)
    expect(log.lines).toEqual([
      'tags|2|free|1',
      'todos|3|free|1',
      'name|b|free|1',
      'both|b/3|free|1',
    ])
    expect(log.runs.back).toBe(1)
    expect(log.runs.other).toBe(1)
    expect(log.runs.archive).toBe(1)
    expect(r.got).toHaveLength(0) // no listener called
  })

  it('23b. a step that wrote a slot and wrote it back wakes nobody at the commit and at the undo; the observers see a consistent state', () => {
    const r = rig('listener')
    const log = logger()
    reader(r, log, 'whole', () => `${r.root.name}/${r.root.todos.length}/${r.root.tags.length}/${r.root.scores.get('b')}`)
    log.lines.length = 0
    r.c.hold((root: any) => { root.name = 'H'; root.scores.set('b', 5); root.todos.shift(); root.tags.push('t') })
    expect(log.lines).toEqual(['whole|H/2/3/5|held|2'])
    log.lines.length = 0
    r.c.held.undo()
    expect(log.lines).toEqual(['whole|b/3/2/undefined|free|1']) // one run, the whole state is back
  })
})

describe('24. an atom changed in the held step (HS13 f)', () => {
  it('24. its observers wake at the undo in that phase, with the readers of the model: one run for a reader of both', () => {
    const r = rig('listener')
    const clock = r.c.createAtom('clock')
    const log = logger()
    reader(r, log, 'atom', () => { clock.reportObserved(); return 'a' })
    reader(r, log, 'both', () => { clock.reportObserved(); return r.root.name })
    reader(r, log, 'name', () => r.root.name)
    log.lines.length = 0
    r.c.hold((root: any) => { clock.reportChanged(); root.name = 'H' })
    expect(names(log)).toEqual(['atom', 'both', 'name'])
    log.lines.length = 0
    expect(r.c.held.undo()).toBe(true)
    expect(log.lines).toEqual(['atom|a|free|1', 'both|b|free|1', 'name|b|free|1'])
  })

  it('24b. an atom the held step did not report changed wakes nobody at the undo', () => {
    const r = rig('listener')
    const clock = r.c.createAtom('clock')
    const log = logger()
    reader(r, log, 'atom', () => { clock.reportObserved(); return 'a' })
    reader(r, log, 'name', () => r.root.name)
    log.lines.length = 0
    r.c.hold((root: any) => { root.name = 'H' })
    log.lines.length = 0
    r.c.held.undo()
    expect(names(log)).toEqual(['name'])
  })
})

describe('25. a reader that held a removed instance and has not run since (HS13 g)', () => {
  it('25. woken once at the undo, whatever it read, then it follows the instance: a later write wakes it', () => {
    const r = rig('listener')
    const t = r.root.todos.at(2)
    const log = logger()
    reader(r, log, 'title', () => t.title)
    reader(r, log, 'done', () => t.done)
    log.lines.length = 0
    r.c.hold((root: any) => { root.todos.pop() })
    expect(isAlive(t)).toBe(false)
    expect(log.lines).toEqual([]) // a reader of a removed element is not run for the removal
    expect(r.errors).toEqual([])
    expect(r.c.held.undo()).toBe(true)
    expect(isAlive(t)).toBe(true)
    expect(log.runs).toEqual({ title: 2, done: 2 }) // once each, whatever they read
    expect(r.errors).toEqual([])
    r.c.transaction(() => { t.title = 'z' })
    expect(log.runs).toEqual({ title: 3, done: 2 })
    expect(log.lines[log.lines.length - 1].startsWith('title|z')).toBe(true)
    r.c.transaction(() => { t.done = true })
    expect(log.runs).toEqual({ title: 3, done: 3 })
  })
})

describe('26. the meeting with the walker: a reader handed over at the commit (HS13 g)', () => {
  it('26. a holder handed to a replacing instance is woken at the undo and follows the former occupant again', () => {
    const r = rig('listener')
    const old = r.root.pinned
    let held: any = old
    r.c.autorun(() => { held = r.root.pinned }) // the parent, created before the holder: it gives the node
    const log = logger()
    reader(r, log, 'holder', () => held.title)
    log.lines.length = 0
    let born: any
    r.c.hold((root: any) => { born = r.c.create(Todo, todo('pin')); root.pinned = born }) // same title: handed over
    expect(held).toBe(born)
    expect(isAlive(old)).toBe(false)
    expect(log.lines).toEqual([]) // handed over, nothing it reads differs
    expect(r.c.held.undo()).toBe(true)
    expect(isAlive(old)).toBe(true)
    expect(isAlive(born)).toBe(false)
    expect(r.root.pinned).toBe(old)
    expect(held).toBe(old)
    expect(log.runs.holder).toBe(2) // the creation run, then woken once by the undo: it runs on the former occupant
    expect(log.lines).toEqual(['holder|pin|free|1'])
    r.c.transaction(() => { old.title = 'w' })
    expect(log.lines[log.lines.length - 1]).toBe('holder|w|free|2')
    expect(log.runs.holder).toBe(3)
  })

  it('26b. a tracker that holds the replaced node: invalidated once by the undo, not by the commit', () => {
    const r = rig('listener')
    const old = r.root.pinned
    let told = 0
    const tr = r.c.tracker(() => { told++ })
    tr.track(() => old.title)
    r.c.hold((root: any) => { root.pinned = r.c.create(Todo, todo('pin')) })
    const afterCommit = told
    expect(r.c.held.undo()).toBe(true)
    expect(told).toBe(afterCommit + 1)
  })
})

describe('27. a reader that ran since on an instance born in the step (HS13 f)', () => {
  it('27. it is released (no run, no error); a reader of the place wakes', () => {
    const r = rig('listener')
    const log = logger()
    reader(r, log, 'place', () => r.root.todos.length)
    log.lines.length = 0
    let born: any
    r.c.hold((root: any) => { born = r.c.create(Todo, todo('born')); root.todos.push(born) })
    reader(r, log, 'born', () => born.title) // runs after the commit: "ran since"
    expect(log.runs.born).toBe(1)
    expect(r.c.held.undo()).toBe(true)
    expect(isAlive(born)).toBe(false)
    expect(log.runs.born).toBe(1)
    expect(log.runs.place).toBe(3) // first run, the commit, the undo
    expect(log.lines[log.lines.length - 1]).toBe('place|3|free|1')
    expect(r.errors).toEqual([])
    r.c.transaction((root: any) => { root.todos.push(r.c.create(Todo, todo('next'))) })
    expect(log.runs.born).toBe(1) // released for good
    expect(r.errors).toEqual([])
  })
})

describe('28. computed values (HS13 h)', () => {
  it('28. a computed that read a changed field is recomputed at its next read, and its reader wakes only when the value differs', () => {
    const r = rig('listener')
    let evals = 0
    const upper = r.c.computed(() => { evals++; return r.root.name.length })
    const big = r.c.computed(() => r.root.todos.length > 0) // reads what the step changes, same value held and undone
    const plain = r.c.computed(() => r.root.name)
    const log = logger()
    reader(r, log, 'len', () => upper.get())
    reader(r, log, 'big', () => big.get())
    expect(plain.get()).toBe('b')
    log.lines.length = 0
    r.c.hold((root: any) => { root.name = 'HH'; root.todos.push(r.c.create(Todo, todo('n'))) })
    expect(plain.get()).toBe('HH') // read while held: cached
    expect(names(log)).toEqual(['len']) // 'big' has the same value
    log.lines.length = 0
    const evalsHeld = evals
    expect(r.c.held.undo()).toBe(true)
    expect(plain.get()).toBe('b') // the cache of the held state is not given back, and is not kept
    expect(upper.get()).toBe(1)
    expect(evals).toBeGreaterThan(evalsHeld)
    expect(log.lines).toEqual(['len|1|free|1'])
    expect(log.runs.big).toBe(1) // same value: its reader did not wake
  })

  it('28b. a computed that read an instance that comes back is recomputed at its next read and follows it from then on', () => {
    const r = rig('listener')
    const t = r.root.todos.at(0)
    let evals = 0
    const title = r.c.computed(() => { evals++; return t.title })
    expect(title.get()).toBe('t0')
    r.c.hold((root: any) => { root.todos.shift() })
    r.c.held.undo()
    const before = evals
    expect(title.get()).toBe('t0')
    expect(evals).toBe(before + 1) // out of date: recomputed at this read
    const log = logger()
    reader(r, log, 'follow', () => title.get())
    log.lines.length = 0
    r.c.transaction(() => { t.title = 'z' })
    expect(log.lines).toEqual(['follow|z|free|2'])
    expect(title.get()).toBe('z')
  })
})

describe('29. an observer that throws at the undo (HS15)', () => {
  it('29. with onError each error goes to it, once every observer has run; the undo stands and returns true', () => {
    const r = rig('listener')
    const log = logger()
    let armed = false
    r.c.autorun(() => { void r.root.name; if (armed) throw boom })
    reader(r, log, 'after', () => r.root.name)
    log.lines.length = 0
    r.c.hold((root: any) => { root.name = 'H' })
    log.lines.length = 0
    armed = true
    let result: any
    expect(() => { result = r.c.held.undo() }).not.toThrow()
    expect(result).toBe(true)
    expect(r.errors).toEqual([boom])
    expect(log.lines).toEqual(['after|b|free|1']) // called although the one before threw
    expect(r.root.name).toBe('b')
    expect(r.c.batchId).toBe(1)
    expect(r.c.held).toBeUndefined()
  })

  it('29b. without onError the error is rethrown to the caller of undo once every observer ran; several come as an AggregateError; the undo stands', () => {
    const r = rig('listener', { onError: undefined })
    const log = logger()
    let armed = false
    const other = new Error('other')
    r.c.autorun(() => { void r.root.name; if (armed) throw boom })
    reader(r, log, 'mid', () => r.root.name)
    r.c.autorun(() => { void r.root.name; if (armed) throw other })
    r.c.hold((root: any) => { root.name = 'H' })
    log.lines.length = 0
    armed = true
    const handle = r.c.held
    const e = thrown(() => handle.undo())
    expect(e.name).toBe('AggregateError')
    expect(e.errors).toEqual([boom, other])
    expect(log.lines).toEqual(['mid|b|free|1'])
    expect(r.root.name).toBe('b')
    expect(r.c.batchId).toBe(1)
    expect(r.c.held).toBeUndefined()
    expect(handle.undoable).toBe(false)

    // one error is rethrown as is
    const s = rig('listener', { onError: undefined })
    let on = false
    s.c.autorun(() => { void s.root.name; if (on) throw boom })
    s.c.hold((root: any) => { root.name = 'H' })
    on = true
    const handle2 = s.c.held
    expect(thrown(() => handle2.undo())).toBe(boom)
    expect(s.root.name).toBe('b')
  })
})

describe('30. an observer woken by the undo that calls transaction', () => {
  it('30. queued, run after the phase, as a step with the number given back; the listener receives it', () => {
    const r = rig('both')
    let armed = false
    let queued: any = 'unset'
    let nameSeen: string | undefined
    r.c.autorun(() => {
      const name = r.root.name
      if (!armed) return
      nameSeen = name
      queued = r.c.transaction((root: any) => { root.tags.push('q') })
    })
    r.c.hold((root: any) => { root.name = 'H' })
    const handle = r.c.held
    armed = true
    expect(handle.undo()).toBe(true)
    armed = false
    expect(queued).toBeUndefined() // queued: returns undefined
    expect(nameSeen).toBe('b')
    expect(r.root.tags.toArray()).toEqual(['x', 'y', 'q']) // ran after the phase
    expect(r.c.batchId).toBe(handle.id) // the number given back
    expect(r.got.map((b: any) => b.id)).toEqual([handle.id])
    expect(r.got[0].patches.some((p: any) => String(p.path).startsWith('/tags'))).toBe(true)
    expect(r.got[0].patches.some((p: any) => p.path === '/name')).toBe(false) // the undone step left no trace
    expect(r.c.held).toBeUndefined()
  })
})

describe('31. a reader created after the undo follows what came back (review of C67b, finding 1)', () => {
  it('31. a reader of an instance that came back is woken by a later write; so is a reader of a list length', () => {
    const r = rig('listener')
    const t = r.root.todos.at(2)
    const before = r.c.autorun(() => { void t.title })
    before() // disposed: nothing reads t when the step runs
    r.c.hold((root: any) => { root.todos.pop() })
    expect(isAlive(t)).toBe(false)
    expect(r.c.held.undo()).toBe(true)
    expect(isAlive(t)).toBe(true)
    const log = logger()
    reader(r, log, 'title', () => t.title)
    reader(r, log, 'len', () => r.root.todos.length)
    expect(log.runs).toEqual({ title: 1, len: 1 })
    r.c.transaction(() => { t.title = 'z' })
    expect(log.runs.title).toBe(2)
    expect(log.lines.some(l => l.startsWith('title|z'))).toBe(true)
    r.c.transaction((root: any) => { root.todos.push(r.c.create(Todo, todo('more'))) })
    expect(log.runs.len).toBe(2)
    expect(r.errors).toEqual([])
  })

  it('31b. the same for a reader of a list that lost an element in the held step and of a removed map entry', () => {
    const r = rig('listener')
    const t = r.root.todos.at(0)
    r.c.hold((root: any) => { root.todos.shift(); root.byKey.delete('k') })
    expect(r.c.held.undo()).toBe(true)
    const log = logger()
    reader(r, log, 'len', () => r.root.todos.length)
    reader(r, log, 'entry', () => r.root.byKey.get('k').title)
    reader(r, log, 'first', () => r.root.todos.at(0).title)
    r.c.transaction((root: any) => { root.todos.shift(); root.byKey.get('k').title = 'q' })
    expect(log.runs.len).toBe(2)
    expect(log.runs.entry).toBe(2)
    expect(log.runs.first).toBe(2)
    expect(isAlive(t)).toBe(false)
  })
})

describe('32. an idle computed is not registered again by the undo (review of C67b, finding 2)', () => {
  it('32. A reads computed C that reads t.title; the step removes t; A is disposed; after the undo C is not kept by t', async () => {
    v8.setFlagsFromString('--expose-gc')
    const gc: () => void = vm.runInNewContext('gc')
    const WeakRefCtor = (globalThis as any).WeakRef
    const r = rig('listener')
    const t = r.root.todos.at(2)
    let evals = 0
    const make = (): any => {
      const comp = r.c.computed(() => { evals++; return t.title })
      const dispose = r.c.autorun(() => { void comp.get() })
      return { ref: new WeakRefCtor(comp), dispose }
    }
    const made: any = make()
    const ref = made.ref
    r.c.hold((root: any) => { root.todos.pop() })
    made.dispose() // nobody reads C any more: it is idle
    made.dispose = null // the disposer holds the autorun, which shares its scope with the computed: drop it
    made.ref = null
    expect(r.c.held.undo()).toBe(true)
    expect(isAlive(t)).toBe(true)
    for (let i = 0; i < 5; i++) {
      await new Promise(resolve => setImmediate(resolve))
      gc()
    }
    expect(ref.deref()).toBeUndefined() // nothing in the channel of t keeps it
    expect(evals).toBeGreaterThan(0)
  })
})

describe('33. an onError that rethrows during the undo (spec 5f949a8, HS13 d)', () => {
  it('33. the state is fully given back, the container is at rest, the observers woke, the error comes out of undo()', () => {
    const fault = new Error('hydrate fault')
    const r = rig('listener', { onError: (e: unknown) => { throw e } })
    const log = logger()
    reader(r, log, 'name', () => r.root.name)
    reader(r, log, 'len', () => r.root.todos.length)
    r.c.hold((root: any) => { root.name = 'H'; root.todos.shift(); root.g.set(5); root.tags.push('t') })
    log.lines.length = 0
    Gauge.onHydrate = () => { Gauge.onHydrate = null; throw fault }
    const handle = r.c.held
    expect(thrown(() => handle.undo())).toBe(fault)
    // fully given back, not cut by the throw
    expect(r.root.name).toBe('b')
    expect(r.root.todos.length).toBe(3)
    expect(r.root.tags.toArray()).toEqual(['x', 'y'])
    expect(r.c.batchId).toBe(1)
    expect(r.c.held).toBeUndefined()
    expect(handle.undoable).toBe(false)
    expect(names(log).sort()).toEqual(['len', 'name']) // the observers woke
    expect(r.got).toHaveLength(0)
    // at rest: the next transaction commits, with the number given back
    r.c.transaction((root: any) => { root.name = 'after' })
    expect(r.root.name).toBe('after')
    expect(r.got.map((b: any) => b.id)).toEqual([2])
    r.c.hold((root: any) => { root.name = 'again' })
    expect(r.c.held.id).toBe(3)
  })
})
