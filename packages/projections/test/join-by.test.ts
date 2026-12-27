/**
 * The fourth argument of a join, the engine side (spec/VIEWS-JOIN.md, JK14, the 22 cases in their order): a link with a
 * `by` finds its target by the text `by` gives for a record of the linked source.
 */
import { idOf } from '@warfog/crafter'
import { createEngine } from '../src/core'
import { bare, expectBare, feed, kindOf, on, reorder, replace, reportOf } from './bare'
import { contentDiff, listOf, recSink, thrown } from './rig'
import { clearRuns, inOrder, linked, log, ran } from './join-rig'
import {
  byName, byWorld, Card, cardInput, cardWire, column, expected, link, pathChain, peerLink, peerRow, prefabLink,
  shapeStage, theList, wireList,
} from './join-by-rig'
import type { ByWorld, Spec } from './join-by-rig'
import { Rng } from './replay-tools'

beforeEach(() => clearRuns())

const ALL = ['e0', 'e1', 'e2', 'e3', 'e4', 'e5']
const PREFABS = ['P0', 'P1', 'P2']
const THREE = ['e0', 'e1', 'e2']

/** Entities a, b (of 'p1'), c (of 'p2'), d (of nothing), and the prefab wires given. */
function bareBuilt(prefabs: any[], spec: Spec = theList()) {
  const { e, faults } = bare()
  const d = on(e, '/entities', pathChain(spec))
  const entities = [
    cardWire('a', { of: 'p1' }), cardWire('b', { of: 'p1' }), cardWire('c', { of: 'p2' }), cardWire('d'),
  ]
  const document = (now: any[] = prefabs): any => ({ entities: wireList(...entities), prefabs: wireList(...now) })
  e.load('/entities', document().entities)
  e.load('/prefabs', document().prefabs)
  e.flush()
  expectBare(e, d)
  expect(contentDiff(d.view.content(), expected(document(), spec))).toBeNull()
  clearRuns()
  return { e, faults, d, document, spec }
}

const namesOf = (content: any): unknown[] => content.entries.map((x: any) => x.row.prefab)

it('JK1 LK1 a link with no by, and one whose by is undefined, finds by the id: the content and the calls of a link of three members', () => {
  const w = byWorld()
  w.step(() => { for (const i of [0, 1, 2]) w.e(i).of = w.pid(0); w.e(3).of = w.pid(1) })
  const three = theList({ links: [prefabLink(null)] })
  const undef = theList({ links: [{ ...prefabLink(null), by: undefined }] })
  const a = w.define(three)
  const afterA = w.go()
  expect(inOrder('prefab')).toEqual(ALL)
  const b = w.define(undef)
  const afterB = w.go()
  expect(afterB.ran).toEqual(afterA.ran)
  w.check(a, b)
  expect(column(a, 'prefab')).toEqual(['P0', 'P0', 'P0', 'P1', null, null])
  expect(contentDiff(a.view.content(), b.view.content())).toBeNull()
  expect(b.sink.calls).toEqual(a.sink.calls)
  const t = w.go(() => { w.p(0).name = 'Q0' })
  // two projections, the same calls each
  expect(t.ran).toEqual({ shape: ['e0', 'e0', 'e1', 'e1', 'e2', 'e2'] })
  expect(b.sink.calls).toEqual(a.sink.calls)
  w.check(a, b)
})

it('JK2 FB3 a build runs each by once per record, in the order of the linked copy, the links in order, all before the first key', () => {
  const w = byWorld()
  w.step(r => { r.prefabs.move(2, 0) })
  const d = w.define(theList({
    head: [shapeStage((e, { prefab, peer }) => ({ name: e.name, prefab: prefab?.name ?? null, peer: peer?.name ?? null }))],
    links: [prefabLink(), peerLink()],
  }))
  w.go()
  const bys = [...['P2', 'P0', 'P1'].map(n => ['by:prefab', n]), ...ALL.map(n => ['by:peer', n])]
  expect(log.slice(0, bys.length)).toEqual(bys)
  expect(log.slice(bys.length).filter(l => l[0].startsWith('by:'))).toEqual([])
  expect(inOrder('prefab')).toEqual(ALL)
  w.check(d)
})

