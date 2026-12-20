/**
 * `container.hasNetChange()` (spec/API.md section 3, "Net change of the open transaction, and atoms", rules NC1 to NC6;
 * choice 66, lot C66a). Public API only. Written before the code: red until the member exists (every case fails with
 * "c.hasNetChange is not a function"). The numbers are those of the list of tests of choice 66.
 *
 * Not in this lot: the same member on an `observable()` container (a runtime and a type guard below pin its absence).
 * Test 13 needs `createAtom()` (lot C66b): it stays red after C66a, until the atoms exist.
 *
 * Rig: a `Kit` with a field of every kind that the net-change rules name, and the `Board` of the transaction tests.
 * Each row of 3, 4 and 5 is run with no subscriber, with a subscriber, with `alwaysEmit` and with `inverse: true`
 * (test 7 reads them as the last act of the root function).
 */
import {
  createContainer, createObservableContainer, custom, date, frozen, idOf, isAlive, list, map, model, nullable, num,
  opaque, reference, refuse, resetShared, set, sharedContainer, str,
} from '../../src'
import { Counter } from '../replay/tools/schema'
import { Board, boardRig, copyOf, expectCode, idsOf, Pair, Todo, todo } from './fixtures'

const boom = new Error('boom')
const T0 = 1766102400000

class Sock {
  constructor(public n = 0) {}
}

const Kit = model('Kit', {
  name: str,
  todos: list(Todo),
  archive: list(Todo),
  nums: list(num),
  scores: map(num),
  byKey: map(Todo),
  labels: set(str),
  due: date,
  pinned: nullable(Todo),
  who: reference(Todo, { onDelete: 'nullify' }),
  cfg: frozen({ a: 1 }, { compare: 'content' }),
  cfgRef: frozen({ a: 1 }),
  sock: opaque('Sock', () => new Sock()),
  counter: custom('Counter', Counter as any),
})

const kitInput = (): any => ({
  name: 'k',
  todos: [todo('t0'), todo('t1'), todo('t2')],
  archive: [todo('old')],
  nums: [1, 2, 3],
  scores: { a: 1 },
  byKey: { first: todo('f') },
  labels: ['red'],
  due: new Date(T0),
  counter: { $custom: 'Counter', state: { n: 0 } },
})

type Variant = 'none' | 'subscriber' | 'alwaysEmit' | 'inverse'
const VARIANTS: Variant[] = ['none', 'subscriber', 'alwaysEmit', 'inverse']

interface Rig {
  c: any
  root: any
  batches: any[]
}

function kitRig(variant: Variant = 'none'): Rig {
  const c: any = createContainer(Kit, {
    input: kitInput(),
    origin: 'o',
    inverse: variant === 'inverse',
    alwaysEmit: variant === 'alwaysEmit',
  } as any)
  const batches: any[] = []
  if (variant === 'subscriber' || variant === 'inverse') c.subscribe((b: any) => batches.push(b))
  return { c, root: c.root, batches }
}

const wireNow = (c: any): string => JSON.stringify(c.getHydration())

/** A row: what it does in the root transaction (after `setup`, committed apart), and the answer expected. */
interface Row {
  name: string
  expected: boolean
  setup?: (root: any, c: any) => void
  act: (root: any, c: any) => void
}

// ---- the rows of tests 3, 4 and 5 ----------------------------------------------------------------------------------

const NET_ROWS: Row[] = [
  { name: 'a field rewritten with its value', expected: false, act: root => { root.name = 'k' } },
  { name: 'a number written and written back', expected: false, act: root => { root.name = 'z'; root.name = 'k' } },
  { name: 'push then pop', expected: false, act: (root, c) => { root.todos.push(c.create(Todo, todo('n'))); root.todos.pop() } },
  { name: 'a move taken back', expected: false, act: root => { root.todos.move(0, 2); root.todos.move(2, 0) } },
  { name: 'a map key set then deleted', expected: false, act: root => { root.scores.set('z', 9); root.scores.delete('z') } },
  { name: 'a set member added then removed', expected: false, act: root => { root.labels.add('blue'); root.labels.delete('blue') } },
  { name: 'a date set to an equal time', expected: false, act: root => { root.due = new Date(T0) } },
  {
    name: 'a reference set to the same target',
    expected: false,
    setup: root => { root.who = root.todos.at(1) },
    act: root => { root.who = root.todos.at(1) },
  },
  { name: 'a frozen field (content) given an equal JSON', expected: false, act: root => { root.cfg = { a: 1 } } },
  { name: 'a custom object of the same state', expected: false, act: root => { root.counter.set(0) } },
  { name: 'a custom object changed and changed back', expected: false, act: root => { root.counter.set(5); root.counter.set(0) } },
  {
    name: 'an entry that reconciles to no difference',
    expected: false,
    setup: root => { root.pinned = { title: 'p', done: false } },
    act: (root, c) => { root.pinned = copyOf(c.getHydration().state.pinned) },
  },
  { name: 'a node created and never attached', expected: false, act: (root, c) => { c.create(Todo, todo('ghost')) } },
  {
    name: 'a node attached then removed',
    expected: false,
    act: (root, c) => { const t = c.create(Todo, todo('n')); root.archive.push(t); root.archive.pop() },
  },
  { name: 'a reverse done twice', expected: false, act: root => { root.todos.reverse(); root.todos.reverse() } },
  { name: 'a swap done twice', expected: false, act: root => { root.todos.swap(0, 1); root.todos.swap(0, 1) } },
  { name: 'a list of primitives set to the same sequence', expected: false, act: root => { root.nums.set(0, 1); root.nums.set(1, 2); root.nums.set(2, 3) } },
  { name: 'a list of primitives changed and set back', expected: false, act: root => { root.nums.set(1, 9); root.nums.set(1, 2) } },
  // test 4: what the wire hides
  { name: 'an opaque field given another object', expected: true, act: root => { root.sock = new Sock(7) } },
  { name: 'an opaque field given the same object', expected: false, act: root => { root.sock = root.sock } },
  {
    name: 'a node replaced by an equal copy',
    expected: true,
    act: (root, c) => { root.todos.set(0, c.create(Todo, c.getSnapshot().todos[0])) },
  },
  // test 5: collections
  { name: 'a field written', expected: true, act: root => { root.name = 'other' } },
  { name: 'a push', expected: true, act: (root, c) => { root.todos.push(c.create(Todo, todo('n'))) } },
  { name: 'a removal', expected: true, act: root => { root.todos.shift() } },
  { name: 'a reorder (reverse)', expected: true, act: root => { root.todos.reverse() } },
  { name: 'a reorder (swap)', expected: true, act: root => { root.todos.swap(0, 1) } },
  { name: 'a list of primitives that changes', expected: true, act: root => { root.nums.set(0, 9) } },
  { name: 'a map entry added', expected: true, act: root => { root.scores.set('n', 5) } },
  { name: 'a set member added', expected: true, act: root => { root.labels.add('blue') } },
  { name: 'a date set to another time', expected: true, act: root => { root.due = new Date(T0 + 1000) } },
  {
    name: 'a reference set to another target',
    expected: true,
    setup: root => { root.who = root.todos.at(1) },
    act: root => { root.who = root.todos.at(2) },
  },
  { name: 'a frozen field (content) given another JSON', expected: true, act: root => { root.cfg = { a: 2 } } },
  { name: 'a frozen field (reference) given an equal copy', expected: true, act: root => { root.cfgRef = { a: 1 } } },
  { name: 'a custom object of another state', expected: true, act: root => { root.counter.set(5) } },
  { name: 'a node attached', expected: true, act: (root, c) => { root.pinned = c.create(Todo, todo('p')) } },
]

