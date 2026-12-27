/**
 * The states and their transitions (spec/VIEWS.md section 12: LC1, LC3, LC6, LC7, HY1, HY4), every installation of a
 * copy (ruling V2), `stale` (FL3, ruling W4) and the names (RP4).
 */
import {
  chain, contentDiff, countAgg, countOf, expectCoherent, groupOf, itemValue, listOf, names, oracle, plainList, recSink, rowOf,
  shape, thrown, Unit, unitInput, world,
} from './rig'
import type { Chain, Projection, World } from './rig'
import { abc, add, bare, expectBare, feed, kindOf, listWire, move, on, remove, replace, reportOf, unit } from './bare'
import type { BareDefined } from './bare'
import type { Engine, Patch } from '../src/core'

// ---- V2: every installation of a copy is a load -----------------------------------------------------------------------
const P = '/box/units'
/** the copy that is installed: other ids, other rows, another count and other groups */
const next = (): any => listWire(unit('x', { score: 5, group: 'z' }), unit('y', { score: 6, group: 'z' }))

interface Install {
  name: string
  /** what the resolver answers at `path`, when it is asked */
  resolve?: (path: string) => unknown
  install(e: Engine): void
}

const installs: Install[] = [
  { name: 'SR3 load on a present source', install: e => e.load(P, next()) },
  { name: 'FD5 an add at P', install: e => feed(e, add(P, next())) },
  { name: 'FD5 an add at P after a remove at P in the same batch', install: e => feed(e, remove(P), add(P, next())) },
  { name: 'FD5 a replace above P whose value holds a collection at P', install: e => feed(e, replace('/box', { $id: 'box2', units: next() })) },
  {
    name: 'FD5 a node the engine holds that lands above P from elsewhere',
    install: e => feed(e, remove('/box'), move('/groups/g1', '/$limbo/1'), move('/$limbo/1', '/box')),
  },
  {
    name: 'SR7 a node the engine does not hold that lands above P, answered by the resolver',
    resolve: path => (path === P ? next() : undefined),
    install: e => feed(e, remove('/box'), move('/$limbo/9', '/box')),
  },
  { name: 'LC6 reset then load', install: e => { e.reset(); e.load(P, next()); e.load('/groups', listWire()) } },
]

const terminals: Array<[string, Chain]> = [
  ['list', plainList()],
  ['count', chain([], countOf)],
  ['group', chain([], groupOf((u: any) => u.group, [countAgg]))],
]

function arrange(ch: Chain, i: Install) {
  const b = bare({ resolve: i.resolve })
  const d = on(b.e, P, ch)
  b.e.define('/groups', chain([], countOf), recSink())
  b.e.load(P, abc())
  b.e.load('/groups', listWire({ $id: 'g1', units: next() }))
  b.e.flush()
  d.sink.calls.length = 0
  return { ...b, d }
}

const expectInvalid = (v: Projection): void => {
  expect(v.state).toBe('invalid')
  expect(v.held).toBe(0)
  expect(kindOf(() => v.content())).toBe('lifecycle')
}

describe.each(terminals)('V2: a copy reinstalled under a live %s projection', (_t, ch) => {
  it.each(installs)('V2 LC1 $name: invalid at once, one assign at the flush, then the delta path', i => {
    const { e, d, faults } = arrange(ch, i)
    i.install(e)
    expect(e.sourceWire(P)).toEqual(next()) // the premise: the batch did install the new copy
    expectInvalid(d.view)
    expect(d.sink.calls).toEqual([])
    expect(faults).toEqual([])

    const rep = e.flush()
    expect(rep.faults).toEqual([])
    expect(faults).toEqual([])
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'build', patches: 0 })
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign'])
    const items = next().$list.map((c: any) => itemValue(c.value))
    expect(contentDiff(d.view.content(), oracle(items, ch))).toBeNull()
    expectBare(e, d)

    feed(e, add(`${P}/w`, unit('w', { group: 'z' })))
    const after = e.flush()
    expect(reportOf(after, d.view).path).toBe('delta')
    expect(after.faults).toEqual([])
    expectBare(e, d)
  })
})

