/**
 * The agreement of `container.stepChanges()` with what Jared reads today of Crafter's internals
 * (docs/design/R7-STEP-CHANGES.md, section 3, test 15): wherever tests 2 to 10 of step-changes.test.ts read, the public
 * reading equals the internal one, kept to the nodes that were in the model when the root transaction began. This file
 * reads the internals on purpose; a change of the notebook is to be mended here.
 *
 * Test 15b (section 6.4): the same agreement for the kinds the lift of S7 adds, wherever tests 12b to 12i read.
 *
 * Section 7: two readings have the same `transaction` exactly when the step number of the core, `$c.stepNo`, was the same
 * at both; a slot's `kind` is a word.
 */
import {
  bool, createContainer, custom, date, frozen, keys, list, map, model, nullable, num, pathOf, reference, refuse, set, str,
} from '../../src'
import { Coll, ModelNode } from '../../src/core'

const Line = model('Line', { tag: frozen(null) })
const Rec = model('Rec', { x: frozen(null) })
const Root = model('Root', { leaf: frozen(null), rec: nullable(Rec), book: list(Line) })

function make(): { c: any; root: any } {
  const c: any = createContainer(Root, { input: { leaf: { a: 1 }, rec: { x: 1 }, book: [{ tag: 'a' }, { tag: 'b' }] } as any })
  return { c, root: c.root }
}

// Copy of `stepNotebook`, Jared `spec-validate/src/engine2.mjs:132-146`, adapted: TypeScript, `any` on the internals.
const stepNotebook = (root: any): any => {
  const k = root.$c, D = k.beforeView, A = k.afterView
  if (k.modelsN === 0 && k.collsTouched.length === 0) return null
  return {
    records: k.modelsTouched.slice(0, k.modelsN), // the records a slot of which the step wrote
    lists: k.collsTouched, // the lists whose lines the step moved, added or removed
    stays: (n: any) => k.pub(D, n) && k.pub(A, n), // a record or a list: in the model before the step, and now
    keys: (n: any) => n.$t.keys, // the fields of a record
    before: (n: any, key: string) => D.leaf(n, key), // what a field held before the step (a list: the list itself)
    slots: (n: any, each: (key: string, held: any) => void) => { for (let i = 0, end = n.$tn; i < end; i += 2) each(n.$touched[i], n.$touched[i + 1]) },
    linesBefore: (l: any) => D.cells(l).map((cell: any) => D.val(cell)),
    lengthBefore: (l: any) => D.len(l),
    placeOf: (l: any) => { const at = A.link(l); return [at.p, at.k] }, // the record that owns the list, and the field
  }
}

/** The internal notebook in the shape of the public reading, without the nodes born in the transaction. */
function internal(root: any): { slots: any[]; lists: any[] } {
  const k = root.$c
  const s = stepNotebook(root)
  const held = (n: any): boolean => k.pub(k.beforeView, n)
  const slots: any[] = []
  const lists: any[] = []
  if (s !== null) {
    for (const n of s.records) {
      if (held(n)) s.slots(n, (key: string, before: any) => { slots.push({ node: n, key, before }) })
    }
    for (const l of s.lists) {
      if (!held(l)) continue
      const [owner, key] = s.placeOf(l)
      lists.push({ list: l, owner, key, linesBefore: s.linesBefore(l) })
    }
  }
  return { slots, lists }
}

/** Per core, the object each step number was read with. */
const transactions = new WeakMap<object, Map<number, object>>()

/** The same `transaction` as every reading at this step number of this core, and that of no other step number. */
function agreeTransaction(k: any, got: any): void {
  expect(typeof got.transaction).toBe('object')
  let byNo = transactions.get(k)
  if (byNo === undefined) transactions.set(k, byNo = new Map())
  const known = byNo.get(k.stepNo)
  if (known !== undefined) {
    expect(got.transaction).toBe(known)
  } else {
    expect(Array.from(byNo.values())).not.toContain(got.transaction)
    byNo.set(k.stepNo, got.transaction)
  }
}