const ROWS_3 = NET_ROWS.filter(r => !r.expected)
const ROWS_4 = NET_ROWS.filter(r => /opaque|equal copy/.test(r.name) && r.name !== 'a frozen field (reference) given an equal copy')
const ROWS_5 = NET_ROWS.filter(r => /push|removal|reorder|list of primitives|reverse/.test(r.name))

// ---- 1 ------------------------------------------------------------------------------------------------------------

describe('outside a transaction: false, never an error (NC3)', () => {
  // 1
  it('1. outside a transaction it is false; after a committed, a refused and a failed root transaction it is false', () => {
    for (const variant of VARIANTS) {
      const { c, root } = kitRig(variant)
      expect(c.hasNetChange()).toBe(false)
      c.transaction(() => { root.name = 'x' })
      expect(c.hasNetChange()).toBe(false)
      c.transaction(() => { root.name = 'y'; return refuse('no') })
      expect(c.hasNetChange()).toBe(false)
      expect(() => c.transaction(() => { root.name = 'z'; throw boom })).toThrow(boom)
      expect(c.hasNetChange()).toBe(false)
      expectCode(() => c.transaction(() => { try { root.name = 5 } catch (e) { /* caught: doomed */ } root.name = 'w' }), 'TRANSACTION_DOOMED')
      expect(c.hasNetChange()).toBe(false)
      expect(root.name).toBe('x')
    }
  })

  it('1b. a transaction of another container is no transaction of this one: false', () => {
    const a = kitRig()
    const b = kitRig()
    b.c.transaction(() => {
      b.root.name = 'x'
      expect(b.c.hasNetChange()).toBe(true)
      expect(a.c.hasNetChange()).toBe(false)
    })
    a.c.transaction(() => {
      expect(a.c.hasNetChange()).toBe(false)
      expect(b.c.hasNetChange()).toBe(false)
    })
  })

  it('1c. it takes no argument and returns a boolean, any number of times', () => {
    const { c, root } = kitRig()
    c.transaction(() => {
      root.name = 'x'
      for (let i = 0; i < 5; i++) expect(c.hasNetChange()).toBe(true)
    })
    expect(typeof c.hasNetChange).toBe('function')
    expect(c.hasNetChange.length).toBe(0)
  })

  it('1d. an observable() container has no such member in this lot', () => {
    resetShared({ origin: 'p' })
    expect((sharedContainer() as any).hasNetChange).toBeUndefined()
    expect((createObservableContainer({ origin: 'q' }) as any).hasNetChange).toBeUndefined()
  })
})

// ---- 2 ------------------------------------------------------------------------------------------------------------

describe('inside a root transaction (NC1, NC2)', () => {
  // 2
  it('2. false before any write, true after a write that differs, false again when the field is written back', () => {
    for (const variant of VARIANTS) {
      const { c, root } = kitRig(variant)
      const seen: boolean[] = []
      c.transaction(() => {
        seen.push(c.hasNetChange())
        root.name = 'x'
        seen.push(c.hasNetChange())
        root.name = 'k'
        seen.push(c.hasNetChange())
        root.nums.push(4)
        seen.push(c.hasNetChange())
        root.nums.pop()
        seen.push(c.hasNetChange())
        root.name = 'again'
        seen.push(c.hasNetChange())
      })
      expect(seen).toEqual([false, true, false, true, false, true])
    }
  })
})

// ---- 3, 4, 5 ------------------------------------------------------------------------------------------------------

/** Runs the row in a root transaction, reading the answer after the act; returns it. */
function answerOf(row: Row, variant: Variant): boolean {
  const { c, root } = kitRig(variant)
  if (row.setup) c.transaction(() => row.setup!(root, c))
  let answer: boolean | undefined
  c.transaction(() => {
    row.act(root, c)
    answer = c.hasNetChange()
  })
  return answer as boolean
}

