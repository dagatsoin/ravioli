/**
 * `container.stepChanges()`, `isNode(v)` and `keys()` on a declared model (docs/design/R7-STEP-CHANGES.md, section 1, tests 1
 * to 14 of section 3). N1 to N10 are the tests of Jared's `spec-validate/test/engine2-crafter-notebook.test.mjs`, on the rig
 * of its `make()`. Public API only. Written before the code: red until the members exist. `isNode` is read through the
 * namespace, so the file compiles.
 *
 * Section 6 ("Lifting S7") replaces test 12 by 12a to 12l (12m too) and adds `maps` and `sets` to every reading. The new
 * members are read through `any`, so the file compiles before the code.
 *
 * Section 7: a slot's `kind` is a word, and the reading names its root transaction by an object, `transaction`, and gives
 * no number (tests 2, 7, 8, 8b, 12b, 12c, 12e, 12f, 12l to 12p).
 */
import {
  bool, createContainer, createFreeContainer, custom, date, frozen, idOf, isAlive, keys, lazy, list, map, model, nullable,
  num, observable, opaque, pathOf, reference, refuse, resetShared, set, str, CrafterError,
} from '../../src'
import * as api from '../../src'
import { boardRig, todo, Todo } from './fixtures'

const isNode = (v: unknown): boolean => (api as unknown as { isNode: (x: unknown) => boolean }).isNode(v)

/** Every `kind` of every reading asked through `read`, in this file's order: test 12o looks at them. */
const kindsRead: unknown[] = []
const read = (c: any): any => {
  const reading = c.stepChanges()
  if (reading !== undefined) for (const s of reading.slots) kindsRead.push(s.kind)
  return reading
}

/** The reading of a step that wrote and touched nothing. */
const emptyReading = { transaction: expect.any(Object), slots: [], lists: [], maps: [], sets: [] }

/** The empty reading, and no number beside `transaction`. */
function expectEmpty(reading: any): void {
  expect(reading).toEqual(emptyReading)
  expect(reading).not.toHaveProperty('transactionId')
}

/** `transaction` of the reading of the open root transaction: an object, never `undefined`. */
function named(c: any): object {
  const reading = read(c)
  expect(typeof reading.transaction).toBe('object')
  expect(reading.transaction).not.toBeNull()
  return reading.transaction
}

const Line = model('Line', { tag: frozen(null) })
const Rec = model('Rec', { x: frozen(null) })
const Root = model('Root', { leaf: frozen(null), rec: nullable(Rec), book: list(Line) })

/** A model with one place of each kind: a leaf, a record that may be null, a list of records. */
function make(options: { origin?: string; alwaysEmit?: boolean } = {}): { c: any; root: any } {
  const c: any = createContainer(Root, {
    input: { leaf: { a: 1 }, rec: { x: 1 }, book: [{ tag: 'a' }, { tag: 'b' }] } as any,
    ...options,
  })
  return { c, root: c.root }
}

/** The slots, in their order: the node and the value held before by identity. */
function expectSlots(slots: any[], expected: Array<[any, string, any]>): void {
  expect(slots.map(s => s.key)).toEqual(expected.map(e => e[1]))
  expected.forEach(([node, , before], i) => {
    expect(slots[i].node).toBe(node)
    expect(slots[i].before).toBe(before)
  })
}

/** The same very items, in the same order. */
function expectSame(got: any[], expected: any[]): void {
  expect(got.length).toBe(expected.length)
  expected.forEach((item, i) => { expect(got[i]).toBe(item) })
}

afterEach(() => { resetShared() })

