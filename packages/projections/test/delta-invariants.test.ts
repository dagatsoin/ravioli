/**
 * The delta and its invariants at the cut (spec/VIEWS.md section 4, DL1 to DL3, IN1 to IN4), read through `trace`, and
 * the flush as far as lot L2b1 owes it (FL1, FL3 rows build, delta and idle, FL4, FL5, FB3, FB4).
 */
import {
  chain, cutDeltas, DeltaChecker, expectCoherent, keep, listOf, plainList, rowOf, shape, Unit, unitInput, world,
} from './rig'
import type { FlushReport, Projection } from './rig'

const rows = (v: Projection): any[] => (v.content() as any).entries.map((e: any) => e.row)
const reportOf = (rep: FlushReport, v: Projection): any => rep.projections.find(p => p.projection === v)

describe('delta forms (DL1)', () => {
  it('DL1 arrival: old is null, cur is the row', () => {
    const w = world({ units: 3 })
    const { view } = w.define(plainList())
    w.flush()
    w.takeTraces()
    w.go(r => { r.units.push(w.c.create(Unit, unitInput(9))) })
    const d = cutDeltas(w, view)
    expect(d).toHaveLength(1)
    expect(d[0].key).toBe(w.idOfUnit(3))
    expect(d[0].old).toBeNull()
    expect(d[0].cur).toEqual({ name: 'u9', score: 100, group: 'g0' })
  })

  it('DL1 leaver: cur is null, old is the very row held', () => {
    const w = world({ units: 3 })
    const { view } = w.define(plainList())
    w.flush()
    const held = rows(view)
    w.takeTraces()
    const id = w.idOfUnit(1)
    w.go(r => { r.units.splice(1, 1) })
    const d = cutDeltas(w, view)
    expect(d).toHaveLength(1)
    expect(d[0].key).toBe(id)
    expect(d[0].cur).toBeNull()
    expect(d[0].old).toBe(held[1])
  })

  it('DL1 replacement: both set, one delta', () => {
    const w = world({ units: 3 })
    const { view } = w.define(plainList())
    w.flush()
    w.takeTraces()
    w.go(r => { r.units.at(0).score = 777 })
    const d = cutDeltas(w, view)
    expect(d).toHaveLength(1)
    expect(d[0].old).toEqual({ name: 'u0', score: 10, group: 'g0' })
    expect(d[0].cur).toEqual({ name: 'u0', score: 777, group: 'g0' })
  })

  it('DL1 a key that stops passing keep is a leaver, one that starts passing is an arrival', () => {
    const w = world({ units: 4 })
    const { view } = w.define(chain([keep((u: any) => u.on), shape(rowOf)], listOf()))
    w.flush()
    w.takeTraces()
    w.go(r => { r.units.at(0).on = false; r.units.at(1).on = true })
    const d = cutDeltas(w, view)
    expect(d).toHaveLength(2)
    expect(d.find(x => x.key === w.idOfUnit(0))!.cur).toBeNull()
    expect(d.find(x => x.key === w.idOfUnit(1))!.old).toBeNull()
  })
})

describe('null, never undefined (DL2, DL3)', () => {
  it('DL2 DL3 every delta has old and cur as a row or null, never both null, the three properties in order', () => {
    const w = world({ units: 5 })
    const { view } = w.define(chain([keep((u: any) => u.score !== 30), shape(rowOf)], listOf()))
    const chk = new DeltaChecker()
    w.flush()
    w.takeTraces()
    chk.forget('v') // the rows of the build are not known to the checker
    w.go(r => { r.units.at(0).score = 5; r.units.at(2).score = 31; r.units.at(3).score = 30; r.units.pop() })
    const traces = w.takeTraces()
    traces.forEach(t => chk.check(t, () => 'v'))
    expect(traces.flatMap(t => [...t.deltas])).toHaveLength(4)
    expect(chk.errors).toEqual([])
    expect(view.state).toBe('live')
  })

  it.each([[0], [''], [false]])('DL2 a row that is %p is a row: held, replaced, and told apart from no row', value => {
    const w = world({ units: 2 })
    const wanted: { cur: unknown } = { cur: value }
    const { view } = w.define(chain([shape((u: any) => (u.name === 'u0' ? wanted.cur : { name: u.name }))], listOf()))
    w.flush()
    expect(rows(view)).toEqual([value, { name: 'u1' }])
    w.takeTraces()
    w.go(r => { r.units.at(0).score = 1 }) // a dirty item whose row is the same falsy value: nothing
    expect(cutDeltas(w, view)).toEqual([])
    wanted.cur = value === 0 ? 1 : value === '' ? 'x' : true
    w.go(r => { r.units.at(0).score = 2 })
    const d = cutDeltas(w, view)
    expect(d).toHaveLength(1)
    expect(d[0].old).toBe(value)
    expect(d[0].cur).toBe(wanted.cur)
  })

  it('DL2 a leaver whose row was falsy reports old as that row', () => {
    const w = world({ units: 2 })
    const { view } = w.define(chain([shape((u: any) => (u.name === 'u0' ? 0 : { name: u.name }))], listOf()))
    w.flush()
    w.takeTraces()
    w.go(r => { r.units.shift() })
    const d = cutDeltas(w, view)
    expect(d).toHaveLength(1)
    expect(d[0].old).toBe(0)
    expect(d[0].cur).toBeNull()
  })
})

