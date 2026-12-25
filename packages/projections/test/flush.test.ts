/**
 * FL1 to FL6 (spec/VIEWS.md section 10), the date of a flush (DS3), no reentrancy (ruling W3).
 */
import {
  chain, countOf, expectCoherent, listOf, names, plainList, recSink, rowOf, shape, thrown, Unit, unitInput, world,
} from './rig'
import type { Chain, Projection } from './rig'
import { ProjectionInternalError } from '../src/core'
import type { Engine, Sink } from '../src/core'
import { abc, add, bare, expectBare, feed, listWire, move, on, remove, reorder, replace, reportOf, unit } from './bare'
import type { BareDefined } from './bare'

describe('FL1: when', () => {
  it('FL1 define computes nothing; feed computes nothing; flush computes, once, and returns the report', () => {
    const w = world({ units: 3 })
    const fn = jest.fn((u: any) => rowOf(u))
    const d = w.define(chain([shape(fn)], listOf()))
    w.step(r => { r.units.at(0).score = 1 })
    expect(fn).not.toHaveBeenCalled()
    const rep = w.flush()
    expect(fn).toHaveBeenCalledTimes(3)
    expect(rep.projections).toHaveLength(1)
    expect(rep.projections[0].projection).toBe(d.view)
  })

  it('FL1 FL3 with nothing defined the flush answers an empty report', () => {
    const w = world({ units: 1 })
    expect(w.flush()).toEqual({ projections: [], faults: [], stale: [] })
  })

  it('FL1 FL5 many steps, no call until the owner flushes, then one', () => {
    const w = world({ units: 3 })
    const d = w.define(plainList())
    w.flush()
    d.sink.calls.length = 0
    for (let i = 0; i < 5; i++) w.step(r => { r.units.at(i % 3).score = 100 + i })
    expect(d.sink.calls).toEqual([])
    w.flush()
    expect(d.sink.calls).toHaveLength(1)
  })
})