it('JK2 by receives one argument, the frozen item value of the record with its $id, and no this; it is the object a stage reads as the joined object', () => {
  const w = byWorld()
  const seen: Array<{ count: number; self: unknown; record: any }> = []
  const joined: Record<string, any> = {}
  const by = function (this: unknown, p: any): string {
    seen.push({ count: arguments.length, self: this, record: p })
    return p._id
  }
  const d = w.define(theList({
    head: [shapeStage((e, { prefab }) => { joined[e.name] = prefab; return { name: e.name, prefab: prefab?.name ?? null } })],
    links: [{ name: 'prefab', at: '/prefabs', key: e => e.of, by }],
  }), { n: 1 })
  w.go()
  expect(seen).toHaveLength(3)
  for (const s of seen) {
    expect(s.count).toBe(1)
    expect(s.self).toBeUndefined()
    expect(Object.isFrozen(s.record)).toBe(true)
  }
  expect(seen[0].record).toEqual({ $id: w.pid(0), _id: 'p0', name: 'P0', of: '', inside: '' })
  expect(joined.e0).toBe(seen[0].record)
  expect(joined.e3).toBe(seen[1].record)
  seen.length = 0
  w.go(() => { w.p(0).name = 'Q0' })
  expect(seen).toHaveLength(1)
  expect([seen[0].count, seen[0].self]).toEqual([1, undefined])
  expect(joined.e0).toBe(seen[0].record)
  w.check(d)
})

it('JK1 JK6 the record is found by the text, in the linked collection alone: an entity and a prefab with one _id, a link on each list finds its own', () => {
  const w = byWorld()
  w.step(() => { w.p(0)._id = 'e0'; w.e(2).inside = ' e0'; w.e(3).inside = 'E0' })
  const key = (e: any): unknown => (e.inside === '' ? null : e.inside)
  const d = w.built(theList({
    head: [shapeStage((e, { prefab, peer }) => ({ name: e.name, prefab: prefab?.name ?? null, peer: peer?.name ?? null }))],
    links: [link('prefab', '/prefabs', key), link('peer', '/entities', key)],
  }))
  expect(byName(d).e1).toEqual({ name: 'e1', prefab: 'P0', peer: 'e0' })
  expect(byName(d).e2).toEqual({ name: 'e2', prefab: null, peer: null })
  expect(byName(d).e3).toEqual({ name: 'e3', prefab: null, peer: null })
})

it('JK3 two records with one key: the first of the collection is found; one inserted before it takes its place; the first removed, the next is found', () => {
  const w = byWorld()
  w.step(r => { r.prefabs.push(cardInput('X', { _id: 'p0' })) })
  const d = w.built(theList())
  expect(column(d, 'prefab').slice(0, 3)).toEqual(['P0', 'P0', 'P0'])

  const arrived = w.turn(d, r => { r.prefabs.splice(0, 0, cardInput('W', { _id: 'p0' })) })
  expect(arrived.ran).toEqual({ 'by:prefab': ['W'], shape: THREE })
  expect(arrived.line).toMatchObject({ derived: 3, patches: 3 })
  expect(column(d, 'prefab').slice(0, 3)).toEqual(['W', 'W', 'W'])

  const removed = w.turn(d, r => { r.prefabs.splice(0, 1) })
  expect(removed.ran).toEqual({ shape: THREE })
  expect(removed.line).toMatchObject({ derived: 3, patches: 3 })
  expect(column(d, 'prefab').slice(0, 3)).toEqual(['P0', 'P0', 'P0'])
})