/** The internal notebook lists by record: the public slots, grouped by node in the order each node first appears. */
function byNode(slots: any[]): any[] {
  const nodes: any[] = []
  for (const s of slots) if (nodes.indexOf(s.node) < 0) nodes.push(s.node)
  const out: any[] = []
  for (const node of nodes) out.push(...slots.filter(s => s.node === node))
  return out
}

function agree(c: any): void {
  const k = c.root.$c
  const want = internal(c.root)
  const got = c.stepChanges()
  agreeTransaction(k, got)

  const slots = byNode(got.slots)
  expect(slots.map(s => s.key)).toEqual(want.slots.map(s => s.key))
  want.slots.forEach((slot, i) => {
    expect(slots[i].node).toBe(slot.node)
    expect(slots[i].before).toBe(slot.before)
  })

  expect(got.lists.map((l: any) => l.key)).toEqual(want.lists.map(l => l.key))
  want.lists.forEach((entry, i) => {
    expect(got.lists[i].list).toBe(entry.list)
    expect(got.lists[i].owner).toBe(entry.owner)
    expect(got.lists[i].linesBefore.length).toBe(entry.linesBefore.length)
    entry.linesBefore.forEach((line: any, j: number) => { expect(got.lists[i].linesBefore[j]).toBe(line) })
  })

  // `stays` and `keys` of the adapter, on every node the reading names
  const named: any[] = []
  for (const s of got.slots) named.push(s.node, s.before)
  for (const l of got.lists) named.push(l.list, ...l.linesBefore)
  for (const n of named) {
    if (!(n instanceof ModelNode || n instanceof Coll)) continue
    expect(pathOf(n) !== undefined).toBe(k.pub(k.afterView, n))
    if (n instanceof ModelNode) expect(keys(n)).toEqual((n as any).$t.keys)
  }
}

type Scenario = (c: any, root: any) => void

// R7 design §3 test 15: the reads of tests 2 to 10, in their order
const scenarios: Array<[string, Scenario]> = [
  ['nothing written (2)', (c, root) => {
    c.transaction(() => {
      agree(c)
      void root.leaf
      void root.book.at(0).tag
      agree(c)
      c.transaction(() => { agree(c) })
    })
  }],
  ['a leaf written, written again, given back (3)', (c, root) => {
    c.transaction(() => {
      const old = root.leaf
      root.leaf = { a: 2 }
      agree(c)
      root.leaf = { a: 1 }
      agree(c)
      root.leaf = old
      agree(c)
    })
  }],
  ['a record set to null, written anew, put back (4)', (c, root) => {
    c.transaction(() => {
      const old = root.rec
      root.rec = null
      root.rec = { x: 1 }
      root.rec.x = 2
      agree(c)
      root.rec = old
      agree(c)
    })
  }],
  ['lines popped, pushed, put back (5)', (c, root) => {
    c.transaction(() => {
      const lines = root.book.toArray()
      root.book.pop()
      root.book.push({ tag: 'b' })
      root.book.at(1).tag = 'n'
      agree(c)
      root.book = lines
      agree(c)
    })
    c.transaction(() => {
      root.book.shift()
      agree(c)
    })
  }],
  ['a field of a line written (6)', (c, root) => {
    c.transaction(() => {
      root.book.at(0).tag = 'z'
      agree(c)
    })
  }],
  ['the transaction after a committed one (7)', (c, root) => {
    c.transaction(() => { root.leaf = { a: 2 }; root.book.pop() })
    c.transaction(() => {
      agree(c)
      root.leaf = { a: 3 }
      agree(c)
    })
  }],
  ['nested and root transactions, written, refused and empty (8)', (c, root) => {
    c.transaction(() => {
      c.transaction(() => { root.leaf = { a: 2 }; agree(c) })
      c.transaction(() => { agree(c); return refuse({ code: 'NO' }) })
      agree(c)
    })
    c.transaction(() => { agree(c); return refuse({ code: 'NO' }) })
    c.transaction(() => { root.leaf = { a: 3 }; agree(c); return refuse({ code: 'NO' }) })
    c.transaction(() => { agree(c) })
    c.transaction(() => { root.leaf = { a: 4 }; agree(c) })
  }],
  ['a nested transaction refused, with and without a write before it (9)', (c, root) => {
    c.transaction(() => {
      c.transaction(() => { root.leaf = { a: 2 }; root.book.pop(); agree(c); return refuse({ code: 'NO' }) })
      agree(c)
      root.leaf = { a: 3 }
      c.transaction(() => { root.rec = null; root.book.shift(); agree(c); return refuse({ code: 'NO' }) })
      agree(c)
    })
  }],
  ['writes on two records, interleaved (10)', (c, root) => {
    c.transaction(() => {
      root.leaf = { a: 2 }
      root.book.at(0).tag = 'z'
      root.rec = null
      root.leaf = { a: 3 }
      agree(c)
    })
  }],
]

