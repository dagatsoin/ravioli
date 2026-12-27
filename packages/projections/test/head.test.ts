/**
 * The head and the cut (spec/VIEWS.md sections 5 and 6: KY1, KY3, EQ1 to EQ3, OP-H1 to OP-H7), and the life of a
 * projection as far as lot L2b1 owes it (LC2 to LC4; AT1 to AT3 and AT5 for a fault in a build or on the delta path).
 */
import { createEngine } from '../src/core'
import {
  chain, cutDeltas, expectCoherent, idOf, keep, listOf, names, plainList, ProjectionInternalError, recSink, rowOf, shape, thrown,
  world,
} from './rig'
import type { FlushReport, Projection } from './rig'

const rows = (v: Projection): any[] => (v.content() as any).entries.map((e: any) => e.row)
const keys = (v: Projection): string[] => (v.content() as any).entries.map((e: any) => e.key)
const reportOf = (rep: FlushReport, v: Projection): any => rep.projections.find(p => p.projection === v)

describe('KY1: one key, carried by the engine, never read from a row', () => {
  it('KY1 a shape that keeps no field of the item: the keys are the ids, at the build and on the delta path', () => {
    const w = world({ units: 4 })
    const { view } = w.define(chain([shape((u: any) => ({ s: u.score * 2 }))], listOf()))
    w.flush()
    expect(keys(view)).toEqual(w.ids())
    w.go(r => { r.units.at(1).score = 7 })
    expect(keys(view)).toEqual(w.ids())
    expect(rows(view)[1]).toEqual({ s: 14 })
  })

  it('KY1 KY3 a row that holds a field named like an id does not become the key', () => {
    const w = world({ units: 3 })
    const d = w.define(chain([shape(() => ({ $id: 'same', id: 'same' }))], listOf()))
    w.flush()
    expect(d.view.state).toBe('live')
    expect(keys(d.view)).toEqual(w.ids())
    expect(d.sink.keys()).toEqual(w.ids())
  })

  it('KY1 the key of a delta is the id of the item', () => {
    const w = world({ units: 2 })
    const { view } = w.define(chain([shape((u: any) => ({ s: u.score }))], listOf()))
    w.flush()
    w.takeTraces()
    w.go(r => { r.units.at(1).score = 3 })
    const d = cutDeltas(w, view)
    expect(d).toHaveLength(1)
    expect(d[0].key).toBe(idOf(w.unit(1)))
  })
})

