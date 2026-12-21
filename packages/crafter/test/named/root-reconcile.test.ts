/**
 * The root of a container with a schema reconciled with an entry: `container.reconcile(entry)` (spec/API.md section 5, "The
 * root reconciled with an entry, and the free container", rules RC1 to RC10 and RC29; choice 68, lot C68a; tests 1 to 22 of
 * its list, in its order: the number of each is the start of its title). Public API only, through `any`, so that the suite
 * compiles before the member exists: every case is red today because `container.reconcile` is not a function.
 *
 * Rig: a `Doc` (the `Board` of the reconcile tests, with a nullable model field, a map of models, a set, a list of
 * primitives, `frozen`, `opaque`, `custom`, a date, a plain and a `nullify` reference), built from a hydration so that every
 * id is known: items a, b, c; `who` is a; `lead` is b. Each case that reads a batch runs with no listener, with one, with
 * `alwaysEmit` and with `inverse: true` (c68-rig.ts).
 *
 * Tags: [Q n] rests on the provisional answer to question n of Daniel (choice 68); [SPEC-SILENT] the contract does not say,
 * the most natural reading is written.
 */
import {
  bool, createContainer, createObservableContainer, custom, date, frozen, idOf, isAlive, list, lazy, map, model, nullable,
  num, opaque, reference, refuse, set, str,
} from '../../src'
import {
  batchOf, copyOf, expectCode, expectLast, listen, lastOf, MODES, Mode, modeOptions, opsOf, thrownBy, watch, wireOf,
} from './c68-rig'
import { expectBatchReplays, replicaOf } from './fixtures'

const T0 = 1766102400000

class Socket {
  fd = 0
}
let socketsMade = 0
class Gauge {
  n = 0
  hydrateCalls: any[] = []
  hydrate(s: { n: number }): void {
    this.hydrateCalls.push(s)
    this.n = s.n
  }
  subscribe(_l: (s: { n: number }) => void): () => void {
    return () => undefined
  }
}

const Item = model('Item', { title: str, done: bool })
const Doc = model('Doc', {
  name: str,
  items: list(Item),
  archive: list(Item),
  pinned: nullable(Item),
  tags: list(str),
  scores: map(num),
  labels: set(str),
  byKey: map(Item),
  cfg: frozen({ a: 1 }),
  cfgC: frozen({ a: 1 }, { compare: 'content' }),
  sock: opaque('Socket', () => { socketsMade++; return new Socket() }),
  gauge: custom('Gauge', Gauge),
  when: date,
  who: reference(Item),
  lead: reference(Item, { onDelete: 'nullify' }),
})
const Tree: any = model('Tree', { name: str, kids: list(lazy(() => Tree)) })

const itemWire = (id: string, title: string, done = false): any => ({ $id: id, title, done })
const cell = (id: string, title: string): any => ({ $id: id, value: itemWire(id, title) })
const docWire = (): any => ({
  $id: 'd',
  name: 'n',
  items: { $list: [cell('a', 'A'), cell('b', 'B'), cell('c', 'C')] },
  archive: { $list: [] },
  pinned: null,
  tags: { $list: [{ $id: 'g1', value: 'x' }, { $id: 'g2', value: 'y' }] },
  scores: { $map: [{ $key: 'a', value: 1 }] },
  labels: { $set: ['p', 'q'] },
  byKey: { $map: [{ $key: 'k1', value: itemWire('m1', 'M1') }] },
  cfg: { a: 1 },
  cfgC: { a: 1 },
  sock: { $opaque: 'Socket' },
  gauge: { $custom: 'Gauge', state: { n: 0 } },
  when: { $custom: 'Date', state: T0 },
  who: { $ref: 'a' },
  lead: { $ref: 'b' },
})

interface R {
  c: any
  root: any
  got: any[]
  mode: Mode
}

function rig(mode: Mode = 'listener', tweak?: (w: any) => void, extra: any = {}): R {
  const w = docWire()
  if (tweak) tweak(w)
  const c: any = createContainer(Doc, { hydration: { batch: 0, state: w }, origin: 'o', ...modeOptions(mode), ...extra } as any)
  return { c, root: c.root, got: listen(c, mode), mode }
}

/** id to instance of everything the tree holds. */
function table(root: any): Map<string, any> {
  const t = new Map<string, any>([[idOf(root), root]])
  const items = [...root.items.toArray(), ...root.archive.toArray(), ...Array.from(root.byKey.values())]
  if (root.pinned !== null) items.push(root.pinned)
  for (const x of items) t.set(idOf(x), x)
  return t
}

const reconcileIn = (r: R, entry: any): void => { r.c.transaction(() => { r.c.reconcile(entry) }) }