describe('net, not written (NC2)', () => {
  // 3
  it.each(ROWS_3.map(r => [r.name, r] as const))('3. net, not written: %s is false', (_name, row) => {
    for (const variant of VARIANTS) expect(answerOf(row, variant)).toBe(false)
  })

  // 4
  it.each(ROWS_4.map(r => [r.name, r] as const))('4. what the wire hides is seen: %s', (_name, row) => {
    for (const variant of VARIANTS) expect(answerOf(row, variant)).toBe(row.expected)
  })

  it('4b. an opaque field given another object: the hydration before and after is deeply equal, and it is true', () => {
    const { c, root } = kitRig()
    const before = copyOf(c.getHydration().state)
    let answer: boolean | undefined
    c.transaction(() => { root.sock = new Sock(7); answer = c.hasNetChange() })
    expect(answer).toBe(true)
    expect(copyOf(c.getHydration().state)).toEqual(before)
  })

  // 5
  it.each(ROWS_5.map(r => [r.name, r] as const))('5. collections: %s', (_name, row) => {
    for (const variant of VARIANTS) expect(answerOf(row, variant)).toBe(row.expected)
  })

  it('5b. every other kind of write that differs is true', () => {
    const rows = NET_ROWS.filter(r => r.expected && !ROWS_4.includes(r) && !ROWS_5.includes(r))
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) for (const variant of VARIANTS) expect([row.name, answerOf(row, variant)]).toEqual([row.name, true])
  })
})

// ---- 6 ------------------------------------------------------------------------------------------------------------

describe('nested transactions (NC1, T8, T11)', () => {
  // 6
  it('6a. inside a nested transaction it answers for the root transaction as it stands', () => {
    const { c, root } = kitRig()
    const seen: boolean[] = []
    c.transaction(() => {
      c.transaction(() => { seen.push(c.hasNetChange()) }) // nothing yet
      root.name = 'x'
      c.transaction(() => {
        seen.push(c.hasNetChange()) // the write of the root counts, in a nested one that wrote nothing
        c.transaction(() => { seen.push(c.hasNetChange()) }) // two levels deep
        root.name = 'k' // the nested one writes it back
        seen.push(c.hasNetChange())
      })
      seen.push(c.hasNetChange())
    })
    expect(seen).toEqual([false, true, true, false, false])
  })

  it('6b. after an abandoned nested transaction it is what it was at the savepoint (refused, thrown, doomed)', () => {
    for (const startDirty of [false, true]) {
      const abandon: Array<[string, (c: any, root: any) => void]> = [
        ['refused', (c, root) => { c.transaction(() => { root.todos.shift(); root.nums.push(7); return refuse('no') }) }],
        ['thrown', (c, root) => { try { c.transaction(() => { root.todos.shift(); root.nums.push(7); throw boom }) } catch (e) { /* caught */ } }],
        ['doomed', (c, root) => {
          try { c.transaction(() => { root.todos.shift(); try { root.name = 5 } catch (e) { /* caught */ } }) } catch (e) { /* TRANSACTION_DOOMED */ }
        }],
        ['three levels deep', (c, root) => {
          c.transaction(() => {
            root.todos.shift()
            c.transaction(() => {
              root.nums.push(7)
              c.transaction(() => { root.scores.set('deep', 1); return refuse('deepest') })
              return refuse('middle')
            })
            return refuse('outer')
          })
        }],
      ]
      for (const [name, run] of abandon) {
        const { c, root } = kitRig()
        const seen: boolean[] = []
        c.transaction(() => {
          if (startDirty) root.name = 'dirty'
          seen.push(c.hasNetChange())
          run(c, root)
          seen.push(c.hasNetChange())
        })
        expect([name, startDirty, seen]).toEqual([name, startDirty, [startDirty, startDirty]])
      }
    }
  })

  it('6c. after a kept nested transaction it counts its writes', () => {
    const { c, root } = kitRig()
    const seen: boolean[] = []
    c.transaction(() => {
      c.transaction(() => { root.todos.shift() })
      seen.push(c.hasNetChange())
      c.transaction(() => { root.todos.set(0, root.todos.at(0)) }) // no change
      seen.push(c.hasNetChange())
    })
    const second = kitRig()
    const seen2: boolean[] = []
    second.c.transaction(() => {
      second.c.transaction(() => { second.root.name = 'x' })
      seen2.push(second.c.hasNetChange())
      second.c.transaction(() => { second.root.name = 'k' }) // undoes the write of the first, kept
      seen2.push(second.c.hasNetChange())
    })
    expect(seen).toEqual([true, true])
    expect(seen2).toEqual([true, false])
  })

  it('6d. a kept nested transaction inside an abandoned one does not count at the root', () => {
    const { c, root } = kitRig()
    let inside: boolean | undefined
    c.transaction(() => {
      c.transaction(() => {
        c.transaction(() => { root.nums.push(7) }) // kept by its parent...
        inside = c.hasNetChange()
        return refuse('...which is abandoned')
      })
      expect(c.hasNetChange()).toBe(false)
    })
    expect(inside).toBe(true)
    expect(c.batchId).toBe(0)
  })
})

// ---- 7 ------------------------------------------------------------------------------------------------------------

describe('it agrees with the commit (NC4)', () => {
  // 7
  it.each(NET_ROWS.map(r => [r.name, r] as const))('7. read as the last act, then committed: %s', (_name, row) => {
    for (const variant of VARIANTS) {
      const { c, root, batches } = kitRig(variant)
      if (row.setup) c.transaction(() => row.setup!(root, c))
      let woken = 0
      c.autorun(() => { woken++; void JSON.stringify(c.getSnapshot()) })
      const idBefore = c.batchId
      const batchesBefore = batches.length
      const lastBefore = c.lastBatch
      const wokenBefore = woken
      let answer: boolean | undefined
      c.transaction(() => { row.act(root, c); answer = c.hasNetChange() })
      expect([row.name, variant, answer]).toEqual([row.name, variant, row.expected])
      if (answer) {
        expect(c.batchId).toBe(idBefore + 1)
        if (variant === 'subscriber' || variant === 'inverse') expect(batches).toHaveLength(batchesBefore + 1)
        if (variant === 'alwaysEmit') expect(c.lastBatch).toBeDefined()
      } else {
        expect(c.batchId).toBe(idBefore)
        expect(batches).toHaveLength(batchesBefore)
        expect(c.lastBatch).toBe(lastBefore)
        expect(woken).toBe(wokenBefore)
      }
    }
  })
})