it('JK3 FB2 a reorder of the linked collection: with no shared key no function runs and the line is idle; with a shared key the rows that name it run once, no key, no by, and read the record now first; the rows that name another key do not run', () => {
  const one = cardWire('x1', { _id: 'p1', name: 'A' })
  const two = cardWire('x2', { _id: 'p2', name: 'Two' })
  const unique = cardWire('x3', { _id: 'p3', name: 'Three' })
  const alone = bareBuilt([one, two, unique])
  feed(alone.e, reorder('/prefabs', ['x3', 'x2', 'x1']))
  const quiet = alone.e.flush()
  expect(reportOf(quiet, alone.d.view)).toMatchObject({ path: 'idle', derived: 0, patches: 0 })
  expect(ran()).toEqual({})
  expect(alone.d.sink.calls).toHaveLength(1)
  expectBare(alone.e, alone.d)
  expect(contentDiff(alone.d.view.content(), expected(alone.document([unique, two, one]), alone.spec))).toBeNull()
  clearRuns()

  const same = cardWire('x3', { _id: 'p1', name: 'B' })
  const shared = bareBuilt([one, two, same])
  expect(namesOf(shared.d.view.content())).toEqual(['A', 'A', 'Two', null])
  feed(shared.e, reorder('/prefabs', ['x3', 'x2', 'x1']))
  const rep = shared.e.flush()
  expect(ran()).toEqual({ shape: ['a', 'b'] })
  expect(reportOf(rep, shared.d.view)).toMatchObject({ derived: 2, patches: 2 })
  expect(namesOf(shared.d.view.content())).toEqual(['B', 'B', 'Two', null])
  expectBare(shared.e, shared.d)
  expect(contentDiff(shared.d.view.content(), expected(shared.document([same, two, one]), shared.spec))).toBeNull()
})

it('JK4 a by that gives null, or undefined: the record is never found, no fault; it then gives a text: by once, the rows that name that text run and find it', () => {
  const w = byWorld()
  const d = w.built(theList({
    links: [prefabLink(p => (p.name === 'P0' ? null : p.name === 'P1' ? undefined : p._id))],
  }))
  expect(column(d, 'prefab')).toEqual([null, null, null, null, null, null])
  expect(w.faults).toEqual([])

  const first = w.turn(d, () => { w.p(0).name = 'Q0' })
  expect(first.ran).toEqual({ 'by:prefab': ['Q0'], shape: THREE })
  expect(column(d, 'prefab')).toEqual(['Q0', 'Q0', 'Q0', null, null, null])

  const second = w.turn(d, () => { w.p(1).name = 'Q1' })
  expect(second.ran).toEqual({ 'by:prefab': ['Q1'], shape: ['e3'] })
  expect(column(d, 'prefab')).toEqual(['Q0', 'Q0', 'Q0', 'Q1', null, null])
  expect(w.faults).toEqual([])
})

it("JK4 the empty text is a key: a key that gives '' finds the record whose by gives ''", () => {
  const w = byWorld()
  const d = w.built(theList({ links: [prefabLink(p => (p.name === 'P2' ? '' : p._id), e => e.of)] }))
  expect(column(d, 'prefab')).toEqual(['P0', 'P0', 'P0', 'P1', 'P2', null])
})

it("JK5 a record's key changes: by once for it; the rows that named the old key run once and read undefined, those that name the new one run once and find it; no key runs, no other row", () => {
  const w = byWorld()
  const d = w.built(theList())

  const moved = w.turn(d, () => { w.p(0)._id = 'zz' })
  expect(moved.ran).toEqual({ 'by:prefab': ['P0'], shape: ['e0', 'e1', 'e2', 'e5'] })
  expect(moved.line).toMatchObject({ derived: 4, patches: 4 })
  expect(column(d, 'prefab')).toEqual([null, null, null, 'P1', null, 'P0'])

  // with a second record that gives the old key
  w.turn(d, r => { w.p(0)._id = 'p0'; r.prefabs.push(cardInput('X', { _id: 'p0' })) })
  expect(column(d, 'prefab').slice(0, 3)).toEqual(['P0', 'P0', 'P0'])
  const again = w.turn(d, () => { w.p(0)._id = 'zz' })
  expect(again.ran).toEqual({ 'by:prefab': ['P0'], shape: ['e0', 'e1', 'e2', 'e5'] })
  expect(column(d, 'prefab')).toEqual(['X', 'X', 'X', 'P1', null, 'P0'])
})

it('JK5 a record changes a field that is not its key: by once, the rows that name it once, no key; a field no row reads: the line is delta, patches 0, the sink is not called', () => {
  const w = byWorld()
  const d = w.built(theList())
  const ids = THREE.map((_n, i) => w.eid(i))

  const renamed = w.turn(d, () => { w.p(0).name = 'Q0' })
  expect(renamed.ran).toEqual({ 'by:prefab': ['Q0'], shape: THREE })
  expect(renamed.ops).toEqual(ids.map(id => `replace /${id}`).sort())

  const unread = w.turn(d, () => { w.p(0).inside = 'x' })
  expect(unread.ran).toEqual({ 'by:prefab': ['Q0'], shape: THREE })
  expect(unread.line).toMatchObject({ path: 'delta', derived: 3, patches: 0 })
  expect(unread.calls).toEqual([])
})