describe('V2: what an installation is, and what is none', () => {
  it('V2 two installations before one flush give one assign', () => {
    const { e, d } = arrange(plainList(), installs[0])
    e.load(P, abc())
    feed(e, add(P, next()))
    expectInvalid(d.view)
    const rep = e.flush()
    expect(reportOf(rep, d.view).path).toBe('build')
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign'])
    expect(d.sink.keys()).toEqual(['x', 'y'])
  })

  it('V2 SR3 the dirty entries of before the installation are dropped: a build, and no fault', () => {
    const { e, d, faults } = arrange(plainList(), installs[0])
    feed(e, replace(`${P}/a/score`, 99))
    e.load(P, next())
    const rep = e.flush()
    expect(reportOf(rep, d.view).path).toBe('build')
    expect(faults).toEqual([])
    expectBare(e, d)
  })

  it('V2 an installation on a source leaves the projections of another source live', () => {
    const { e, d } = arrange(plainList(), installs[0])
    const o = on(e, '/others', plainList())
    e.load('/others', abc())
    e.flush()
    e.load(P, next())
    expect(o.view.state).toBe('live')
    expectInvalid(d.view)
  })

  it.each([
    ['one ancestor', [move('/box', '/$limbo/1'), move('/$limbo/1', '/box')]],
    ['two ancestors, the deeper first', [
      move(P, '/$limbo/1'), move('/box', '/$limbo/2'), move('/$limbo/2', '/box'), move('/$limbo/1', P),
    ]],
  ] as Array<[string, Patch[]]>)('V2 FD5 %s that leaves and lands where it left installs nothing: live, the same rows, no assign', (_n, patches) => {
    const { e, d } = arrange(plainList(), installs[0])
    const rows = d.sink.rows()
    feed(e, ...patches)
    expect(d.view.state).toBe('live')
    expect(d.view.held).toBe(3)
    ;(d.view.content() as any).entries.forEach((x: any, k: number) => expect(x.row).toBe(rows[k]))
    const rep = e.flush()
    expect(reportOf(rep, d.view).path).toBe('idle')
    expect(d.sink.calls).toEqual([])
  })

  it('V2 LC1 an installation leaves an unbuilt projection unbuilt', () => {
    const { e } = bare()
    const d = on(e, P, plainList())
    e.load(P, abc())
    e.load(P, next())
    expect(d.view.state).toBe('unbuilt')
    e.flush()
    expectBare(e, d)
  })
})

// ---- the states -------------------------------------------------------------------------------------------------------
function live(ch: Chain = plainList()): { e: Engine; d: BareDefined; faults: unknown[] } {
  const b = bare()
  const d = on(b.e, '/units', ch)
  b.e.load('/units', abc())
  b.e.flush()
  d.sink.calls.length = 0
  return { ...b, d }
}