describe('FL2 FL3 FL4: the order, what a projection does, and the dirty set of the source', () => {
  it('FL2 the report is in the order the sources were first read, and within a source the order of definition', () => {
    const w = world({ units: 2 })
    const v1 = w.define(plainList())
    const v2 = w.define(plainList(), { source: r => r.others })
    const v3 = w.define(chain([], countOf))
    expect(w.flush().projections.map(p => p.projection)).toEqual([v1.view, v3.view, v2.view])
  })

  it('FL3 idle: nothing runs, the sink is not called', () => {
    const w = world({ units: 3 })
    const fn = jest.fn((u: any) => rowOf(u))
    const d = w.define(chain([shape(fn)], listOf()))
    w.flush()
    fn.mockClear()
    d.sink.calls.length = 0
    expect(reportOf(w.flush(), d.view)).toMatchObject({ path: 'idle', derived: 0, patches: 0, reranked: false })
    expect(fn).not.toHaveBeenCalled()
    expect(d.sink.calls).toEqual([])
  })

  it('FL3 wait: an unbuilt projection of an unloaded source waits, its sink not called, then builds at the load', () => {
    const { e } = bare()
    const d = on(e, '/units', plainList())
    const rep = e.flush()
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'wait', derived: 0, patches: 0 })
    expect(rep.stale).toEqual(['/units'])
    expect(d.view.state).toBe('unbuilt')
    expect(d.sink.calls).toEqual([])
    e.load('/units', abc())
    expect(reportOf(e.flush(), d.view).path).toBe('build')
  })

  it('FL3 wait: a live projection whose source lost its copy is invalid and waits, the sink holding what it held', () => {
    const { e } = bare()
    const d = on(e, '/units', plainList())
    e.load('/units', abc())
    e.flush()
    e.reset()
    const held = d.sink.keys()
    d.sink.calls.length = 0
    const rep = e.flush()
    expect(reportOf(rep, d.view).path).toBe('wait')
    expect(d.view.state).toBe('invalid')
    expect(d.sink.calls).toEqual([])
    expect(d.sink.keys()).toEqual(held)
  })

  it('FL3 LC1 lost: a source that becomes absent gives lost once, the sink not called, then no line at all', () => {
    const { e } = bare()
    const d = on(e, '/units', plainList())
    e.load('/units', abc())
    e.flush()
    d.sink.calls.length = 0
    feed(e, remove('/units'))
    const rep = e.flush()
    expect(rep.projections).toEqual([expect.objectContaining({ projection: d.view, path: 'lost', patches: 0 })])
    expect(d.view.state).toBe('lost')
    expect(d.sink.calls).toEqual([])
    expect(e.flush().projections).toEqual([])
  })

  it.each([
    ['unbuilt', (_e: Engine) => undefined],
    ['invalid', (e: Engine) => { e.load('/units', abc()); e.flush(); e.load('/units', abc()) }],
  ])('FL3 an %s projection of an absent source is lost', (_n, arrange) => {
    const { e } = bare()
    const d = on(e, '/units', plainList())
    arrange(e)
    e.load('/units', null)
    expect(reportOf(e.flush(), d.view).path).toBe('lost')
    expect(d.view.state).toBe('lost')
  })

  it('FL3 LC1 a lost projection whose source is present again is built, by assign', () => {
    const { e } = bare()
    const d = on(e, '/units', plainList())
    e.load('/units', abc())
    e.flush()
    feed(e, remove('/units'))
    e.flush()
    d.sink.calls.length = 0
    feed(e, add('/units', listWire(unit('z'))))
    expect(reportOf(e.flush(), d.view).path).toBe('build')
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign'])
    expect(d.sink.keys()).toEqual(['z'])
    expectBare(e, d)
  })

  it('FL3 LC7 a disposed projection is not in the report', () => {
    const w = world({ units: 2 })
    const a = w.define(plainList())
    const b = w.define(plainList())
    w.flush()
    a.view.dispose()
    expect(w.flush().projections.map(p => p.projection)).toEqual([b.view])
  })

  it('FL3 the flag of the context gives the line fold, the dirty slots the line delta, the fold covering both', () => {
    const w = world({ units: 3 })
    const d = w.define(chain([shape((u: any, c: any) => ({ n: u.score + c.k }))], listOf()), { context: { k: 0 } })
    w.flush()
    w.step(r => { r.units.at(0).score = 1 })
    d.view.setContext({ k: 1 })
    expect(reportOf(w.flush(), d.view)).toMatchObject({ path: 'fold', derived: 3 })
    expect(reportOf(w.go(r => { r.units.at(0).score = 2 }), d.view)).toMatchObject({ path: 'delta', derived: 1 })
    expect(reportOf(w.flush(), d.view).path).toBe('idle')
  })

  it('FL4 the dirty set is emptied once every projection of the source ran, one that faulted included', () => {
    const w = world({ units: 3 })
    const bad = w.define(chain([shape((u: any) => { if (u.score === -1) throw new Error('x'); return rowOf(u) })], listOf()))
    const ok = w.define(plainList())
    w.flush()
    ok.sink.calls.length = 0
    const rep = w.go(r => { r.units.at(1).score = -1 })
    expect(rep.projections.map(p => p.path)).toEqual(['fault', 'delta'])
    expect(ok.sink.calls).toHaveLength(1)
    const next = w.flush()
    expect(next.projections.map(p => p.path)).toEqual(['fault', 'idle'])
    w.go(r => { r.units.at(1).score = 5 })
    expect(bad.view.state).toBe('live')
  })

  it('FL4 FB2 the flag reordered is emptied too: the flush after a reorder is idle', () => {
    const w = world({ units: 6 })
    const a = w.define(plainList())
    const b = w.define(chain([], countOf))
    w.flush()
    w.go(r => { r.units.reverse() })
    expect(w.flush().projections.map(p => p.path)).toEqual(['idle', 'idle'])
    expect([a.view.state, b.view.state]).toEqual(['live', 'live'])
  })

  it('FL3 LC3 a projection defined after the first flush is built at its own first flush; the others are untouched', () => {
    const w = world({ units: 3 })
    const a = w.define(plainList())
    w.flush()
    a.sink.calls.length = 0
    const b = w.define(plainList())
    expect(w.flush().projections.map(p => p.path)).toEqual(['idle', 'build'])
    expect(a.sink.calls).toEqual([])
    expect(b.sink.calls.map(c => c.kind)).toEqual(['assign'])
  })
})

