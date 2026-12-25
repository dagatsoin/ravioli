/**
 * `container.stepChanges()`, `isNode(v)` and `keys()` on a declared model (docs/design/R7-STEP-CHANGES.md, section 1, tests 1
 * to 14 of section 3). N1 to N10 are the tests of Jared's `spec-validate/test/engine2-crafter-notebook.test.mjs`, on the rig
 * of its `make()`. Public API only. Written before the code: red until the members exist. `isNode` is read through the
 * namespace, so the file compiles.
 */
import {
  createContainer, createFreeContainer, custom, date, frozen, isAlive, keys, list, map, model, nullable, num, observable,
  pathOf, reference, refuse, resetShared, set, str, CrafterError,
} from '../../src'
import * as api from '../../src'
import { boardRig, expectCode, todo, Todo } from './fixtures'

const isNode = (v: unknown): boolean => (api as unknown as { isNode: (x: unknown) => boolean }).isNode(v)
const read = (c: any): any => c.stepChanges()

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
  it('2. a transaction that wrote nothing reads two empty arrays, a read being no write, at every depth', () => {
    const { c, root } = make()
    const empty = { transactionId: expect.any(Number), slots: [], lists: [] }
    c.transaction(() => {
      expect(read(c)).toEqual(empty)
      expect(root.leaf.a).toBe(1)
      expect(root.book.at(0).tag).toBe('a')
      expect(read(c)).toEqual(empty)
      c.transaction(() => { expect(read(c)).toEqual(empty) })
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
      expect(read(c)).toEqual({ transactionId: expect.any(Number), slots: [], lists: [] })
      const old = root.leaf
      root.leaf = { a: 3 }
      expectSlots(read(c).slots, [[root, 'leaf', old]])
    })
  })

  // R7 design §3 test 8 (N8, N9)
  it('8. transactionId is the same at every depth, and greater at each root transaction, refused and empty ones included', () => {
    const { c, root } = make()
    c.transaction(() => {
      const id = read(c).transactionId
      expect(typeof id).toBe('number')
      c.transaction(() => {
        root.leaf = { a: 2 }
        expect(read(c).transactionId).toBe(id)
        c.transaction(() => { expect(read(c).transactionId).toBe(id) })
      })
      c.transaction(() => {
        expect(read(c).transactionId).toBe(id)
        return refuse({ code: 'NO' })
      })
      expect(read(c).transactionId).toBe(id)
    })

    const seen: number[] = []
    const begin = (fn: () => unknown): void => {
      c.transaction(() => { seen.push(read(c).transactionId); return fn() })
    }
    begin(() => { root.leaf = { a: 3 } })
    begin(() => refuse({ code: 'NO' }))
    begin(() => { root.leaf = { a: 4 }; return refuse({ code: 'NO' }) })
    begin(() => undefined)
    begin(() => { root.leaf = { a: 5 } })
    // S2: `hold` is a root transaction too
    c.hold(() => { root.leaf = { a: 6 }; seen.push(read(c).transactionId) })
    expect(read(c)).toBeUndefined()
    c.held?.release()
    expect(seen.length).toBe(6)
    expect(seen.slice(1).map((id, i) => id > seen[i])).toEqual([true, true, true, true, true])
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

  // R7 design §3 test 12 (S7)
  class Dial {
    n = 0
    listeners = new Set<(s: { n: number }) => void>()
    hydrate(s: { n: number }): void { this.n = s.n }
    subscribe(listener: (s: { n: number }) => void): () => void {
      this.listeners.add(listener)
      return () => { this.listeners.delete(listener) }
    }
    set(n: number): void {
      this.n = n
      for (const l of [...this.listeners]) l({ n })
    }
  }
  const Kit = model('Kit', {
    dial: custom('Dial', Dial),
    due: date,
    scores: map(num),
    labels: set(str),
    todos: list(Todo),
    who: reference(Todo, { onDelete: 'nullify' }),
  })
  const beyond: Array<[string, (root: any) => void]> = [
    ['a written date field', root => { root.due = new Date(1766102400001) }],
    ['a touched map', root => { root.scores.set('b', 2) }],
    ['a touched set', root => { root.labels.add('blue') }],
    ['a written reference field', root => { root.who = root.todos.at(0) }],
    ['a written custom field', root => { const dial = new Dial(); root.dial = dial; dial.set(2) }],
  ]
  const kit = (): any => createContainer(Kit, {
    input: {
      dial: { $custom: 'Dial', state: { n: 1 } }, due: new Date(1766102400000), scores: { a: 1 }, labels: ['red'],
      todos: [todo('t0')], who: null,
    } as any,
  })
  it.each(beyond)('12. %s is beyond the reading: INVALID_VALUE, and the transaction goes on', (_what, write) => {
    const c = kit()
    const before = JSON.stringify(c.getSnapshot())
    c.transaction(() => {
      // a field of such a kind that nothing wrote is no obstacle
      expect(read(c)).toEqual({ transactionId: expect.any(Number), slots: [], lists: [] })
      write(c.root)
      expectCode(() => read(c), 'INVALID_VALUE')
    })
    // S7: the call dooms nothing
    expect(JSON.stringify(c.getSnapshot())).not.toBe(before)
  })

  // R7 design §3 test 12, S7
  it('12b. after a call that raised, the transaction still takes writes and commits them', () => {
    const c = kit()
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    c.transaction(() => {
      c.root.who = c.root.todos.at(0)
      expectCode(() => read(c), 'INVALID_VALUE')
      c.root.due = new Date(1766102400001)
    })
    expect(batches.length).toBe(1)
    expect(c.root.who).toBe(c.root.todos.at(0))
    expect(c.root.due.getTime()).toBe(1766102400001)
  })

  // R7 design §3 test 12, S7
  it('12c. a date written on a node born in the transaction raises nothing, and the born node is not listed', () => {
    const Slip = model('Slip', { due: date })
    const Diary = model('Diary', { slips: list(Slip) })
    const c: any = createContainer(Diary, { input: { slips: [] } as any })
    c.transaction(() => {
      const born: any = c.create(Slip, { due: new Date(1766102400000) } as any)
      born.due = new Date(1766102400001)
      expect(read(c)).toEqual({ transactionId: expect.any(Number), slots: [], lists: [] })
      c.root.slips.push(born)
      born.due = new Date(1766102400002)
      const reading = read(c)
      expect(reading.slots).toEqual([])
      expect(reading.lists.length).toBe(1)
      expect(reading.lists[0].list).toBe(c.root.slips)
    })
  })

  // R7 design §3 test 12, S4 and S7
  it('12d. a reference written inside a refused nested transaction raises nothing afterwards', () => {
    const c = kit()
    c.transaction(() => {
      c.transaction(() => {
        c.root.who = c.root.todos.at(0)
        return refuse({ code: 'NO' })
      })
      expect(read(c)).toEqual({ transactionId: expect.any(Number), slots: [], lists: [] })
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