describe('LC1: the states and the transitions', () => {
  it('LC1 LC2 define returns an unbuilt projection: held 0, content lifecycle', () => {
    const { e } = bare()
    const d = on(e, '/units', plainList())
    expect([d.view.state, d.view.held]).toEqual(['unbuilt', 0])
    expect(kindOf(() => d.view.content())).toBe('lifecycle')
  })

  it('LC1 LC6 reset(): live is invalid at once, the source unloaded, content lifecycle', () => {
    const { e, d } = live()
    e.reset()
    expect(e.sourceState('/units')).toBe('unloaded')
    expectInvalid(d.view)
  })

  it('LC1 X3 a source that became absent changes no state before the flush: live with its rows, recompute lifecycle', () => {
    const { e, d } = live()
    const rows = d.sink.rows()
    feed(e, remove('/units'))
    expect(d.view.state).toBe('live')
    expect(d.view.held).toBe(3)
    const entries = (d.view.content() as any).entries
    expect(entries.map((x: any) => x.key)).toEqual(['a', 'b', 'c'])
    entries.forEach((x: any, k: number) => expect(x.row).toBe(rows[k]))
    expect(kindOf(() => e.recompute(d.view))).toBe('lifecycle')
    const rep = e.flush()
    expect(reportOf(rep, d.view).path).toBe('lost')
    expect(d.view.state).toBe('lost')
  })

  it('LC1 Y3 an installation then absent in one call: invalid and held 0 after the feed, then the line lost', () => {
    const { e, d, faults } = live()
    feed(e, add('/units', next()), remove('/units'))
    expect(d.view.state).toBe('invalid')
    expect(d.view.held).toBe(0)
    const rep = e.flush()
    expect(reportOf(rep, d.view).path).toBe('lost')
    expect(d.view.state).toBe('lost')
    expect(d.sink.calls).toEqual([])
    expect(rep.faults).toEqual([])
    expect(faults).toEqual([])
  })

  it('LC6 reset(): the next flush builds again, by assign, never patches; a dirty set of before is emptied', () => {
    const { e, d } = live()
    feed(e, replace('/units/a/score', 1))
    e.reset()
    e.load('/units', abc())
    const rep = e.flush()
    expect(reportOf(rep, d.view).path).toBe('build')
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign'])
    expectBare(e, d)
  })

  it('LC6 reset(): an unbuilt projection stays unbuilt, a lost one becomes invalid', () => {
    const { e, d } = live()
    feed(e, remove('/units'))
    e.flush()
    expect(d.view.state).toBe('lost')
    const unbuilt = on(e, '/units', plainList())
    e.reset()
    expect(unbuilt.view.state).toBe('unbuilt')
    expect(d.view.state).toBe('invalid')
  })

  it('LC6 LC1 a path that holds no collection after the reset is loaded with null: lost, the sink holding what it held', () => {
    const { e, d } = live()
    e.reset()
    e.load('/units', null)
    const rep = e.flush()
    expect(reportOf(rep, d.view).path).toBe('lost')
    expect(d.view.state).toBe('lost')
    expect(d.sink.calls).toEqual([])
    expect(d.sink.keys()).toEqual(['a', 'b', 'c'])
  })

  it('LC1 live to invalid by a fault, then to live by the next build', () => {
    const { e, d } = live(chain([shape((u: any) => { if (u.score < 0) throw new Error('x'); return rowOf(u) })], listOf()))
    feed(e, replace('/units/a/score', -5))
    e.flush()
    expect(d.view.state).toBe('invalid')
    feed(e, replace('/units/a/score', 5))
    e.flush()
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign'])
    expectBare(e, d)
  })

  it('LC1 invalid stays invalid when the build faults again, and is lost when its source becomes absent', () => {
    const { e, d } = live(chain([shape((u: any) => { if (u.score === 20) throw new Error('x'); return rowOf(u) })], listOf()))
    expect(d.view.state).toBe('invalid')
    e.flush()
    expect(d.view.state).toBe('invalid')
    feed(e, remove('/units'))
    e.flush()
    expect(d.view.state).toBe('lost')
  })

  it('LC1 lost is not final: a collection comes back above the path and the projection is built again', () => {
    const b = bare()
    const d = on(b.e, P, plainList())
    b.e.load(P, abc())
    b.e.flush()
    feed(b.e, remove('/box'))
    b.e.flush()
    expect(d.view.state).toBe('lost')
    d.sink.calls.length = 0
    feed(b.e, add('/box', { $id: 'box2', units: next() }))
    const rep = b.e.flush()
    expect(reportOf(rep, d.view).path).toBe('build')
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign'])
    expect(d.sink.keys()).toEqual(['x', 'y'])
    expectBare(b.e, d)
  })

  it('LC1 LC7 lost, live, invalid and unbuilt projections can be disposed', () => {
    const { e, d } = live()
    const lost = on(e, '/gone', plainList())
    e.load('/gone', null)
    e.flush()
    expect(lost.view.state).toBe('lost')
    const other = on(e, '/units', plainList())
    const unbuilt = on(e, '/units', plainList())
    e.flush()
    lost.view.dispose()
    d.view.dispose()
    e.reset()
    other.view.dispose()
    unbuilt.view.dispose()
    for (const v of [lost.view, d.view, other.view, unbuilt.view]) expect(v.state).toBe('disposed')
  })
})