describe('one delta per key (IN1), the old object (IN2), a row never rewritten (IN3)', () => {
  it('IN1 a key written three times in one step leaves one delta, from the first old to the last cur', () => {
    const w = world({ units: 2 })
    const { view } = w.define(plainList())
    w.flush()
    const before = rows(view)[0]
    w.takeTraces()
    w.go(r => { const u = r.units.at(0); u.score = 1; u.score = 2; u.score = 3 })
    const d = cutDeltas(w, view)
    expect(d).toHaveLength(1)
    expect(d[0].old).toBe(before)
    expect((d[0].cur as any).score).toBe(3)
  })

  it('IN1 FL5 a key written by three steps before one flush is derived once and leaves one delta', () => {
    const w = world({ units: 2 })
    const { view } = w.define(plainList())
    w.flush()
    w.takeTraces()
    w.step(r => { r.units.at(0).score = 1 })
    w.step(r => { r.units.at(0).score = 2 })
    w.step(r => { r.units.at(0).name = 'zz' })
    const rep = w.flush()
    const d = cutDeltas(w, view)
    expect(d).toHaveLength(1)
    expect(d[0].cur).toEqual({ name: 'zz', score: 2, group: 'g0' })
    expect(reportOf(rep, view)).toMatchObject({ path: 'delta', derived: 1, patches: 1 })
  })

  it('IN2 FB3 the old of the first delta after a build is the very row the assign handed out', () => {
    const w = world({ units: 3 })
    const d = w.define(plainList())
    w.flush()
    const handed = (d.sink.calls[0] as any)?.state.$list.map((e: any) => e.value)
    w.go(r => { r.units.at(1).score = 5 })
    const delta = cutDeltas(w, d.view)
    expect(delta).toHaveLength(1)
    expect(delta[0].old).toBe(handed[1])
  })

  it('FB3 IN2 a build is not traced: not the first one, not the one that follows a fault', () => {
    const w = world({ units: 3 })
    const d = w.define(chain([shape((u: any) => { if (u.name === 'bad') throw new Error('boom'); return rowOf(u) })], listOf()))
    w.flush()
    expect(d.view.state).toBe('live')
    expect(w.takeTraces()).toEqual([])
    w.go(r => { r.units.at(1).name = 'bad' })
    expect(d.view.state).toBe('invalid')
    expect(w.takeTraces()).toEqual([])
    w.go(r => { r.units.at(1).name = 'u1'; r.units.at(0).score = 1 })
    expect(d.view.state).toBe('live')
    expect(w.takeTraces()).toEqual([])
    w.go(r => { r.units.at(0).score = 2 })
    expect(cutDeltas(w, d.view)).toHaveLength(1)
  })

  it('IN2 old is the very object emitted as cur at the last flush that emitted one', () => {
    const w = world({ units: 2 })
    const { view } = w.define(plainList())
    w.flush()
    w.takeTraces()
    w.go(r => { r.units.at(1).score = 5 })
    const first = cutDeltas(w, view)[0].cur
    w.go(r => { r.units.at(1).score = 6 })
    const second = cutDeltas(w, view)[0]
    expect(second.old).toBe(first)
    // and across a flush that emitted nothing for the key
    w.go(r => { r.units.at(0).score = 99 })
    w.takeTraces()
    w.go(r => { r.units.at(1).score = 7 })
    expect(cutDeltas(w, view)[0].old).toBe(second.cur)
  })

  it('IN2 OP-H5 the held row is replaced once its delta left: a write back to the first value is a delta too', () => {
    const w = world({ units: 2 })
    const d = w.define(plainList())
    w.flush()
    w.takeTraces()
    w.go(r => { r.units.at(0).score = 55 })
    const changed = cutDeltas(w, d.view)[0].cur
    w.go(r => { r.units.at(0).score = 10 })
    const back = cutDeltas(w, d.view)
    expect(back).toHaveLength(1)
    expect(back[0].old).toBe(changed)
    expect((back[0].cur as any).score).toBe(10)
    expect((d.sink.rows()[0] as any).score).toBe(10)
    expect(rows(d.view)[0]).toBe(back[0].cur)
    expectCoherent(w, d)
  })

  it('IN2 OP-H5 a leaver after a replacement reports the replacing row, and a key that comes back arrives', () => {
    const w = world({ units: 2 })
    const { view } = w.define(chain([keep((u: any) => u.on), shape(rowOf)], listOf()))
    w.flush()
    w.takeTraces()
    w.go(r => { r.units.at(0).score = 55 })
    const changed = cutDeltas(w, view)[0].cur
    w.go(r => { r.units.at(0).on = false })
    expect(cutDeltas(w, view)[0].old).toBe(changed)
    w.go(r => { r.units.at(0).on = true })
    expect(cutDeltas(w, view)[0].old).toBeNull()
  })

  it('IN3 OP-H5 EQ2 a new row equal by content emits nothing and the held object stays', () => {
    const w = world({ units: 2 })
    const { view, sink } = w.define(plainList())
    w.flush()
    const held = rows(view)[0]
    const calls = sink.calls.length
    w.takeTraces()
    w.go(r => { r.units.at(0).score = 50; r.units.at(0).score = 10 }) // back to the same content
    w.go(r => { r.units.at(0).on = !r.units.at(0).on }) // a leaf the row does not read
    expect(reportOf(w.go(r => { r.units.at(0).sub.n = 42 }), view)).toMatchObject({ path: 'delta', derived: 1, patches: 0 })
    expect(cutDeltas(w, view)).toEqual([])
    expect(sink.calls.length).toBe(calls)
    expect(rows(view)[0]).toBe(held)
  })

  it('FL5 a step undone by a later step before the flush leaves no delta and no sink call', () => {
    const w = world({ units: 2 })
    const { view, sink } = w.define(plainList())
    w.flush()
    w.takeTraces()
    w.step(r => { r.units.at(1).score = 999 })
    w.step(r => { r.units.at(1).score = 20 })
    const rep = w.flush()
    expect(reportOf(rep, view)).toMatchObject({ path: 'delta', derived: 1, patches: 0 })
    expect(cutDeltas(w, view)).toEqual([])
    expect(sink.calls).toHaveLength(1)
  })

  it('IN3 the engine never writes into a row it emitted', () => {
    const w = world({ units: 2 })
    const { view } = w.define(plainList())
    w.flush()
    const row = rows(view)[0]
    const snap = JSON.stringify(row)
    w.go(r => { r.units.at(0).score = 3 })
    w.go(r => { r.units.at(0).score = 4 })
    expect(JSON.stringify(row)).toBe(snap)
    expect(rows(view)[0]).not.toBe(row)
  })

  it('IN1 the trace of the cut is called once per projection and flush, only with deltas, before the sink', () => {
    const order: string[] = []
    const w = world({ units: 2, engine: { trace: t => { order.push(`trace:${t.at}`) } } })
    const d = w.define(plainList())
    w.flush()
    const patch = d.sink.patch
    d.sink.patch = (p, date) => { order.push('sink'); patch(p, date) }
    expect(order).toEqual([]) // T1: a build is not traced
    w.go(r => { r.units.at(0).score = 1; r.units.at(1).score = 2 })
    w.go(r => { r.units.at(0).on = !r.units.at(0).on })
    expect(order).toEqual(['trace:cut', 'sink'])
  })
})

