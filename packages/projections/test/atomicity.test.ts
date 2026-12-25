/**
 * AT1 to AT5 (spec/VIEWS.md section 12): all or nothing, per projection and per flush. Each fault of an item is raised on
 * the first, a middle and the last item derived, on the delta path, in a fold, in a re-rank and in a build; the faults of
 * the terminal and of the sink name no item (rulings T3, U1 to U3).
 */
import {
  chain, contentDiff, countAgg, expectCoherent, groupOf, itemsOf, keep, listOf, oracle, plainList, rowOf, shape, sumOf,
  unitInput, world,
} from './rig'
import type { Chain, Defined, FlushReport, UnitInput, World } from './rig'
import { kindOf, reportOf } from './bare'

const boom = new Error('boom')

interface FaultCase { name: string; chain: Chain; poison: number; kind: string; stage: number | 'terminal'; thrown: boolean }
const faultCases: FaultCase[] = [
  {
    name: 'AT2 an exception in keep', thrown: true, kind: 'threw', stage: 0, poison: -1,
    chain: chain([keep((u: any) => { if (u.score === -1) throw boom; return true }), shape(rowOf)], listOf()),
  },
  {
    name: 'AT2 an exception in shape', thrown: true, kind: 'threw', stage: 1, poison: -1,
    chain: chain([keep(() => true), shape((u: any) => { if (u.score === -1) throw boom; return rowOf(u) })], listOf()),
  },
  {
    name: 'AT2 OP-H3 a shape that returns null', thrown: false, kind: 'bad-row', stage: 0, poison: -1,
    chain: chain([shape((u: any) => (u.score === -1 ? null : rowOf(u)))], listOf()),
  },
  {
    name: 'AT2 an exception in sortKey', thrown: true, kind: 'threw', stage: 'terminal', poison: -1,
    chain: chain([shape(rowOf)], listOf((row: any) => { if (row.score === -1) throw boom; return row.score })),
  },
  {
    name: 'AT2 OP-L3 a sort key that is NaN', thrown: false, kind: 'bad-sort-key', stage: 'terminal', poison: -1,
    chain: chain([shape(rowOf)], listOf((row: any) => (row.score === -1 ? NaN : row.score))),
  },
  {
    name: 'AT2 OP-S2 a sum on a NaN', thrown: false, kind: 'not-finite', stage: 'terminal', poison: -1,
    chain: chain([], sumOf((u: any) => (u.score === -1 ? NaN : u.score))),
  },
]
const positions: Array<[string, number]> = [['first', 0], ['middle', 1], ['last', 2]]

function settle(w: World, ...ds: Defined[]): void {
  w.flush()
  ds.forEach(d => { d.sink.calls.length = 0 })
  w.faults.length = 0
}

/** Everything AT1 to AT4 say about the flush that faulted. */
function expectFaulted(w: World, fc: FaultCase, bad: Defined, rep: FlushReport, key: string): void {
  expect(bad.sink.calls).toEqual([])
  expect(bad.view.state).toBe('invalid')
  expect(bad.view.held).toBe(0)
  expect(kindOf(() => bad.view.content())).toBe('lifecycle')
  expect(rep.faults).toHaveLength(1)
  expect(w.faults).toHaveLength(1)
  const f = rep.faults[0]
  expect(f.projection).toBe(bad.view)
  expect(f).toMatchObject({ internal: false, swap: false, kind: fc.kind, stage: fc.stage, key })
  if (fc.thrown) expect(f.error).toBe(boom)
  expect(w.faults[0]).toBe(f)
  expect(reportOf(rep, bad.view)).toMatchObject({ path: 'fault', patches: 0 })
}

/** AT5: the next flush rebuilds and equals the recomputation and the hand oracle. */
function expectRebuilt(w: World, fc: FaultCase, bad: Defined, context?: unknown): void {
  const rep = w.flush()
  expect(rep.faults).toEqual([])
  expect(reportOf(rep, bad.view)).toMatchObject({ path: 'build' })
  expect(bad.view.state).toBe('live')
  expect(bad.sink.calls.map(c => c.kind)).toEqual(['assign'])
  expect(contentDiff(bad.view.content(), w.engine.recompute(bad.view))).toBeNull()
  expect(contentDiff(bad.view.content(), oracle(itemsOf(w.c, w.root.units), fc.chain, context))).toBeNull()
  expect(bad.sink.errors).toEqual([])
}