describe('LC7: dispose, and the misuses', () => {
  it('LC7 dispose: the sink is never called again, held 0, the others go on', () => {
    const { e, d } = live()
    const other = on(e, '/units', plainList())
    e.flush()
    d.view.dispose()
    expect([d.view.state, d.view.held]).toEqual(['disposed', 0])
    feed(e, replace('/units/a/score', 3))
    const rep = e.flush()
    expect(rep.projections.map(p => p.projection)).toEqual([other.view])
    expect(d.sink.calls).toEqual([])
    e.load('/units', abc())
    e.flush()
    expect(d.sink.calls).toEqual([])
    expect(d.view.state).toBe('disposed')
  })

  it('LC7 dispose on a disposed projection does nothing', () => {
    const { d } = live()
    d.view.dispose()
    expect(kindOf(() => d.view.dispose())).toBeUndefined()
    expect(d.view.state).toBe('disposed')
  })

  it('LC7 a source with no projection left is dropped with its copy: feed ignores its path, a new projection needs a snapshot', () => {
    const { e, d } = live()
    d.view.dispose()
    expect(e.sourceState('/units')).toBeUndefined()
    expect(e.sourceWire('/units')).toBeUndefined()
    expect(kindOf(() => e.load('/units', abc()))).toBe('lifecycle')
    expect(() => feed(e, remove('/units/nobody'))).not.toThrow()
    expect(e.flush()).toEqual({ projections: [], faults: [], stale: [] })
    const again = on(e, '/units', plainList())
    expect(e.sourceState('/units')).toBe('unloaded')
    expect(reportOf(e.flush(), again.view).path).toBe('wait')
    e.load('/units', abc())
    e.flush()
    expectBare(e, again)
  })

  it('LC7 through the adapter a later projection of a dropped path is built afresh from the container', () => {
    const w = world({ units: 3 })
    const a = w.define(plainList())
    w.flush()
    a.view.dispose()
    w.step(r => { r.units.at(0).score = 1; r.units.pop() })
    w.step(r => { r.units.push(w.c.create(Unit, unitInput(9) as any)) })
    expect(w.flush().projections).toEqual([])
    const b = w.define(plainList())
    expect(reportOf(w.flush(), b.view).path).toBe('build')
    expect(names(b.view.content())).toEqual(['u0', 'u1', 'u9'])
    expectCoherent(w, b)
  })

  it('LC7 IE4 setContext and content on a disposed projection are lifecycle', () => {
    const { d, faults } = live()
    d.view.dispose()
    expect(kindOf(() => d.view.setContext({ a: 1 }))).toBe('lifecycle')
    expect(kindOf(() => d.view.content())).toBe('lifecycle')
    expect(faults).toEqual([])
  })

  it('LC7 content on a projection that is not live is lifecycle: lost', () => {
    const { e, d } = live()
    feed(e, remove('/units'))
    e.flush()
    expect(kindOf(() => d.view.content())).toBe('lifecycle')
    expect(d.view.held).toBe(0)
  })

  it('LC7 setContext on a lost projection is kept for its next build', () => {
    const { e, d } = live(chain([shape((u: any, c: any) => ({ n: u.score + (c === undefined ? 0 : c.add) }))], listOf()))
    d.view.setContext({ add: 0 })
    e.flush()
    feed(e, remove('/units'))
    e.flush()
    expect(kindOf(() => d.view.setContext({ add: 100 }))).toBeUndefined()
    e.load('/units', abc())
    e.flush()
    expect((d.view.content() as any).entries.map((x: any) => x.row.n)).toEqual([110, 120, 130])
    expect(reportOf(e.flush(), d.view).path).toBe('idle')
  })

  it('LC7 setContext on an unbuilt or an invalid projection is fine', () => {
    const { e, d } = live()
    const unbuilt = on(e, '/units', plainList())
    e.reset()
    expect(kindOf(() => unbuilt.view.setContext({ a: 1 }))).toBeUndefined()
    expect(kindOf(() => d.view.setContext({ a: 1 }))).toBeUndefined()
  })
})

describe('HY1 HY4 LC3: hydration where it meets a live projection', () => {
  it('HY4 LC3 a path already read, defined after batches were consumed, is built from the copy; the live one gets nothing', () => {
    const w = world({ units: 3 })
    const a = w.define(plainList())
    w.flush()
    w.go(r => { r.units.push(w.c.create(Unit, unitInput(9) as any)) })
    a.sink.calls.length = 0
    const b = w.define(plainList())
    const rep = w.flush()
    expect(reportOf(rep, a.view).path).toBe('idle')
    expect(reportOf(rep, b.view).path).toBe('build')
    expect(a.sink.calls).toEqual([])
    expect(names(b.view.content())).toEqual(['u0', 'u1', 'u2', 'u9'])
  })

  it('HY4 a path nobody read before, defined after batches were consumed, is read as it is now', () => {
    const w = world({ units: 3 })
    const a = w.define(plainList())
    w.flush()
    w.go(r => { r.others.push(w.c.create(Unit, unitInput(9) as any)) })
    a.sink.calls.length = 0
    const b = w.define(plainList(), { source: r => r.others })
    w.flush()
    expect(names(b.view.content())).toEqual(['u9'])
    expect(a.sink.calls).toEqual([])
    w.go(r => { r.others.push(w.c.create(Unit, unitInput(10) as any)) })
    expect(names(b.view.content())).toEqual(['u9', 'u10'])
    expectCoherent(w, b)
  })

  it('HY1 LC6 a state replaced without a batch: reset, snapshots, then batches go the delta path again', () => {
    const w: World = world({ units: 3 })
    const a = w.define(plainList())
    w.flush()
    w.engine.reset()
    a.sink.calls.length = 0
    expect(reportOf(w.flush(), a.view).path).toBe('build')
    expect(a.sink.calls.map(c => c.kind)).toEqual(['assign'])
    expect(reportOf(w.go(r => { r.units.at(1).score = 4 }), a.view).path).toBe('delta')
    expectCoherent(w, a)
  })
})

