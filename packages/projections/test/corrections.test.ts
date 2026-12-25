/**
 * The nine corrections of the review of the prototype (spec/VIEWS.md section 17), one named test each, written from the
 * defect and not from the engine. Corrections 5 and 6 are about the bench and are checked by its review, not here.
 */
import {
  chain, contentDiff, cutDeltas, DeltaChecker, expectCoherent, keep, keyOfPath, keysOf, listOf, names, plainList, rowOf, shape,
  Unit, unitInput, world,
} from './rig'
import { abc, bare, feed, on, replace, reportOf } from './bare'

describe('the nine corrections', () => {
  it('correction 1: no fallback threshold; a batch that touches every item stays on the delta path (FB4, OUT3.7)', () => {
    const w = world({ units: 100 })
    const d = w.define(chain([shape(rowOf)], listOf((r: any) => r.score)))
    w.flush()
    expect(w.engine.fullThreshold).toBe(Infinity)
    const rep = w.go(r => { for (let i = 0; i < 100; i++) r.units.at(i).score += 1 })
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'delta', derived: 100 })
    expect(d.sink.calls.filter(c => c.kind === 'assign')).toHaveLength(1)
    expect(d.sink.reorders).toBe(0)
    expectCoherent(w, d)
  })

  it('correction 2: a shape that keeps no field of the item; a fold, then a delta flush: the keys stay the ids (KY1)', () => {
    const w = world({ units: 5 })
    const d = w.define(chain([shape((u: any, c: any) => ({ v: u.score * c.m }))], listOf()), { context: { m: 1 } })
    w.flush()
    d.view.setContext({ m: 2 })
    expect(reportOf(w.flush(), d.view).path).toBe('fold')
    expect(keysOf(d.view.content())).toEqual(w.ids())
    w.go(r => { r.units.at(2).score = 1 })
    expect(keysOf(d.view.content())).toEqual(w.ids())
    expect((d.view.content() as any).entries[2].row).toEqual({ v: 2 })
    expect(d.sink.errors).toEqual([])
    expectCoherent(w, d)
  })

  it('correction 3: shape then keep, a fold with no real change: no delta, no sink call (EQ1, EQ2, FB1)', () => {
    const w = world({ units: 5 })
    const d = w.define(chain([shape(rowOf), keep(() => true)], listOf()), { context: { m: 1 } })
    w.flush()
    d.sink.calls.length = 0
    w.takeTraces()
    d.view.setContext({ m: 2 })
    expect(reportOf(w.flush(), d.view)).toMatchObject({ path: 'fold', derived: 5, patches: 0 })
    expect(d.sink.calls).toEqual([])
    expect(cutDeltas(w, d.view)).toEqual([])
  })

  it('correction 4: a reader wakes only for its own row, the order only when it changes (OUT3)', () => {
    const w = world({ units: 4 })
    const d = w.define(plainList((r: any) => r.score))
    w.flush()
    const step = (fn: (r: any) => void): { replaced: Array<string | null>; orderPatches: number } => {
      const before = d.sink.calls.length
      w.go(fn)
      const patches = d.sink.calls.slice(before).flatMap(c => (c.kind === 'patch' ? [...c.patches] : []))
      return {
        replaced: patches.flatMap(p => (p.op === 'replace' ? [keyOfPath(p.path)] : [])),
        orderPatches: patches.filter(p => p.op === 'move' || p.op === 'reorder').length,
      }
    }
    const id = w.idOfUnit(1)
    expect(step(r => { r.units.at(1).score = 25 })).toEqual({ replaced: [id], orderPatches: 0 })
    expect(step(r => { r.units.at(0).on = !r.units.at(0).on })).toEqual({ replaced: [], orderPatches: 0 })
    // the source order changes and the sort keys are distinct: the sorted order is the same, nothing leaves
    expect(step(r => { r.units.reverse() })).toEqual({ replaced: [], orderPatches: 0 })
    expect(w.batches[w.batches.length - 1].patches.map(p => p.op)).toEqual(['reorder'])
    const moved = step(r => { r.units.at(0).score = 0 })
    expect(moved.orderPatches).toBeLessThanOrEqual(1)
    expect(moved.replaced).toHaveLength(1)
    w.go(r => { r.units.push(w.c.create(Unit, unitInput(9, { score: 15 }) as any)) })
    expect(d.sink.reorders).toBe(0)
    expect(d.sink.errors).toEqual([])
    expectCoherent(w, d)
  })

  it('correction 7: an exception leaves the sink untouched, the projection invalid, and the next flush equals the recomputation (AT1 to AT5)', () => {
    const w = world({ units: 5 })
    const bad = w.define(chain([shape((u: any) => { if (u.score === 1) throw new Error('boom'); return rowOf(u) })], listOf((r: any) => r.score)))
    const ok = w.define(plainList())
    w.flush()
    bad.sink.calls.length = 0
    const rep = w.go(r => { r.units.at(0).score = 99; r.units.at(2).score = 1; r.units.at(4).score = 98 })
    expect(bad.sink.calls).toEqual([])
    expect(bad.view.state).toBe('invalid')
    expect(rep.faults).toHaveLength(1)
    expect(rep.faults[0].key).toBe(w.idOfUnit(2))
    expectCoherent(w, ok)
    w.go(r => { r.units.at(2).score = 3 })
    expect(bad.view.state).toBe('live')
    expect(contentDiff(bad.view.content(), w.engine.recompute(bad.view))).toBeNull()
    expect(bad.sink.errors).toEqual([])
  })

  it('correction 8: an unknown key gives no old: undefined and no phantom row; deltas hold null, never undefined (IE1, DL2)', () => {
    const traces: any[] = []
    const { e } = bare({ trace: t => { traces.push(t) } })
    const d = on(e, '/units', plainList())
    e.load('/units', abc())
    e.flush()
    d.sink.calls.length = 0
    feed(e, replace('/units/ghost/score', 3))
    const rep = e.flush()
    expect(rep.faults[0]).toMatchObject({ internal: true, kind: 'unknown-key' })
    const chk = new DeltaChecker()
    traces.forEach(t => chk.check(t, () => 'v'))
    expect(chk.errors).toEqual([])
    expect(d.sink.calls).toEqual([])
    e.load('/units', abc())
    e.flush()
    expect(keysOf(d.view.content())).toEqual(['a', 'b', 'c'])
  })

  it('correction 9a: the build of another projection does not push the rows of a live one again (LC3)', () => {
    const w = world({ units: 4 })
    const a = w.define(plainList())
    w.flush()
    a.sink.calls.length = 0
    w.define(plainList())
    w.flush()
    w.flush()
    expect(a.sink.calls).toEqual([])
  })

  it('correction 9b: the context flag belongs to the projection; another\'s build never lowers it (LC5)', () => {
    const w = world({ units: 4 })
    const a = w.define(chain([shape((u: any, c: any) => ({ n: u.score + c.add }))], listOf()), { context: { add: 0 } })
    w.flush()
    a.view.setContext({ add: 1 })
    const b = w.define(plainList(), { source: r => r.others })
    const c = w.define(plainList())
    const rep = w.flush()
    expect(reportOf(rep, a.view).path).toBe('fold')
    expect(reportOf(rep, b.view).path).toBe('build')
    expect(reportOf(rep, c.view).path).toBe('build')
    expect((a.view.content() as any).entries[0].row.n).toBe(11)
  })

  it('correction 9c: a node added after the first build is in the projection, and in one built after it (LC2, FL3)', () => {
    const w = world({ units: 3 })
    const a = w.define(plainList())
    w.flush()
    w.go(r => { r.units.push(w.c.create(Unit, unitInput(9) as any)) })
    const b = w.define(plainList())
    w.flush()
    expect(names(a.view.content())).toEqual(['u0', 'u1', 'u2', 'u9'])
    expect(names(b.view.content())).toEqual(['u0', 'u1', 'u2', 'u9'])
    expectCoherent(w, a)
    expectCoherent(w, b)
  })
})