// RC6, a JSON copy of a by-reference frozen field is a step, which test 9 checks.
/** The user snapshot of the rig, copied. */
const snapOf = (r: R, change: Record<string, any> = {}): any => ({ ...copyOf(r.c.getSnapshot()), cfg: r.root.cfg, ...change })
/** The wire form of the rig, copied. */
const wireEntry = (r: R, change: Record<string, any> = {}): any => ({ ...wireOf(r.c), cfg: r.root.cfg, ...change })

/** Every id of the table is the same instance, or dead when it left. */
function expectUnchanged(before: Map<string, any>, r: R): void {
  const after = table(r.root)
  expect([...after.keys()].sort()).toEqual([...before.keys()].sort())
  for (const [id, inst] of before) expect(after.get(id)).toBe(inst)
}

describe('root.reconcile', () => {
  // 1
  it('1. outside a transaction it throws WRITE_OUTSIDE_STEP and changes nothing; inside one it returns undefined (RC2)', () => {
    const r = rig('listener')
    const before = copyOf(r.c.getHydration())
    expectCode(() => r.c.reconcile(snapOf(r, { name: 'x' })), 'WRITE_OUTSIDE_STEP')
    expect(copyOf(r.c.getHydration())).toEqual(before)
    expect(r.c.batchId).toBe(0)
    expect(r.got).toHaveLength(0)
    let returned: any = 'unset'
    r.c.transaction(() => { returned = r.c.reconcile(snapOf(r, { name: 'x' })) })
    expect(returned).toBeUndefined()
    expect(r.root.name).toBe('x')
  })

  // 2
  it('2. the root is the same object with the same id, and the snapshot is the one of the entry: for an Input, a user snapshot and a wire form (RC1, RC3)', () => {
    // an Input: absent collections are empty, absent nullable is null, absent frozen its initial
    const a = rig()
    const root = a.root
    const input = {
      name: 'N',
      items: [{ title: 'A', done: true }],
      who: { $ref: 'a' },
      sock: { $opaque: 'Socket' },
      gauge: { $custom: 'Gauge', state: { n: 1 } },
      when: new Date(T0 + 5),
    }
    reconcileIn(a, input)
    expect(a.c.root).toBe(root)
    expect(idOf(a.c.root)).toBe('d')
    expect(a.c.getSnapshot()).toEqual({
      name: 'N', items: [{ title: 'A', done: true }], archive: [], pinned: null, tags: [], scores: {}, labels: [], byKey: {},
      cfg: { a: 1 }, cfgC: { a: 1 }, sock: { $opaque: 'Socket' }, gauge: { $custom: 'Gauge', state: { n: 1 } },
      when: { $custom: 'Date', state: T0 + 5 }, who: { $ref: 'a' }, lead: null,
    })
    // a user snapshot
    const b = rig()
    const rootB = b.root
    const snap = snapOf(b, { name: 'S', tags: ['x', 'y', 'z'], scores: { a: 5, b: 6 } })
    reconcileIn(b, snap)
    expect(b.c.root).toBe(rootB)
    expect(idOf(b.c.root)).toBe('d')
    expect(b.c.getSnapshot()).toEqual(snap)
    // a wire form
    const w = rig()
    const rootW = w.root
    const wire = wireEntry(w, { name: 'W', labels: { $set: ['q', 'r'] } })
    reconcileIn(w, wire)
    expect(w.c.root).toBe(rootW)
    expect(idOf(w.c.root)).toBe('d')
    expect(w.root.name).toBe('W')
    expect(Array.from(w.root.labels)).toEqual(['q', 'r'])
  })

  // 3
  describe.each(MODES)('[%s]', mode => {
    it('3. its own snapshot and its own hydration state given back: no batch, no number, no reader run, nothing created, nothing dead, hasNetChange() false (RC6)', () => {
      const r = rig(mode)
      const before = table(r.root)
      const w = watch(r.c, () => {
        void r.root.name
        r.root.items.toArray().map((x: any) => x.title)
        void r.root.tags.length
        void r.root.scores.get('a')
        void r.root.labels.size
        void r.root.pinned
        void r.root.when
      })
      const snap = r.c.getSnapshot()
      const wire = wireEntry(r)
      r.c.transaction(() => {
        r.c.reconcile(snap)
        expect(r.c.hasNetChange()).toBe(false)
        r.c.reconcile(wire)
        expect(r.c.hasNetChange()).toBe(false)
      })
      expect(r.c.batchId).toBe(0)
      expect(r.got).toHaveLength(0)
      expect(r.c.lastBatch).toBeUndefined()
      expect(w.runs).toBe(1)
      expectUnchanged(before, r)
      for (const inst of before.values()) expect(isAlive(inst)).toBe(true)
      expect(wireOf(r.c)).toEqual(wire)
    })

    // 4
    it('4. one leaf differs: one replace at the path of the leaf; the reader of that leaf runs once, a reader of another leaf and a reader of the length do not (RC7, RC8)', () => {
      const r = rig(mode)
      const snap = snapOf(r)
      snap.items[1].title = 'B2'
      const onTitle = watch(r.c, () => { void r.root.items.at(1).title })
      const onOther = watch(r.c, () => { void r.root.items.at(0).title })
      const onLength = watch(r.c, () => { void r.root.items.length })
      const onName = watch(r.c, () => { void r.root.name })
      reconcileIn(r, snap)
      expect(r.c.batchId).toBe(1)
      expectLast(mode, r.c, r.got, [{ op: 'replace', path: '/items/b/title', value: 'B2' }], [{ op: 'replace', path: '/items/b/title', value: 'B' }])
      expect(onTitle.runs).toBe(2)
      expect(onOther.runs).toBe(1)
      expect(onLength.runs).toBe(1)
      expect(onName.runs).toBe(1)
      if (mode === 'listener' || mode === 'inverse') expect(r.got).toHaveLength(1)
    })
  })

  // 5
  it('5. with ids: an instance the entry still names is the same object, also at another place; one it no longer names is dead after the commit; a $id that no instance holds is born with that id; the hydration state afterwards deeply equals the entry (RC5)', () => {
    const r = rig('inverse')
    const [a, b, c] = r.root.items.toArray()
    const entry = wireEntry(r)
    entry.items = { $list: [cell('a', 'A'), cell('z', 'Z')] } // b gone, c moved, z born
    entry.archive = { $list: [cell('c', 'C2')] }
    entry.lead = null // b leaves: the entry does not point at it
    r.c.transaction(() => {
      r.c.reconcile(entry)
      expect(isAlive(b)).toBe(true) // detached in the transaction, dead at the commit
    })
    expect(r.root.items.at(0)).toBe(a)
    expect(r.root.archive.at(0)).toBe(c)
    expect(c.title).toBe('C2')
    expect(isAlive(b)).toBe(false)
    expect(idOf(r.root.items.at(1))).toBe('z')
    expect(isAlive(r.root.items.at(1))).toBe(true)
    expect(r.c.getHydration().state).toEqual(entry)
  })

  // 6
  it('6. without ids the nodes are kept by position: [a, b, c] given the content of [b, c] leaves a with the content of b, and c dead (RC5)', () => {
    const r = rig('inverse')
    const [a, b, c] = r.root.items.toArray()
    reconcileIn(r, snapOf(r, { items: [{ title: 'B', done: false }, { title: 'C', done: false }] }))
    expect(r.root.items.length).toBe(2)
    expect(r.root.items.at(0)).toBe(a)
    expect(r.root.items.at(1)).toBe(b)
    expect(a.title).toBe('B')
    expect(b.title).toBe('C')
    expect(isAlive(c)).toBe(false)
    expect(idOf(a)).toBe('a')
    expect(r.root.who).toBe(a)
    expect(r.root.lead).toBe(b)
  })

  // 7
  it('7. the entry is the whole content: an absent list is emptied, an absent nullable is null, an absent frozen is its initial; a required key that is missing is SCHEMA_ERROR and nothing changes (RC3, RC9)', () => {
    const r = rig('listener', w => {
      w.pinned = itemWire('p1', 'P')
      w.cfg = { a: 2 }
    })
    const input: any = {
      name: 'N',
      items: [{ $id: 'a', title: 'A', done: false }],
      who: { $ref: 'a' },
      sock: { $opaque: 'Socket' },
      gauge: { $custom: 'Gauge', state: { n: 0 } },
      when: new Date(T0),
    }
    const before = copyOf(r.c.getHydration())
    const missing = { ...input }
    delete missing.name
    expectCode(() => r.c.transaction(() => { r.c.reconcile(missing) }), 'SCHEMA_ERROR')
    expect(copyOf(r.c.getHydration())).toEqual(before)
    expect(r.c.batchId).toBe(0)
    const noWho = { ...input }
    delete noWho.who
    expectCode(() => r.c.transaction(() => { r.c.reconcile(noWho) }), 'SCHEMA_ERROR')
    expect(copyOf(r.c.getHydration())).toEqual(before)
    reconcileIn(r, input)
    const s = r.c.getSnapshot()
    expect(s.tags).toEqual([])
    expect(s.archive).toEqual([])
    expect(s.scores).toEqual({})
    expect(s.labels).toEqual([])
    expect(s.byKey).toEqual({})
    expect(s.pinned).toBeNull()
    expect(s.lead).toBeNull()
    expect(s.cfg).toEqual({ a: 1 })
    expect(s.items).toEqual([{ title: 'A', done: false }])
  })

  // 8
  it("8. the root in the entry: its own $id is accepted; another $id, a $id that is not a non-empty string and an instance that is not the root are INVALID_VALUE; the root itself is no change; the root named below is CYCLE, and INVALID_VALUE when the top names it too; nothing changes (RC4) [Q 4]", () => {
    const r = rig('listener')
    const before = copyOf(r.c.getHydration())
    const nothing = (): void => {
      expect(copyOf(r.c.getHydration())).toEqual(before)
      expect(r.c.batchId).toBe(0)
      expect(r.got).toHaveLength(0)
    }
    reconcileIn(r, wireEntry(r)) // its own $id: accepted, and no change
    nothing()
    reconcileIn(r, snapOf(r)) // no $id: accepted
    nothing()
    for (const bad of ['other', '', 5, null, {}, ['d']]) {
      expectCode(() => r.c.transaction(() => { r.c.reconcile(wireEntry(r, { $id: bad, name: 'x' })) }), 'INVALID_VALUE')
      nothing()
    }
    expectCode(() => r.c.transaction(() => { r.c.reconcile(r.root.items.at(0)) }), 'INVALID_VALUE') // an instance that is not the root
    nothing()
    r.c.transaction(() => { r.c.reconcile(r.root) }) // the root itself: no change
    nothing()

    // the root named below: a Tree, whose kids are Trees
    const tw = (): any => ({ $id: 't0', name: 'r', kids: { $list: [{ $id: 't1', value: { $id: 't1', name: 'k', kids: { $list: [] } } }] } })
    const t: any = createContainer(Tree, { hydration: { batch: 0, state: tw() }, origin: 'o' } as any)
    const tbefore = copyOf(t.getHydration())
    const tnothing = (): void => {
      expect(copyOf(t.getHydration())).toEqual(tbefore)
      expect(t.batchId).toBe(0)
    }
    const below = { name: 'r', kids: [{ $id: 't0', name: 'again', kids: [] }] } // the root by its $id, the top names no root
    expectCode(() => t.transaction(() => { t.reconcile(below) }), 'CYCLE')
    tnothing()
    expectCode(() => t.transaction(() => { t.reconcile({ name: 'r', kids: [t.root] }) }), 'CYCLE') // as an instance
    tnothing()
    expectCode(() => t.transaction(() => { t.reconcile({ $id: 't0', name: 'r', kids: [{ $id: 't0', name: 'again', kids: [] }] }) }), 'INVALID_VALUE') // named twice
    tnothing()
    t.transaction(() => { t.reconcile({ $id: 't0', name: 'ok', kids: [{ $id: 't1', name: 'k', kids: [] }] }) }) // accepted
    expect(t.root.name).toBe('ok')
  })

  // 9
  it('9. leaves: an opaque marker keeps the object; a custom state that differs is given by hydrate, once, to the object held; a date of the same time keeps its object; a $ref names a node the entry creates; a frozen field compared by reference is replaced by an equal copy and not by the same value, and with compare: content not by an equal copy (RC5, RC6) [Q 5]', () => {
    const r = rig('inverse')
    const sock = r.root.sock
    const made = socketsMade
    const gauge: Gauge = r.root.gauge
    const calls = gauge.hydrateCalls.length
    const when = r.root.when
    const cfg = r.root.cfg
    const cfgC = r.root.cfgC

    // the marker, the same time, the same content: only the frozen field compared by reference changes
    const same = snapOf(r, { cfg: { a: 1 }, cfgC: { a: 1 }, when: { $custom: 'Date', state: T0 } })
    reconcileIn(r, same)
    expect(r.root.sock).toBe(sock)
    expect(socketsMade).toBe(made)
    expect(r.root.when).toBe(when)
    expect(r.root.cfgC).toBe(cfgC)
    expect(r.root.cfg).not.toBe(cfg)
    expect(r.root.cfg).toEqual({ a: 1 })
    expect(r.c.batchId).toBe(1)
    expect(lastOf(r.c, r.got).patches).toEqual([{ op: 'replace', path: '/cfg', value: { a: 1 } }])
    expect(gauge.hydrateCalls).toHaveLength(calls)

    // a state of the custom object that differs: hydrate, once, on the object held
    reconcileIn(r, snapOf(r, { gauge: { $custom: 'Gauge', state: { n: 4 } } }))
    expect(r.root.gauge).toBe(gauge)
    expect(gauge.n).toBe(4)
    expect(gauge.hydrateCalls).toHaveLength(calls + 1)
    expect(gauge.hydrateCalls[calls]).toEqual({ n: 4 })

    // the very frozen value given again: no change
    const n = r.c.batchId
    const held = r.root.cfg
    reconcileIn(r, snapOf(r, { cfg: held }))
    expect(r.c.batchId).toBe(n)

    // a $ref to a node that the entry creates with its $id: looked up at the end of the call
    reconcileIn(r, snapOf(r, { items: [{ $id: 'n:1', title: 'N', done: false }], who: { $ref: 'n:1' }, lead: null }))
    expect(r.root.who).toBe(r.root.items.at(0))
    expect(idOf(r.root.who)).toBe('n:1')
    // a $ref with no instance
    const m = r.c.batchId
    expectCode(() => r.c.transaction(() => { r.c.reconcile(snapOf(r, { who: { $ref: 'nope' } })) }), 'INVALID_VALUE')
    expect(r.c.batchId).toBe(m)
  })

  // 10
  describe.each(MODES)('[%s]', mode => {
    it('10. the batch is the differences: one node removed and one added are two patches; a list reversed is the moves or the reorder of choice 52; the inverse applied to a copy of the hydration after gives the hydration before (RC7)', () => {
      const r = rig(mode)
      const before = wireOf(r.c)
      const entry = wireEntry(r)
      entry.items = { $list: [cell('a', 'A'), cell('b', 'B'), cell('z', 'Z')] } // c removed, z added
      entry.who = { $ref: 'a' }
      reconcileIn(r, entry)
      const after = wireOf(r.c)
      if (mode !== 'none') {
        const batch = batchOf(r.c, r.got)
        expect(opsOf(batch).sort()).toEqual(['add', 'remove'])
        expect(batch.patches.find((p: any) => p.op === 'remove').path).toBe('/items/c')
        expect(batch.patches.find((p: any) => p.op === 'add').path).toBe('/items/z')
        expectBatchReplays(before, after, copyOf(batch.patches))
        if (mode === 'inverse') expectBatchReplays(after, before, copyOf(batch.inverse))
      }
      // reversed
      const mid = wireOf(r.c)
      const reversed = wireEntry(r)
      reversed.items = { $list: [cell('z', 'Z'), cell('b', 'B'), cell('a', 'A')] }
      reconcileIn(r, reversed)
      const end = wireOf(r.c)
      if (mode !== 'none') {
        const batch = batchOf(r.c, r.got)
        for (const op of opsOf(batch)) expect(['move', 'reorder']).toContain(op)
        expectBatchReplays(mid, end, copyOf(batch.patches))
        if (mode === 'inverse') expectBatchReplays(end, mid, copyOf(batch.inverse))
      } else {
        expect(r.c.batchId).toBe(2)
      }
    })
  })

  // 11
  it('11. a replica that applies the batch has the given state and keeps the instances the state still names; the batch holds only add, remove, replace, move and reorder (RC7)', () => {
    const r = rig('inverse')
    const replica: any = replicaOf(Doc, r.c, 'r')
    const before = table(replica.root)
    const entry = wireEntry(r)
    entry.items = { $list: [cell('c', 'C'), cell('a', 'A2'), cell('z', 'Z')] }
    entry.archive = { $list: [cell('b', 'B')] } // b moves to archive
    entry.name = 'renamed'
    entry.tags = { $list: [{ $id: 'g2', value: 'y' }, { $id: 'g1', value: 'x' }] }
    reconcileIn(r, entry)
    const batch = lastOf(r.c, r.got)
    for (const op of opsOf(batch)) expect(['add', 'remove', 'replace', 'move', 'reorder']).toContain(op)
    replica.applyBatch(copyOf(batch))
    expect(wireOf(replica)).toEqual(wireOf(r.c))
    const after = table(replica.root)
    for (const id of ['a', 'b', 'c']) expect(after.get(id)).toBe(before.get(id))
    expect(after.has('z')).toBe(true)
  })

  // 12
  describe.each(MODES)('[%s]', mode => {
    it('12. commit checks: a node that leaves while a plain reference points at it is DANGLING_REFERENCE, the state unchanged; a nullify reference to it is null in the same batch (RC7) [SPEC-SILENT: how a reference ends up pointing at a leaver]', () => {
      // the entry is consistent by itself (a $ref without instance is INVALID_VALUE): the reference is written after it
      const r = rig(mode)
      const before = copyOf(r.c.getHydration())
      const a0 = r.root.items.at(0)
      const gone = snapOf(r, {
        items: [{ $id: 'b', title: 'B', done: false }, { $id: 'c', title: 'C', done: false }],
        who: { $ref: 'b' },
        lead: null,
      })
      expectCode(() => r.c.transaction(() => { r.c.reconcile(gone); r.root.who = a0 }), 'DANGLING_REFERENCE')
      expect(copyOf(r.c.getHydration())).toEqual(before)
      expect(r.c.batchId).toBe(0)
      expect(isAlive(a0)).toBe(true)

      // nullify
      const b0 = r.root.items.at(1)
      const entry = snapOf(r, { lead: { $ref: 'a' } })
      entry.items = [{ $id: 'a', title: 'A', done: false }, { $id: 'c', title: 'C', done: false }]
      r.c.transaction(() => { r.c.reconcile(entry); r.root.lead = b0 })
      expect(r.root.lead).toBeNull()
      expect(isAlive(b0)).toBe(false)
      expect(r.c.batchId).toBe(1)
      if (mode !== 'none') {
        const batch = batchOf(r.c, r.got)
        expect(batch.patches).toContainEqual({ op: 'replace', path: '/lead', value: null })
        expect(batch.patches).toContainEqual({ op: 'remove', path: '/items/b' })
      }
    })

    // 13
    it('13. with other writes: a field written before the call and one after it; the batch is the net of all; hasNetChange() read after the call is the commit\'s answer (RC2, RC7)', () => {
      const r = rig(mode)
      const entry = snapOf(r)
      entry.items[0].title = 'A2'
      entry.name = 'n' // the value the field had before the transaction
      let afterCall = false
      r.c.transaction(() => {
        r.root.name = 'tmp' // before the call: the entry gives it back
        r.c.reconcile(entry)
        afterCall = r.c.hasNetChange()
        r.root.scores.set('z', 9) // after the call
      })
      expect(afterCall).toBe(true)
      expect(r.c.batchId).toBe(1)
      if (mode !== 'none') {
        const patches: any[] = batchOf(r.c, r.got).patches
        expect(patches).toHaveLength(2)
        expect(patches).toContainEqual({ op: 'replace', path: '/items/a/title', value: 'A2' })
        expect(patches.some(p => p.path === '/name')).toBe(false)
        expect(patches.some(p => String(p.path).startsWith('/scores/z'))).toBe(true)
      }
      // a write before the call that the entry undoes: nothing at all
      const q = rig(mode)
      const original = snapOf(q)
      let netAfter = true
      q.c.transaction(() => {
        q.root.name = 'tmp'
        q.c.reconcile(original)
        netAfter = q.c.hasNetChange()
      })
      expect(netAfter).toBe(false)
      expect(q.c.batchId).toBe(0)
      expect(q.got).toHaveLength(0)
    })

    // 14
    it('14. nested: in a nested transaction that is abandoned (refused, thrown) the root is as at the savepoint; kept, the reconcile belongs to the root transaction (RC2)', () => {
      const r = rig(mode)
      const items = table(r.root)
      const watcher = watch(r.c, () => { void r.root.name })
      const entry = snapOf(r, { name: 'inner', items: [{ title: 'A', done: false }] })
      r.c.transaction(() => {
        r.root.name = 'outer'
        const refused = r.c.transaction(() => { r.c.reconcile(entry); return refuse('no') })
        expect(refused).toBeDefined()
        expect(r.root.name).toBe('outer')
        expect(r.root.items.length).toBe(3)
        try {
          r.c.transaction(() => { r.c.reconcile(entry); throw new Error('boom') })
        } catch { /* abandoned */ }
        expect(r.root.name).toBe('outer')
        expect(r.root.items.length).toBe(3)
        for (const inst of items.values()) expect(isAlive(inst)).toBe(true)
      })
      expect(r.c.batchId).toBe(1) // only the outer write
      expect(r.root.name).toBe('outer')
      expect(r.root.items.length).toBe(3)
      expect(watcher.runs).toBe(2)
      if (mode !== 'none') expect(batchOf(r.c, r.got).patches).toEqual([{ op: 'replace', path: '/name', value: 'outer' }])

      // kept: one commit, one batch
      const k = rig(mode)
      const watchK = watch(k.c, () => { void k.root.name; void k.root.items.length })
      k.c.transaction(() => {
        k.c.transaction(() => { k.c.reconcile(snapOf(k, { name: 'kept', items: [{ title: 'A', done: false }] })) })
        expect(watchK.runs).toBe(1) // nobody woke before the root commit
      })
      expect(k.c.batchId).toBe(1)
      expect(watchK.runs).toBe(2)
      expect(k.root.name).toBe('kept')
      expect(k.root.items.length).toBe(1)
    })

    // 15
    it('15. two calls in one transaction: the state is the last entry and the batch the net; back to the first state: no batch (RC2, RC6)', () => {
      const r = rig(mode)
      const e1 = snapOf(r, { name: 'one', scores: { a: 7 } })
      const e2 = snapOf(r, { name: 'two' })
      r.c.transaction(() => {
        r.c.reconcile(e1)
        r.c.reconcile(e2)
      })
      expect(r.c.getSnapshot()).toEqual(e2)
      expect(r.c.batchId).toBe(1)
      // the map value of the first entry is back to what it was: the net holds the name only
      expectLast(mode, r.c, r.got, [{ op: 'replace', path: '/name', value: 'two' }], [{ op: 'replace', path: '/name', value: 'n' }])
      const back = rig(mode)
      const first = snapOf(back)
      back.c.transaction(() => {
        back.c.reconcile(snapOf(back, { name: 'one', scores: { a: 7 } }))
        back.c.reconcile(first)
        expect(back.c.hasNetChange()).toBe(false)
      })
      expect(back.c.batchId).toBe(0)
      expect(back.got).toHaveLength(0)
      expect(back.c.lastBatch).toBeUndefined()
    })
  })

  // 16
  it('16. an entry refused in its middle (a wrong value deep inside) throws INVALID_VALUE and nothing of it remains, also when the function catches the error (TRANSACTION_DOOMED) (RC9)', () => {
    const r = rig('listener')
    const before = copyOf(r.c.getHydration())
    const items = table(r.root)
    const bad = snapOf(r, { name: 'changed', tags: ['q'] })
    bad.items[1].done = 'x' // deep inside, after valid changes
    expectCode(() => r.c.transaction(() => { r.c.reconcile(bad) }), 'INVALID_VALUE')
    expect(copyOf(r.c.getHydration())).toEqual(before)
    expect(r.c.batchId).toBe(0)
    expect(r.got).toHaveLength(0)
    expectUnchanged(items, r)
    expectCode(() => r.c.transaction(() => {
      try { r.c.reconcile(bad) } catch { /* caught on purpose */ }
      r.root.tags.push('t')
    }), 'TRANSACTION_DOOMED')
    expect(copyOf(r.c.getHydration())).toEqual(before)
    expect(r.c.batchId).toBe(0)
    for (const wrong of [
      { name: 5 }, { items: 'no' }, { tags: [1] }, { items: [null] }, { cfg: { f: () => 1 } }, { scores: { a: 'x' } },
    ]) {
      expectCode(() => r.c.transaction(() => { r.c.reconcile(snapOf(r, wrong)) }), 'INVALID_VALUE')
      expect(copyOf(r.c.getHydration())).toEqual(before)
    }
    // CROSS_CONTAINER_MOVE
    const other = rig('none')
    expectCode(() => r.c.transaction(() => { r.c.reconcile(snapOf(r, { items: [other.root.items.at(0)] })) }), 'CROSS_CONTAINER_MOVE')
    expect(copyOf(r.c.getHydration())).toEqual(before)
    // a node named twice
    expectCode(() => r.c.transaction(() => {
      r.c.reconcile(snapOf(r, { items: [{ $id: 'a', title: 'A', done: false }], archive: [{ $id: 'a', title: 'A', done: false }] }))
    }), 'INVALID_VALUE')
    expect(copyOf(r.c.getHydration())).toEqual(before)
  })

  // 17
  it('17. the entry is not kept: changing it afterwards changes nothing (RC3)', () => {
    const r = rig('listener')
    const entry: any = {
      name: 'N',
      items: [{ title: 'A', done: false }, { title: 'B', done: false }],
      tags: ['x'],
      scores: { a: 1 },
      labels: ['p'],
      who: { $ref: 'a' },
      sock: { $opaque: 'Socket' },
      gauge: { $custom: 'Gauge', state: { n: 1 } },
      when: new Date(T0),
    }
    reconcileIn(r, entry)
    const snap = copyOf(r.c.getSnapshot())
    const n = r.c.batchId
    entry.name = 'zzz'
    entry.items[0].title = 'zzz'
    entry.items.push({ title: 'C', done: true })
    entry.tags.push('z')
    entry.scores.a = 99
    entry.labels.push('w')
    entry.gauge.state.n = 77
    entry.when.setTime(0)
    expect(copyOf(r.c.getSnapshot())).toEqual(snap)
    expect(r.c.batchId).toBe(n)
    // nothing in it is frozen (a frozen value and an opaque value are the two exceptions of choice 55)
    expect(Object.isFrozen(entry)).toBe(false)
    expect(Object.isFrozen(entry.items)).toBe(false)
    expect(Object.isFrozen(entry.items[0])).toBe(false)
    expect(Object.isFrozen(entry.tags)).toBe(false)
  })

  // 18
  it('18. an entry without ids gives the content, not the ids: the snapshot equals that of a container created from the same input (RC5)', () => {
    const Board = model('Board18', { name: str, todos: list(Item), tags: list(str), scores: map(num), labels: set(str), byKey: map(Item) })
    const input = (): any => ({
      name: 'N',
      todos: [{ title: 'x', done: true }, { title: 'y', done: false }, { title: 'z', done: false }, { title: 'w', done: false }],
      tags: ['a', 'b'],
      scores: { s: 1, t: 2 },
      labels: ['l'],
      byKey: { k: { title: 'K', done: false } },
    })
    const c: any = createContainer(Board, {
      input: { name: 'b', todos: [{ title: 't0', done: false }, { title: 't1', done: false }], tags: ['q'], byKey: { j: { title: 'J', done: true } } },
      origin: 'o',
    } as any)
    const kept = c.root.todos.toArray().map((x: any) => idOf(x))
    const twin: any = createContainer(Board, { input: input(), origin: 'o' } as any)
    c.transaction(() => { c.reconcile(input()) })
    expect(c.getSnapshot()).toEqual(twin.getSnapshot())
    const ids = c.root.todos.toArray().map((x: any) => idOf(x))
    expect(ids.slice(0, 2)).toEqual(kept) // the nodes that were kept keep their ids
    expect(ids[2].startsWith('o:1:')).toBe(true) // the nodes the transaction minted
    expect(ids[3].startsWith('o:1:')).toBe(true)
    expect(ids).not.toEqual(twin.root.todos.toArray().map((x: any) => idOf(x))) // not the ids of a creation
  })

  // 19
  it('19. one wake phase: a reader of a field the entry changes and of an atom reported changed in the same transaction runs once, after the commit (RC8)', () => {
    const r = rig('listener')
    const atom = r.c.createAtom('x')
    let runs = 0
    r.c.autorun(() => {
      runs++
      void r.root.name
      atom.reportObserved()
    })
    expect(runs).toBe(1)
    const other = watch(r.c, () => { void r.root.tags.length })
    r.c.transaction(() => {
      r.c.reconcile(snapOf(r, { name: 'N' }))
      atom.reportChanged()
      expect(runs).toBe(1)
    })
    expect(runs).toBe(2)
    expect(other.runs).toBe(1)
    expect(r.c.batchId).toBe(1)
  })

  // 20
  it('20. inside hold: the step is held and released as any; undone, the snapshot and the hydration are those of before, an instance the entry removed is alive again, the same object, and one it created is dead; a reconcile in another transaction while a step is held makes undo() return false (RC29)', () => {
    const r = rig('listener')
    const entry = wireEntry(r)
    entry.items = { $list: [cell('a', 'A'), cell('z', 'Z')] }
    entry.lead = null
    r.c.hold(() => { r.c.reconcile(entry) })
    expect(r.c.held).toBeDefined()
    expect(r.c.held.undoable).toBe(true)
    expect(r.got).toHaveLength(0) // held: not delivered
    r.c.held.release()
    expect(r.got).toHaveLength(1)
    expect(r.c.held).toBeUndefined()
    expect(r.root.items.length).toBe(2)

    const u = rig('listener')
    const snapBefore = copyOf(u.c.getSnapshot())
    const wireBefore = copyOf(u.c.getHydration())
    const [a, b, c] = u.root.items.toArray()
    const undoEntry = wireEntry(u)
    undoEntry.items = { $list: [cell('a', 'A'), cell('z', 'Z')] }
    undoEntry.lead = null
    let z: any
    u.c.hold((root: any) => { u.c.reconcile(undoEntry); z = root.items.at(1) })
    expect(isAlive(b)).toBe(false)
    expect(isAlive(c)).toBe(false)
    expect(u.c.held.undo()).toBe(true)
    expect(copyOf(u.c.getSnapshot())).toEqual(snapBefore)
    expect(copyOf(u.c.getHydration())).toEqual(wireBefore)
    expect(isAlive(b)).toBe(true)
    expect(isAlive(c)).toBe(true)
    expect(u.root.items.at(0)).toBe(a)
    expect(u.root.items.at(1)).toBe(b)
    expect(u.root.items.at(2)).toBe(c)
    expect(isAlive(z)).toBe(false)
    expect(u.got).toHaveLength(0)

    // another transaction while a step is held closes the undo (HS8)
    const v = rig('listener')
    v.c.hold(() => { v.c.reconcile(snapOf(v, { name: 'held' })) })
    const step = v.c.held
    expect(step.undoable).toBe(true)
    v.c.transaction(() => { v.c.reconcile(snapOf(v, { name: 'after' })) })
    expect(step.undoable).toBe(false)
    expect(step.undo()).toBe(false)
    expect(v.root.name).toBe('after')
  })

  // 21
  it('21. an observable container has no reconcile member (RC10)', () => {
    const oc: any = createObservableContainer({ origin: 'p' })
    expect(oc.reconcile).toBeUndefined()
    expect('reconcile' in oc).toBe(false)
  })

  // 22
  it('22. an identical entry mints nothing: the ids and the batch of a transaction that reconciles the state it has and then creates are those of the same transaction without the call (RC6)', () => {
    const run = (withCall: boolean): { ids: string[]; batch: any } => {
      const r = rig('inverse')
      r.c.transaction(() => {
        if (withCall) {
          r.c.reconcile(snapOf(r))
          r.c.reconcile(wireEntry(r))
        }
        const made = r.c.create(Item, { title: 'N', done: false })
        r.root.items.push(made)
        r.root.pinned = { title: 'P', done: false }
      })
      return { ids: [idOf(r.root.items.at(3)), idOf(r.root.pinned)], batch: lastOf(r.c, r.got) }
    }
    const with_ = run(true)
    const without = run(false)
    expect(with_.ids).toEqual(without.ids)
    expect(with_.batch).toEqual(without.batch)
  })
})