describe('FL3 W4: stale', () => {
  it('W4 two unloaded sources are in stale in the order they were first defined, each once', () => {
    const { e } = bare()
    on(e, '/second', plainList())
    on(e, '/first', plainList())
    on(e, '/second', chain([], countOf))
    on(e, '/first', chain([], countOf))
    expect(e.flush().stale).toEqual(['/second', '/first'])
  })

  it('W4 FL3 a loaded or absent source is not stale; a source that lost its copy is, at every flush while it is', () => {
    const { e } = bare()
    on(e, '/a', plainList())
    on(e, '/b', plainList())
    on(e, '/c', plainList())
    e.load('/a', abc())
    e.load('/b', null)
    expect(e.flush().stale).toEqual(['/c'])
    e.load('/c', abc())
    expect(e.flush().stale).toEqual([])
    feed(e, remove('/a/ghost'))
    expect(e.flush().stale).toEqual(['/a'])
    expect(e.flush().stale).toEqual(['/a'])
    e.load('/a', abc())
    expect(e.flush().stale).toEqual([])
  })

  it('W4 SR7 a hole nobody resolved makes the source stale, its live projections invalid at once, and no fault', () => {
    const { e, d, faults } = live()
    feed(e, move('/$limbo/1', '/units/z', null))
    expectInvalid(d.view)
    const rep = e.flush()
    expect(rep.stale).toEqual(['/units'])
    expect(rep.faults).toEqual([])
    expect(faults).toEqual([])
    expect(reportOf(rep, d.view).path).toBe('wait')
    expect(d.sink.calls).toEqual([])
    e.load('/units', abc())
    e.flush()
    expectBare(e, d)
  })

  it('W4 LC6 reset() makes every source stale, in the order of FL2', () => {
    const { e } = bare()
    on(e, '/b', plainList())
    on(e, '/a', plainList())
    e.load('/b', abc())
    e.load('/a', abc())
    e.flush()
    e.reset()
    expect(e.flush().stale).toEqual(['/b', '/a'])
  })

  it('W4 X6 LC7 a path dropped and defined again is a new source, last in stale', () => {
    const { e } = bare()
    const a = on(e, '/a', plainList())
    on(e, '/b', plainList())
    a.view.dispose()
    on(e, '/a', plainList())
    expect(e.flush().stale).toEqual(['/b', '/a'])
  })
})

describe('RP4: the names', () => {
  it('RP4 the name given to define is the name', () => {
    const { e } = bare()
    expect(on(e, '/units', plainList(), undefined, 'team').view.name).toBe('team')
  })

  it('RP4 with none, <path>#<rank>, counted per path from 0', () => {
    const { e } = bare()
    expect(on(e, '/units', plainList()).view.name).toBe('/units#0')
    expect(on(e, '/units', chain([], countOf)).view.name).toBe('/units#1')
    expect(on(e, '/others', plainList()).view.name).toBe('/others#0')
    expect(on(e, '/units', plainList()).view.name).toBe('/units#2')
  })

  it('RP4 a named define is counted in the rank', () => {
    const { e } = bare()
    on(e, '/units', plainList(), undefined, 'team')
    expect(on(e, '/units', plainList()).view.name).toBe('/units#1')
  })

  it('RP4 X2 a define that throws is not counted in the rank', () => {
    const { e } = bare()
    on(e, '/units', plainList())
    expect(kindOf(() => e.define('/units', null as any, recSink()))).toBe('bad-chain')
    expect(on(e, '/units', plainList()).view.name).toBe('/units#1')
  })

  it('RP4 a disposed projection is counted: two projections never share a derived name', () => {
    const { e } = bare()
    const a = on(e, '/units', plainList())
    a.view.dispose()
    expect(on(e, '/units', plainList()).view.name).toBe('/units#1')
    expect(a.view.name).toBe('/units#0')
  })

  it('RP4 AD1 the adapter passes the name it is given, and derives the other from the path of the collection', () => {
    const w = world({ units: 1 })
    expect(w.define(plainList(), { name: 'team' }).view.name).toBe('team')
    expect(w.define(plainList()).view.name).toBe('/units#1')
    expect(w.define(plainList(), { source: r => r.others }).view.name).toBe('/others#0')
  })

  it('LC2 AD1 a source that is not a node is refused with bad-source, and nothing is registered', () => {
    const w = world({ units: 1 })
    const err = thrown(() => w.engine.define({}, plainList(), recSink()))
    expect(err.kind).toBe('bad-source')
    expect(w.flush().projections).toEqual([])
  })
})