describe('no function runs on an old row (IN4)', () => {
  it('IN4 OP-H6 each function is called once per dirty key, on the current item, never on an earlier value', () => {
    const w = world({ units: 4 })
    const seen: string[] = []
    const { view } = w.define(chain([
      keep((u: any) => { seen.push(`keep:${u.name}:${u.score}`); return true }),
      shape((u: any) => { seen.push(`shape:${u.name}:${u.score}`); return rowOf(u) }),
    ], listOf((row: any) => { seen.push(`sort:${row.name}:${row.score}`); return row.score })))
    w.flush()
    seen.length = 0
    w.go(r => { const u = r.units.at(2); u.score = 1; u.score = 2; u.score = 3 })
    expect(view.state).toBe('live')
    expect(seen).toEqual(['keep:u2:3', 'shape:u2:3', 'sort:u2:3'])
  })

  it('IN4 an impure function is called once for a dirty key: no second call for the old side', () => {
    const w = world({ units: 2 })
    let calls = 0
    const { view } = w.define(chain([shape((u: any) => ({ name: u.name, n: ++calls }))], listOf()))
    w.flush()
    expect(calls).toBe(2)
    w.go(r => { r.units.at(0).score = 999 })
    expect(calls).toBe(3)
    expect(view.state).toBe('live')
  })
})