describe('container.stepChanges()', () => {
  // R7 design §3 test 1
  it('1. there is no reading with no transaction open: at rest, after a committed, a refused and a throwing one', () => {
    const { c, root } = make()
    expect(read(c)).toBeUndefined()
    c.transaction(() => { root.leaf = { a: 2 } })
    expect(read(c)).toBeUndefined()
    c.transaction(() => { root.leaf = { a: 3 }; return refuse({ code: 'NO' }) })
    expect(read(c)).toBeUndefined()
    const boom = new Error('boom')
    expect(() => c.transaction(() => { root.book.pop(); throw boom })).toThrow(boom)
    expect(read(c)).toBeUndefined()
  })

  // R7 design §3 test 2 (N1)
  it('2. a transaction that wrote nothing reads four empty arrays, a read being no write, at every depth', () => {
    const { c, root } = make()
    c.transaction(() => {
      expectEmpty(read(c))
      expect(root.leaf.a).toBe(1)
      expect(root.book.at(0).tag).toBe('a')
      expectEmpty(read(c))
      c.transaction(() => { expectEmpty(read(c)) })
    })
  })

  // R7 design §3 test 3 (N2)
  it('3. a written field is listed with the very value it held when the transaction began; given back, no net change', () => {
    const { c, root } = make()
    c.transaction(() => {
      const old = root.leaf
      root.leaf = { a: 2 }
      expectSlots(read(c).slots, [[root, 'leaf', old]])
      expect(read(c).lists).toEqual([])
      expect(c.hasNetChange()).toBe(true)

      root.leaf = { a: 1 } // equal by content, another object
      expectSlots(read(c).slots, [[root, 'leaf', old]])
      expect(c.hasNetChange()).toBe(true)

      root.leaf = old
      expect(root.leaf).toBe(old)
      expect(c.hasNetChange()).toBe(false)
    })
  })

  // R7 design §3 test 4 (N3)
  it('4. a record set to null and written anew: the slot holds the record that left, and nothing names the new one', () => {
    const { c, root } = make()
    c.transaction(() => {
      const old = root.rec
      root.rec = null
      root.rec = { x: 1 }
      const fresh = root.rec
      expect(fresh).not.toBe(old)
      fresh.x = 2
      const reading = read(c)
      expectSlots(reading.slots, [[root, 'rec', old]])
      expect(reading.lists).toEqual([])
      expect(old.x).toBe(1)
      expect(pathOf(old)).toBeUndefined()
      expect(c.hasNetChange()).toBe(true)

      root.rec = old
      expect(root.rec).toBe(old)
      expect(pathOf(old)).toBe('/rec')
      expect(c.hasNetChange()).toBe(false)
    })
  })

  // R7 design §3 test 5 (N4)
  it('5a. a list whose lines moved is listed with its owner, its field and its lines of before; put back, no net change', () => {
    const { c, root } = make()
    c.transaction(() => {
      const book = root.book
      const lines = book.toArray()
      book.pop()
      book.push({ tag: 'b' })
      expect(book.at(1)).not.toBe(lines[1])
      const reading = read(c)
      expect(reading.slots).toEqual([])
      expect(reading.lists.length).toBe(1)
      const [entry] = reading.lists
      expect(entry.list).toBe(book)
      expect(entry.owner).toBe(root)
      expect(entry.key).toBe('book')
      expectSame(entry.linesBefore, lines)
      expect(entry.owner[entry.key]).toBe(book)
      expect(pathOf(book)).toBe('/book')
      expect(pathOf(lines[1])).toBeUndefined()
      expect(c.hasNetChange()).toBe(true)

      root.book = entry.linesBefore
      expect(root.book).toBe(book)
      expectSame(book.toArray(), lines)
      expect(c.hasNetChange()).toBe(false)

      // S3: touched then restored, the list stays listed (no net-change test)
      const again = read(c).lists
      expect(again.length).toBe(1)
      expect(again[0].list).toBe(book)
      expectSame(again[0].linesBefore, lines)
    })
  })

  // R7 design §3 test 5 (N5)
  it('5b. a list shortened lists the lines it had, the one that left still readable', () => {
    const { c, root } = make()
    c.transaction(() => {
      const lines = root.book.toArray()
      root.book.shift()
      expect(root.book.length).toBe(1)
      const [entry] = read(c).lists
      expectSame(entry.linesBefore, lines)
      expect(entry.linesBefore.map((line: any) => line.tag)).toEqual(['a', 'b'])
    })
  })

  // R7 design §3 test 6 (N6)
  it('6. a field written on a line is a slot of that line, and no list is listed', () => {
    const { c, root } = make()
    c.transaction(() => {
      const line = root.book.at(0)
      line.tag = 'z'
      const reading = read(c)
      expectSlots(reading.slots, [[line, 'tag', 'a']])
      expect(reading.lists).toEqual([])
      expect(pathOf(line)).not.toBeUndefined()
    })
  })

  // R7 design §3 test 7 (N7)
  it('7. the next transaction starts with an empty reading, and its before is what the last one left', () => {
    const { c, root } = make()
    c.transaction(() => { root.leaf = { a: 2 }; root.book.pop() })
    c.transaction(() => {
      expectEmpty(read(c))
      const old = root.leaf
      root.leaf = { a: 3 }
      expectSlots(read(c).slots, [[root, 'leaf', old]])
    })
  })

  // R7 design §7.4 test 8 (N8, N9; §7.3, T1 to T3)
  it('8. transaction is a frozen object with no key, the same at every depth, another one at each root transaction', () => {
    const { c, root } = make()
    c.transaction(() => {
      const id = named(c)
      expect(Object.isFrozen(id)).toBe(true)
      expect(Reflect.ownKeys(id)).toEqual([])
      expect(named(c)).toBe(id)
      c.transaction(() => {
        root.leaf = { a: 2 }
        expect(named(c)).toBe(id)
        c.transaction(() => { expect(named(c)).toBe(id) })
      })
      c.transaction(() => {
        expect(named(c)).toBe(id)
        return refuse({ code: 'NO' })
      })
      expect(named(c)).toBe(id)
    })

    const seen: object[] = []
    const begin = (fn: () => unknown): void => {
      c.transaction(() => { seen.push(named(c)); return fn() })
    }
    begin(() => { root.leaf = { a: 3 } })
    begin(() => refuse({ code: 'NO' }))
    begin(() => { root.leaf = { a: 4 }; return refuse({ code: 'NO' }) })
    begin(() => undefined)
    begin(() => { root.leaf = { a: 5 } })
    // S2: `hold` is a root transaction too, and a transaction nested in it is not another one
    c.hold(() => {
      root.leaf = { a: 6 }
      const id = named(c)
      c.transaction(() => { expect(named(c)).toBe(id) })
      expect(named(c)).toBe(id)
      seen.push(id)
    })
    expect(read(c)).toBeUndefined()
    c.held?.release()
    expect(seen.length).toBe(6)
    expect(new Set(seen).size).toBe(6)
  })

  // R7 design §7.4 test 8 (§7.3, T2): no object comes twice
  it('8. over 50 root transactions, kept, refused, thrown and empty, 50 distinct objects', () => {
    const { c, root } = make()
    const seen = new Set<object>()
    const boom = new Error('boom')
    for (let i = 0; i < 50; i++) {
      const run = (): unknown => c.transaction(() => {
        seen.add(named(c))
        if (i % 4 === 3) return undefined // empty
        root.leaf = { a: i + 2 }
        if (i % 4 === 1) return refuse({ code: 'NO' })
        if (i % 4 === 2) throw boom
        return undefined
      })
      if (i % 4 === 2) expect(run).toThrow(boom)
      else run()
    }
    expect(seen.size).toBe(50)
  })

  // R7 design §7.4 test 8b (§7.3): `transaction` is not the tick of the logical clock
  it('8b. batchId is the number of the last step taken, the reading does not move it, and transaction differs each time', () => {
    const { c, root } = make()
    const seen: object[] = []
    /** One root transaction: the tick before, inside (before and after the reading) and after. */
    const ticks = (run: (body: () => void) => void, write: () => unknown): number => {
      const before: number = c.batchId
      run(() => {
        expect(c.batchId).toBe(before)
        write()
        seen.push(read(c).transaction)
        expect(c.batchId).toBe(before)
      })
      return c.batchId - before
    }
    const kept = (body: () => void): void => { c.transaction(() => { body() }) }
    const refused = (body: () => void): void => { c.transaction(() => { body(); return refuse({ code: 'NO' }) }) }
    const held = (body: () => void): void => {
      c.hold(() => { body() })
      c.held?.release()
    }
    const moved = [
      ticks(kept, () => { root.leaf = { a: 3 } }),
      ticks(refused, () => undefined),
      ticks(refused, () => { root.leaf = { a: 4 } }),
      ticks(kept, () => undefined),
      ticks(kept, () => { root.leaf = { a: 5 } }),
      ticks(held, () => { root.leaf = { a: 6 } }),
    ]
    expect(moved).toEqual([1, 0, 0, 0, 1, 1])
    expect(seen.map(t => typeof t)).toEqual(Array(6).fill('object'))
    expect(new Set(seen).size).toBe(6)
  })

  // R7 design §8.3 test 8c (M2): one cache per core, not one for the module
  it('8c. two containers read in turn, one transaction inside the other, keep each its own transaction', () => {
    const a = make()
    const b = make()
    /** `b`'s root transaction opened inside `a`'s: read a, b, a, b. */
    const turns = (): void => {
      a.c.transaction(() => {
        b.c.transaction(() => {
          const reads = [named(a.c), named(b.c), named(a.c), named(b.c)]
          expect(reads[2]).toBe(reads[0])
          expect(reads[3]).toBe(reads[1])
          expect(reads[0]).not.toBe(reads[1])
        })
      })
    }
    turns()
    // `a` goes one root transaction further than `b`
    a.c.transaction(() => undefined)
    turns()
  })

  // R7 design §3 test 9 (N10)
  it('9a. a nested transaction that is refused leaves nothing in the reading', () => {
    const { c, root } = make()
    c.transaction(() => {
      c.transaction(() => {
        root.leaf = { a: 2 }
        root.book.pop()
        expect(read(c).slots.length).toBe(1)
        expect(read(c).lists.length).toBe(1)
        return refuse({ code: 'NO' })
      })
      expect(read(c).slots).toEqual([])
      expect(read(c).lists).toEqual([])
      expect(c.hasNetChange()).toBe(false)
    })
  })

  // R7 design §3 test 9, S4
  it('9b. a slot written before a nested transaction that is refused or thrown stays, with the before of the root', () => {
    const { c, root } = make()
    c.transaction(() => {
      const old = root.leaf
      root.leaf = { a: 2 }
      c.transaction(() => {
        root.leaf = { a: 3 }
        root.rec = null
        root.book.pop()
        return refuse({ code: 'NO' })
      })
      expectSlots(read(c).slots, [[root, 'leaf', old]])
      expect(read(c).lists).toEqual([])

      const boom = new Error('boom')
      try {
        c.transaction(() => { root.rec = null; root.book.shift(); throw boom })
      } catch (e) {
        if (e !== boom) throw e
      }
      expectSlots(read(c).slots, [[root, 'leaf', old]])
      expect(read(c).lists).toEqual([])
    })
  })

  // R7 design §3 test 10
  it('10. the slots come in the order of first write, a second write moving nothing', () => {
    const first = make()
    first.c.transaction(() => {
      const { root } = first
      root.leaf = { a: 2 }
      root.rec = null
      root.book.at(0).tag = 'z'
      root.leaf = { a: 3 }
      expect(read(first.c).slots.map((s: any) => s.key)).toEqual(['leaf', 'rec', 'tag'])
    })
    const second = make()
    second.c.transaction(() => {
      second.root.rec = null
      second.root.leaf = { a: 2 }
      expect(read(second.c).slots.map((s: any) => s.key)).toEqual(['rec', 'leaf'])
    })
  })

  // R7 design §3 test 10, S3
  it('10b. the slots are grouped by node: nodes by first write, and within a node its fields by first write', () => {
    const { c, root } = make()
    c.transaction(() => {
      const line = root.book.at(0)
      const { leaf, rec } = root
      root.leaf = { a: 2 }
      line.tag = 'z'
      root.rec = null
      expectSlots(read(c).slots, [[root, 'leaf', leaf], [root, 'rec', rec], [line, 'tag', 'a']])
    })
  })

  // R7 design §3 test 11 (S6)
  it('11a. a reading is a new plain object: a kept one ignores later writes, and changing it changes nothing', () => {
    const { c, root } = make()
    c.transaction(() => {
      const lines = root.book.toArray()
      const old = root.leaf
      root.leaf = { a: 2 }
      const early = read(c)
      expect(Object.getPrototypeOf(early)).toBe(Object.prototype)
      expect(read(c)).not.toBe(early)

      root.rec = null
      root.book.pop()
      expectSlots(early.slots, [[root, 'leaf', old]])
      expect(early.lists).toEqual([])

      const middle = read(c)
      root.book.shift()
      expectSame(middle.lists[0].linesBefore, lines)
      middle.lists[0].linesBefore.length = 0
      middle.slots.length = 0
      middle.lists.length = 0
      const late = read(c)
      expect(late.slots.length).toBe(2)
      expectSame(late.lists[0].linesBefore, lines)
    })
  })

  // R7 design §3 test 11 (S6)
  it('11b. the batch and hasNetChange() are those of a twin container that never reads', () => {
    const run = (reads: boolean): { batch: any; net: boolean } => {
      const { c, root } = make({ origin: 'twin', alwaysEmit: true })
      let net = false
      c.transaction(() => {
        const call = (): void => { if (reads) read(c) }
        call()
        root.leaf = { a: 2 }
        call()
        root.rec = null
        call()
        root.book.pop()
        root.book.at(0).tag = 'z'
        call()
        net = c.hasNetChange()
        call()
      })
      return { batch: c.lastBatch, net }
    }
    const mine = run(true)
    const twin = run(false)
    expect(mine.net).toBe(twin.net)
    expect(mine.batch).toEqual(twin.batch)
  })

  // R7 design §3 test 11 (S6)
  it('11c. not a tracked read: a computed, an autorun and a tracker that only read stepChanges() are not run again', () => {
    const { c, root } = make()
    const runs = { computed: 0, autorun: 0, tracker: 0, told: 0, control: 0 }
    const seen: any[] = []
    let comp: any
    // the control: an observer that does read the model is woken by the later writes
    c.autorun(() => { runs.control++; void root.leaf })
    c.transaction(() => {
      // something of each sort for the reading to walk: a slot of the root, one of a line, a list
      root.leaf = { a: 2 }
      root.book.pop()
      root.book.at(0).tag = 'z'
      comp = c.computed(() => { runs.computed++; return read(c) })
      seen.push(comp.get())
      c.autorun(() => { runs.autorun++; seen.push(read(c)) })
      seen.push(c.tracker(() => { runs.told++ }).track(() => { runs.tracker++; return read(c) }))
    })
    // the computed and the tracker read the step in progress; the autorun first runs at the commit, with no step open
    expect(seen.map(reading => reading?.slots.length)).toEqual([2, 2, undefined])
    const before = { ...runs }
    c.transaction(() => {
      root.leaf = { a: 3 }
      root.rec = null
      root.book.push({ tag: 'c' })
      root.book.at(0).tag = 'y'
    })
    comp.get()
    expect(runs.control).toBeGreaterThan(before.control)
    expect(runs).toEqual({ ...before, control: runs.control })
  })

  // R7 design §3 test 12, replaced by §6.4 tests 12a to 12m
  const T0 = 1766102400000

  class Dial {
    /** Called at each `hydrate` while set: a reading asked from inside Crafter. */
    static onHydrate: (() => void) | undefined
    n = 0
    listeners = new Set<(s: { n: number }) => void>()
    hydrate(s: { n: number }): void {
      this.n = s.n
      Dial.onHydrate?.()
    }
    subscribe(listener: (s: { n: number }) => void): () => void {
      this.listeners.add(listener)
      return () => { this.listeners.delete(listener) }
    }
    set(n: number): void {
      this.n = n
      for (const l of [...this.listeners]) l({ n })
    }
  }
  afterEach(() => { Dial.onHydrate = undefined })

  const kitFields = {
    dial: custom('Dial', Dial),
    due: date,
    scores: map(num),
    labels: set(str),
    counts: set(num),
    todos: list(Todo),
    who: reference(Todo, { onDelete: 'nullify' as const }),
    byKey: map(Todo),
    ranks: map(num, { key: 'number' }),
    spare: nullable(custom('Dial', Dial)),
    late: nullable(date),
  }
  const Kit = model('Kit', { ...kitFields, lead: reference(Todo) })
  /** The same shape with a `lead` that may be null: it builds the hydration, ids included, that `Kit` is made from. */
  const Seed = model('Kit', { ...kitFields, lead: nullable(reference(Todo)) })

  /** `lead` holds todos[0]; `who` holds `todos[options.who]`, or null. */
  function kit(options: { who?: number; origin?: string; alwaysEmit?: boolean } = {}): any {
    const seed: any = createContainer(Seed, {
      input: {
        dial: { $custom: 'Dial', state: { n: 1 } }, due: new Date(T0), scores: { a: 1, b: 2 }, labels: ['red', 'blue'], counts: [3, 1],
        todos: [todo('t0'), todo('t1')], who: null, lead: null, byKey: { x: todo('x'), y: todo('y') },
        ranks: { 1: 10, 2: 20 }, spare: null, late: null,
      } as any,
    })
    const hydration = JSON.parse(JSON.stringify(seed.getHydration()))
    const idAt = (i: number): string => hydration.state.todos.$list[i].value.$id
    hydration.state.lead = { $ref: idAt(0) }
    if (options.who !== undefined) hydration.state.who = { $ref: idAt(options.who) }
    return createContainer(Kit, { hydration, origin: options.origin, alwaysEmit: options.alwaysEmit })
  }

  /** The one slot of this name. */
  function slotOf(reading: any, key: string): any {
    const found = reading.slots.filter((s: any) => s.key === key)
    expect(found.map((s: any) => s.key)).toEqual([key])
    return found[0]
  }

  /** The pairs of a map as `$map` takes them: the key of a cell is a text, a number map included. */
  const asMap = (entries: any[]): any => ({ $map: entries.map(([k, value]: [any, any]) => ({ $key: String(k), value })) })

  /** Pairs equal by key, the values by identity. */
  function expectPairs(got: any[], expected: any[]): void {
    expect(got.map(pair => pair[0])).toEqual(expected.map(pair => pair[0]))
    expected.forEach((pair, i) => {
      expect(got[i].length).toBe(2)
      expect(got[i][1]).toBe(pair[1])
    })
  }

  const oneOfEachOld: Array<[string, (root: any) => void]> = [
    ['a written date field', root => { root.due = new Date(T0 + 1) }],
    ['a touched map', root => { root.scores.set('c', 3) }],
    ['a touched set', root => { root.labels.add('green') }],
    ['a written reference field', root => { root.who = root.todos.at(0) }],
    ['a written custom field', root => { const dial = new Dial(); root.dial = dial; dial.set(2) }],
  ]
  it.each(oneOfEachOld)('12a. nothing is refused: %s is read, and the transaction commits', (_what, write) => {
    const c = kit()
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    c.transaction(() => {
      write(c.root)
      const reading = read(c)
      expect(reading.slots.length + reading.lists.length + reading.maps.length + reading.sets.length).toBe(1)
    })
    expect(batches.length).toBe(1)
  })

  // R7 design §6.4 test 12b
  it('12b. date: the slot holds the CrafterDate of before, with its kind and no stateBefore; the same time is no slot', () => {
    const c = kit()
    const { root } = c
    c.transaction(() => {
      const old = root.due
      root.due = new Date(T0 + 1)
      const reading = read(c)
      expectSlots(reading.slots, [[root, 'due', old]])
      expect(reading.slots[0].kind).toBe('date')
      expect('stateBefore' in reading.slots[0]).toBe(false)
      expect([reading.lists, reading.maps, reading.sets]).toEqual([[], [], []])

      root.due = new Date(T0 + 2)
      expectSlots(read(c).slots, [[root, 'due', old]])

      root.due = old
      expect(root.due).toBe(old)
      expect(c.hasNetChange()).toBe(false)
      expectSlots(read(c).slots, [[root, 'due', old]])
    })
    c.transaction(() => {
      root.due = new Date(T0)
      expect(read(c)).toEqual(emptyReading)
    })
    c.transaction(() => {
      root.late = new Date(T0)
      const reading = read(c)
      expectSlots(reading.slots, [[root, 'late', null]])
      expect(reading.slots[0].kind).toBe('date')
    })
  })

  // R7 design §6.4 test 12c
  it('12c. reference: before is the target of before, not its id; idOf gives the $ref of the snapshot', () => {
    const c = kit()
    const { root } = c
    const shown = c.getSnapshot()
    c.transaction(() => {
      const t0 = root.todos.at(0)
      root.lead = root.todos.at(1)
      const slot = slotOf(read(c), 'lead')
      expect(slot.node).toBe(root)
      expect(slot.before).toBe(t0)
      expect(slot.kind).toBe('reference')
      expect('stateBefore' in slot).toBe(false)
      expect({ $ref: idOf(slot.before) }).toEqual(shown.lead)

      root.lead = slot.before
      expect(root.lead).toBe(t0)
      expect(c.hasNetChange()).toBe(false)
      expect(slotOf(read(c), 'lead').before).toBe(t0)

      root.who = t0
      const who = slotOf(read(c), 'who')
      expect(who.before).toBeNull()
      expect(who.kind).toBe('reference')
    })
  })

  // R7 design §6.4 test 12d
  it('12d. reference: a target that left the model is still before, alive and readable; put back, no net change', () => {
    const c = kit()
    const { root } = c
    c.transaction(() => {
      const lines = root.todos.toArray()
      const [t0, t1] = lines
      root.lead = t1
      root.todos.shift()
      const slot = slotOf(read(c), 'lead')
      expect(slot.before).toBe(t0)
      expect(isAlive(slot.before)).toBe(true)
      expect(pathOf(slot.before)).toBeUndefined()
      expect(slot.before.title).toBe('t0')

      root.todos = lines
      root.lead = t0
      expect(root.lead).toBe(t0)
      expect(c.hasNetChange()).toBe(false)
    })
  })

  // R7 design §6.4 test 12d, `nullify`
  it('12d. reference: removing the target of an unwritten nullify reference writes no slot of the referrer', () => {
    const c = kit({ who: 1 })
    const { root } = c
    c.transaction(() => {
      const t1 = root.todos.at(1)
      expect(root.who).toBe(t1)
      root.todos.pop()
      const reading = read(c)
      expect([reading.slots, reading.maps, reading.sets]).toEqual([[], [], []])
      expect(reading.lists.length).toBe(1)
      expect(root.who).toBe(t1)
    })
    expect(root.who).toBeNull()
  })

  // R7 design §6.4 test 12e
  it('12e. custom, a signal: before is the object still held, stateBefore the frozen state of the root', () => {
    const c = kit()
    const { root } = c
    c.transaction(() => {
      const dial = root.dial
      dial.set(2)
      const slot = slotOf(read(c), 'dial')
      expect(slot.node).toBe(root)
      expect(slot.before).toBe(dial)
      expect(root.dial).toBe(dial)
      expect(slot.kind).toBe('custom')
      expect(slot.stateBefore).toEqual({ n: 1 })
      expect(Object.isFrozen(slot.stateBefore)).toBe(true)
      expect(slotOf(read(c), 'dial').stateBefore).toBe(slot.stateBefore)

      dial.set(3)
      expect(slotOf(read(c), 'dial').stateBefore).toBe(slot.stateBefore)
      dial.set(1)
      expect(c.hasNetChange()).toBe(false)
      expect(slotOf(read(c), 'dial').before).toBe(dial)
    })
  })

  // R7 design §6.4 test 12f
  it('12f. custom, the object replaced: before is the first object; put back, it is held again; null has no stateBefore', () => {
    const c = kit()
    const { root } = c
    c.transaction(() => {
      const first = root.dial
      root.dial = new Dial()
      const slot = slotOf(read(c), 'dial')
      expect(slot.before).toBe(first)
      expect(slot.stateBefore).toEqual({ n: 1 })
      root.dial = slot.before
      expect(root.dial).toBe(first)

      root.spare = new Dial()
      const spare = slotOf(read(c), 'spare')
      expect(spare.before).toBeNull()
      expect(spare.kind).toBe('custom')
      expect('stateBefore' in spare).toBe(false)
    })
  })

  // R7 design §6.4 test 12g
  it('12g. map: one entry with the pairs of before in their order; put back as { $map }, no net change', () => {
    const c = kit()
    const { root } = c
    c.transaction(() => {
      const pairs = Array.from(root.scores.entries())
      expect(pairs).toEqual([['a', 1], ['b', 2]])
      root.scores.set('c', 3)
      root.scores.delete('a')
      root.scores.set('a', 5)
      const reading = read(c)
      expect([reading.slots, reading.lists, reading.sets]).toEqual([[], [], []])
      expect(reading.maps.length).toBe(1)
      const [entry] = reading.maps
      expect(entry.map).toBe(root.scores)
      expect(entry.owner).toBe(root)
      expect(entry.key).toBe('scores')
      expect(entry.entriesBefore).toEqual(pairs)

      root.scores = asMap(entry.entriesBefore)
      expect(Array.from(root.scores.entries())).toEqual(pairs)
      expect(c.hasNetChange()).toBe(false)
      expect(read(c).maps.length).toBe(1)
      expect(read(c).maps[0].entriesBefore).toEqual(pairs)
    })
  })

  // R7 design §6.4 test 12g, a value set in place, and §6.2: an order changed by an assignment
  it.each<[string, (root: any) => void]>([
    ['a value set in place', root => { root.scores.set('a', 9) }],
    ['an order changed by an assignment', root => { root.scores = asMap([['b', 2], ['a', 1]]) }],
  ])('12g. map: %s lists the map', (_what, write) => {
    const c = kit()
    c.transaction(() => {
      write(c.root)
      const reading = read(c)
      expect(reading.slots).toEqual([])
      expect(reading.maps.map((m: any) => m.key)).toEqual(['scores'])
      expect(reading.maps[0].entriesBefore).toEqual([['a', 1], ['b', 2]])
    })
  })

  // R7 design §6.4 test 12g, nodes and number keys
  it('12g. map: the values of a node map by identity, one that left readable; the keys of a number map are numbers', () => {
    const c = kit()
    const { root } = c
    c.transaction(() => {
      const nodes = Array.from(root.byKey.entries()) as any[]
      const numbers = Array.from(root.ranks.entries())
      root.byKey.delete('x')
      root.byKey.set('z', todo('z'))
      root.ranks.set(3, 30)
      root.ranks.delete(1)
      const reading = read(c)
      expect(reading.maps.map((m: any) => m.key)).toEqual(['byKey', 'ranks'])
      const [byKey, ranks] = reading.maps
      expect(byKey.map).toBe(root.byKey)
      expectPairs(byKey.entriesBefore, nodes)
      const x = byKey.entriesBefore[0][1]
      expect(x.title).toBe('x')
      expect(pathOf(x)).toBeUndefined()
      expect(ranks.map).toBe(root.ranks)
      expect(ranks.entriesBefore).toEqual(numbers)
      expect(ranks.entriesBefore.map((pair: any) => pair[0])).toEqual([1, 2])

      root.byKey = asMap(byKey.entriesBefore)
      root.ranks = asMap(ranks.entriesBefore)
      expectPairs(Array.from(root.byKey.entries()), nodes)
      expect(Array.from(root.ranks.entries())).toEqual(numbers)
      expect(c.hasNetChange()).toBe(false)
    })
  })

  // R7 design §6.4 test 12h
  it('12h. set: one entry with the values of before in their order; given the array back, no net change', () => {
    const c = kit()
    const { root } = c
    c.transaction(() => {
      root.labels.delete('red')
      root.labels.add('green')
      const reading = read(c)
      expect([reading.slots, reading.lists, reading.maps]).toEqual([[], [], []])
      expect(reading.sets.length).toBe(1)
      const [entry] = reading.sets
      expect(entry.set).toBe(root.labels)
      expect(entry.owner).toBe(root)
      expect(entry.key).toBe('labels')
      expect(entry.valuesBefore).toEqual(['red', 'blue'])

      root.labels = entry.valuesBefore
      expect(Array.from(root.labels)).toEqual(['red', 'blue'])
      expect(c.hasNetChange()).toBe(false)
      expect(read(c).sets.length).toBe(1)
    })
  })

  // R7 design §6.4 test 12h, numbers: the cell key of a value is a text, the value of before is not
  it('12h. set of numbers: the values of before are the numbers themselves, not their cell keys, in their order', () => {
    const c = kit()
    const { root } = c
    c.transaction(() => {
      root.counts.delete(3)
      root.counts.add(2)
      const reading = read(c)
      expect([reading.slots, reading.lists, reading.maps]).toEqual([[], [], []])
      expect(reading.sets.length).toBe(1)
      const [entry] = reading.sets
      expect(entry.set).toBe(root.counts)
      expect(entry.key).toBe('counts')
      expect(entry.valuesBefore).toStrictEqual([3, 1])

      root.counts = entry.valuesBefore
      expect(Array.from(root.counts)).toStrictEqual([3, 1])
      expect(c.hasNetChange()).toBe(false)
    })
  })

  // R7 design §6.4 test 12i (S4, per kind): the write, then another write of the same place
  const perKind: Array<[string, (root: any) => void, (root: any) => void]> = [
    ['a date', root => { root.due = new Date(T0 + 1) }, root => { root.due = new Date(T0 + 2) }],
    ['a reference', root => { root.lead = root.todos.at(1) }, root => { root.lead = root.todos.at(0) }],
    ['a nullify reference', root => { root.who = root.todos.at(0) }, root => { root.who = root.todos.at(1) }],
    ['a custom signal', root => { root.dial.set(2) }, root => { root.dial.set(3) }],
    ['a custom object replaced', root => { root.dial = new Dial() }, root => { root.dial = new Dial() }],
    ['a map', root => { root.scores.set('c', 3) }, root => { root.scores.delete('a') }],
    ['a set', root => { root.labels.add('green') }, root => { root.labels.delete('red') }],
  ]
  it.each(perKind)('12i. %s written inside a nested transaction that is refused, then thrown, leaves nothing', (_what, write) => {
    const c = kit()
    c.transaction(() => {
      c.transaction(() => { write(c.root); return refuse({ code: 'NO' }) })
      expect(read(c)).toEqual(emptyReading)
      const boom = new Error('boom')
      try {
        c.transaction(() => { write(c.root); throw boom })
      } catch (e) {
        if (e !== boom) throw e
      }
      expect(read(c)).toEqual(emptyReading)
    })
  })

  it.each(perKind)('12i. %s written before a refused or thrown nested transaction, and again inside, keeps the before of the root', (_what, write, again) => {
    const c = kit()
    /** What a reading holds of before, flat: compared item by item, by identity. */
    const held = (reading: any): any[] => [
      ...reading.slots.flatMap((s: any) => [s.node, s.key, s.kind, s.before, s.stateBefore]),
      ...reading.maps.flatMap((m: any) => [m.map, m.owner, m.key, ...m.entriesBefore.flat()]),
      ...reading.sets.flatMap((s: any) => [s.set, s.owner, s.key, ...s.valuesBefore]),
    ]
    c.transaction(() => {
      write(c.root)
      const first = read(c)
      expect(first.slots.length + first.maps.length + first.sets.length).toBe(1)
      c.transaction(() => { again(c.root); return refuse({ code: 'NO' }) })
      expectSame(held(read(c)), held(first))
      const boom = new Error('boom')
      try {
        c.transaction(() => { again(c.root); throw boom })
      } catch (e) {
        if (e !== boom) throw e
      }
      expectSame(held(read(c)), held(first))
    })
  })

  it('12i. a reading asked from the hydrate that gives a custom state back is already without the write', () => {
    const c = kit()
    const seen: any[] = []
    const errors: unknown[] = []
    c.transaction(() => {
      c.transaction(() => {
        c.root.dial.set(2)
        Dial.onHydrate = () => {
          try { seen.push(read(c)) } catch (e) { errors.push(e) }
        }
        return refuse({ code: 'NO' })
      })
      Dial.onHydrate = undefined
      expect(errors).toEqual([])
      expect(seen.length).toBe(1)
      expect(seen[0]).toEqual(emptyReading)
      expect(c.root.dial.n).toBe(1)
    })
  })

  /** The writes of tests 8d to 8g: a custom signal, a date, and the target of `who` (`kit({ who: 1 })`) taken out. */
  function writeToTakeBack(root: any): void {
    root.dial.set(2)
    root.due = new Date(T0 + 1)
    root.todos.pop()
  }

  /** Runs `ask` from each `hydrate` of `act`; what it throws there goes to `onError`, so it is kept and looked at. */
  function fromHydrate(ask: () => unknown, act: () => unknown): any[] {
    const seen: any[] = []
    const errors: unknown[] = []
    Dial.onHydrate = () => {
      try { seen.push(ask()) } catch (e) { errors.push(e) }
    }
    act()
    Dial.onHydrate = undefined
    expect(errors).toEqual([])
    expect(seen.length).toBe(1)
    return seen
  }

  /** The reading asked from a `hydrate`, and what its places hold at that very moment. */
  const lookBack = (c: any): any => {
    const reading = read(c)
    return {
      reading,
      again: read(c),
      held: reading?.slots.map((s: any) => s.node[s.key]),
      lines: reading?.lists.map((l: any) => l.owner[l.key].toArray()),
    }
  }

  // R7 design §8.3 test 8d (§8.2, S2b)
  it('8d. read from the hydrate of held.undo(): the reading of the held transaction, its object, all given back', () => {
    const c = kit({ who: 1 })
    const { root } = c
    const dial = root.dial
    const old = root.due
    const target = root.who
    const lines = root.todos.toArray()
    let r0: any
    c.hold(() => {
      writeToTakeBack(root)
      r0 = read(c)
    })
    expect(r0.slots.map((s: any) => s.key)).toEqual(['dial', 'due'])

    let undone: boolean | undefined
    const [{ reading, again, held, lines: now }] = fromHydrate(() => lookBack(c), () => { undone = c.held.undo() })
    expect(undone).toBe(true)
    expect(reading).not.toBeUndefined()
    expect(reading.transaction).toBe(r0.transaction)
    expect(again.transaction).toBe(r0.transaction)
    expectSlots(reading.slots, [[root, 'dial', dial], [root, 'due', old], [root, 'who', target]])
    expect(reading.slots.map((s: any) => s.kind)).toEqual(['custom', 'date', 'reference'])
    expect(reading.slots[0].stateBefore).toEqual({ n: 1 })
    expectSame(held, reading.slots.map((s: any) => s.before))
    expect(reading.lists.map((l: any) => l.key)).toEqual(['todos'])
    expectSame(reading.lists[0].linesBefore, lines)
    expectSame(now[0], lines)

    expect(read(c)).toBeUndefined()
    c.transaction(() => { expect(named(c)).not.toBe(r0.transaction) })
  })

  // R7 design §8.3 test 8e (§8.2, T5)
  it('8e. held.undo() of a step never read: a new frozen object with no key, the same at each call inside the undo', () => {
    const c = kit({ who: 1 })
    const given: object[] = []
    c.transaction(() => { given.push(named(c)) })
    c.transaction(() => { c.root.due = new Date(T0 + 5); given.push(named(c)) })
    c.hold(() => { writeToTakeBack(c.root) })

    const [[first, second]] = fromHydrate(() => [named(c), named(c)], () => { c.held.undo() })
    expect(Object.isFrozen(first)).toBe(true)
    expect(Reflect.ownKeys(first)).toEqual([])
    expect(given).not.toContain(first)
    expect(second).toBe(first)

    c.transaction(() => { expect(named(c)).not.toBe(first) })
  })

  // R7 design §8.3 test 8f (the twin, at once)
  it('8f. read from the hydrate of a refused root transaction: its reading, its object, no slot of a commit', () => {
    const c = kit({ who: 1 })
    const { root } = c
    const dial = root.dial
    const old = root.due
    let r0: any
    const [{ reading, held }] = fromHydrate(() => lookBack(c), () => {
      c.transaction(() => {
        writeToTakeBack(root)
        r0 = read(c)
        return refuse({ code: 'NO' })
      })
    })
    expect(reading.transaction).toBe(r0.transaction)
    expectSlots(reading.slots, [[root, 'dial', dial], [root, 'due', old]])
    expectSame(held, [dial, old])
    expect(read(c)).toBeUndefined()
  })

  // R7 design §8.3 test 8g (§8.2: elsewhere `undefined`)
  it('8g. undefined while the step is held, in an autorun the undo wakes and in a listener of release()', () => {
    const c = kit()
    const { root } = c
    const inAutorun: unknown[] = []
    const inListener: unknown[] = []
    c.autorun(() => { void root.due; inAutorun.push(read(c)) })
    c.subscribe(() => { inListener.push(read(c)) })

    c.hold(() => { root.due = new Date(T0 + 1) })
    expect(read(c)).toBeUndefined()
    inAutorun.length = 0
    expect(c.held.undo()).toBe(true)
    expect(inAutorun).toEqual([undefined])

    c.hold(() => { root.due = new Date(T0 + 2) })
    expect(read(c)).toBeUndefined()
    expect(inListener).toEqual([])
    c.held.release()
    expect(inListener).toEqual([undefined])
  })

  // R7 design §6.4 test 12j (S3, per kind)
  it('12j. a node born in the transaction is named nowhere, nor its maps and sets, before and after it is attached', () => {
    const Part = model('Part', { ...kitFields, lead: reference(Todo) })
    const Diary = model('Diary', { todos: list(Todo), parts: list(Part) })
    const c: any = createContainer(Diary, { input: { todos: [todo('t0'), todo('t1')], parts: [] } as any })
    const writeAll = (born: any, n: number): void => {
      born.lead = c.root.todos.at(n % 2)
      born.who = c.root.todos.at(n % 2)
      born.dial.set(n + 1)
      born.spare = new Dial()
      born.due = new Date(T0 + n)
      born.late = new Date(T0 + n)
      born.scores.set(`k${n}`, n)
      born.labels.add(`l${n}`)
      born.byKey.set(`k${n}`, todo(`n${n}`))
      born.ranks.set(n, n)
    }
    c.transaction(() => {
      const born: any = c.create(Part, {
        dial: { $custom: 'Dial', state: { n: 1 } }, due: new Date(T0), scores: {}, labels: [], counts: [], byKey: {}, ranks: {},
        lead: { $ref: idOf(c.root.todos.at(0)) },
      } as any)
      writeAll(born, 1)
      expect(read(c)).toEqual(emptyReading)
      c.root.parts.push(born)
      writeAll(born, 2)
      const reading = read(c)
      expect([reading.slots, reading.maps, reading.sets]).toEqual([[], [], []])
      expect(reading.lists.length).toBe(1)
      expect(reading.lists[0].list).toBe(c.root.parts)
    })
  })

  /** One write of each kind the lift adds, and a list line moved. */
  function writeEachKind(root: any): void {
    const [t0, t1] = root.todos.toArray()
    root.due = new Date(T0 + 1)
    root.late = new Date(T0 + 2)
    root.lead = t1
    root.who = t0
    root.dial.set(2)
    root.spare = new Dial()
    root.scores.set('c', 3)
    root.scores.delete('a')
    root.byKey.delete('x')
    root.byKey.set('z', todo('z'))
    root.ranks.set(3, 30)
    root.ranks.delete(1)
    root.labels.delete('red')
    root.labels.add('green')
    root.todos = [t1, t0]
    t0.title = 'T0'
  }

  // R7 design §6.4 test 12k (S6, per kind)
  it('12k. a kept reading ignores later writes, and emptying its arrays and pairs changes nothing at the next call', () => {
    const c = kit()
    const { root } = c
    c.transaction(() => {
      root.scores.set('c', 3)
      root.labels.add('green')
      const early = read(c)
      writeEachKind(root)
      expect(early.slots).toEqual([])
      expect(early.maps.map((m: any) => m.key)).toEqual(['scores'])
      expect(early.sets.map((s: any) => s.key)).toEqual(['labels'])

      const middle = read(c)
      expect(middle).not.toBe(read(c))
      for (const map of middle.maps) {
        for (const pair of map.entriesBefore) pair.length = 0
        map.entriesBefore.length = 0
      }
      for (const set of middle.sets) set.valuesBefore.length = 0
      middle.maps.length = 0
      middle.sets.length = 0
      const late = read(c)
      expect(late.maps.map((m: any) => m.key)).toEqual(['scores', 'byKey', 'ranks'])
      expect(late.maps[0].entriesBefore).toEqual([['a', 1], ['b', 2]])
      expect(late.maps[2].entriesBefore).toEqual([[1, 10], [2, 20]])
      expect(late.sets.map((s: any) => s.valuesBefore)).toEqual([['red', 'blue']])
    })
  })

  it('12k. with one write of each kind, the batch and hasNetChange() are those of a twin container that never reads', () => {
    const run = (reads: boolean): { batch: any; net: boolean; calls: number } => {
      const c = kit({ origin: 'twin', alwaysEmit: true })
      let net = false
      let calls = 0
      c.transaction(() => {
        if (reads) { read(c); calls++ }
        writeEachKind(c.root)
        if (reads) { read(c); calls++ }
        net = c.hasNetChange()
        if (reads) { read(c); calls++ }
      })
      return { batch: c.lastBatch, net, calls }
    }
    const mine = run(true)
    const twin = run(false)
    expect(mine.calls).toBe(3)
    expect(mine.net).toBe(twin.net)
    expect(mine.batch).toEqual(twin.batch)
  })

  it('12k. with each kind written, no computed, autorun or tracker that only read stepChanges() runs again', () => {
    const c = kit()
    const { root } = c
    const runs = { computed: 0, autorun: 0, tracker: 0, told: 0, control: 0 }
    const seen: any[] = []
    let comp: any
    c.autorun(() => { runs.control++; void root.due })
    c.transaction(() => {
      writeEachKind(root)
      comp = c.computed(() => { runs.computed++; return read(c) })
      seen.push(comp.get())
      c.autorun(() => { runs.autorun++; seen.push(read(c)) })
      seen.push(c.tracker(() => { runs.told++ }).track(() => { runs.tracker++; return read(c) }))
    })
    expect(seen.map(reading => reading?.maps.length)).toEqual([3, 3, undefined])
    const before = { ...runs }
    c.transaction(() => {
      root.due = new Date(T0 + 9)
      root.lead = root.todos.at(1)
      root.who = null
      root.dial.set(9)
      root.spare = null
      root.late = null
      root.scores.set('d', 4)
      root.byKey.delete('z')
      root.ranks.set(4, 40)
      root.labels.add('pink')
    })
    comp.get()
    expect(runs.control).toBeGreaterThan(before.control)
    expect(runs).toEqual({ ...before, control: runs.control })
  })

  // R7 design §6.4 test 12l
  it('12l. the snapshot of before is rebuilt from the snapshot of now and the reading', () => {
    const c = kit()
    const { root } = c
    const shown = c.getSnapshot()
    const order = {
      scores: Array.from(root.scores.keys()), byKey: Array.from(root.byKey.keys()), ranks: Array.from(root.ranks.keys()),
      labels: Array.from(root.labels),
    }
    c.transaction(() => {
      writeEachKind(root)
      expect(c.getSnapshot()).not.toEqual(shown)
      const reading = read(c)

      expect(reading.slots.map((s: any) => typeof s.kind)).toEqual(reading.slots.map(() => 'string'))
      const wire = (s: any): any => {
        if (s.kind === 'reference') return s.before === null ? null : { $ref: idOf(s.before) }
        if (s.kind === 'custom') return s.before === null ? null : { $custom: 'Dial', state: s.stateBefore }
        if (s.kind === 'date') return s.before === null ? null : { $custom: 'Date', state: s.before.getTime() }
        return s.before
      }
      /** The snapshot a node had, each listed place given its form of before. */
      const rebuild = (node: any): any => {
        const out: any = { ...api.getSnapshot(node) }
        for (const s of reading.slots) if (s.node === node) out[s.key] = wire(s)
        for (const l of reading.lists) if (l.owner === node) out[l.key] = l.linesBefore.map(rebuild)
        for (const m of reading.maps) {
          if (m.owner === node) out[m.key] = Object.fromEntries(m.entriesBefore.map(([k, v]: [any, any]) => [k, isNode(v) ? rebuild(v) : v]))
        }
        for (const s of reading.sets) if (s.owner === node) out[s.key] = [...s.valuesBefore]
        return out
      }
      expect(rebuild(root)).toEqual(shown)
      const entriesOf = (key: string): any => reading.maps.find((m: any) => m.key === key).entriesBefore.map((p: any) => p[0])
      expect(entriesOf('scores')).toEqual(order.scores)
      expect(entriesOf('byKey')).toEqual(order.byKey)
      expect(entriesOf('ranks')).toEqual(order.ranks)
      expect(reading.sets[0].valuesBefore).toEqual(order.labels)
    })
  })

  // R7 design §6.4 test 12m
  it('12m. asked while a batch is applied, before its reference is resolved, the slot holds the target of before', () => {
    const source = kit({ alwaysEmit: true })
    const replica: any = createContainer(Kit, { hydration: JSON.parse(JSON.stringify(source.getHydration())), origin: 'r' })
    source.transaction(() => {
      source.root.lead = source.root.todos.at(1)
      source.root.dial.set(2)
    })
    const batch = JSON.parse(JSON.stringify(source.lastBatch))
    // the arrangement the test needs: the reference's patch comes before the custom's
    expect(batch.patches.map((p: any) => p.path)).toEqual(['/lead', '/dial'])

    const t0 = replica.root.lead
    const seen: any[] = []
    const errors: unknown[] = []
    Dial.onHydrate = () => {
      try {
        const reading = read(replica)
        // unresolved: the present value reads null until the batch ends
        seen.push({ reading, now: replica.root.lead })
      } catch (e) {
        errors.push(e)
      }
    }
    replica.applyBatch(batch)
    Dial.onHydrate = undefined
    expect(errors).toEqual([])
    expect(seen.length).toBe(1)
    const [{ reading, now }] = seen
    expect(now).toBeNull()
    const slot = slotOf(reading, 'lead')
    expect(slot.node).toBe(replica.root)
    expect(slot.before).toBe(t0)
    expect(slot.kind).toBe('reference')
    expect(pathOf(t0)).not.toBeUndefined()
    expect(replica.root.lead).toBe(replica.root.todos.at(1))
  })

  // R7 design §7.2: `kind` is on every slot, a word; `nullable` and `lazy` are not kinds
  it('12n. every slot carries its kind: the other kinds of field, a nullable and a lazy one included', () => {
    const Sub = model('Sub', { x: num })
    const Plain = model('Plain', {
      s: str, n: num, b: bool, j: frozen(null), l: opaque('Local', () => ({})), child: Sub, maybe: nullable(Sub),
      word: nullable(str), again: lazy(() => Sub),
    })
    const c: any = createContainer(Plain, {
      input: { s: 'a', n: 1, b: true, j: 1, child: { x: 1 }, maybe: { x: 1 }, word: null, again: { x: 1 } } as any,
    })
    c.transaction(() => {
      const { root } = c
      root.s = 'b'
      root.n = 2
      root.b = false
      root.j = 2
      root.l = {}
      root.child = c.create(Sub, { x: 2 } as any)
      root.maybe = null
      root.word = 'w'
      root.again = c.create(Sub, { x: 3 } as any)
      expect(read(c).slots.map((s: any) => [s.key, s.kind])).toEqual([
        ['s', 'str'], ['n', 'num'], ['b', 'bool'], ['j', 'frozen'], ['l', 'opaque'], ['child', 'model'], ['maybe', 'model'],
        ['word', 'str'], ['again', 'model'],
      ])
    })
  })

  // R7 design §7.4 test 12o. It looks at the readings of the tests above it: run the whole file, not this test alone.
  it('12o. every kind of every reading of 12a to 12n is one of the words', () => {
    const words = ['str', 'num', 'bool', 'frozen', 'opaque', 'custom', 'reference', 'model', 'date', 'list', 'map', 'set']
    expect(kindsRead.filter(kind => typeof kind !== 'string' || words.indexOf(kind) < 0)).toEqual([])
    // and the readings looked at are not few: each word a slot of 12a to 12n can have
    expect(Array.from(new Set(kindsRead)).sort()).toEqual(
      ['bool', 'custom', 'date', 'frozen', 'model', 'num', 'opaque', 'reference', 'str'],
    )
  })

  // R7 design §7.4 test 12p (§7.2, the corner where a collection field is a slot)
  it('12p. a nullable collection given null is a slot: before is the list, kind is its word', () => {
    const Tagged = model('Tagged', { tags: nullable(list(str)) })
    const c: any = createContainer(Tagged, { input: { tags: ['a', 'b'] } as any })
    c.transaction(() => {
      const { root } = c
      const before = root.tags
      expect(Array.from(before)).toEqual(['a', 'b'])
      root.tags = null
      expect(root.tags).toBeNull()
      const { slots } = read(c)
      expectSlots(slots, [[root, 'tags', before]])
      expect(slots[0].kind).toBe('list')
    })
  })

  // R7 design §8.3 test 12q (L1: the words 'map' and 'set')
  it('12q. a nullable map and a nullable set given null are slots: before is the collection, kind is its word', () => {
    const Marked = model('Marked', { byName: nullable(map(num)), marks: nullable(set(str)) })
    const c: any = createContainer(Marked, { input: { byName: { a: 1 }, marks: ['x'] } as any })
    c.transaction(() => {
      const { root } = c
      const { byName, marks } = root
      expect(Array.from(byName.entries())).toEqual([['a', 1]])
      expect(Array.from(marks)).toEqual(['x'])
      root.byName = null
      root.marks = null
      expect(root.byName).toBeNull()
      expect(root.marks).toBeNull()
      const { slots } = read(c)
      expectSlots(slots, [[root, 'byName', byName], [root, 'marks', marks]])
      expect(slots.map((s: any) => s.kind)).toEqual(['map', 'set'])
    })
  })
})