describe.each(faultCases)('$name', fc => {
  it.each(positions)('AT1 AT3 AT4 AT5 on the delta path, on the %s dirty item', (_n, pos) => {
    const w = world({ units: 6 })
    const bad = w.define(fc.chain)
    const ok = w.define(plainList())
    settle(w, bad, ok)
    const dirty = [1, 3, 4]
    const p = dirty[pos]
    const rep = w.go(r => { for (const i of dirty) r.units.at(i).score = i === p ? fc.poison : 100 + i * 10 })
    expectFaulted(w, fc, bad, rep, w.idOfUnit(p))
    expect(ok.sink.calls.map(c => c.kind)).toEqual(['patch'])
    expect(ok.sink.lastPatches()).toHaveLength(3)
    expectCoherent(w, ok)
    w.step(r => { r.units.at(p).score = 55 })
    expectRebuilt(w, fc, bad)
  })

  it.each(positions)('AT1 AT3 AT4 AT5 in a fold, on the %s item of the pass', (_n, pos) => {
    // the poison comes from the context alone: no item is dirty, so only a fold can meet it
    const poisoned: Chain = chain(
      [shape((u: any, c: any) => (c.poison === u.name ? { ...u, score: fc.poison } : u)), ...fc.chain.head],
      fc.chain.terminal,
    )
    const stage = typeof fc.stage === 'number' ? fc.stage + 1 : fc.stage
    const w = world({ units: 6 })
    const bad = w.define(poisoned, { context: { poison: null } })
    const ok = w.define(plainList())
    settle(w, bad, ok)
    const p = [0, 3, 5][pos]
    bad.view.setContext({ poison: `u${p}` })
    const rep = w.flush()
    expectFaulted(w, { ...fc, stage }, bad, rep, w.idOfUnit(p))
    expect(reportOf(rep, ok.view)).toMatchObject({ path: 'idle' })
    bad.view.setContext({ poison: 'nobody' })
    expectRebuilt(w, { ...fc, chain: poisoned }, bad, { poison: 'nobody' })
  })

  it.each(positions)('AT3 AT5 in a build, on the %s item; still poisoned, the next flush faults again', (_n, pos) => {
    const p = [0, 3, 5][pos]
    const data: UnitInput[] = Array.from({ length: 6 }, (_, i) => unitInput(i, { score: i === p ? fc.poison : (i + 1) * 10 }))
    const w = world({ units: data })
    const bad = w.define(fc.chain)
    const ok = w.define(plainList())
    const rep = w.flush()
    expectFaulted(w, fc, bad, rep, w.idOfUnit(p))
    expect(ok.sink.calls.map(c => c.kind)).toEqual(['assign'])
    expectCoherent(w, ok)
    const again = w.flush()
    expect(again.faults).toHaveLength(1)
    expect(again.faults[0]).toMatchObject({ kind: fc.kind, key: w.idOfUnit(p) })
    expect(bad.view.state).toBe('invalid')
    expect(bad.sink.calls).toEqual([])
    w.step(r => { r.units.at(p).score = 55 })
    expectRebuilt(w, fc, bad)
  })

  it('AT1 AT3 AT4 AT5 FB2 in a re-rank: a reordered source and a poisoned dirty item', () => {
    const w = world({ units: 6 })
    const bad = w.define(fc.chain)
    const ok = w.define(plainList())
    settle(w, bad, ok)
    w.step(r => { r.units.reverse() })
    expect(w.batches[w.batches.length - 1].patches.map(p => p.op)).toEqual(['reorder'])
    const key = w.idOfUnit(2)
    w.step(r => { r.units.at(2).score = fc.poison })
    const rep = w.flush()
    expectFaulted(w, fc, bad, rep, key)
    expect(reportOf(rep, bad.view)).toMatchObject({ path: 'fault', reranked: false })
    expect(reportOf(rep, ok.view)).toMatchObject({ path: 'delta' })
    expectCoherent(w, ok)
    w.step(r => { r.units.at(2).score = 55 })
    expectRebuilt(w, fc, bad)
  })
})

describe('a fault of the terminal names no item (AT3, rulings U1 to U3)', () => {
  const data = (): UnitInput[] => [1, 2, 3].map(i => unitInput(i, { score: i }))

  const expectTerminal = (w: World, d: Defined, rep: FlushReport, kind: string): void => {
    expect(rep.faults).toHaveLength(1)
    expect(rep.faults[0]).toMatchObject({ kind, stage: 'terminal', key: null, internal: false })
    expect(d.view.state).toBe('invalid')
    expect(d.sink.calls).toEqual([])
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'fault', patches: 0 })
  }

  it('AT3 OP-S2 a total that overflows in a fold', () => {
    const w = world({ units: data() })
    const d = w.define(chain([], sumOf((u: any) => u.score)), { context: { big: false } })
    const s = w.define(chain([shape((u: any, c: any) => ({ v: c.big ? 1.7e308 : u.score }))], sumOf((x: any) => x.v)), { context: { big: false } })
    settle(w, d, s)
    s.view.setContext({ big: true })
    const rep = w.flush()
    expectTerminal(w, s, rep, 'not-finite')
    expect(d.view.state).toBe('live')
  })

  it('AT3 OP-G1 two kinds of group keys in a fold', () => {
    const w = world({ units: data() })
    const d = w.define(chain([shape((u: any, c: any) => ({ g: c.mixed && u.score === 2 ? 1 : '1' }))], groupOf((x: any) => x.g, [countAgg])), { context: { mixed: false } })
    settle(w, d)
    d.view.setContext({ mixed: true })
    expectTerminal(w, d, w.flush(), 'bad-group-key')
  })

  it('AT3 OP-G6 a sortKey of a group that throws in a fold', () => {
    const w = world({ units: data() })
    let armed = false
    const d = w.define(chain([shape((u: any, c: any) => ({ g: `${u.group}${c.n}` }))], groupOf((x: any) => x.g, [countAgg], (k: any) => { if (armed) throw boom; return k })), { context: { n: 0 } })
    settle(w, d)
    armed = true
    d.view.setContext({ n: 1 })
    const rep = w.flush()
    expectTerminal(w, d, rep, 'threw')
    expect(rep.faults[0].error).toBe(boom)
  })
})