describe('the stages (OP-H1 to OP-H3)', () => {
  it('OP-H1 stages come in any number and any order; a stage after a shape receives its result', () => {
    const w = world({ units: 5 })
    const seen: any[] = []
    const { view } = w.define(chain([
      keep((u: any) => u.score > 10),
      shape((u: any) => ({ s: u.score, tag: 'a' })),
      keep((row: any) => { seen.push(row); return row.s < 50 }),
      shape((row: any) => ({ s: row.s + 1, tag: row.tag + 'b' })),
      shape((row: any) => ({ out: `${row.tag}${row.s}` })),
    ], listOf()))
    w.flush()
    expect(rows(view)).toEqual([{ out: 'ab21' }, { out: 'ab31' }, { out: 'ab41' }])
    expect(seen.map(r => r.tag)).toEqual(['a', 'a', 'a', 'a'])
    w.go(r => { r.units.at(1).score = 44 })
    expect(rows(view)[0]).toEqual({ out: 'ab45' })
  })

  it('OP-H1 OP-H4 two keeps and no shape: held counts the members that pass both, the row is the item', () => {
    const w = world({ units: 6 })
    const { view } = w.define(chain([keep((u: any) => u.on), keep((u: any) => u.score > 20)], listOf()))
    w.flush()
    expect(view.held).toBe(2)
    expect(names(view.content())).toEqual(['u2', 'u4'])
  })

  it('OP-H1 keep and shape receive (input, context), the context undefined when none was given', () => {
    const w = world({ units: 2 })
    const args: unknown[][] = []
    w.define(chain([
      keep((...a: any[]) => { args.push(a); return true }),
      shape((...a: any[]) => { args.push(a); return { n: 1 } }),
    ], listOf()))
    w.flush()
    expect(args).toHaveLength(4)
    expect(args.map(a => [a.length, a[1]])).toEqual([[2, undefined], [2, undefined], [2, undefined], [2, undefined]])
  })

  it('OP-H1 LC2 the context given to define is the second argument of keep and shape, at the build and on the delta path', () => {
    const w = world({ units: 4 })
    const { view } = w.define(
      chain([keep((u: any, c: any) => u.score >= c.min), shape((u: any, c: any) => ({ s: u.score + c.add }))], listOf()),
      { context: { min: 20, add: 1 } },
    )
    w.flush()
    expect(rows(view).map(r => r.s)).toEqual([21, 31, 41])
    w.go(r => { r.units.at(0).score = 25 })
    expect(rows(view).map(r => r.s)).toEqual([26, 21, 31, 41])
  })

  it('OP-H2 keep passes on a truthy result, as Array.prototype.filter', () => {
    const w = world({ units: 6 })
    const results: unknown[] = [1, 'a', {}, 0, '', null]
    const { view } = w.define(chain([keep((u: any) => results[Number(u.name.slice(1))]), shape(rowOf)], listOf()))
    w.flush()
    expect(names(view.content())).toEqual(['u0', 'u1', 'u2'])
  })

  it('OP-H2 undefined and NaN do not pass', () => {
    const w = world({ units: 3 })
    const { view } = w.define(chain([keep((u: any) => [undefined, NaN, true][Number(u.name.slice(1))]), shape(rowOf)], listOf()))
    w.flush()
    expect(names(view.content())).toEqual(['u2'])
  })

  it('OP-H2 when keep rejects, the later stages and the sort key do not run, at the build and on the delta path', () => {
    const w = world({ units: 4 })
    const later: string[] = []
    const sorted: string[] = []
    const { view } = w.define(chain(
      [keep((u: any) => u.on), shape((u: any) => { later.push(u.name); return rowOf(u) })],
      listOf((row: any) => { sorted.push(row.name); return row.score }),
    ))
    w.flush()
    expect(later).toEqual(['u0', 'u2'])
    expect(sorted).toEqual(['u0', 'u2'])
    later.length = 0
    sorted.length = 0
    w.takeTraces()
    w.go(r => { r.units.at(1).score = 500 }) // rejected before and after
    expect(later).toEqual([])
    expect(sorted).toEqual([])
    expect(cutDeltas(w, view)).toEqual([])
    w.go(r => { r.units.at(0).on = false }) // a member that stops passing: it leaves, nothing later runs
    expect(later).toEqual([])
    expect(sorted).toEqual([])
    expect(names(view.content())).toEqual(['u2'])
  })

  it.each([[null], [undefined]])('OP-H3 AT2 a shape that returns %p is a fault of kind bad-row, with its stage and key', bad => {
    const w = world({ units: 3 })
    const { view, sink } = w.define(chain([keep(() => true), shape((u: any) => (u.name === 'u1' ? bad : rowOf(u)))], listOf()))
    const rep = w.flush()
    expect(rep.faults).toHaveLength(1)
    expect(rep.faults[0]).toMatchObject({ kind: 'bad-row', stage: 1, internal: false, swap: false })
    expect(rep.faults[0].key).toBe(w.idOfUnit(1))
    expect(view.state).toBe('invalid')
    expect(sink.calls).toEqual([])
  })

  it('OP-H3 a shape that returns 0, false or an empty string is a row', () => {
    const w = world({ units: 3 })
    const vals: unknown[] = [0, false, '']
    const { view } = w.define(chain([shape((u: any) => vals[Number(u.name.slice(1))])], listOf()))
    w.flush()
    expect(view.state).toBe('live')
    expect(rows(view)).toEqual([0, false, ''])
  })
})