it('JK5 a record leaves: no by, the rows read undefined; a new record with the same key and another $id arrives: by once, the rows find it', () => {
  const w = byWorld()
  const d = w.built(theList())
  const old = w.pid(0)

  const gone = w.turn(d, r => { r.prefabs.splice(0, 1) })
  expect(gone.ran).toEqual({ shape: THREE })
  expect(column(d, 'prefab').slice(0, 3)).toEqual([null, null, null])

  const back = w.turn(d, r => { r.prefabs.push(cardInput('N0', { _id: 'p0' })) })
  expect(back.ran).toEqual({ 'by:prefab': ['N0'], shape: THREE })
  expect(idOf(w.root.prefabs.at(2))).not.toBe(old)
  expect(column(d, 'prefab').slice(0, 3)).toEqual(['N0', 'N0', 'N0'])
})

it('JK2 an item of the main collection changes, then the context changes: the keys and the rows run as under a link by the id; no by runs', () => {
  const w = byWorld()
  const d = w.built(theList(), { n: 1 })

  const item = w.turn(d, () => { w.e(3).name = 'e3b' })
  expect(item.ran).toEqual({ prefab: ['e3b'], shape: ['e3b'] })
  expect(item.line).toMatchObject({ path: 'delta', derived: 1, patches: 1 })

  w.setContext(d, { n: 2 })
  const fold = w.turn(d)
  const all = ['e0', 'e1', 'e2', 'e3b', 'e4', 'e5']
  expect(fold.ran).toEqual({ prefab: all, shape: all })
  expect(fold.line).toMatchObject({ path: 'fold', derived: 6, patches: 0 })
})

it('JK2 OP-H6 a record written by three batches before one flush: by once, each row once; a record touched that no row names: by once, derived 0, the sink is not called', () => {
  const w = byWorld()
  const d = w.built(theList())
  w.step(() => { w.p(0).name = 'Q1' })
  w.step(() => { w.p(0).name = 'Q2' })
  const three = w.turn(d, () => { w.p(0).name = 'Q3' })
  expect(three.ran).toEqual({ 'by:prefab': ['Q3'], shape: THREE })
  expect(three.line).toMatchObject({ derived: 3, patches: 3 })

  const unnamed = w.turn(d, () => { w.p(2).name = 'Q9' })
  expect(unnamed.ran).toEqual({ 'by:prefab': ['Q9'] })
  expect(unnamed.line).toMatchObject({ derived: 0, patches: 0 })
  expect(unnamed.calls).toEqual([])
})

it('JK6 a list linked to itself with a by: an element that is also a target is renamed: by once for it, its row with its key, the rows that name it without theirs; it changes its _id: the rows that named it read undefined', () => {
  const w = byWorld()
  w.step(() => { w.e(2).inside = 'e0' })
  const d = w.built(theList({ head: [peerRow()], links: [peerLink()] }))
  expect(column(d, 'peer')).toEqual([null, 'e0', 'e0', null, null, null])

  const renamed = w.turn(d, () => { w.e(0).name = 'e0b' })
  expect(renamed.ran).toEqual({ 'by:peer': ['e0b'], peer: ['e0b'], shape: ['e0b', 'e1', 'e2'] })
  expect(column(d, 'peer').slice(1, 3)).toEqual(['e0b', 'e0b'])

  const rekeyed = w.turn(d, () => { w.e(0)._id = 'q' })
  expect(rekeyed.ran).toEqual({ 'by:peer': ['e0b'], peer: ['e0b'], shape: ['e0b', 'e1', 'e2'] })
  expect(column(d, 'peer').slice(1, 3)).toEqual([null, null])
})