describe('DS3: the date of a flush', () => {
  it('DS3 flush(date) is handed to every sink call, unread: an assign and a patch of the delta path', () => {
    const { e } = bare()
    const d = on(e, '/units', plainList())
    const c = on(e, '/units', chain([], countOf))
    e.load('/units', abc())
    const first = { epoch: 0, step: 1 }
    e.flush(first)
    feed(e, add('/units/z', unit('z')))
    e.flush('second')
    for (const x of [d, c]) {
      expect(x.sink.calls.map(k => k.kind)).toEqual(['assign', 'patch'])
      expect(x.sink.calls[0].date).toBe(first)
      expect(x.sink.calls[1].date).toBe('second')
    }
  })

  it('DS3 the date reaches a fold, a re-rank and a rebuild; none given is undefined', () => {
    const { e } = bare()
    const d = on(e, '/units', chain([shape((u: any, c: any) => ({ n: u.score + c.k }))], listOf()), { k: 0 })
    e.load('/units', abc())
    e.flush()
    d.view.setContext({ k: 1 })
    e.flush('fold')
    feed(e, reorder('/units', ['c', 'b', 'a']))
    e.flush('rerank')
    e.load('/units', abc())
    e.flush('again')
    expect(d.sink.calls.map(k => [k.kind, k.date])).toEqual([['assign', undefined], ['patch', 'fold'], ['patch', 'rerank'], ['assign', 'again']])
  })
})

/** The calls of FL6 and `verify` (ruling W3). */
type Misuse = [string, (e: Engine, view: Projection) => unknown]
const misuses: Misuse[] = [
  ['feed', e => e.feed({ patches: [remove('/units/a')] })],
  ['load', e => e.load('/units', listWire(unit('q')))],
  ['define', e => e.define('/nobody', plainList(), recSink())],
  ['reset', e => e.reset()],
  ['flush', e => e.flush()],
  ['setContext', (_e, view) => view.setContext({ k: 9 })],
  ['rechain', (_e, view) => view.rechain(chain([], countOf))],
  ['dispose', (_e, view) => view.dispose()],
  ['verify', (e, view) => e.verify(view)],
]

const expectReentrant = (caught: unknown): void => {
  expect(caught).toBeInstanceOf(ProjectionInternalError)
  expect((caught as ProjectionInternalError).kind).toBe('reentrant')
}

/** Nothing changed: the source, the projection, what is registered, and the next flush is idle. */
function expectUnchanged(e: Engine, d: BareDefined, keys: string[]): void {
  expect(e.sourceState('/units')).toBe('present')
  expect(e.sourceState('/nobody')).toBeUndefined()
  expect(e.sourceWire('/units')).toEqual(abc())
  expect(d.view.state).toBe('live')
  expect(d.sink.keys()).toEqual(keys)
  expect(reportOf(e.flush(), d.view).path).toBe('idle')
}