// ---- 8, 9 ---------------------------------------------------------------------------------------------------------

const Person = model('Person', { name: str })
const Mentor = model('Mentor', { who: reference(Person) })
const Team = model('Team', {
  people: list(Person),
  mentors: list(Mentor),
  lead: reference(Person, { onDelete: 'nullify' }),
})

const teamRig = (variant: Variant): Rig => {
  const c: any = createContainer(Team, {
    input: { people: [{ name: 'ann' }, { name: 'bob' }, { name: 'cy' }] } as any,
    inverse: variant === 'inverse',
    alwaysEmit: variant === 'alwaysEmit',
  } as any)
  const batches: any[] = []
  if (variant === 'subscriber' || variant === 'inverse') c.subscribe((b: any) => batches.push(b))
  return { c, root: c.root, batches }
}

describe('what the commit adds, and what it refuses (NC3, NC4)', () => {
  // 8
  it('8. a reference with nullify: the removal of its target is true before the commit writes the null', () => {
    for (const variant of VARIANTS) {
      const { c, root, batches } = teamRig(variant)
      c.transaction(() => { root.lead = root.people.at(1) })
      const idBefore = c.batchId
      const batchesBefore = batches.length
      let answer: boolean | undefined
      c.transaction(() => {
        expect(c.hasNetChange()).toBe(false)
        root.people.splice(1, 1)
        answer = c.hasNetChange()
        expect(root.lead).not.toBeNull() // the commit writes the null, not the call
      })
      expect(answer).toBe(true)
      expect(root.lead).toBeNull()
      expect(c.batchId).toBe(idBefore + 1)
      expect(batches).toHaveLength(variant === 'subscriber' || variant === 'inverse' ? batchesBefore + 1 : 0)
    }
  })

  // 9
  it('9. a transaction that then misses a commit check (REQUIRED_SLOT_VACATED): true inside, false after', () => {
    for (const variant of VARIANTS) {
      const options = { inverse: variant === 'inverse', alwaysEmit: variant === 'alwaysEmit' }
      const c: any = createContainer(Pair, { input: { a: todo('A'), b: todo('B') } as any, ...options } as any)
      const batches: any[] = []
      if (variant === 'subscriber' || variant === 'inverse') c.subscribe((b: any) => batches.push(b))
      let inside: boolean | undefined
      expectCode(() => c.transaction(() => { c.root.b = c.root.a; inside = c.hasNetChange() }), 'REQUIRED_SLOT_VACATED')
      expect(inside).toBe(true)
      expect(c.hasNetChange()).toBe(false)
      expect(c.batchId).toBe(0)
      expect(batches).toHaveLength(0)
    }
  })

  it('9b. a transaction that then misses a commit check (DANGLING_REFERENCE): true inside, false after', () => {
    for (const variant of VARIANTS) {
      const { c, root, batches } = teamRig(variant)
      c.transaction(() => { root.mentors.push(c.create(Mentor, { who: { $ref: idOf(root.people.at(0)) } })) })
      const idBefore = c.batchId
      const batchesBefore = batches.length
      let inside: boolean | undefined
      expectCode(() => c.transaction(() => { root.people.shift(); inside = c.hasNetChange() }), 'DANGLING_REFERENCE')
      expect(inside).toBe(true)
      expect(c.hasNetChange()).toBe(false)
      expect(c.batchId).toBe(idBefore)
      expect(batches).toHaveLength(batchesBefore)
      expect(root.people.length).toBe(3)
    }
  })
})

// ---- 10, 11 -------------------------------------------------------------------------------------------------------