it('JK6 LK1 two links on one collection, one with a by and one by the id, then two with two bys: each finds by its own', () => {
  const w = byWorld()
  w.step(() => { w.e(0).inside = w.pid(1); w.e(2).inside = 'P2' })
  const inside = (e: any): unknown => (e.inside === '' ? null : e.inside)
  const both = shapeStage((e, rec) => ({ name: e.name, a: rec.a?.name ?? null, b: rec.b?.name ?? null }))

  const mixed = w.define(theList({ head: [both], links: [link('a', '/prefabs', e => (e.of === '' ? null : e.of)), link('b', '/prefabs', inside, null)] }))
  const t = w.go()
  expect(t.ran['by:a']).toEqual(PREFABS)
  expect(t.ran['by:b']).toBeUndefined()
  w.check(mixed)
  expect(byName(mixed).e0).toEqual({ name: 'e0', a: 'P0', b: 'P1' })

  const two = w.define(theList({ head: [both], links: [link('a', '/prefabs', e => (e.of === '' ? null : e.of)), link('b', '/prefabs', inside, p => p.name)] }))
  const u = w.go()
  expect(u.ran['by:a']).toEqual(PREFABS)
  expect(u.ran['by:b']).toEqual(PREFABS)
  w.check(mixed, two)
  expect(byName(two).e2).toEqual({ name: 'e2', a: 'P0', b: 'P2' })
  expect(byName(two).e0).toEqual({ name: 'e0', a: 'P0', b: null })
})

// The index is private to the projection: it is read through `any`, the one place where this file does so.
it('JK12 after a build and before any step, the table of a by keeps no changed text (review of 988d05d, finding 1)', () => {
  const w = byWorld()
  const d = w.built(theList())
  const table = (d.view as any).index.tables[0]
  // the premise: this is the table of the link, and the build keyed the three records
  expect(table.gave.size).toBe(3)
  expect(table.changed.size).toBe(0)
})

// ---- faults ---------------------------------------------------------------------------------------------------------

/** Link 0 is sound; link 1, `other`, does `bad()` for the record whose `_id` is 'p1' while the flag is up. */
const faulty = (flag: { on: boolean }, bad: () => unknown): Spec =>
  theList({ links: [prefabLink(), link('other', '/prefabs', e => e.of, p => (flag.on && p._id === 'p1' ? bad() : p._id))] })

const BAD: Array<[string, unknown]> = [
  ['a number', 7], ['a boolean', true], ['an array', ['x']], ['an object', { id: 'x' }], ['a reference', { $ref: 'x' }],
]
const BOTH: Array<'build' | 'delta'> = ['build', 'delta']

it.each(BAD.flatMap(([n, v]) => BOTH.map(path => [n, path, v] as [string, 'build' | 'delta', unknown])))(
  'JK7 AT2 AT3 a by that gives a number, a boolean, an array, an object, a reference: fault bad-link-by, stage link, link the index, key null, target the id of the record, a TypeError, derived 0, the sink not called: %s, on the path %s',
  (_n, path, value) => {
    const w = byWorld()
    const flag = { on: path === 'build' }
    const d = w.define(faulty(flag, () => value))
    if (path === 'delta') {
      w.go()
      w.check(d)
      flag.on = true
    }
    const calls = d.sink.calls.length
    const t = w.go(path === 'delta' ? () => { w.p(1).of = 'touched' } : undefined)
    expect(reportOf(t.report, d.view)).toMatchObject({ path: 'fault', derived: 0, patches: 0 })
    expect(w.faults).toHaveLength(1)
    expect(w.faults[0]).toMatchObject({
      projection: d.view, kind: 'bad-link-by', stage: 'link', link: 1, key: null, target: w.pid(1), internal: false, swap: false,
    })
    expect(w.faults[0].error).toBeInstanceOf(TypeError)
    expect(d.view.state).toBe('invalid')
    expect(d.sink.calls).toHaveLength(calls)
  })

it('JK7 a by that throws: kind threw, stage link, link the index, key null, target, the very value thrown; a fault of a key has no member target, not even undefined', () => {
  for (const path of BOTH) {
    const w = byWorld()
    const boom = { boom: path }
    const flag = { on: path === 'build' }
    const d = w.define(faulty(flag, () => { throw boom }))
    if (path === 'delta') {
      w.go()
      flag.on = true
    }
    const t = w.go(path === 'delta' ? () => { w.p(1).of = 'touched' } : undefined)
    expect(reportOf(t.report, d.view)).toMatchObject({ path: 'fault', derived: 0, patches: 0 })
    expect(w.faults).toHaveLength(1)
    expect(w.faults[0]).toMatchObject({ kind: 'threw', stage: 'link', link: 1, key: null, target: w.pid(1) })
    expect(w.faults[0].error).toBe(boom)
  }

  for (const bad of [() => 7, (): never => { throw new Error('key') }]) {
    const w = byWorld()
    w.define(theList({ links: [prefabLink(p => p._id, bad)] }))
    w.go()
    expect(w.faults).toHaveLength(1)
    expect(w.faults[0].stage).toBe('link')
    expect('target' in w.faults[0]).toBe(false)
  }
})