describe('the flush: build, delta, idle (FL1, FL3, FL4, FB3, FB4)', () => {
  it('FL1 define, load and feed compute nothing: the functions run at the flush only', () => {
    const w = world({ units: 3 })
    let calls = 0
    const { view, sink } = w.define(chain([shape((u: any) => { calls++; return rowOf(u) })], listOf()))
    expect([calls, sink.calls.length, view.state]).toEqual([0, 0, 'unbuilt'])
    w.flush()
    expect(calls).toBe(3)
    w.step(r => { r.units.at(0).score = 1 })
    expect([calls, sink.calls.length]).toEqual([3, 1])
    w.flush()
    expect([calls, sink.calls.length]).toEqual([4, 2])
  })

  it('FL3 FB3 the build row: one pass in source order, one assign, reported with derived N and no patch', () => {
    const w = world({ units: 3 })
    const seen: string[] = []
    const d = w.define(chain([shape((u: any) => { seen.push(u.name); return rowOf(u) })], listOf()))
    const rep = w.flush()
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'build', derived: 3, patches: 0, reranked: false })
    expect(rep.faults).toEqual([])
    expect(seen).toEqual(['u0', 'u1', 'u2'])
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign'])
  })

  it('FL3 the delta row and the idle row: reported; an idle flush runs no function and calls no sink', () => {
    const w = world({ units: 3 })
    let calls = 0
    const d = w.define(chain([shape((u: any) => { calls++; return rowOf(u) })], listOf()))
    w.flush()
    w.step(r => { r.units.at(2).score = 1 })
    expect(reportOf(w.flush(), d.view)).toMatchObject({ path: 'delta', derived: 1, patches: 1 })
    calls = 0
    expect(reportOf(w.flush(), d.view)).toMatchObject({ path: 'idle', derived: 0, patches: 0 })
    expect(calls).toBe(0)
    expect(d.sink.calls).toHaveLength(2)
  })

  it('FL4 the dirty set is the source\'s: each projection derives the dirty key for itself, then the set is emptied', () => {
    const w = world({ units: 3 })
    const a = w.define(plainList())
    const b = w.define(chain([shape((u: any) => ({ s: u.score }))], listOf()))
    w.flush()
    w.step(r => { r.units.at(0).score = 5 })
    const rep = w.flush()
    expect(reportOf(rep, a.view)).toMatchObject({ path: 'delta', derived: 1, patches: 1 })
    expect(reportOf(rep, b.view)).toMatchObject({ path: 'delta', derived: 1, patches: 1 })
    const next = w.flush()
    expect(reportOf(next, a.view).path).toBe('idle')
    expect(reportOf(next, b.view).path).toBe('idle')
    expectCoherent(w, a)
    expectCoherent(w, b)
  })

  it('FL4 a source that was reordered takes the delta row once, and the flag is emptied', () => {
    const w = world({ units: 40 })
    const d = w.define(plainList())
    w.flush()
    w.step(r => { r.units.reverse() })
    expect(w.batches[w.batches.length - 1].patches.map(p => p.op)).toContain('reorder')
    expect(reportOf(w.flush(), d.view).path).toBe('delta')
    expect(reportOf(w.flush(), d.view).path).toBe('idle')
  })

  it('FB4 there is no threshold: a batch that touches every item stays on the delta path', () => {
    const w = world({ units: 30 })
    const d = w.define(plainList())
    w.flush()
    expect(w.engine.fullThreshold).toBe(Infinity)
    expect(w.engine.engine.fullThreshold).toBe(Infinity)
    w.step(r => { for (let i = 0; i < 30; i++) r.units.at(i).score = 1000 + i })
    expect(reportOf(w.flush(), d.view)).toMatchObject({ path: 'delta', derived: 30, patches: 30 })
    expectCoherent(w, d)
  })
})