describe('a read without effect (NC5)', () => {
  // 10
  it('10. the batch, the inverse, the ids, lastBatch and the observers woken are those of the same transaction without the calls', () => {
    const run = (withCalls: boolean): any => {
      const c: any = createContainer(Board, {
        input: { name: 'b', todos: [todo('t0'), todo('t1')], archive: [], tags: ['x'] } as any,
        origin: 'o',
        inverse: true,
        alwaysEmit: true,
      } as any)
      const batches: any[] = []
      c.subscribe((b: any) => batches.push(b))
      const wakes: string[] = []
      c.autorun(() => { wakes.push(JSON.stringify(c.getSnapshot())) })
      const root = c.root
      const read = (): void => { if (withCalls) c.hasNetChange() }
      const made: any[] = []
      c.transaction(() => {
        read()
        root.name = 'x'
        read()
        const a = c.create(Todo, todo('a'))
        read()
        root.todos.push(a)
        read()
        const ghost = c.create(Todo, todo('ghost'))
        read()
        made.push(idOf(a), idOf(ghost))
        root.todos.swap(0, 1)
        read()
        c.transaction(() => { root.tags.push('t'); read(); return refuse('no') })
        read()
        root.byKey.set('k', c.create(Todo, todo('k')))
        read()
        root.todos.pop()
        read()
        read()
      })
      const result = {
        batches: JSON.parse(JSON.stringify(batches)),
        last: JSON.parse(JSON.stringify(c.lastBatch)),
        batchId: c.batchId,
      }
      let next: any
      c.transaction(() => { next = c.create(Todo, todo('next')); root.archive.push(next) }) // the next id is the same too
      return {
        ...result,
        ids: made.concat([idOf(next)]),
        todoIds: idsOf(root.todos),
        wakes,
        hydration: wireNow(c),
      }
    }
    const without = run(false)
    const withCalls = run(true)
    expect(withCalls.batches).toEqual(without.batches)
    expect(withCalls.batches.length).toBe(1)
    expect(withCalls.batches[0].inverse).toBeDefined()
    expect(withCalls.last).toEqual(without.last)
    expect(withCalls.ids).toEqual(without.ids)
    expect(withCalls.todoIds).toEqual(without.todoIds)
    expect(withCalls.batchId).toBe(without.batchId)
    expect(withCalls.wakes).toEqual(without.wakes)
    expect(withCalls.hydration).toBe(without.hydration)
  })

  it('10b. a read inside a transaction that is then refused leaves no trace', () => {
    const { c, root, batches } = kitRig('subscriber')
    const before = wireNow(c)
    c.transaction(() => { root.name = 'x'; c.hasNetChange(); return refuse('no') })
    expect(wireNow(c)).toBe(before)
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    c.transaction(() => { root.name = 'next'; c.hasNetChange() })
    expect(batches).toHaveLength(1)
    expect(batches[0].id).toBe(1)
  })

  // 11
  it('11. not a tracked read: an autorun created in the transaction and a computed read in it gain no source', () => {
    const { c, root } = kitRig()
    let autoRuns = 0
    let computedRuns = 0
    let comp: any
    c.transaction(() => {
      root.name = 'x'
      comp = c.computed(() => { computedRuns++; return c.hasNetChange() })
      comp.get()
      c.autorun(() => { autoRuns++; c.hasNetChange() })
    })
    const autoAfter = autoRuns
    const computedAfter = computedRuns
    expect(autoAfter).toBeGreaterThan(0)
    c.transaction(() => { root.name = 'y'; root.todos.shift(); root.nums.push(4); root.scores.set('n', 1) })
    c.transaction(() => { root.name = 'x' })
    expect(autoRuns).toBe(autoAfter)
    comp.get()
    expect(computedRuns).toBe(computedAfter)
  })
})

// ---- 12, 13 -------------------------------------------------------------------------------------------------------

describe('queued transactions, and atoms', () => {
  // 12
  it('12. a transaction queued while observers wake: it answers for that transaction when it runs', () => {
    const { c, root, batches } = boardRig()
    const seen: boolean[] = []
    let armed = false
    c.autorun(() => {
      void root.name
      if (!armed) return
      armed = false
      c.transaction(() => {
        seen.push(c.hasNetChange()) // the transaction that woke us is committed: not part of this one
        root.tags.push('q')
        seen.push(c.hasNetChange())
      })
    })
    armed = true
    c.transaction(() => { root.name = 'a' })
    expect(seen).toEqual([false, true])
    expect(batches).toHaveLength(2)
    expect(c.batchId).toBe(2)
  })

  it('12b. a queued transaction that changes nothing answers false and takes no number', () => {
    const { c, root, batches } = boardRig()
    const seen: boolean[] = []
    let armed = false
    c.autorun(() => {
      void root.name
      if (!armed) return
      armed = false
      c.transaction(() => { root.tags.push('q'); root.tags.pop(); seen.push(c.hasNetChange()) })
    })
    armed = true
    c.transaction(() => { root.name = 'a' })
    expect(seen).toEqual([false])
    expect(batches).toHaveLength(1)
    expect(c.batchId).toBe(1)
  })

  // 13 (needs the atoms of lot C66b)
  it('13. an atom changed is not a net change (NC6, AT6)', () => {
    const { c, root, batches } = kitRig('subscriber')
    const atom = c.createAtom('a')
    const seen: boolean[] = []
    c.transaction(() => {
      atom.reportChanged()
      seen.push(c.hasNetChange())
      root.name = 'x'
      seen.push(c.hasNetChange())
      root.name = 'k'
      atom.reportChanged()
      seen.push(c.hasNetChange())
    })
    expect(seen).toEqual([false, true, false])
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
  })
})

// ---- the amendment of 2026-12-20: NC4 holds, a nullify reference to a node out of the tree counts as null (8b to 8h, 9c) --

const Grp = model('Grp', { boss: Person })
const Sub = model('Sub', { name: str, lead: reference(Person, { onDelete: 'nullify' }), second: reference(Person, { onDelete: 'nullify' }) })
const NTeam = model('NTeam', {
  title: str,
  people: list(Person),
  groups: list(Grp),
  subs: list(Sub),
  mentors: list(Mentor),
  lead: reference(Person, { onDelete: 'nullify' }),
  second: reference(Person, { onDelete: 'nullify' }),
  maybe: nullable(reference(Person)),
})

interface NetRig {
  c: any
  root: any
  batches: any[]
  bob: any
  /** runs of an autorun that reads `lead` and the list of people */
  runs: { n: number }
}

function netRig(variant: Variant): NetRig {
  const c: any = createContainer(NTeam, {
    input: { title: 't', people: [{ name: 'ann' }, { name: 'bob' }, { name: 'cy' }], subs: [{ name: 's0' }, { name: 's1' }] } as any,
    origin: 'o',
    inverse: variant === 'inverse',
    alwaysEmit: variant === 'alwaysEmit',
  } as any)
  const batches: any[] = []
  if (variant === 'subscriber' || variant === 'inverse') c.subscribe((b: any) => batches.push(b))
  const runs = { n: 0 }
  c.autorun(() => { runs.n++; void c.root.lead; void c.root.people.length })
  return { c, root: c.root, batches, bob: c.root.people.at(1), runs }
}

/** The batch the commit of the last transaction gave, where the variant lets one read it. */
function batchOf(r: NetRig, variant: Variant): any {
  if (variant === 'subscriber' || variant === 'inverse') return r.batches[r.batches.length - 1]
  if (variant === 'alwaysEmit') return r.c.lastBatch
  return undefined
}

const plain = (v: any): any => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)))