it('JK7 AT5 LC1 LC6 after a fault of by, after a load of the linked source, after reset: one build, by for every record again; then the rows follow a record that changes', () => {
  const flag = { on: false }
  const spec = theList({ links: [prefabLink(p => (flag.on ? 7 : p._id))] })
  const prefabs = [cardWire('x1', { _id: 'p1', name: 'A' }), cardWire('x2', { _id: 'p2', name: 'Two' })]
  const { e, faults, d, document } = bareBuilt(prefabs, spec)

  const rebuilt = (): void => {
    const rep = e.flush()
    expect(reportOf(rep, d.view).path).toBe('build')
    expect(ran()['by:prefab']).toEqual(['A', 'Two'])
    expectBare(e, d)
    expect(contentDiff(d.view.content(), expected(document(), spec))).toBeNull()
    clearRuns()
  }

  flag.on = true
  feed(e, replace('/prefabs/x1/of', 'touched'))
  expect(reportOf(e.flush(), d.view).path).toBe('fault')
  expect(faults).toHaveLength(1)
  flag.on = false
  clearRuns()
  rebuilt()

  e.load('/prefabs', document().prefabs)
  clearRuns()
  rebuilt()

  e.reset()
  e.load('/entities', document().entities)
  e.load('/prefabs', document().prefabs)
  clearRuns()
  rebuilt()

  feed(e, replace('/prefabs/x1/name', 'Z'))
  expect(reportOf(e.flush(), d.view)).toMatchObject({ path: 'delta', derived: 2, patches: 2 })
  expect(ran()).toEqual({ 'by:prefab': ['Z'], shape: ['a', 'b'] })
  expect(namesOf(d.view.content())).toEqual(['Z', 'Z', 'Two', null])
  expectBare(e, d)
})

it('JK8 LC2 define: a by that is a text, null, an object is bad-chain, and nothing is registered', () => {
  for (const by of ['p', null, {}]) {
    const e = createEngine()
    const chain = linked([], listOf(), [{ name: 'prefab', path: '/prefabs', key: () => null, by }])
    expect(kindOf(() => e.define('/entities', chain, recSink()))).toBe('bad-chain')
    expect(e.sourceState('/entities')).toBeUndefined()
    expect(e.sourceState('/prefabs')).toBeUndefined()
  }
})

it('JK8 RC1 RC2 RC4 recompute with a by: the content of the oracle, between a feed and its flush too; a chain given: its bys are the ones called; a by more, or less, than the projection\'s: bad-chain; a by that gives a number throws a TypeError to the caller, no state changed', () => {
  const w = byWorld()
  const spec = theList()
  const d = w.built(spec)
  const before = d.view.content()

  w.step(() => { w.p(0).name = 'Q0'; w.p(1)._id = 'zz' })
  clearRuns()
  const between = w.engine.recompute(d.view)
  expect(ran()['by:prefab']).toEqual(['P1', 'P2', 'Q0'])
  expect(contentDiff(between, expected(w.doc(), spec))).toBeNull()
  expect(contentDiff(d.view.content(), before)).toBeNull()
  w.go()
  w.check(d)

  const by = jest.fn((_p: any): unknown => null)
  const chain = (links: unknown) => linked(spec.head, spec.terminal, links)
  const key = spec.links[0].key
  clearRuns()
  const content: any = w.engine.recompute(d.view, chain([{ name: 'prefab', path: '/prefabs', key, by }]))
  expect(by).toHaveBeenCalledTimes(3)
  expect(ran()['by:prefab']).toBeUndefined()
  expect(namesOf(content)).toEqual([null, null, null, null, null, null])

  expect(kindOf(() => w.engine.recompute(d.view, chain([{ name: 'prefab', path: '/prefabs', key }])))).toBe('bad-chain')
  const plain = w.built(theList({ links: [prefabLink(null)] }))
  expect(kindOf(() => w.engine.recompute(plain.view, chain([{ name: 'prefab', path: '/prefabs', key, by }])))).toBe('bad-chain')

  const number = chain([{ name: 'prefab', path: '/prefabs', key, by: () => 7 }])
  expect(thrown(() => w.engine.recompute(d.view, number))).toBeInstanceOf(TypeError)
  const boom = new Error('boom')
  const throwing = chain([{ name: 'prefab', path: '/prefabs', key, by: () => { throw boom } }])
  expect(thrown(() => w.engine.recompute(d.view, throwing))).toBe(boom)
  expect(w.faults).toEqual([])
  expect(d.view.state).toBe('live')
  w.check(d)
})