describe('FL6 W3: no reentrancy', () => {
  it.each(misuses)('FL6 W3 %s called from a stage throws reentrant to its caller and changes nothing', (_n, call) => {
    const { e, faults } = bare()
    let caught: unknown
    let armed = true
    let view: Projection
    const d = on(e, '/units', chain([shape((u: any) => {
      if (armed) { armed = false; caught = thrown(() => call(e, view)) }
      return rowOf(u)
    })], listOf()), { k: 0 })
    view = d.view
    e.load('/units', abc())
    const rep = e.flush()
    expectReentrant(caught)
    expect(rep.faults).toEqual([])
    expect(faults).toEqual([])
    expectUnchanged(e, d, ['a', 'b', 'c'])
  })

  it.each(misuses)('FL6 W3 %s called from a sink throws reentrant to its caller and changes nothing', (_n, call) => {
    const { e, faults } = bare()
    let caught: unknown
    let view: Projection
    const inner = recSink()
    const sink: Sink = {
      assign: (s, date) => { caught = thrown(() => call(e, view)); inner.assign(s, date) },
      patch: (p, date) => inner.patch(p, date),
    }
    view = e.define('/units', plainList(), sink, { k: 0 })
    e.load('/units', abc())
    const rep = e.flush()
    expectReentrant(caught)
    expect(rep.faults).toEqual([])
    expect(faults).toEqual([])
    expectUnchanged(e, { view, sink: inner }, ['a', 'b', 'c'])
  })

  it.each(misuses)('FL6 W3 %s called from trace throws reentrant to its caller and changes nothing', (_n, call) => {
    let caught: unknown
    let view: Projection
    let e: Engine
    const b = bare({ trace: () => { caught = thrown(() => call(e, view)) } })
    e = b.e
    const d = on(e, '/units', plainList(), { k: 0 })
    view = d.view
    e.load('/units', abc())
    e.flush()
    feed(e, replace('/units/a/score', 11))
    e.flush()
    expectReentrant(caught)
    expect(b.faults).toEqual([])
    expect(e.sourceState('/nobody')).toBeUndefined()
    expect(d.view.state).toBe('live')
    expect((d.view.content() as any).entries.map((x: any) => x.row.score)).toEqual([11, 20, 30])
    expect(reportOf(e.flush(), d.view).path).toBe('idle')
  })

  it.each(misuses)('FL6 W3 %s called from onFault throws reentrant to its caller and changes nothing', (_n, call) => {
    let caught: unknown
    let view: Projection
    let e: Engine
    const b = bare({ onFault: () => { caught = thrown(() => call(e, view)) } })
    e = b.e
    const d = on(e, '/units', plainList(), { k: 0 })
    view = d.view
    const bad = on(e, '/units', chain([shape(() => { throw new Error('x') })], listOf()))
    e.load('/units', abc())
    e.flush()
    expectReentrant(caught)
    expect(b.faults).toHaveLength(1)
    expect(bad.view.state).toBe('invalid')
    expect(e.sourceState('/nobody')).toBeUndefined()
    expect(e.sourceWire('/units')).toEqual(abc())
    expect(d.view.state).toBe('live')
  })

  it('FL6 W3 the refused call that a stage lets out is a fault threw of that projection, and the engine works after', () => {
    const { e } = bare()
    let again = true
    const d = on(e, '/units', chain([shape((u: any) => { if (again) e.flush(); return rowOf(u) })], listOf()))
    e.load('/units', abc())
    const rep = e.flush()
    expect(rep.faults).toHaveLength(1)
    expect(rep.faults[0]).toMatchObject({ kind: 'threw', stage: 0 })
    expectReentrant(rep.faults[0].error)
    again = false
    e.flush()
    expectBare(e, d)
  })

  it.each(misuses)('FL6 W3 %s called from a resolver during a feed throws reentrant to it, and the feed goes on', (_n, call) => {
    let caught: unknown
    let view: Projection
    let e: Engine
    const b = bare({ resolve: () => { caught = thrown(() => call(e, view)); return unit('z') } })
    e = b.e
    const d = on(e, '/units', plainList(), { k: 0 })
    view = d.view
    e.load('/units', abc())
    e.flush()
    feed(e, move('/$limbo/1', '/units/z', null))
    expectReentrant(caught)
    expect(e.sourceState('/units')).toBe('present')
    expect(e.sourceState('/nobody')).toBeUndefined()
    expect(d.view.state).toBe('live')
    const rep = e.flush()
    expect(reportOf(rep, d.view).path).toBe('delta')
    expect(d.sink.keys()).toEqual(['z', 'a', 'b', 'c'])
    expectBare(e, d)
  })

  it('FL6 W3 FD0 a resolver that lets the reentrant error out ends the feed: every source unloaded, feed throws it', () => {
    let e: Engine
    const b = bare({ resolve: () => e.flush() })
    e = b.e
    const d = on(e, '/units', plainList())
    const o = on(e, '/others', plainList())
    e.load('/units', abc())
    e.load('/others', abc())
    e.flush()
    const err = thrown(() => feed(e, move('/$limbo/1', '/units/z', null)))
    expectReentrant(err)
    expect([e.sourceState('/units'), e.sourceState('/others')]).toEqual(['unloaded', 'unloaded'])
    expect([d.view.state, o.view.state]).toEqual(['invalid', 'invalid'])
  })

  it('FL6 W3 SR7 the reads are not refused to a resolver: sourceState, sourceWire and recompute answer from the copy', () => {
    let seen: any
    let view: Projection
    let e: Engine
    const b = bare({
      resolve: () => {
        seen = { state: e.sourceState('/units'), wire: e.sourceWire('/units'), content: e.recompute(view) }
        return unit('z')
      },
    })
    e = b.e
    view = on(e, '/units', plainList()).view
    e.load('/units', abc())
    e.flush()
    feed(e, remove('/units/a'), move('/$limbo/1', '/units/z', null))
    expect(seen.state).toBe('present')
    expect(seen.wire.$list.map((c: any) => c.$id)).toEqual(['b', 'c'])
    expect(seen.content.entries.map((c: any) => c.key)).toEqual(['b', 'c'])
    expect(Object.isFrozen(seen.wire.$list[0].value)).toBe(true)
  })

  it('FL6 W3 the reads are not refused inside a flush either', () => {
    const { e } = bare()
    let seen: any
    let view: Projection
    const d = on(e, '/units', chain([shape((u: any) => {
      if (seen === undefined) { seen = null; seen = { state: e.sourceState('/units'), wire: e.sourceWire('/units'), content: e.recompute(view, plainList()) } }
      return rowOf(u)
    })], listOf()))
    view = d.view
    e.load('/units', abc())
    expect(e.flush().faults).toEqual([])
    expect(seen.state).toBe('present')
    expect(seen.wire).toEqual(abc())
    expect(seen.content.entries).toHaveLength(3)
    expect(names(d.view.content())).toEqual(['n-a', 'n-b', 'n-c'])
  })
})

describe('FL5: once per chain of steps', () => {
  it('FL5 a key recorded by three batches is derived once per projection', () => {
    const w = world({ units: 4 })
    const fn = jest.fn((u: any) => rowOf(u))
    const d = w.define(chain([shape(fn)], listOf()))
    w.flush()
    fn.mockClear()
    w.step(r => { r.units.at(1).score = 1 })
    w.step(r => { r.units.at(1).score = 2 })
    w.step(r => { r.units.at(1).sub.n = 3 })
    const rep = w.flush()
    expect(fn).toHaveBeenCalledTimes(1)
    expect(reportOf(rep, d.view).derived).toBe(1)
    expect(d.sink.calls).toHaveLength(2)
  })

  it('FL5 an item pushed then removed by a later batch is nothing', () => {
    const w = world({ units: 3 })
    const d = w.define(plainList())
    w.flush()
    d.sink.calls.length = 0
    w.step(r => { r.units.push(w.c.create(Unit, unitInput(9) as any)) })
    w.step(r => { r.units.pop() })
    const rep = w.flush()
    expect(rep.faults).toEqual([])
    expect(d.sink.calls).toEqual([])
    expectCoherent(w, d)
  })
})