/** The four ways of leaving a node born in the transaction out of the tree (8b). `withRef` false: the reference is not written. */
interface Born {
  name: string
  make: (root: any, c: any, withRef: boolean) => any
}
const BORN: Born[] = [
  {
    name: '(i) created, pushed, lead = t, popped',
    make: (root, c, w) => { const t = c.create(Person, { name: 't' }); root.people.push(t); if (w) root.lead = t; root.people.pop(); return t },
  },
  {
    name: '(ii) created, lead = t, never attached',
    make: (root, c, w) => { const t = c.create(Person, { name: 't' }); if (w) root.lead = t; return t },
  },
  {
    name: '(iii) people.push({ name }), lead = people.at(-1), people.pop()',
    make: (root, c, w) => {
      root.people.push({ name: 't' })
      const t = root.people.at(root.people.length - 1)
      if (w) root.lead = t
      root.people.pop()
      return t
    },
  },
  {
    name: '(iv) under a node born in the transaction, attached then removed',
    make: (root, c, w) => {
      const g = c.create(Grp, { boss: { name: 't' } })
      const t = g.boss
      root.groups.push(g)
      if (w) root.lead = t
      root.groups.pop()
      return t
    },
  },
]

interface NetRow {
  name: string
  expected: boolean
  setup?: (r: NetRig) => void
  act: (r: NetRig) => void
}

const NET_TEAM_ROWS: NetRow[] = [
  ...BORN.map(b => ({ name: `8b ${b.name}`, expected: false, act: (r: NetRig) => { b.make(r.root, r.c, true) } })),
  ...BORN.map(b => ({ name: `8c ${b.name}, with a title written`, expected: true, act: (r: NetRig) => { b.make(r.root, r.c, true); r.root.title = 'x' } })),
  ...BORN.map(b => ({
    name: `8d ${b.name}, lead was bob`,
    expected: true,
    setup: (r: NetRig) => { r.root.lead = r.bob },
    act: (r: NetRig) => { b.make(r.root, r.c, true) },
  })),
]