it('JK1 LK3 a linked source that is a map, with a by: bad-link-source, no by runs', () => {
  const w = byWorld()
  w.step(r => { r.byKey.set('k', w.c.create(Card, cardInput('K'))) })
  const d = w.define(theList({ links: [link('prefab', '/byKey', e => e.of)] }))
  const t = w.go()
  expect(reportOf(t.report, d.view)).toMatchObject({ path: 'fault', derived: 0, patches: 0 })
  expect(t.ran).toEqual({})
  expect(w.faults).toHaveLength(1)
  expect(w.faults[0]).toMatchObject({ kind: 'bad-link-source', stage: 'link', link: 0, key: null })
  expect(d.sink.calls).toEqual([])
})

// ---- the differential ----------------------------------------------------------------------------------------------

const SEEDS = [1, 2, 3, 5, 8]
const STEPS = 80
let reordersOnSharedKeys = 0

function randomStep(w: ByWorld, rng: Rng, serial: number): void {
  const r = w.root
  const pickOne = (coll: any): any => (coll.length === 0 ? undefined : coll.at(rng.int(coll.length)))
  const text = (): string => rng.pick(['p0', 'p1', 'p2', 'zz', 'e0', 'e1', ''])
  const entity = pickOne(r.entities)
  const prefab = pickOne(r.prefabs)
  const list = rng.bool(0.5) ? r.prefabs : r.entities
  const kind = rng.int(9)
  w.step(() => {
    switch (kind) {
      case 0: if (entity) entity.of = text(); break
      case 1: if (prefab) prefab._id = text(); break
      case 2: if (entity) entity._id = text(); break
      case 3: { const x = pickOne(list); if (x) x.name = `n${serial}`; break }
      case 4: list.splice(rng.int(list.length + 1), 0, cardInput(`N${serial}`, { _id: text(), of: text() })); break
      case 5: if (list.length > 1) list.splice(rng.int(list.length), 1); break
      case 6: if (list.length > 1) list.move(0, 1 + rng.int(list.length - 1)); break
      case 7: r.prefabs.sort((a: any, b: any) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)); break
      default: r.prefabs.reverse()
    }
  })
}

const sharedKey = (w: ByWorld): boolean => {
  const ids = Array.from(w.root.prefabs as Iterable<any>).map(p => p._id)
  return new Set(ids).size !== ids.length
}

it.each(SEEDS)('JK3 JK5 RC5 the differential: seed %p', seed => {
  const w = byWorld()
  w.step(r => { for (let i = 0; i < 9; i++) r.prefabs.push(cardInput(`R${i}`, { _id: `x${i}` })) })
  const rng = new Rng(seed)
  const byList = w.define(theList())
  const self = w.define(theList({ head: [peerRow()], links: [peerLink(e => (e.of === '' ? null : e.of))] }))
  w.go()
  w.check(byList, self)
  for (let i = 0; i < STEPS; i++) {
    const n = rng.bool(0.2) ? 2 : 1
    const before = w.batches.length
    for (let k = 0; k < n; k++) randomStep(w, rng, i * 2 + k)
    const reordered = w.batches.slice(before).some(b => b.patches.some((p: any) => p.op === 'reorder' && p.path === '/prefabs'))
    if (reordered && sharedKey(w)) reordersOnSharedKeys++
    w.go()
    expect(w.faults).toEqual([])
    w.check(byList, self)
  }
})

it('JK3 JK5 RC5 the differential: in one of the seeds at least a reorder met a shared key', () => {
  expect(reordersOnSharedKeys).toBeGreaterThan(0)
})