describe('R7 test 15: the public reading agrees with the internal one', () => {
  it.each(scenarios)('15. %s', (_what, scenario) => {
    const { c, root } = make()
    scenario(c, root)
  })
})

// ---- test 15b: the kinds the lift of S7 adds ------------------------------------------------------------------------

const T0 = 1766102400000

class Dial {
  /** Called at each `hydrate` while set (15c): the core looked at from inside Crafter. */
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

const Todo = model('Todo', { title: str, done: bool })
const kitFields = {
  dial: custom('Dial', Dial),
  due: date,
  scores: map(num),
  labels: set(str),
  todos: list(Todo),
  who: reference(Todo, { onDelete: 'nullify' as const }),
  byKey: map(Todo),
  ranks: map(num, { key: 'number' }),
  spare: nullable(custom('Dial', Dial)),
  late: nullable(date),
}
const Kit = model('Kit', { ...kitFields, lead: reference(Todo) })
const Seed = model('Kit', { ...kitFields, lead: nullable(reference(Todo)) })

/** The word of the type of each field the scenarios write. */
const KIND: Record<string, string> = {
  dial: 'custom', due: 'date', who: 'reference', lead: 'reference', spare: 'custom', late: 'date', title: 'str',
}

function kit(who?: number): any {
  const seed: any = createContainer(Seed, {
    input: {
      dial: { $custom: 'Dial', state: { n: 1 } }, due: new Date(T0), scores: { a: 1, b: 2 }, labels: ['red', 'blue'],
      todos: [{ title: 't0', done: false }, { title: 't1', done: false }], who: null, lead: null,
      byKey: { x: { title: 'x', done: false } }, ranks: { 1: 10, 2: 20 }, spare: null, late: null,
    } as any,
  })
  const hydration = JSON.parse(JSON.stringify(seed.getHydration()))
  const idAt = (i: number): string => hydration.state.todos.$list[i].value.$id
  hydration.state.lead = { $ref: idAt(0) }
  if (who !== undefined) hydration.state.who = { $ref: idAt(who) }
  return createContainer(Kit, { hydration })
}

function agreeKinds(c: any): void {
  const k = c.root.$c
  const D = k.beforeView
  const got = c.stepChanges()
  agreeTransaction(k, got)

  // the slots: those of the notebook on the nodes of before, grouped by node
  const want: Array<{ node: any; key: string }> = []
  for (const n of k.modelsTouched.slice(0, k.modelsN)) {
    if (!k.pub(D, n)) continue
    for (let i = 0; i < n.$tn; i += 2) want.push({ node: n, key: n.$touched[i] })
  }
  const slots = byNode(got.slots)
  expect(slots.map(s => s.key)).toEqual(want.map(s => s.key))
  slots.forEach((slot, i) => {
    expect(slot.node).toBe(want[i].node)
    expect(k.pub(D, slot.node)).toBe(true)
    expect(slot.kind).toBe(KIND[slot.key])
    const leaf = D.leaf(slot.node, slot.key)
    if (slot.kind === 'reference') {
      expect(slot.before).toBe(leaf === null ? null : leaf.target)
      if (slot.before !== null) expect(k.pub(D, slot.before)).toBe(true)
    } else if (slot.kind === 'custom') {
      expect(slot.before).toBe(leaf === null ? null : leaf.obj)
      expect('stateBefore' in slot).toBe(leaf !== null)
      if (leaf !== null) expect(slot.stateBefore).toBe(leaf.state)
    } else {
      expect(slot.before).toBe(leaf)
    }
  })

  // the collections, by kind, in the order of first touch
  const touched = (kind: string): any[] => k.collsTouched.filter((l: any) => l.$kind === kind && k.pub(D, l))
  const check = (entries: any[], colls: any[], member: string, held: string, cell: (t: any, coll: any) => any): void => {
    expect(entries.length).toBe(colls.length)
    colls.forEach((coll, i) => {
      expect(entries[i][member]).toBe(coll)
      expect(entries[i].owner).toBe(coll.$owner)
      expect(entries[i].key).toBe(coll.$prop)
      expect(k.pub(D, entries[i][member])).toBe(true)
      expect(entries[i][held]).toEqual(D.cells(coll).map((t: any) => cell(t, coll)))
    })
  }
  check(got.lists, touched('list'), 'list', 'linesBefore', t => D.val(t))
  check(got.maps, touched('map'), 'map', 'entriesBefore', (t, coll) => [coll.$num ? Number(t.key) : t.key, D.val(t)])
  check(got.sets, touched('set'), 'set', 'valuesBefore', t => D.val(t))
  // the values that are nodes, by identity (`toEqual` above does not tell two equal nodes apart)
  touched('map').forEach((coll, i) => {
    D.cells(coll).forEach((t: any, j: number) => { expect(got.maps[i].entriesBefore[j][1]).toBe(D.val(t)) })
  })
}

/** The reads of tests 12b to 12i: inside one root transaction each. `who` is the line `who` holds at the start. */
const kindScenarios: Array<[string, (c: any, root: any) => void, number?]> = [
  ['a date written, written again, given back, and a null one (12b)', (c, root) => {
    const old = root.due
    root.due = new Date(T0 + 1)
    agreeKinds(c)
    root.due = new Date(T0 + 2)
    root.late = new Date(T0)
    agreeKinds(c)
    root.due = old
    agreeKinds(c)
  }],
  ['a reference and a nullify reference written, given back (12c)', (c, root) => {
    const old = root.lead
    root.lead = root.todos.at(1)
    agreeKinds(c)
    root.lead = old
    root.who = old
    agreeKinds(c)
  }],
  ['the target of a reference left, put back (12d)', (c, root) => {
    const lines = root.todos.toArray()
    root.lead = lines[1]
    root.todos.shift()
    agreeKinds(c)
    root.todos = lines
    root.lead = lines[0]
    agreeKinds(c)
  }],
  ['the target of an unwritten nullify reference removed (12d)', (c, root) => {
    root.todos.pop()
    agreeKinds(c)
  }, 1],
  ['a custom signal (12e)', (c, root) => {
    root.dial.set(2)
    agreeKinds(c)
    root.dial.set(1)
    agreeKinds(c)
  }],
  ['a custom object replaced, put back, and a null one given an object (12f)', (c, root) => {
    const first = root.dial
    root.dial = new Dial()
    agreeKinds(c)
    root.dial = first
    root.spare = new Dial()
    agreeKinds(c)
  }],
  ['maps: set, deleted, put back, a node map and a number map (12g)', (c, root) => {
    root.scores.set('c', 3)
    root.scores.delete('a')
    root.scores.set('a', 5)
    agreeKinds(c)
    root.scores = { $map: [{ $key: 'a', value: 1 }, { $key: 'b', value: 2 }] }
    root.byKey.delete('x')
    root.byKey.set('z', { title: 'z', done: false })
    root.ranks.set(3, 30)
    agreeKinds(c)
  }],
  ['a set deleted from, added to, given back (12h)', (c, root) => {
    root.labels.delete('red')
    root.labels.add('green')
    agreeKinds(c)
    root.labels = ['red', 'blue']
    agreeKinds(c)
  }],
  ['each kind in a refused nested transaction, with and without a write before it (12i)', (c, root) => {
    const writeAll = (): void => {
      root.due = new Date(T0 + 3)
      root.lead = root.todos.at(1)
      root.who = root.todos.at(0)
      root.dial.set(4)
      root.scores.set('n', 1)
      root.labels.add('n')
      root.todos.at(0).title = 'n'
    }
    c.transaction(() => { writeAll(); agreeKinds(c); return refuse({ code: 'NO' }) })
    agreeKinds(c)
    root.due = new Date(T0 + 1)
    root.dial.set(2)
    root.scores.set('c', 3)
    c.transaction(() => { writeAll(); return refuse({ code: 'NO' }) })
    agreeKinds(c)
  }],
]

describe('R7 test 15b: the agreement on the kinds the lift adds', () => {
  // a row always has its three cells: jest would take a missing one for `done`
  const rows = kindScenarios.map(([what, scenario, who = null]) => [what, scenario, who] as const)
  it.each(rows)('15b. %s', (_what, scenario, who) => {
    const c = kit(who ?? undefined)
    c.transaction(() => { scenario(c, c.root) })
  })
})

// ---- test 15c: the step numbers behind 8c, 8d and 8e of step-changes.test.ts ----------------------------------------

describe('R7 test 15c: what transaction stands on, between two cores and inside an undo', () => {
  afterEach(() => { Dial.onHydrate = undefined })

  it('15c. two cores at the same step number, then at different ones (8c), each with its own transaction', () => {
    const a = make()
    const b = make()
    const turns = (sameNo: boolean): void => {
      a.c.transaction(() => {
        b.c.transaction(() => {
          expect(a.root.$c.stepNo === b.root.$c.stepNo).toBe(sameNo)
          agree(a.c)
          agree(b.c)
          agree(a.c)
          agree(b.c)
          expect(a.c.stepChanges().transaction).not.toBe(b.c.stepChanges().transaction)
        })
      })
    }
    turns(true)
    a.c.transaction(() => undefined)
    turns(false)
  })

  // 8d reads inside the hold, 8e does not
  it.each([['read inside the hold (8d)', true], ['never read inside the hold (8e)', false]] as const)(
    '15c. in the hydrate of the undo of a step %s, stepNo is the hold\'s and depth is 1', (_what, reads) => {
      const c = kit(1)
      const k = c.root.$c
      let holdNo: number | undefined
      let heldTransaction: object | undefined
      c.hold(() => {
        c.root.dial.set(2)
        c.root.due = new Date(T0 + 1)
        c.root.todos.pop()
        holdNo = k.stepNo
        if (reads) heldTransaction = c.stepChanges().transaction
      })
      const seen: Array<{ no: number; depth: number; transaction: object }> = []
      const errors: unknown[] = []
      Dial.onHydrate = () => {
        try {
          seen.push({ no: k.stepNo, depth: k.depth, transaction: c.stepChanges().transaction })
        } catch (e) {
          errors.push(e)
        }
      }
      expect(c.held.undo()).toBe(true)
      expect(errors).toEqual([])
      expect(seen.map(s => [s.no, s.depth])).toEqual([[holdNo, 1]])
      if (reads) expect(seen[0].transaction).toBe(heldTransaction)
    })
})