describe('the terminal function, the cut, the calls (OP-H4 to OP-H6)', () => {
  it('OP-H4 sortKey is called once per derived item, on the head result, with no context', () => {
    const w = world({ units: 3 })
    const sk = jest.fn((row: any) => row.k)
    const { view } = w.define(chain([shape((u: any) => ({ name: u.name, k: u.score }))], listOf(sk)), { context: { c: 1 } })
    w.flush()
    expect(sk.mock.calls.map(a => [a.length, a[0].name])).toEqual([[1, 'u0'], [1, 'u1'], [1, 'u2']])
    sk.mockClear()
    w.go(r => { r.units.at(0).score = 99 })
    expect(sk.mock.calls.map(a => [a.length, a[0]])).toEqual([[1, { name: 'u0', k: 99 }]])
    expect(names(view.content())).toEqual(['u1', 'u2', 'u0'])
  })

  it('OP-H5 a key that no keep accepts and that was no member gives no delta; an arrival then makes it a member', () => {
    const w = world({ units: 3 })
    const { view } = w.define(chain([keep((u: any) => u.score > 100), shape(rowOf)], listOf()))
    w.flush()
    w.takeTraces()
    w.go(r => { r.units.at(0).score = 50 })
    expect(cutDeltas(w, view)).toEqual([])
    expect(view.held).toBe(0)
    w.go(r => { r.units.at(0).score = 150 })
    expect(cutDeltas(w, view)).toHaveLength(1)
    expect(view.held).toBe(1)
  })

  it('OP-H5 held counts the members, not the size of the source: it follows arrivals, leavers and an emptied source', () => {
    const w = world({ units: 6 })
    const { view } = w.define(chain([keep((u: any) => u.on), shape(rowOf)], listOf()))
    expect(view.held).toBe(0) // unbuilt
    w.flush()
    expect(view.held).toBe(3)
    w.go(r => { r.units.at(1).on = true })
    expect(view.held).toBe(4)
    w.go(r => { r.units.at(0).on = false; r.units.at(2).on = false })
    expect(view.held).toBe(2)
    w.go(r => { r.units.clear() })
    expect(view.held).toBe(0)
    expect(view.content()).toEqual({ kind: 'list', entries: [] })
  })

  it('OP-H5 a key written by one batch and removed by a later one before the flush is a plain leaver, not an error', () => {
    const w = world({ units: 3, autoFeed: false })
    const d = w.define(plainList())
    w.flush()
    w.step(r => { r.units.at(1).score = 1 })
    w.step(r => { r.units.splice(1, 1) })
    w.feedPending()
    const rep = w.flush()
    expect(rep.faults).toEqual([])
    expect(d.view.state).toBe('live')
    expect(names(d.view.content())).toEqual(['u0', 'u2'])
    expect(d.sink.lastPatches().map(p => p.op)).toEqual(['remove'])
  })

  it('OP-H6 a full pass derives in source order, the delta path in the order the feed first recorded the keys', () => {
    const w = world({ units: 4 })
    const seen: string[] = []
    w.define(chain([shape((u: any) => { seen.push(u.name); return rowOf(u) })], listOf()))
    w.flush()
    expect(seen).toEqual(['u0', 'u1', 'u2', 'u3'])
    seen.length = 0
    w.step(r => { r.units.at(3).score = 1 })
    w.step(r => { r.units.at(1).score = 1 })
    w.step(r => { r.units.at(3).score = 2; r.units.at(0).score = 1 })
    w.flush()
    expect(seen).toEqual(['u3', 'u1', 'u0'])
  })

  it('OP-H6 a key that is not dirty is not derived', () => {
    const w = world({ units: 4 })
    const fn = jest.fn((u: any) => rowOf(u))
    w.define(chain([shape(fn)], listOf()))
    w.flush()
    fn.mockClear()
    w.go(r => { r.units.at(2).score = 1 })
    expect(fn.mock.calls.map(a => a[0].name)).toEqual(['u2'])
  })
})