describe('AT2 AT3 a sink that throws (kind sink)', () => {
  const sinkBoom = new Error('sink boom')

  const expectSinkFault = (w: World, d: Defined, rep: FlushReport): void => {
    expect(rep.faults).toHaveLength(1)
    expect(rep.faults[0].projection).toBe(d.view)
    expect(rep.faults[0]).toMatchObject({ kind: 'sink', internal: false, stage: null, key: null, swap: false })
    expect(rep.faults[0].error).toBe(sinkBoom)
    expect(w.faults).toHaveLength(1)
    expect(d.view.state).toBe('invalid')
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'fault', patches: 0 })
  }

  const rebuilds = (w: World, d: Defined): void => {
    d.sink.calls.length = 0
    const next = w.flush()
    expect(next.faults).toEqual([])
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign'])
    expectCoherent(w, d)
  }

  it('AT3 AT4 AT5 on the delta path', () => {
    const w = world({ units: 6 })
    const bad = w.define(plainList())
    const ok = w.define(plainList())
    settle(w, bad, ok)
    bad.sink.throwNext = sinkBoom
    const rep = w.go(r => { r.units.at(1).score = 1; r.units.at(2).score = 2 })
    expectSinkFault(w, bad, rep)
    expect(ok.sink.lastPatches()).toHaveLength(2)
    expectCoherent(w, ok)
    rebuilds(w, bad)
  })

  it('AT3 AT5 in a fold', () => {
    const w = world({ units: 4 })
    const bad = w.define(chain([shape((u: any, c: any) => ({ n: u.score + c.k }))], listOf()), { context: { k: 0 } })
    settle(w, bad)
    bad.sink.throwNext = sinkBoom
    bad.view.setContext({ k: 1 })
    expectSinkFault(w, bad, w.flush())
    rebuilds(w, bad)
  })

  it('AT3 AT4 AT5 FB2 in a re-rank', () => {
    const w = world({ units: 6 })
    const bad = w.define(plainList())
    const ok = w.define(plainList())
    settle(w, bad, ok)
    bad.sink.throwNext = sinkBoom
    const rep = w.go(r => { r.units.reverse() })
    expectSinkFault(w, bad, rep)
    expect(reportOf(rep, bad.view)).toMatchObject({ path: 'fault', reranked: false })
    expectCoherent(w, ok)
    rebuilds(w, bad)
  })

  it('AT3 AT5 in a build', () => {
    const w = world({ units: 4 })
    const bad = w.define(plainList())
    bad.sink.throwNext = sinkBoom
    expectSinkFault(w, bad, w.flush())
    rebuilds(w, bad)
  })
})

describe('AT5 a function that keeps throwing', () => {
  it('AT5 costs one full pass per flush, is reported each time, never calls its sink, and does not stop the others', () => {
    const w = world({ units: 5 })
    let passes = 0
    const bad = w.define(chain([shape((u: any) => { if (u.name === 'u4') { passes++; throw boom } return rowOf(u) })], listOf()))
    const ok = w.define(plainList())
    w.flush()
    for (let i = 0; i < 3; i++) {
      const rep = w.go(r => { r.units.at(0).score = 100 + i })
      expect(rep.faults).toHaveLength(1)
      expect(bad.view.state).toBe('invalid')
    }
    expect(passes).toBe(4)
    expect(bad.sink.calls).toEqual([])
    expect(w.faults).toHaveLength(4)
    expectCoherent(w, ok)
  })

  it('AT3 flush does not throw for a fault, and the copy of the source is not touched', () => {
    const w = world({ units: 2 })
    w.define(chain([shape(() => { throw boom })], listOf()))
    expect(() => w.flush()).not.toThrow()
    const before = w.engine.engine.sourceWire('/units')
    expect(() => w.flush()).not.toThrow()
    expect(w.engine.engine.sourceWire('/units')).toEqual(before)
    expect(w.engine.engine.sourceState('/units')).toBe('present')
  })
})
