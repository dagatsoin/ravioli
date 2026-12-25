/**
 * The agreement of `container.stepChanges()` with what Jared reads today of Crafter's internals
 * (docs/design/R7-STEP-CHANGES.md, section 3, test 15): wherever tests 2 to 10 of step-changes.test.ts read, the public
 * reading equals the internal one, kept to the nodes that were in the model when the root transaction began. This file
 * reads the internals on purpose; a change of the notebook is to be mended here.
 */
import { createContainer, frozen, keys, list, model, nullable, pathOf, refuse } from '../../src'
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
  if (k.modelsTouched.length === 0 && k.collsTouched.length === 0) return null
  return {
    records: k.modelsTouched, // the records a slot of which the step wrote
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
function internal(root: any): { transactionId: number; slots: any[]; lists: any[] } {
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
  return { transactionId: k.stepNo, slots, lists }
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
  expect(got.transactionId).toBe(want.transactionId)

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