describe('the equality at the cut (EQ1 to EQ3)', () => {
  it('EQ1 EQ2 -0 and 0 are equal: no delta', () => {
    const w = world({ units: 2 })
    let z = 0
    const { view } = w.define(chain([shape(() => ({ v: z }))], listOf()))
    w.flush()
    w.takeTraces()
    z = -0
    w.go(r => { r.units.at(0).score = 1; r.units.at(1).score = 2 })
    expect(view.state).toBe('live')
    expect(view.held).toBe(2)
    expect(cutDeltas(w, view)).toEqual([])
    expect(Object.is((rows(view)[0] as any).v, 0)).toBe(true) // the held object stays
  })

  it('EQ1 arrays and plain objects are walked: an equal new row emits nothing', () => {
    const w = world({ units: 2 })
    const { view, sink } = w.define(chain([shape((u: any) => ({ a: [u.name, { b: [1, 2] }], c: { d: null } }))], listOf()))
    w.flush()
    const held = rows(view)[0]
    w.go(r => { r.units.at(0).score = 3 })
    expect(sink.calls.map(c => c.kind)).toEqual(['assign'])
    expect(rows(view)[0]).toBe(held)
  })

  it('EQ1 a different content in a nested array is a change', () => {
    const w = world({ units: 1 })
    const { view } = w.define(chain([shape((u: any) => ({ a: [u.score, [u.on]] }))], listOf()))
    w.flush()
    w.takeTraces()
    w.go(r => { r.units.at(0).on = !r.units.at(0).on })
    expect(cutDeltas(w, view)).toHaveLength(1)
  })

  it('EQ3 a value that is no plain object nor array is a leaf compared by identity: a new Date is a replacement, the same one is not', () => {
    const w = world({ units: 2 })
    const fixed = new Date(0)
    const fresh = w.define(chain([shape(() => ({ when: new Date(0) }))], listOf()))
    const same = w.define(chain([shape(() => ({ when: fixed }))], listOf()))
    w.flush()
    w.takeTraces()
    w.go(r => { r.units.at(0).score = 3 })
    const traces = w.takeTraces()
    expect(traces.filter(t => t.projection === fresh.view).flatMap(t => [...t.deltas])).toHaveLength(1)
    expect(traces.filter(t => t.projection === same.view)).toEqual([])
    expect(same.view.state).toBe('live')
  })

  it('EQ2 shape then keep: nothing changed, nothing emitted', () => {
    const w = world({ units: 3 })
    const { view, sink } = w.define(chain([shape(rowOf), keep(() => true)], listOf()))
    w.flush()
    w.go(r => { r.units.at(0).sub.n = 77; r.units.at(1).on = !r.units.at(1).on })
    expect(sink.calls.map(c => c.kind)).toEqual(['assign'])
    expect(view.held).toBe(3)
  })
})