describe('choice 66 amended: the answer is the commit\'s, a nullify reference to a node out of the tree counts as null', () => {
  // 7 (the rows of 8b, 8c and 8d)
  it.each(NET_TEAM_ROWS.map(r => [r.name, r] as const))('7. read as the last act, then committed: %s', (_name, row) => {
    for (const variant of VARIANTS) {
      const r = netRig(variant)
      if (row.setup) r.c.transaction(() => row.setup!(r))
      const idBefore = r.c.batchId
      const batchesBefore = r.batches.length
      const lastBefore = r.c.lastBatch
      const runsBefore = r.runs.n
      let answer: boolean | undefined
      r.c.transaction(() => { row.act(r); answer = r.c.hasNetChange() })
      expect([row.name, variant, answer]).toEqual([row.name, variant, row.expected])
      if (answer) {
        expect(r.c.batchId).toBe(idBefore + 1)
        if (variant === 'subscriber' || variant === 'inverse') expect(r.batches).toHaveLength(batchesBefore + 1)
      } else {
        expect(r.c.batchId).toBe(idBefore)
        expect(r.batches).toHaveLength(batchesBefore)
        expect(r.c.lastBatch).toBe(lastBefore)
        expect(r.runs.n).toBe(runsBefore)
      }
    }
  })

  // 8b
  it.each(BORN.map(b => [b.name, b] as const))('8b. a nullify reference, null before, given a node born and out of the tree: false, and the commit is no step: %s', (_name, born) => {
    for (const variant of VARIANTS) {
      const r = netRig(variant)
      const idBefore = r.c.batchId
      const lastBefore = r.c.lastBatch
      const runsBefore = r.runs.n
      let t: any
      let answer: boolean | undefined
      let leadIsNode: boolean | undefined
      let alive: boolean | undefined
      r.c.transaction(() => {
        t = born.make(r.root, r.c, true)
        answer = r.c.hasNetChange()
        leadIsNode = r.root.lead === t
        alive = isAlive(t)
      })
      expect([variant, answer, leadIsNode, alive]).toEqual([variant, false, true, true])
      expect(r.root.lead).toBeNull()
      expect(r.c.batchId).toBe(idBefore)
      expect(r.c.lastBatch).toBe(lastBefore)
      expect(r.batches).toHaveLength(0)
      expect(r.runs.n).toBe(runsBefore)
    }
  })

  // 8c
  it.each(BORN.map(b => [b.name, b] as const))('8c. the same with another change: true, and the batch carries the other change only: %s', (_name, born) => {
    for (const variant of VARIANTS) {
      const r = netRig(variant)
      let answer: boolean | undefined
      r.c.transaction(() => { born.make(r.root, r.c, true); r.root.title = 'x'; answer = r.c.hasNetChange() })
      expect([variant, answer]).toEqual([variant, true])
      expect(r.c.batchId).toBe(1)
      expect(r.root.lead).toBeNull()
      const twin = netRig(variant)
      twin.c.transaction(() => { born.make(twin.root, twin.c, false); twin.root.title = 'x' })
      const got = batchOf(r, variant)
      const want = batchOf(twin, variant)
      if (variant !== 'none') {
        expect(got).toBeDefined()
        expect(plain(got.patches)).toEqual(plain(want.patches))
        expect(plain(got.inverse)).toEqual(plain(want.inverse))
        expect(JSON.stringify(got.patches)).not.toContain('/lead')
      }
      if (variant === 'inverse') expect(got.inverse.length).toBeGreaterThan(0)
    }
  })

  // 8d
  it.each(BORN.map(b => [b.name, b] as const))('8d. the field held another node before: true: %s', (_name, born) => {
    for (const variant of VARIANTS) {
      const r = netRig(variant)
      r.c.transaction(() => { r.root.lead = r.bob })
      const idBefore = r.c.batchId
      let answer: boolean | undefined
      r.c.transaction(() => { born.make(r.root, r.c, true); answer = r.c.hasNetChange() })
      expect([variant, answer]).toEqual([variant, true])
      expect(r.c.batchId).toBe(idBefore + 1)
      expect(r.root.lead).toBeNull()
      const b = batchOf(r, variant)
      if (variant !== 'none') {
        expect(b).toBeDefined()
        expect(plain(b.patches)).toEqual([{ op: 'replace', path: '/lead', value: null }])
      }
      if (variant === 'inverse') expect(plain(b.inverse)).toEqual([{ op: 'replace', path: '/lead', value: { $ref: idOf(r.bob) } }])
    }
  })

  // 8e
  it.each([0, 1].map(i => [BORN[i].name, BORN[i]] as const))('8e. the call judges nothing: the node attached after a false, then removed after a true: %s', (_name, born) => {
    for (const variant of VARIANTS) {
      const run = (calls: boolean): any => {
        const r = netRig(variant)
        const answers: boolean[] = []
        let t: any
        r.c.transaction(() => {
          t = born.make(r.root, r.c, true)
          if (calls) answers.push(r.c.hasNetChange())
          r.root.people.push(t)
          if (calls) answers.push(r.c.hasNetChange())
        })
        const b = batchOf(r, variant)
        return {
          answers,
          leadIsNode: r.root.lead === t,
          alive: isAlive(t),
          id: idOf(t),
          batchId: r.c.batchId,
          patches: b === undefined ? undefined : plain(b.patches),
          inverse: b === undefined ? undefined : plain(b.inverse),
        }
      }
      const withCalls = run(true)
      const without = run(false)
      expect([variant, withCalls.answers]).toEqual([variant, [false, true]])
      expect(withCalls.leadIsNode).toBe(true)
      expect(withCalls.alive).toBe(true)
      expect(withCalls.batchId).toBe(1)
      const { answers: _a, ...rest } = withCalls
      const { answers: _b, ...restWithout } = without
      expect(rest).toEqual(restWithout)
    }
  })

  it('8e. and the other way: after a true (the node attached, lead given) the node is removed: false, no step', () => {
    for (const variant of VARIANTS) {
      const r = netRig(variant)
      const answers: boolean[] = []
      r.c.transaction(() => {
        const t = r.c.create(Person, { name: 't' })
        r.root.people.push(t)
        r.root.lead = t
        answers.push(r.c.hasNetChange())
        r.root.people.pop()
        answers.push(r.c.hasNetChange())
      })
      expect([variant, answers]).toEqual([variant, [true, false]])
      expect(r.c.batchId).toBe(0)
      expect(r.batches).toHaveLength(0)
      expect(r.root.lead).toBeNull()
    }
  })

  // 8f
  it('8f. several slots: two nullify fields of one node and two holders, all null before and all given nodes born and out of the tree: false', () => {
    for (const variant of VARIANTS) {
      const r = netRig(variant)
      let answer: boolean | undefined
      r.c.transaction(() => {
        const born = (): any => r.c.create(Person, { name: 'x' })
        r.root.lead = born()
        r.root.second = born()
        r.root.subs.at(0).lead = born()
        r.root.subs.at(1).second = born()
        answer = r.c.hasNetChange()
      })
      expect([variant, answer]).toEqual([variant, false])
      expect(r.c.batchId).toBe(0)
      expect(r.batches).toHaveLength(0)
      expect(r.root.lead).toBeNull()
      expect(r.root.second).toBeNull()
      expect(r.root.subs.at(0).lead).toBeNull()
      expect(r.root.subs.at(1).second).toBeNull()
    }
  })

  it('8f. the same with one of them that held a node before: true, one more number, one patch', () => {
    for (const variant of VARIANTS) {
      const r = netRig(variant)
      r.c.transaction(() => { r.root.second = r.bob })
      let answer: boolean | undefined
      r.c.transaction(() => {
        const born = (): any => r.c.create(Person, { name: 'x' })
        r.root.lead = born()
        r.root.second = born()
        r.root.subs.at(0).lead = born()
        r.root.subs.at(1).second = born()
        answer = r.c.hasNetChange()
      })
      expect([variant, answer]).toEqual([variant, true])
      expect(r.c.batchId).toBe(2)
      expect(r.root.second).toBeNull()
      const b = batchOf(r, variant)
      if (variant !== 'none') {
        expect(b).toBeDefined()
        expect(plain(b.patches)).toEqual([{ op: 'replace', path: '/second', value: null }])
      }
    }
  })

  // 8g
  it('8g. nested (a): the node created, the reference written and the node removed inside a kept nested transaction: false inside after the removal and after it', () => {
    for (const variant of VARIANTS) {
      const r = netRig(variant)
      const answers: boolean[] = []
      r.c.transaction(() => {
        r.c.transaction(() => {
          const t = r.c.create(Person, { name: 't' })
          r.root.people.push(t)
          r.root.lead = t
          r.root.people.pop()
          answers.push(r.c.hasNetChange())
        })
        answers.push(r.c.hasNetChange())
      })
      expect([variant, answers]).toEqual([variant, [false, false]])
      expect(r.c.batchId).toBe(0)
      expect(r.batches).toHaveLength(0)
      expect(r.root.lead).toBeNull()
    }
  })

  it('8g. nested (b): the same, read in a nested transaction still open', () => {
    for (const variant of VARIANTS) {
      const r = netRig(variant)
      const answers: boolean[] = []
      r.c.transaction(() => {
        const t = r.c.create(Person, { name: 't' })
        r.root.lead = t
        r.c.transaction(() => {
          r.root.people.push(t)
          r.root.people.pop()
          answers.push(r.c.hasNetChange())
          r.c.transaction(() => { answers.push(r.c.hasNetChange()) })
        })
      })
      expect([variant, answers]).toEqual([variant, [false, false]])
      expect(r.c.batchId).toBe(0)
      expect(r.batches).toHaveLength(0)
      expect(r.root.lead).toBeNull()
    }
  })

  it('8g. nested (c): the node created and the reference written in an abandoned nested transaction: lead reads null at once, false', () => {
    for (const variant of VARIANTS) {
      const r = netRig(variant)
      const seen: any[] = []
      r.c.transaction(() => {
        r.c.transaction(() => {
          const t = r.c.create(Person, { name: 't' })
          r.root.lead = t
          return refuse('no')
        })
        seen.push(r.root.lead)
        seen.push(r.c.hasNetChange())
      })
      expect([variant, seen]).toEqual([variant, [null, false]])
      expect(r.c.batchId).toBe(0)
      expect(r.batches).toHaveLength(0)
    }
  })

  it('8g. nested (d): the node created and lead given in the root, the node attached in an abandoned nested transaction: out of the tree again, false', () => {
    for (const variant of VARIANTS) {
      const r = netRig(variant)
      const answers: boolean[] = []
      r.c.transaction(() => {
        const t = r.c.create(Person, { name: 't' })
        r.root.lead = t
        r.c.transaction(() => {
          r.root.people.push(t)
          answers.push(r.c.hasNetChange()) // attached for now: the push and the reference are a change
          return refuse('no')
        })
        answers.push(r.c.hasNetChange())
      })
      expect([variant, answers]).toEqual([variant, [true, false]])
      expect(r.c.batchId).toBe(0)
      expect(r.batches).toHaveLength(0)
      expect(r.root.lead).toBeNull()
    }
  })

  // 8h
  it('8h. a holder born, its nullify field on a node born and out of the tree, then pushed: true, the add has the field null', () => {
    for (const variant of VARIANTS) {
      const r = netRig(variant)
      let answer: boolean | undefined
      r.c.transaction(() => {
        const s = r.c.create(Sub, { name: 's' })
        s.lead = r.c.create(Person, { name: 't' })
        r.root.subs.push(s)
        answer = r.c.hasNetChange()
      })
      expect([variant, answer]).toEqual([variant, true])
      expect(r.c.batchId).toBe(1)
      expect(r.root.subs.at(2).lead).toBeNull()
      const b = batchOf(r, variant)
      if (variant !== 'none') {
        expect(b).toBeDefined()
        expect(b.patches.some((p: any) => p.op === 'add' && JSON.stringify(p.value).includes('"lead":null'))).toBe(true)
      }
    }
  })

  it('8h. a holder that was in the tree, given such a node, then removed: true, one more number', () => {
    for (const variant of VARIANTS) {
      const r = netRig(variant)
      let answer: boolean | undefined
      r.c.transaction(() => {
        const s = r.root.subs.at(0)
        s.lead = r.c.create(Person, { name: 't' })
        r.root.subs.shift()
        answer = r.c.hasNetChange()
      })
      expect([variant, answer]).toEqual([variant, true])
      expect(r.c.batchId).toBe(1)
      expect(r.root.subs.length).toBe(1)
    }
  })

  // 9c
  it('9c. a plain reference given a node born and out of the tree: true inside, DANGLING_REFERENCE, false after', () => {
    for (const variant of VARIANTS) {
      for (const field of ['who', 'maybe']) {
        const r = netRig(variant)
        r.c.transaction(() => { r.root.mentors.push(r.c.create(Mentor, { who: { $ref: idOf(r.root.people.at(0)) } })) })
        const idBefore = r.c.batchId
        const batchesBefore = r.batches.length
        let inside: boolean | undefined
        expectCode(() => r.c.transaction(() => {
          const t = r.c.create(Person, { name: 't' })
          if (field === 'who') r.root.mentors.at(0).who = t
          else r.root.maybe = t
          inside = r.c.hasNetChange()
        }), 'DANGLING_REFERENCE')
        expect([variant, field, inside]).toEqual([variant, field, true])
        expect(r.c.hasNetChange()).toBe(false)
        expect(r.c.batchId).toBe(idBefore)
        expect(r.batches).toHaveLength(batchesBefore)
      }
    }
  })

  // 10 (extended: the second pass of the call is run)
  it.each([false, true])('10. no effect, the second pass included (a nullify reference given a node born and out of the tree, a call, the node attached); a title written first: %s', (withTitle) => {
    for (const variant of VARIANTS) {
      const run = (calls: boolean): any => {
        const r = netRig(variant)
        const read = (): void => { if (calls) r.c.hasNetChange() }
        const ids: string[] = []
        r.c.transaction(() => {
          read()
          if (withTitle) { r.root.title = 'x'; read() }
          const t = r.c.create(Person, { name: 't' })
          ids.push(idOf(t))
          read()
          r.root.lead = t
          read() // false or true: the discount is made here, the second pass runs
          const ghost = r.c.create(Person, { name: 'ghost' })
          r.root.second = ghost
          ids.push(idOf(ghost))
          read()
          r.root.people.push(t)
          read()
          r.root.second = null
          read()
          r.c.transaction(() => { r.root.groups.push(r.c.create(Grp, { boss: { name: 'g' } })); read(); return refuse('no') })
          read()
        })
        const next = (): string => { let id = ''; r.c.transaction(() => { const x = r.c.create(Person, { name: 'n' }); r.root.people.push(x); id = idOf(x) }); return id }
        const b = batchOf(r, variant)
        return {
          ids: ids.concat([next()]),
          batchId: r.c.batchId,
          patches: b === undefined ? undefined : plain(b.patches),
          inverse: b === undefined ? undefined : plain(b.inverse),
          last: plain(r.c.lastBatch),
          runs: r.runs.n,
          hydration: wireNow(r.c),
          leadIsT: r.root.lead !== null,
        }
      }
      const without = run(false)
      expect([variant, run(true)]).toEqual([variant, without])
    }
  })
})