describe('isNode(v)', () => {
  // R7 design §3 test 13 (S8)
  it('13. is true for a model instance or a collection of any container, a dead one included, and false for anything else', () => {
    const { c, root } = boardRig()
    c.transaction(() => { root.pinned = todo('p') })
    for (const node of [root, root.todos, root.labels, root.scores, root.byKey, root.pinned, root.todos.at(0)]) {
      expect(isNode(node)).toBe(true)
    }
    expect(isNode((observable({ a: 1 }) as any))).toBe(true)
    expect(isNode((createFreeContainer({ input: { a: 1 } }) as any).container.root)).toBe(true)

    const line = root.todos.at(0)
    c.transaction(() => { root.todos.shift() })
    expect(isAlive(line)).toBe(false)
    expect(isNode(line)).toBe(true)

    for (const other of [{}, [], new Date(), null, undefined, 'x', 0, true, new Map(), c, c.getSnapshot()]) {
      expect(isNode(other)).toBe(false)
    }

    // S8: never throws, on a value that refuses to be looked at
    const revoked = Proxy.revocable({}, {})
    revoked.revoke()
    const hostile = new Proxy({}, { getPrototypeOf() { throw new Error('no prototype') } })
    for (const other of [revoked.proxy, hostile]) {
      expect(() => isNode(other)).not.toThrow()
      expect(isNode(other)).toBe(false)
    }
  })
})

describe('keys() on a declared model', () => {
  // R7 design §3 test 14 (S9)
  it('14. gives the fields of an instance in declaration order, in a copy; anything that is no instance still throws', () => {
    const { root } = make()
    expect(keys(root)).toEqual(['leaf', 'rec', 'book'])
    expect(keys(root.rec)).toEqual(['x'])
    expect(keys(root.book.at(0))).toEqual(['tag'])
    keys(root).push('z')
    expect(keys(root)).toEqual(['leaf', 'rec', 'book'])
    expect(() => keys({})).toThrow(CrafterError)
  })

  // R7 design §3 test 14 (S9)
  it('14b. the refusal names both things keys() takes: an observable object, or an instance of a declared model', () => {
    for (const other of [42, {}]) {
      expect(() => keys(other as any)).toThrow(/keys\(\).*observable object/i)
      expect(() => keys(other as any)).toThrow(/keys\(\).*model instance/i)
    }
  })
})