describe('a list with no shape, and the chain checked at define (OP-H7, LC2)', () => {
  it('OP-H7 a list with no shape gives the item value as its row, frozen', () => {
    const w = world({ units: 2 })
    const d = w.define(chain([], listOf()))
    w.flush()
    expect(rows(d.view)[0]).toMatchObject({ $id: w.idOfUnit(0), name: 'u0', score: 10 })
    expect(Object.isFrozen(rows(d.view)[0])).toBe(true)
    expectCoherent(w, d)
  })

  const fn = (): number => 1
  const bad: Array<[string, unknown]> = [
    ['a stage of unknown kind', { head: [{ kind: 'nope', fn }], terminal: { kind: 'list' } }],
    ['a stage with no function', { head: [{ kind: 'shape' }], terminal: { kind: 'list' } }],
    ['a head that is no array', { head: null, terminal: { kind: 'list' } }],
    ['no terminal', { head: [] }],
    ['a terminal of unknown kind', { head: [], terminal: { kind: 'nope' } }],
    ['a list whose sortKey is no function', { head: [], terminal: { kind: 'list', sortKey: 'name' } }],
    ['a sum with no of', { head: [], terminal: { kind: 'sum' } }],
    ['a group with no by', { head: [], terminal: { kind: 'group', aggs: [] } }],
    ['a group with an aggregate of unknown kind', { head: [], terminal: { kind: 'group', by: fn, aggs: [{ kind: 'max' }] } }],
    ['a group with a sum aggregate with no of', { head: [], terminal: { kind: 'group', by: fn, aggs: [{ kind: 'sum' }] } }],
    ['a chain that is null', null],
    ['a stage that is null', { head: [null], terminal: { kind: 'list' } }],
    ['a terminal that is null', { head: [], terminal: null }],
    ['an aggregate that is null', { head: [], terminal: { kind: 'group', by: fn, aggs: [null] } }],
    ['a sortKey that is null', { head: [], terminal: { kind: 'list', sortKey: null } }],
    ['a dir of 0', { head: [], terminal: { kind: 'list', sortKey: fn, dir: 0 } }],
    ['a dir of 2', { head: [], terminal: { kind: 'list', sortKey: fn, dir: 2 } }],
    ['a dir that is the text 1', { head: [], terminal: { kind: 'list', sortKey: fn, dir: '1' } }],
    ['a dir that is null', { head: [], terminal: { kind: 'list', sortKey: fn, dir: null } }],
    ['a list with a dir and no sortKey', { head: [], terminal: { kind: 'list', dir: -1 } }],
    ['a group with no aggs', { head: [], terminal: { kind: 'group', by: fn } }],
  ]

  it.each(bad)('LC2 OP-H7 IE4 %s is refused by define with a ProjectionInternalError of kind bad-chain', (_what, ch) => {
    const w = world({ units: 1 })
    const e = thrown(() => w.engine.define(w.root.units, ch as any, recSink()))
    expect(e).toBeInstanceOf(ProjectionInternalError)
    expect(e.kind).toBe('bad-chain')
  })

  const accepted: Array<[string, unknown]> = [
    ['a sortKey and a dir written out as undefined', { head: [], terminal: { kind: 'list', sortKey: undefined, dir: undefined } }],
    ['an unknown property and a name of any kind on a stage', { head: [{ kind: 'keep', fn: () => true, other: 1, name: 5 }], terminal: { kind: 'list' } }],
    ['an unknown property on a terminal', { head: [], terminal: { kind: 'list', other: {}, name: null } }],
  ]

  it.each(accepted)('LC2 OP-H7 %s is accepted', (_what, ch) => {
    const w = world({ units: 2 })
    const sink = recSink()
    const p = w.engine.define(w.root.units, ch as any, sink)
    w.flush()
    expect([p.state, p.held]).toEqual(['live', 2])
    expect(sink.keys()).toEqual(w.ids())
  })

  it('LC2 OP-H7 a group with an empty aggs is accepted', () => {
    const w = world({ units: 2 })
    const p = w.engine.define(w.root.units, { head: [], terminal: { kind: 'group', by: () => 'g', aggs: [] } }, recSink())
    expect([p.path, p.state]).toEqual(['/units', 'unbuilt'])
  })

  it('LC2 IE4 a refused define registers nothing: no source for its path, nothing in the flush; the path is judged first', () => {
    const e = createEngine()
    const bad: any = { head: [], terminal: { kind: 'nope' } }
    expect(thrown(() => e.define('units', bad, recSink()))?.kind).toBe('bad-source')
    expect(thrown(() => e.define('/units', bad, recSink()))?.kind).toBe('bad-chain')
    expect(e.sourceState('/units')).toBeUndefined()
    expect(e.flush()).toEqual({ projections: [], faults: [], stale: [] })
  })
})

describe('defined, built once, kept (LC2 to LC4)', () => {
  it('LC2 define returns an unbuilt projection and computes nothing; the flush builds it', () => {
    const w = world({ units: 3 })
    const fn = jest.fn((u: any) => rowOf(u))
    const d = w.define(chain([shape(fn)], listOf()))
    expect([d.view.state, d.view.held, fn.mock.calls.length, d.sink.calls.length]).toEqual(['unbuilt', 0, 0, 0])
    w.flush()
    expect([d.view.state, d.view.held, fn.mock.calls.length, d.sink.calls.length]).toEqual(['live', 3, 3, 1])
  })

  it('LC2 the functions and the chain kept are those given to define', () => {
    const w = world({ units: 2 })
    const ch = plainList()
    const d = w.define(ch)
    w.flush()
    expect(d.view.chain.head[0].fn).toBe(ch.head[0].fn)
    expect(d.view.held).toBe(2)
  })

  it('LC2 LC5 the context of define is a deep copy, frozen: a later change of the caller\'s object is not seen', () => {
    const w = world({ units: 2 })
    const context = { add: 1, deep: { list: [1] } }
    const seen: any[] = []
    const { view } = w.define(
      chain([shape((u: any, c: any) => { seen.push(c); return { s: u.score + c.add + c.deep.list.length } })], listOf()),
      { context },
    )
    context.add = 100
    context.deep.list.push(2)
    w.flush()
    w.go(r => { r.units.at(0).score = 15 })
    expect(rows(view).map(r => r.s)).toEqual([17, 22])
    expect(seen).toHaveLength(3)
    const held = seen[0]
    expect(held).not.toBe(context)
    expect(seen.every(c => c === held)).toBe(true)
    expect([Object.isFrozen(held), Object.isFrozen(held.deep), Object.isFrozen(held.deep.list)]).toEqual([true, true, true])
    expect(Object.isFrozen(context)).toBe(false)
  })

  it('LC3 a projection defined on a source already present is built in full at its first flush; the others receive nothing', () => {
    const w = world({ units: 3 })
    const first = w.define(plainList())
    w.flush()
    w.go(r => { r.units.at(0).score = 1 })
    const calls = first.sink.calls.length
    const late = w.define(plainList())
    expect(late.view.state).toBe('unbuilt')
    const rep = w.flush()
    expect(reportOf(rep, late.view)).toMatchObject({ path: 'build', derived: 3 })
    expect(reportOf(rep, first.view)).toMatchObject({ path: 'idle', derived: 0 })
    expect(late.sink.calls.map(c => c.kind)).toEqual(['assign'])
    expect(first.sink.calls.length).toBe(calls)
    expectCoherent(w, late)
  })

  it('LC3 LC4 a live projection keeps its rows and its order between flushes: none is built again', () => {
    const w = world({ units: 3 })
    const d = w.define(plainList())
    w.flush()
    const before = rows(d.view)
    w.flush()
    w.flush()
    expect(d.sink.calls).toHaveLength(1)
    expect(rows(d.view)).toHaveLength(3)
    rows(d.view).forEach((r, i) => expect(r).toBe(before[i]))
  })
})

describe('a fault in a build or on the delta path (AT1 to AT3, AT5)', () => {
  const boom = new Error('boom')
  const poisoned = () => chain([shape((u: any) => { if (u.name === 'bad') throw boom; return rowOf(u) })], listOf())

  it.each([[0], [2], [4]])('AT1 AT2 AT3 a throw at item %i of a build: the sink is not called, invalid, one fault to onFault and in the report', at => {
    const w = world({ units: 5 })
    w.step(r => { r.units.at(at).name = 'bad' })
    const d = w.define(poisoned())
    const rep = w.flush()
    expect(d.sink.calls).toEqual([])
    expect([d.view.state, d.view.held]).toEqual(['invalid', 0])
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'fault', patches: 0 })
    expect(rep.faults).toHaveLength(1)
    expect(w.faults).toHaveLength(1)
    expect(w.faults[0]).toMatchObject({ kind: 'threw', stage: 0, internal: false, swap: false, key: w.idOfUnit(at) })
    expect(w.faults[0].error).toBe(boom)
    expect(w.faults[0].projection).toBe(d.view)
    expect(rep.faults[0].error).toBe(boom)
  })

  it('AT1 AT3 a throw on the second dirty key of a delta: no patch at all, not even for the first', () => {
    const w = world({ units: 4 })
    const d = w.define(poisoned())
    w.flush()
    const rep = w.go(r => { r.units.at(0).score = 1; r.units.at(2).name = 'bad' })
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign'])
    expect(d.view.state).toBe('invalid')
    expect(rep.faults[0]).toMatchObject({ kind: 'threw', stage: 0, key: w.idOfUnit(2) })
  })

  it('AT2 a throw of the sort key is a fault at the terminal, with the key', () => {
    const w = world({ units: 3 })
    const d = w.define(chain([shape(rowOf)], listOf((row: any) => { if (row.name === 'u2') throw boom; return row.score })))
    const rep = w.flush()
    expect(rep.faults[0]).toMatchObject({ kind: 'threw', stage: 'terminal', key: w.idOfUnit(2) })
    expect(d.view.state).toBe('invalid')
  })

  it('AT2 FN1 a write into the item value or into the context is a TypeError, a fault of kind threw', () => {
    const w = world({ units: 2 })
    const item = w.define(chain([shape((u: any) => { u.sub.n = 1; return rowOf(u) })], listOf()))
    const context = w.define(chain([shape((u: any, c: any) => { c.n = 2; return rowOf(u) })], listOf()), { context: { n: 1 } })
    const rep = w.flush()
    expect(rep.faults.map(f => [f.kind, f.stage])).toEqual([['threw', 0], ['threw', 0]])
    expect(rep.faults.every(f => f.error instanceof TypeError)).toBe(true)
    expect([item.view.state, context.view.state]).toEqual(['invalid', 'invalid'])
    expect(w.root.units.at(0).sub.n).toBe(0)
  })

  it('AT3 flush does not throw for a fault and goes on with the other projections', () => {
    const w = world({ units: 3 })
    w.step(r => { r.units.at(0).name = 'bad' })
    const failing = w.define(poisoned())
    const fine = w.define(plainList())
    const rep = w.flush()
    expect(rep.faults).toHaveLength(1)
    expect(failing.view.state).toBe('invalid')
    expectCoherent(w, fine)
  })

  it('AT2 a sink that throws on the build is a fault of kind sink; AT5 the next flush builds and assigns', () => {
    const w = world({ units: 3 })
    const d = w.define(plainList())
    d.sink.throwNext = boom
    const rep = w.flush()
    expect(rep.faults).toHaveLength(1)
    expect(rep.faults[0]).toMatchObject({ kind: 'sink', stage: null, key: null, internal: false, swap: false })
    expect(rep.faults[0].error).toBe(boom)
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'fault', patches: 0 })
    expect(d.view.state).toBe('invalid')
    w.flush()
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign', 'assign'])
    expectCoherent(w, d)
  })

  it('AT2 AT3 AT5 a sink that throws on a patch: invalid, the next flush assigns the whole content', () => {
    const w = world({ units: 3 })
    const d = w.define(plainList())
    w.flush()
    d.sink.throwNext = boom
    const rep = w.go(r => { r.units.at(0).score = 1 })
    expect(rep.faults.map(f => f.kind)).toEqual(['sink'])
    expect(rep.faults[0]).toMatchObject({ stage: null, key: null, internal: false, swap: false })
    expect(rep.faults[0].error).toBe(boom)
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'fault', patches: 0 })
    expect(d.view.state).toBe('invalid')
    expect(reportOf(w.flush(), d.view)).toMatchObject({ path: 'build' })
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign', 'patch', 'assign'])
    expectCoherent(w, d)
  })

  it('AT5 a build that faults again stays invalid and is reported again; once mended, what was fed in between is there', () => {
    const w = world({ units: 3 })
    const d = w.define(poisoned())
    w.flush()
    w.go(r => { r.units.at(1).name = 'bad' })
    const again = w.flush()
    expect(again.faults).toHaveLength(1)
    expect(d.view.state).toBe('invalid')
    expect(w.faults).toHaveLength(2)
    w.step(r => { r.units.at(0).score = 123 })
    w.step(r => { r.units.at(1).name = 'u1' })
    const mended = w.flush()
    expect(mended.faults).toEqual([])
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign', 'assign'])
    expect((d.sink.rows()[0] as any).score).toBe(123)
    expectCoherent(w, d)
  })
})
